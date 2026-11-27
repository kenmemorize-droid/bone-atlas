// tools/quiz.test.mjs — run with:  node --test tools/quiz.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as Quiz from '../js/quiz.js';

const { bones, regions } = JSON.parse(readFileSync(new URL('../data/bones.json', import.meta.url)));

test('manifest: 206 bones, regional counts, unique ids and labels', () => {
  assert.equal(bones.length, 206);
  const count = (id) => bones.filter((b) => b.region === id).length;
  assert.deepEqual(regions.map((r) => count(r.id)), [29, 26, 25, 64, 62]);
  assert.equal(new Set(bones.map((b) => b.id)).size, 206);
  assert.equal(new Set(bones.map(Quiz.label)).size, 206);
  assert.equal(new Set(bones.flatMap((b) => b.meshes)).size, 208);
  for (const b of bones) assert.ok(b.hint && b.note, `${b.id} has a hint and a note`);
  assert.equal(new Set(bones.filter((b) => b.core).map((b) => b.name)).size, 60);
});

test('label carries the side for paired bones only', () => {
  assert.equal(Quiz.label({ name: 'Femur', side: 'left' }), 'Femur (left)');
  assert.equal(Quiz.label({ name: 'Sternum', side: 'midline' }), 'Sternum');
});

test('scoring: first answer counts, streak resets on a miss', () => {
  const pool = bones.slice(0, 5);
  const q = Quiz.createQuiz({ type: 'find', pool, hints: true, notes: true, all: bones });
  assert.equal(q.queue.length, 5);
  assert.deepEqual([...q.queue].sort((a, b) => a.id.localeCompare(b.id)), [...pool].sort((a, b) => a.id.localeCompare(b.id)));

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

  const retry = Quiz.retryMisses(q);
  assert.deepEqual(retry.queue, [missed]);
  assert.equal(retry.type, 'find');
  assert.equal(Quiz.restart(q).queue.length, 5);
});

test('retryMisses is null when nothing was missed', () => {
  const q = Quiz.createQuiz({ type: 'find', pool: bones.slice(0, 1), hints: false, notes: false, all: bones });
  Quiz.submit(q, Quiz.current(q).id);
  Quiz.next(q);
  assert.equal(Quiz.retryMisses(q), null);
  assert.equal(Quiz.accuracy(q), 100);
});

test('Name it: four distinct options from the target region, target included', () => {
  const q = Quiz.createQuiz({ type: 'name', pool: bones, hints: false, notes: false, all: bones });
  do {
    const target = Quiz.current(q);
    assert.equal(q.options.length, 4);
    assert.equal(new Set(q.options.map((o) => o.id)).size, 4);
    assert.ok(q.options.includes(target));
    assert.ok(q.options.every((o) => o.region === target.region));
    Quiz.submit(q, target.id);
  } while (Quiz.next(q));
  assert.equal(q.correct, 206);
  assert.deepEqual(q.options, []);
});

test('core pool', () => {
  assert.equal(Quiz.buildPool(bones, 'core').length, bones.filter((b) => b.core).length);
  assert.equal(Quiz.buildPool(bones, 'all').length, 206);
});
