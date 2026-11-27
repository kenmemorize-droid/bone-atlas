// tools/quiz.test.mjs — run with:  npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as Quiz from '../js/quiz.js';

const { bones, items, regions } = JSON.parse(readFileSync(new URL('../data/bones.json', import.meta.url)));

test('label: everyday name, with the side for a single bone of a pair', () => {
  assert.equal(Quiz.label({ kid: 'Thigh bone', name: 'Femur', side: 'left' }), 'Thigh bone (left)');
  assert.equal(Quiz.label({ kid: 'Breastbone', name: 'Sternum', side: 'midline' }), 'Breastbone');
  assert.equal(Quiz.label({ kid: 'Thigh bone', name: 'Femur' }), 'Thigh bone');
});

test('scoring: first answer counts, streak resets on a miss', () => {
  const pool = items.slice(0, 5);
  const q = Quiz.createQuiz({ type: 'find', pool, hints: true, notes: true, all: items });
  assert.equal(q.queue.length, 5);

  assert.equal(Quiz.submit(q, Quiz.current(q).id).ok, true);
  assert.equal(Quiz.submit(q, 'anything'), null);              // second answer ignored
  Quiz.next(q);
  assert.equal(Quiz.submit(q, Quiz.current(q).id).ok, true);
  Quiz.next(q);
  const missed = Quiz.current(q);
  assert.equal(Quiz.submit(q, 'wrong').ok, false);
  assert.equal(q.streak, 0);
  assert.equal(q.bestStreak, 2);
  Quiz.next(q);
  Quiz.submit(q, Quiz.current(q).id);
  assert.equal(Quiz.next(q), true);
  Quiz.submit(q, Quiz.current(q).id);
  assert.equal(Quiz.next(q), false);                           // finished

  assert.equal(q.correct, 4);
  assert.deepEqual(q.missed, [missed]);
  assert.equal(Quiz.accuracy(q), 80);
  const t = Quiz.elapsedMs(q);
  assert.equal(Quiz.elapsedMs(q), t);                          // timer frozen once finished

  assert.deepEqual(Quiz.retryMisses(q).queue, [missed]);
  assert.equal(Quiz.restart(q).queue.length, 5);
});

test('retryMisses is null when nothing was missed', () => {
  const q = Quiz.createQuiz({ type: 'find', pool: items.slice(0, 1), hints: false, notes: false, all: items });
  Quiz.submit(q, Quiz.current(q).id);
  Quiz.next(q);
  assert.equal(Quiz.retryMisses(q), null);
  assert.equal(Quiz.accuracy(q), 100);
});

test('Name it: four distinct options from the target region, target included', () => {
  const q = Quiz.createQuiz({ type: 'name', pool: items, hints: false, notes: false, all: items });
  do {
    const target = Quiz.current(q);
    assert.equal(q.options.length, 4);
    assert.equal(new Set(q.options.map((o) => o.id)).size, 4);
    assert.ok(q.options.includes(target));
    assert.ok(q.options.every((o) => o.region === target.region));
    Quiz.submit(q, target.id);
  } while (Quiz.next(q));
  assert.equal(q.correct, 120);
});

test('pools', () => {
  assert.equal(Quiz.buildPool(items, 'core').length, 60);
  assert.equal(Quiz.buildPool(items, 'all').length, 120);
  assert.equal(regions.length, 5);
  assert.equal(bones.length, 206);
});
