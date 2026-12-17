// js/progress.js
// A child's progress: roadmap position, streak, freezes, and what to recap. Pure logic, no DOM
// and no three.js. Everything takes "today" as a day number, so it can be tested in Node.

export const KEY = 'bone-atlas-progress-v1';
export const MAX_FREEZES = 2;        // freezes a child can hold
export const FREEZE_EVERY = 5;       // earn one each time the streak reaches a multiple of this
export const START_FREEZES = 1;
export const RECAP_COUNT = 3;        // older bones recapped in a daily lesson (when there are any)
export const TRICKY_CLEARS = 2;      // right answers in a row that take a bone off the tricky list
const GAPS = [1, 2, 4, 8, 16];       // days until the next recap, by box (1 to 5)

// Whole days since 1 January 1970 in the child's own time zone.
export const dayNumber = (date = new Date()) =>
  Math.floor((date.getTime() - date.getTimezoneOffset() * 60000) / 86400000);

export const fresh = () => ({
  v: 1,
  lessonsDone: 0,          // lessons of the roadmap finished (0 to 60)
  lastLessonDay: null,     // day a roadmap lesson was last finished (one lesson a day)
  lastDoneDay: null,       // day the daily goal was last met (lesson, or practice after day 60)
  lastStreakDay: null,     // last day the streak covers: a done day or a frozen day
  streak: 0,
  bestStreak: 0,
  freezes: START_FREEZES,
  doneDays: [],
  frozenDays: [],
  stars: 0,
  items: {},               // item id -> { box, due, seen, tricky, right, wrong }
  notes: {},               // item id -> { text, at }: the learner's own memory story
});

// --- memory stories ---------------------------------------------------
export const NOTE_MAX = 600;
export const noteOf = (p, id) => p.notes?.[id]?.text ?? '';

// Returns true when the story changed. An emptied story is kept as an empty entry with its time,
// so that a device which still has the old text does not bring it back when the two sync.
export function setNote(p, id, text) {
  const clean = String(text).slice(0, NOTE_MAX);
  if (clean.trim() === noteOf(p, id).trim()) return false;
  p.notes ??= {};
  p.notes[id] = { text: clean.trim() ? clean : '', at: Date.now() };
  return true;
}

// Bring stories written on another copy of the same account into this one; for a story written
// in both, the later one wins. Returns true when `into` changed.
export function mergeNotes(into, from) {
  let changed = false;
  into.notes ??= {};
  for (const [id, note] of Object.entries(from?.notes ?? {})) {
    const mine = into.notes[id];
    if (!mine || note.at > mine.at) { into.notes[id] = note; changed = true; }
  }
  return changed;
}

// Turn stored text back into progress. Returns null when it is not usable.
export function parse(text) {
  try {
    const p = JSON.parse(text);
    if (p && p.v === 1 && p.items) return { ...fresh(), ...p };
  } catch { /* unreadable */ }
  return null;
}

export function load(storage, key = KEY) {
  try { return parse(storage.getItem(key)) ?? fresh(); } catch { return fresh(); }   // blocked storage
}

export function save(storage, p, key = KEY) {
  try { storage.setItem(key, JSON.stringify(p)); return true; } catch { return false; }
}

// Has anything been learned at all?
export const hasProgress = (p) => p.lessonsDone > 0 || Object.keys(p.items).length > 0 || p.stars > 0;

// Which of two progress records is further along? Positive: a. Negative: b. Used when the same
// account was used on two devices that could not sync in between, and when a device's own
// progress is moved into an account.
export const compare = (a, b) =>
  a.lessonsDone - b.lessonsDone
  || Object.keys(a.items).length - Object.keys(b.items).length
  || a.stars - b.stars
  || a.streak - b.streak;

// Call when the app opens. Days missed since the streak was last covered either use up freezes
// (one per missed day) or, when there are not enough, end the streak.
// Returns { frozen: days saved by freezes, lost: the streak that ended (0 if none) }.
export function rollover(p, today) {
  const out = { frozen: 0, lost: 0 };
  if (!p.streak || p.lastStreakDay == null) return out;
  const missed = today - p.lastStreakDay - 1;
  if (missed <= 0) return out;
  if (missed <= p.freezes) {
    p.freezes -= missed;
    for (let d = p.lastStreakDay + 1; d < today; d++) p.frozenDays.push(d);
    p.lastStreakDay = today - 1;
    out.frozen = missed;
  } else {
    out.lost = p.streak;
    p.streak = 0;
    p.lastStreakDay = null;
  }
  return out;
}

