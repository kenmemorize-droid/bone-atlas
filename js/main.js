// js/main.js
import { createViewer } from './viewer.js';
import { loadManifest, indexBones, applyVisibility, paint, pick, regionBox } from './bones.js';
import * as Quiz from './quiz.js';

const $ = (sel) => document.querySelector(sel);
const panel = $('#panel');
const card = $('#namecard');

const state = {
  mode: 'explore', side: 'both', region: 'all',
  xray: false, peel: false, peeled: new Set(),
  selected: null, quiz: null, lessonIndex: 0,
};

// --- setup ------------------------------------------------------------
const viewer = createViewer($('#stage'));
let manifest, root;
try {
  [manifest, root] = await Promise.all([
    loadManifest('data/bones.json'),
    viewer.loadModel('models/skeleton.glb'),
  ]);
} catch (err) {
  $('#loading').textContent = 'Could not load the skeleton. Check your connection and reload.';
  throw err;
}
// Keep the 3D picture centred in the space the toolbar, panel and name card leave free.
// On a narrow screen the panel spans the width, so it counts; otherwise a fixed strip is kept
// for the name card, so the picture does not move each time a name appears.
function updateInsets(snap = false) {
  const top = $('#toolbar').getBoundingClientRect().bottom;
  const narrow = window.innerWidth <= 700;
  const bottom = narrow && !panel.hidden ? window.innerHeight - panel.getBoundingClientRect().top : narrow ? 96 : 72;
  viewer.setInsets(Math.round(top), Math.round(bottom), snap);
}
const insetWatcher = new ResizeObserver(() => updateInsets());
for (const el of [$('#toolbar'), panel, document.body]) insetWatcher.observe(el);
updateInsets(true);

const { bones, byId, missing, unmapped } = indexBones(manifest, root);
if (missing.length) console.warn('Manifest entries with no matching mesh:', missing);
if (unmapped.length) console.warn('Meshes with no manifest entry:', unmapped);
viewer.setHome(root);
$('#loading').remove();

$('#region').innerHTML = '<option value="all">Whole skeleton</option>' +
  manifest.regions.map((r) => `<option value="${r.id}">${r.label}</option>`).join('');
const regionLabel = (id) => manifest.regions.find((r) => r.id === id)?.label ?? id;

// All appearance comes from state through this one function.
function refresh() {
  applyVisibility(bones, state);
  const sel = byId.get(state.selected);
  paint(bones, {
    xray: state.xray || Boolean(sel?.deep),
    highlight: new Set(state.selected ? [state.selected] : []),
  });
}

function select(id, { fly = false, name = true } = {}) {
  state.selected = id;
  const b = byId.get(id);
  card.hidden = !b || !name;
  card.textContent = b ? Quiz.label(b) : '';
  refresh();
  if (b && fly) { updateInsets(); viewer.flyTo(b.box); }
}

// Make sure a bone is reachable before selecting or quizzing it.
function ensureVisible(b) {
  state.peeled.delete(b.id);
  if (state.side !== 'both' && b.side !== 'midline' && b.side !== state.side) {
    state.side = 'both';
    $('#side').value = 'both';
  }
}

// --- tapping ----------------------------------------------------------
// A tap is a pointerdown and pointerup within 5 px; anything more is an orbit drag.
const dom = viewer.renderer.domElement;
let down = null;
dom.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY }; });
dom.addEventListener('pointerup', (e) => {
  if (!down) return;
  const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
  down = null;
  if (moved < 5) onTap(e);
});

let last = { x: -99, y: -99, ids: [], i: 0 };
const sameList = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);

function onTap(e) {
  const ids = pick(e, viewer, bones);          // nearest first
  if (!ids.length) {
    if (state.mode === 'explore') select(null);  // Learn and Test keep their current bone
    return;
  }
  let i = 0;
  if (state.xray) {                              // repeated taps at one spot walk deeper
    const near = Math.hypot(e.clientX - last.x, e.clientY - last.y) < 8;
    i = near && sameList(ids, last.ids) ? (last.i + 1) % ids.length : 0;
    last = { x: e.clientX, y: e.clientY, ids, i };
  }
  onBoneTap(ids[i]);
}

function onBoneTap(id) {
  if (state.peel) {
    state.peeled.add(id);
    if (state.selected === id) return select(null);
    return refresh();                            // keep the current selection (Learn, Name it)
  }
  if (state.mode === 'test') return testTap(id);
  if (state.mode === 'learn') return learnTap(id);
  select(id);
}

// --- toolbar ----------------------------------------------------------
$('#side').addEventListener('change', (e) => {
  state.side = e.target.value;
  refresh();
});

