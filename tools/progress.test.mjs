// tools/progress.test.mjs — run with:  npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as P from '../js/progress.js';

const m = JSON.parse(readFileSync(new URL('../data/bones.json', import.meta.url)));
const D = 20000;                                   // any day number

test('roadmap: 60 days, 2 new names a day, every one of the 206 bones taught once', () => {
  assert.equal(m.lessons.length, 60);
  assert.ok(m.lessons.every((l) => l.length === 2));
  const taught = m.lessons.flat();
  assert.equal(new Set(taught).size, 120);
  const byId = new Map(m.items.map((it) => [it.id, it]));
  const bones = taught.flatMap((id) => byId.get(id).bones);
  assert.equal(new Set(bones).size, 206);
  assert.deepEqual(m.chapters.map((c) => [c.from + 1, c.to + 1]), [[1, 9], [10, 25], [26, 44], [45, 60]]);
  for (const it of m.items) {
    assert.ok(it.kid && it.name && it.where && it.fact, `${it.id} has all its text`);
    assert.ok(it.where.length <= 110 && it.fact.length <= 140, `${it.id} text is short`);
  }
});

test('areas: a lesson never shows the whole skeleton', () => {
  const areas = new Map(m.areas.map((a) => [a.id, a]));
  for (const it of m.items) {
    const a = areas.get(it.area);
    assert.ok(a.show.length <= 51, `${it.id}: ${a.show.length} bones shown`);
    assert.ok(it.bones.some((id) => a.show.includes(id)));
  }
});

test('streak: counts days in a row, one lesson a day', () => {
  const p = P.fresh();
  assert.ok(P.lessonAvailable(p, D, 60));
  assert.deepEqual(P.completeDay(p, D, { lesson: true }), { counted: true, earnedFreeze: false });
  assert.equal(p.streak, 1);
  assert.equal(P.lessonAvailable(p, D, 60), false);          // not twice on one day
  assert.equal(P.completeDay(p, D).counted, false);          // extra practice does not add a day
  assert.equal(p.streak, 1);
  assert.deepEqual(P.rollover(p, D + 1), { frozen: 0, lost: 0 });
  assert.ok(P.lessonAvailable(p, D + 1, 60));
  P.completeDay(p, D + 1, { lesson: true });
  assert.equal(p.streak, 2);
  assert.equal(p.lessonsDone, 2);
});

test('freezes: a missed day uses one; too many missed days end the streak', () => {
  const p = P.fresh();
  P.completeDay(p, D, { lesson: true });
  assert.equal(p.freezes, 1);
  assert.deepEqual(P.rollover(p, D + 2), { frozen: 1, lost: 0 });      // missed D+1
  assert.equal(p.freezes, 0);
  assert.equal(p.streak, 1);
  assert.deepEqual(p.frozenDays, [D + 1]);
  assert.deepEqual(P.rollover(p, D + 2), { frozen: 0, lost: 0 });      // asking again changes nothing
  P.completeDay(p, D + 2, { lesson: true });
  assert.equal(p.streak, 2);
  assert.deepEqual(P.rollover(p, D + 4), { frozen: 0, lost: 2 });      // missed D+3, no freeze left
  assert.equal(p.streak, 0);
  assert.equal(p.bestStreak, 2);
  P.completeDay(p, D + 4, { lesson: true });
  assert.equal(p.streak, 1);
});

test('freezes: two missed days need two freezes, and are not half-used', () => {
  const p = { ...P.fresh(), streak: 4, lastStreakDay: D, lastDoneDay: D, freezes: 1 };
  assert.deepEqual(P.rollover(p, D + 3), { frozen: 0, lost: 4 });
  assert.equal(p.freezes, 1);
  const q = { ...P.fresh(), streak: 4, lastStreakDay: D, lastDoneDay: D, freezes: 2 };
  assert.deepEqual(P.rollover(q, D + 3), { frozen: 2, lost: 0 });
  assert.equal(q.freezes, 0);
  assert.equal(q.streak, 4);
});

test('freezes: one is earned every 5 days in a row, up to 2', () => {
  const p = P.fresh();
  const earned = [];
  for (let d = 0; d < 15; d++) if (P.completeDay(p, D + d, { lesson: true }).earnedFreeze) earned.push(d + 1);
  assert.deepEqual(earned, [5]);                    // started with 1, so day 5 fills it to 2; 10 and 15 are full
  assert.equal(p.freezes, P.MAX_FREEZES);
  assert.equal(p.streak, 15);
});

test('recap: wrong answers come back first, and leave the tricky list after two right answers', () => {
  const p = P.fresh();
  for (const id of ['a', 'b', 'c', 'd']) P.learn(p, id, D);
  P.answer(p, 'a', true, D);                        // due D+1, box 2
  P.answer(p, 'c', false, D);                       // tricky
  assert.deepEqual(P.trickyIds(p), ['c']);
  assert.equal(P.pickRecap(p, D + 1, [], 3)[0], 'c');
  assert.deepEqual(P.pickRecap(p, D + 1, ['c'], 3).sort(), ['a', 'b', 'd']);
  P.answer(p, 'c', true, D + 1);
  assert.deepEqual(P.trickyIds(p), ['c']);
  P.answer(p, 'c', true, D + 2);
  assert.deepEqual(P.trickyIds(p), []);
  assert.equal(p.stars, 3);
});