export const doneToday = (p, today) => p.lastDoneDay === today;
export const allLessonsDone = (p, total) => p.lessonsDone >= total;
// One new roadmap lesson a day.
export const lessonAvailable = (p, today, total) => p.lessonsDone < total && p.lastLessonDay !== today;

// Call when the daily goal is met. Returns { counted, earnedFreeze }.
export function completeDay(p, today, { lesson = false } = {}) {
  if (lesson) {
    p.lessonsDone += 1;
    p.lastLessonDay = today;
  }
  if (p.lastDoneDay === today) return { counted: false, earnedFreeze: false };
  rollover(p, today);
  p.lastDoneDay = today;
  p.lastStreakDay = today;
  p.doneDays.push(today);
  p.streak += 1;
  p.bestStreak = Math.max(p.bestStreak, p.streak);
  const earnedFreeze = p.streak % FREEZE_EVERY === 0 && p.freezes < MAX_FREEZES;
  if (earnedFreeze) p.freezes += 1;
  return { counted: true, earnedFreeze };
}

// A bone has been taught: it joins the recap schedule.
export function learn(p, id, today) {
  p.items[id] ??= { box: 1, due: today + 1, seen: today, tricky: 0, right: 0, wrong: 0 };
}

export const isLearned = (p, id) => Boolean(p.items[id]);
export const learnedIds = (p) => Object.keys(p.items);

// Record an answer about a learned bone. A right answer moves it to a longer gap; a wrong one
// brings it back tomorrow and puts it on the tricky list. Bones not taught yet are not tracked.
export function answer(p, id, ok, today) {
  const it = p.items[id];
  if (ok) p.stars += 1;
  if (!it) return;
  it.seen = today;
  if (ok) {
    it.right += 1;
    it.due = today + GAPS[it.box - 1];
    it.box = Math.min(it.box + 1, GAPS.length);
    it.tricky = Math.max(it.tricky - 1, 0);
  } else {
    it.wrong += 1;
    it.box = 1;
    it.due = today + 1;
    it.tricky = TRICKY_CLEARS;
  }
}

export const trickyIds = (p) => Object.keys(p.items).filter((id) => p.items[id].tricky > 0);

// Older bones for today's recap: tricky ones first, then those that are due (longest overdue
// first), then the ones not seen for the longest time.
export function pickRecap(p, today, exclude = [], n = RECAP_COUNT) {
  const skip = new Set(exclude);
  const rank = (it) => (it.tricky > 0 ? 0 : it.due <= today ? 1 : 2);
  return Object.keys(p.items)
    .filter((id) => !skip.has(id))
    .sort((a, b) => {
      const x = p.items[a];
      const y = p.items[b];
      return rank(x) - rank(y) || (rank(x) === 2 ? x.seen - y.seen : x.due - y.due) || a.localeCompare(b);
    })
    .slice(0, n);
}

// The last seven days, oldest first, for the week strip.
export function week(p, today) {
  const done = new Set(p.doneDays);
  const frozen = new Set(p.frozenDays);
  return Array.from({ length: 7 }, (_, i) => {
    const day = today - 6 + i;
    const state = done.has(day) ? 'done' : frozen.has(day) ? 'frozen' : day === today ? 'today' : 'empty';
    return { day, state };
  });
}

// Steps of one session.
//   recap     older bones to ask about first
//   fresh     new bones: each is shown, then all are asked about
//   deep(id)  true for bones hidden inside others, which are never asked as "tap it"
// A step is { type: 'learn', id } or { type: 'ask', id, q: 'find' | 'name', recap }.
export function buildSteps({ recap = [], fresh: newIds = [], deep = () => false, random = Math.random }) {
  const kind = (id, i) => (deep(id) ? 'name' : (i + (random() < 0.5 ? 0 : 1)) % 2 ? 'name' : 'find');
  const steps = recap.map((id, i) => ({ type: 'ask', id, q: kind(id, i), recap: true }));
  for (const id of newIds) steps.push({ type: 'learn', id });
  const check = [...newIds];
  if (check.length > 1 && random() < 0.5) check.reverse();
  check.forEach((id, i) => steps.push({ type: 'ask', id, q: kind(id, i), recap: false }));
  return steps;
}