$('#region').addEventListener('change', (e) => {
  state.region = e.target.value;
  state.lessonIndex = 0;
  updateInsets();
  if (state.region === 'all') viewer.resetView();
  else viewer.flyTo(regionBox(bones, state.region));
  if (state.mode === 'learn') renderLearn();
});

$('#reset').addEventListener('click', () => {
  state.region = 'all';
  $('#region').value = 'all';
  if (state.mode === 'explore') select(null);
  updateInsets();
  viewer.resetView();
});

for (const id of ['xray', 'peel']) {
  $('#' + id).addEventListener('click', (e) => {
    state[id] = !state[id];
    e.currentTarget.setAttribute('aria-pressed', String(state[id]));
    refresh();
  });
}

$('#restore').addEventListener('click', () => {
  state.peeled.clear();
  refresh();
});

const byLabel = new Map(bones.map((b) => [Quiz.label(b).toLowerCase(), b]));
$('#bone-names').innerHTML = bones.map((b) => `<option value="${Quiz.label(b)}">`).join('');

function findBone(text) {
  const key = text.trim().toLowerCase();
  if (!key) return null;
  if (byLabel.has(key)) return byLabel.get(key);
  // Typed without picking from the list: accept the input when it narrows to one bone.
  const hits = bones.filter((b) => Quiz.label(b).toLowerCase().includes(key));
  return hits.length === 1 ? hits[0] : null;
}

$('#find').addEventListener('change', (e) => {
  const b = findBone(e.target.value);
  if (!b) return;
  e.target.value = '';
  e.target.blur();
  ensureVisible(b);
  if (state.mode === 'learn') {                  // jump the lesson to that bone
    if (state.region !== 'all' && b.region !== state.region) {
      state.region = 'all';
      $('#region').value = 'all';
    }
    state.lessonIndex = lessonBones().indexOf(b);
    return renderLearn();
  }
  select(b.id, { fly: true });
});

// --- modes ------------------------------------------------------------
document.querySelectorAll('#modes button').forEach((btn) =>
  btn.addEventListener('click', () => setMode(btn.dataset.mode)));

function setMode(mode) {
  state.mode = mode;
  state.quiz = null;
  document.querySelectorAll('#modes button').forEach((b) =>
    b.classList.toggle('active', b.dataset.mode === mode));
  select(null);
  render();
}

function render() {
  panel.hidden = state.mode === 'explore';
  $('#find').disabled = state.mode === 'test';
  if (state.mode === 'learn') renderLearn();
  if (state.mode === 'test') renderTest();
}

// --- Learn ------------------------------------------------------------
const lessonBones = () =>
  (state.region === 'all' ? bones : bones.filter((b) => b.region === state.region));

function renderLearn() {
  const list = lessonBones();
  const i = (state.lessonIndex = Math.min(Math.max(state.lessonIndex, 0), list.length - 1));
  const b = list[i];
  panel.innerHTML = `
    <p class="meta">${i + 1} / ${list.length} · ${regionLabel(b.region)}</p>
    <h2>${Quiz.label(b)}</h2>
    ${b.hint ? `<p>${b.hint}</p>` : ''}
    ${b.note ? `<p>${b.note}</p>` : ''}
    <div class="row">
      <button id="prev" ${i === 0 ? 'disabled' : ''}>Back</button>
      <button id="nextStep" ${i === list.length - 1 ? 'disabled' : ''}>Next</button>
    </div>`;
  $('#prev').onclick = () => { state.lessonIndex--; renderLearn(); };
  $('#nextStep').onclick = () => { state.lessonIndex++; renderLearn(); };
  ensureVisible(b);
  select(b.id, { fly: true });
}

// Tapping a bone in Learn jumps the lesson to it, when it is part of the current lesson.
function learnTap(id) {
  const i = lessonBones().findIndex((b) => b.id === id);
  if (i < 0) return;
  state.lessonIndex = i;
  renderLearn();
}