test('recap: right answers spread a bone out to longer gaps', () => {
  const p = P.fresh();
  P.learn(p, 'a', D);
  const gaps = [];
  let day = D;
  for (let i = 0; i < 6; i++) { P.answer(p, 'a', true, day); gaps.push(p.items.a.due - day); day = p.items.a.due; }
  assert.deepEqual(gaps, [1, 2, 4, 8, 16, 16]);
  P.answer(p, 'a', false, day);
  assert.equal(p.items.a.due, day + 1);
  P.answer(p, 'zzz', false, day);                   // a bone not taught yet is not tracked
  assert.equal(p.items.zzz, undefined);
});

test('a daily lesson is 3 to 5 parts from day 2 on', () => {
  const p = P.fresh();
  const sizes = [];
  for (let day = 0; day < 60; day++) {
    const fresh = m.lessons[day];
    const recap = P.pickRecap(p, D + day, fresh);
    const steps = P.buildSteps({ recap, fresh, deep: () => false });
    assert.equal(steps.filter((s) => s.type === 'learn').length, 2);
    assert.equal(steps.filter((s) => s.type === 'ask').length, recap.length + 2);
    sizes.push(recap.length + fresh.length);
    for (const id of fresh) P.learn(p, id, D + day);
    for (const s of steps) if (s.type === 'ask') P.answer(p, s.id, true, D + day);
    P.completeDay(p, D + day, { lesson: true });
  }
  assert.deepEqual(sizes.slice(0, 3), [2, 4, 5]);
  assert.ok(sizes.slice(2).every((n) => n === 5));
  assert.equal(P.learnedIds(p).length, 120);
  assert.equal(p.lessonsDone, 60);
  assert.equal(p.streak, 60);
  assert.equal(P.lessonAvailable(p, D + 60, 60), false);
});

test('deep bones are never asked as "tap it"', () => {
  const steps = P.buildSteps({ recap: ['x', 'y', 'z'], fresh: ['p', 'q'], deep: () => true });
  assert.ok(steps.filter((s) => s.type === 'ask').every((s) => s.q === 'name'));
});

test('storage: unreadable data starts fresh; saved data comes back', () => {
  const store = new Map();
  const storage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  assert.equal(P.load(storage).streak, 0);
  store.set(P.KEY, '{broken');
  assert.equal(P.load(storage).freezes, P.START_FREEZES);
  const p = P.fresh();
  P.completeDay(p, D, { lesson: true });
  assert.ok(P.save(storage, p));
  assert.equal(P.load(storage).lessonsDone, 1);
  assert.equal(P.save({ setItem() { throw new Error('full'); } }, p), false);
});

test('week strip marks done and frozen days', () => {
  const p = P.fresh();
  P.completeDay(p, D, { lesson: true });
  P.rollover(p, D + 2);
  assert.deepEqual(P.week(p, D + 2).slice(-3).map((d) => d.state), ['done', 'frozen', 'today']);
});

test('spread-out groups: real bones, each in one group, with tags, inside one lesson area', () => {
  const boneIds = new Set(m.bones.map((b) => b.id));
  const seen = new Set();
  for (const g of m.groups) {
    assert.ok(g.bones.length >= 3 && g.factor > 0 && g.dir.length === 3, g.id);
    for (const id of g.bones) {
      assert.ok(boneIds.has(id), `${g.id}: ${id}`);
      assert.ok(!seen.has(id), `${id} is in two groups`);
      seen.add(id);
    }
    for (const id of Object.keys(g.tags)) assert.ok(g.bones.includes(id), `${g.id}: tag for ${id}`);
    const areas = new Set(m.items.filter((it) => it.bones.some((b) => g.bones.includes(b))).map((it) => it.area));
    assert.ok(areas.size <= 2, `${g.id} spans ${[...areas]}`);
  }
  assert.deepEqual(m.groups.map((g) => g.id), ['wrist-l', 'wrist-r', 'ankle-l', 'ankle-r', 'ear-l', 'ear-r', 'nose']);
});

test('memory stories: set, clear, and keep the later one when two copies meet', () => {
  const a = P.fresh();
  assert.equal(P.noteOf(a, 'lunate'), '');
  assert.equal(P.setNote(a, 'lunate', 'LUNA = moon'), true);
  assert.equal(P.setNote(a, 'lunate', 'LUNA = moon  '), false);        // only spaces changed
  assert.equal(P.noteOf(a, 'lunate'), 'LUNA = moon');
  assert.equal(P.setNote(a, 'x', 'y'.repeat(P.NOTE_MAX + 50)), true);
  assert.equal(P.noteOf(a, 'x').length, P.NOTE_MAX);

  const b = P.fresh();
  b.notes.lunate = { text: 'older story', at: a.notes.lunate.at - 1000 };
  b.notes.hamate = { text: 'HAMate has a hook', at: 5 };
  assert.equal(P.mergeNotes(a, b), true);
  assert.equal(P.noteOf(a, 'lunate'), 'LUNA = moon');                  // a's is later
  assert.equal(P.noteOf(a, 'hamate'), 'HAMate has a hook');            // only b had it
  assert.equal(P.mergeNotes(a, b), false);

  // A cleared story stays cleared when an older copy still has the text.
  P.setNote(a, 'hamate', '');
  assert.equal(P.noteOf(a, 'hamate'), '');
  assert.equal(P.mergeNotes(a, b), false);
  assert.equal(P.noteOf(a, 'hamate'), '');

  // Records saved before stories existed still load, with no stories.
  const old = { ...P.fresh() };
  delete old.notes;
  assert.deepEqual(P.parse(JSON.stringify(old)).notes, {});
});
