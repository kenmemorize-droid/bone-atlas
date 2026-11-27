// js/quiz.js
// Pure quiz logic: no DOM and no three.js, so it can be tested in Node.
const shuffle = (a) => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// Everyday name first. Items (a bone name, pairs together) have no side; single bones do.
export const label = (b) => (!b.side || b.side === 'midline' ? b.kid : `${b.kid} (${b.side})`);

export const buildPool = (bones, set) => (set === 'core' ? bones.filter((b) => b.core) : [...bones]);

export const current = (q) => q.queue[q.i];

// Multiple-choice options for "Name it": the target plus 3 others from the same region.
function optionsFor(q) {
  const target = current(q);
  const near = q.all.filter((b) => b.region === target.region && b.id !== target.id);
  return shuffle([target, ...shuffle(near).slice(0, 3)]);
}

function prepare(q) {
  q.options = q.type === 'name' && q.i < q.queue.length ? optionsFor(q) : [];
}

export function createQuiz({ type, pool, hints, notes, all }) {
  const q = {
    type, pool, hints, notes, all,
    queue: shuffle([...pool]),
    i: 0, correct: 0, missed: [], streak: 0, bestStreak: 0,
    answered: false, options: [],
    startedAt: performance.now(), finishedAt: null,
  };
  prepare(q);
  return q;
}

// Only the first answer to a question counts.
export function submit(q, guessId) {
  if (q.answered) return null;
  const target = current(q);
  const ok = guessId === target.id;
  q.answered = true;
  if (ok) {
    q.correct++;
    q.streak++;
    q.bestStreak = Math.max(q.bestStreak, q.streak);
  } else {
    q.missed.push(target);
    q.streak = 0;
  }
  return { ok, target };
}

// Returns true while questions remain.
export function next(q) {
  q.i++;
  q.answered = false;
  const more = q.i < q.queue.length;
  if (!more) q.finishedAt = performance.now();
  prepare(q);
  return more;
}

export const elapsedMs = (q) => (q.finishedAt ?? performance.now()) - q.startedAt;

export const accuracy = (q) => {
  const n = q.correct + q.missed.length;
  return n ? Math.round((q.correct / n) * 100) : 0;
};

export const restart = (q) => createQuiz(q);
export const retryMisses = (q) => (q.missed.length ? createQuiz({ ...q, pool: q.missed }) : null);