// --- Test -------------------------------------------------------------
const fmt = (ms) => {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

function renderTest() {
  const q = state.quiz;
  if (!q) return renderSetup();
  if (q.i >= q.queue.length) return renderResults(q);
  renderQuestion(q);
}

function renderSetup() {
  const coreCount = Quiz.buildPool(bones, 'core').length;
  panel.innerHTML = `
    <h2>Test</h2>
    <label>Question
      <select id="s-type"><option value="find">Find it</option><option value="name">Name it</option></select>
    </label>
    <label>Bones
      <select id="s-set"><option value="core">Core set (${coreCount})</option><option value="all">All (${bones.length})</option></select>
    </label>
    <label><input type="checkbox" id="s-hints" checked> Hints</label>
    <label><input type="checkbox" id="s-notes" checked> Notes</label>
    <button id="start">Start</button>`;
  $('#start').onclick = () => beginQuiz(Quiz.createQuiz({
    type: $('#s-type').value,
    pool: Quiz.buildPool(bones, $('#s-set').value),
    hints: $('#s-hints').checked,
    notes: $('#s-notes').checked,
    all: bones,
  }));
}

function beginQuiz(q) {
  if (!q) return;
  state.quiz = q;
  state.peeled.clear();
  prepareQuestion();
}

function prepareQuestion() {
  const q = state.quiz;
  const b = Quiz.current(q);
  ensureVisible(b);
  if (q.type === 'name') select(b.id, { fly: true, name: false });   // show it, hide its name
  else select(null);
  renderTest();
}

function renderQuestion(q) {
  const b = Quiz.current(q);
  let hint = q.type === 'find' ? (b.hint ?? regionLabel(b.region)) : regionLabel(b.region);
  if (q.type === 'find' && b.deep) hint += ' It is hidden inside other bones: use X-ray or Peel to reach it.';
  panel.innerHTML = `
    <p class="meta" id="stats"></p>
    <h2>${q.type === 'find' ? 'Find: ' + Quiz.label(b) : 'Name the highlighted bone'}</h2>
    ${q.hints ? `<p class="hint">Hint: ${hint}</p>` : ''}
    <div class="options">${q.options.map((o) => `<button data-id="${o.id}">${Quiz.label(o)}</button>`).join('')}</div>
    <p id="feedback"></p>
    <button id="continue" hidden>Next</button>`;
  panel.querySelectorAll('.options button').forEach((btn) =>
    btn.addEventListener('click', () => grade(btn.dataset.id)));
  $('#continue').onclick = advance;
  updateStats();
}

function grade(guessId) {
  const q = state.quiz;
  const res = Quiz.submit(q, guessId);
  if (!res) return;
  ensureVisible(res.target);                        // it may have been peeled while searching
  select(res.target.id, { fly: !res.ok });          // reveal; on a miss, fly to it
  const fb = $('#feedback');
  const guess = byId.get(guessId);
  fb.textContent = res.ok
    ? 'Correct.'
    : `Missed. ${q.type === 'find' && guess ? `You tapped ${Quiz.label(guess)}. ` : ''}It was ${Quiz.label(res.target)}.`;
  if (q.notes && res.target.note) fb.textContent += ' ' + res.target.note;
  // Keep only the right answer and, on a miss, the one that was picked.
  panel.querySelectorAll('.options button').forEach((btn) => {
    btn.disabled = true;
    const right = btn.dataset.id === res.target.id;
    btn.classList.toggle('right', right);
    btn.classList.toggle('wrong', !right && btn.dataset.id === guessId);
    btn.hidden = !right && btn.dataset.id !== guessId;
  });
  const cont = $('#continue');
  cont.textContent = q.i === q.queue.length - 1 ? 'See results' : 'Next';
  cont.hidden = false;
  cont.scrollIntoView({ block: 'nearest' });
  updateStats();
}

function testTap(id) {                                // Find it: the tap is the answer
  const q = state.quiz;
  if (q?.type === 'find' && !q.answered && q.i < q.queue.length) grade(id);
}

function advance() {
  if (Quiz.next(state.quiz)) prepareQuestion();
  else { select(null); renderTest(); }
}

function renderResults(q) {
  panel.innerHTML = `
    <h2>Results</h2>
    <ul>
      <li>Time: ${fmt(Quiz.elapsedMs(q))}</li>
      <li>Accuracy: ${Quiz.accuracy(q)}%</li>
      <li>Correct: ${q.correct} · Missed: ${q.missed.length}</li>
      <li>Best streak: ${q.bestStreak}</li>
    </ul>
    <div class="row">
      <button id="again">Go again</button>
      <button id="misses" ${q.missed.length ? '' : 'disabled'}>Practise the misses</button>
    </div>
    <p><button id="settings">Change settings</button></p>`;
  $('#again').onclick = () => beginQuiz(Quiz.restart(q));
  $('#misses').onclick = () => beginQuiz(Quiz.retryMisses(q));
  $('#settings').onclick = () => { state.quiz = null; renderTest(); };
}

function updateStats() {
  const q = state.quiz;
  const el = $('#stats');
  if (!q || !el) return;
  el.textContent = `${fmt(Quiz.elapsedMs(q))} · question ${q.i + 1}/${q.queue.length} · ` +
    `correct ${q.correct} · missed ${q.missed.length} · streak ${q.streak} · ${Quiz.accuracy(q)}%`;
}
setInterval(updateStats, 250);

// Handle for the test scripts in tools/; the app itself never reads it.
window.boneAtlas = { state, bones, byId, viewer };
