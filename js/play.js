// js/play.js
// Free play on the whole skeleton: Explore (tap any bone) and Quiz (Find it / Name it).
// The quiz asks about bone names, so a left and right pair is one question.
import { pick, regionBox } from './bones.js';
import * as Progress from './progress.js';
import * as Quiz from './quiz.js';

const lower = (s) => (/^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);

export function initPlay(app) {
  const { $, viewer, manifest, bones, byId, items, itemById, state } = app;
  const panel = $('#panel');
  const regionLabel = (id) => manifest.regions.find((r) => r.id === id)?.label ?? id;

  $('#region').innerHTML = '<option value="all">Whole body</option>' +
    manifest.regions.map((r) => `<option value="${r.id}">${r.label}</option>`).join('');

  // --- selecting ------------------------------------------------------
  // One bone, as tapped in Explore.
  // --- spread out ---------------------------------------------------
  // In Explore: tap a wrist, ankle, ear or nose bone, then Spread out pulls its group apart.
  const spreadBtn = $('#spread');
  function drawSpreadButton() {
    const on = Boolean(app.spread.open);
    const can = state.mode === 'explore' && (on || Boolean(state.selected && app.spread.groupOf(state.selected)));
    spreadBtn.disabled = !can;
    spreadBtn.textContent = on ? 'Put together' : 'Spread out';
    spreadBtn.setAttribute('aria-pressed', String(on));
  }
  function closeSpread() {
    app.spread.hide({ instant: true });
    drawSpreadButton();
  }
  spreadBtn.onclick = () => {
    if (app.spread.open) {
      app.spread.hide();
      const b = byId.get(state.selected);
      if (b) { app.updateInsets(); viewer.flyTo(b.box); }
    } else {
      const g = state.selected && app.spread.groupOf(state.selected);
      if (g) { ensureVisible(g.bones); app.refresh(); app.spread.show(g.id, { withLabels: true }); }
    }
    drawSpreadButton();
  };

  function select(id, { fly = false } = {}) {
    if (state.spread && id && !state.spread.has(id)) app.spread.hide({ instant: true });
    state.selected = id;
    state.highlight = new Set();
    const b = byId.get(id);
    if (b) app.showName(b.kid, [app.realName(b), b.side === 'midline' ? '' : `${b.side} side`].filter(Boolean).join(' · '));
    else app.showName(null);
    app.refresh();
    drawSpreadButton();
    if (b && fly) { app.updateInsets(); viewer.flyTo(b.box); }
  }

  // A bone name: both bones of a pair light up.
  function selectItem(it, { fly = false, name = true } = {}) {
    state.selected = null;
    state.highlight = new Set(it ? it.bones : []);
    if (it && name) app.showName(it.kid, app.realName(it));
    else app.showName(null);
    app.refresh();
    if (!it || !fly) return;
    app.updateInsets();
    // A pair that sits close together is framed as one; otherwise fly to the left one.
    const both = it.bones.map((id) => byId.get(id).box).reduce((a, b) => a.clone().union(b));
    const one = byId.get(it.bones[0]).box;
    viewer.flyTo(both.min.distanceTo(both.max) < 0.5 ? both : one);
  }

  // Make sure a bone is reachable before selecting or quizzing it.
  function ensureVisible(ids) {
    for (const id of ids) state.peeled.delete(id);
    const hidden = ids.some((id) => { const b = byId.get(id); return b.side !== 'midline' && b.side !== state.side; });
    if (state.side !== 'both' && hidden) {
      state.side = 'both';
      $('#side').value = 'both';
    }
  }

  // --- tapping --------------------------------------------------------
  let last = { x: -99, y: -99, ids: [], i: 0 };
  const sameList = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);

  function onTap(e) {
    const ids = pick(e, viewer, app.pickable());  // nearest first
    if (!ids.length) {
      if (state.mode === 'explore') select(null);  // the quiz keeps its current bone
      return;
    }
    let i = 0;
    if (state.xray) {                              // repeated taps at one spot walk deeper
      const near = Math.hypot(e.clientX - last.x, e.clientY - last.y) < 8;
      i = near && sameList(ids, last.ids) ? (last.i + 1) % ids.length : 0;
      last = { x: e.clientX, y: e.clientY, ids, i };
    }
    const id = ids[i];
    if (state.peel) {
      state.peeled.add(id);
      if (state.selected === id) return select(null);
      return app.refresh();                        // keep what the quiz is showing
    }
    if (state.mode === 'test') return testTap(id);
    select(id);
  }

  // --- toolbar --------------------------------------------------------
  // The home button goes back to where free play was opened from (the map, or the bone book).
  let back = null;
  $('#go-home').onclick = () => (back ?? app.home.open)();

  $('#side').addEventListener('change', (e) => {
    state.side = e.target.value;
    app.refresh();
  });

  $('#region').addEventListener('change', (e) => {
    state.region = e.target.value;
    closeSpread();
    app.updateInsets();
    if (state.region === 'all') viewer.resetView();
    else viewer.flyTo(regionBox(bones, state.region));
  });

  $('#reset').addEventListener('click', () => {
    state.region = 'all';
    $('#region').value = 'all';
    closeSpread();
    if (state.mode === 'explore') select(null);
    app.updateInsets();
    viewer.resetView();
  });

  for (const id of ['xray', 'peel']) {
    $('#' + id).addEventListener('click', (e) => {
      state[id] = !state[id];
      e.currentTarget.setAttribute('aria-pressed', String(state[id]));
      app.refresh();
    });
  }

  $('#restore').addEventListener('click', () => {
    state.peeled.clear();
    app.refresh();
  });

  // Find a bone: by everyday name or real name, with the side for pairs.
  const sideOf = (b) => (b.side === 'midline' ? '' : ` (${b.side})`);
  const labels = new Map();
  for (const b of bones) {
    labels.set(`${b.kid}${sideOf(b)}`.toLowerCase(), b);
    labels.set(`${b.name}${sideOf(b)}`.toLowerCase(), b);
  }
  $('#bone-names').innerHTML = [...new Set(bones.flatMap((b) => [`${b.kid}${sideOf(b)}`, `${b.name}${sideOf(b)}`]))]
    .map((l) => `<option value="${l}">`).join('');

  function findBone(text) {
    const key = text.trim().toLowerCase();
    if (!key) return null;
    if (labels.has(key)) return labels.get(key);
    // Typed without picking from the list: accept the text when it narrows to one bone.
    const hits = new Set([...labels].filter(([l]) => l.includes(key)).map(([, b]) => b));
    return hits.size === 1 ? [...hits][0] : null;
  }

  $('#find').addEventListener('change', (e) => {
    const b = findBone(e.target.value);
    if (!b) return;
    e.target.value = '';
    e.target.blur();
    ensureVisible([b.id]);
    select(b.id, { fly: true });
  });

  // --- modes ----------------------------------------------------------
  document.querySelectorAll('#modes button').forEach((btn) =>
    btn.addEventListener('click', () => setMode(btn.dataset.mode)));

  function setMode(mode) {
    app.spread.hide({ instant: true });
    state.mode = mode;
    state.quiz = null;
    document.querySelectorAll('#modes button').forEach((b) =>
      b.classList.toggle('active', b.dataset.mode === mode));
    select(null);
    panel.hidden = mode === 'explore';
    $('#find').disabled = mode === 'test';
    if (mode === 'test') renderTest();
    app.updateInsets();
  }

  // --- Quiz -----------------------------------------------------------
  const fmt = (ms) => {
    const sec = Math.floor(ms / 1000);
    return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
  };

  function renderTest() {
    const q = state.quiz;
    if (!q) return renderSetup();
    if (q.i >= q.queue.length) return renderResults(q);
    renderQuestion(q);
  }

  function renderSetup() {
    const p = app.progress;
    const learned = items.filter((it) => Progress.isLearned(p, it.id));
    const core = Quiz.buildPool(items, 'core');
    panel.innerHTML = `
      <h2>Quiz</h2>
      <label>Game
        <select id="s-type"><option value="find">Find it: tap the bone</option><option value="name">Name it: pick the name</option></select>
      </label>
      <label>Bones
        <select id="s-set">
          ${learned.length >= 4 ? `<option value="learned">Bones I have learned (${learned.length})</option>` : ''}
          <option value="core">Main bones (${core.length})</option>
          <option value="all">All bone names (${items.length})</option>
        </select>
      </label>
      <label><input type="checkbox" id="s-hints" checked> Show hints</label>
      <label><input type="checkbox" id="s-notes" checked> Show fun facts</label>
      <button class="primary" id="quiz-start">Start</button>`;
    $('#quiz-start').onclick = () => {
      const set = $('#s-set').value;
      beginQuiz(Quiz.createQuiz({
        type: $('#s-type').value,
        pool: set === 'learned' ? learned : Quiz.buildPool(items, set),
        hints: $('#s-hints').checked,
        notes: $('#s-notes').checked,
        all: items,
      }));
    };
  }

  function beginQuiz(q) {
    if (!q) return;
    state.quiz = q;
    state.peeled.clear();
    prepareQuestion();
  }

  function prepareQuestion() {
    const q = state.quiz;
    const it = Quiz.current(q);
    ensureVisible(it.bones);
    if (q.type === 'name') selectItem(it, { fly: true, name: false });   // show it, hide its name
    else selectItem(null);
    renderTest();
  }

  function renderQuestion(q) {
    const it = Quiz.current(q);
    let hint = q.type === 'find' ? it.where : `It is in this part of the body: ${regionLabel(it.region).toLowerCase()}.`;
    if (q.type === 'find' && it.deep) hint += ' It hides inside other bones. Use X-ray or Peel to reach it.';
    panel.innerHTML = `
      <p class="meta" id="stats"></p>
      <h2>${q.type === 'find' ? `Find the ${lower(it.kid)}` : 'Which bone is glowing?'}</h2>
      ${q.type === 'find' && app.realName(it) ? `<p class="meta">${it.name}</p>` : ''}
      ${q.hints ? `<p class="hint">Hint: ${hint}</p>` : ''}
      <div class="options">${q.options.map((o) =>
        `<button data-id="${o.id}">${o.kid}${app.realName(o) ? `<small>${o.name}</small>` : ''}</button>`).join('')}</div>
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
    const it = res.target;
    Progress.answer(app.progress, it.id, res.ok, app.today());
    app.save();
    ensureVisible(it.bones);                       // it may have been peeled while searching
    selectItem(it, { fly: !res.ok });              // reveal; on a miss, fly to it
    const fb = $('#feedback');
    const guess = itemById.get(guessId);
    fb.textContent = res.ok
      ? 'Yes!'
      : `${q.type === 'find' && guess ? `That was the ${lower(guess.kid)}. ` : ''}This one is the ${lower(it.kid)}.`;
    if (q.notes && it.fact) fb.textContent += ' ' + it.fact;
    // Keep only the right answer and, on a miss, the one that was picked.
    panel.querySelectorAll('.options button').forEach((btn) => {
      btn.disabled = true;
      const right = btn.dataset.id === it.id;
      btn.classList.toggle('right', right);
      btn.classList.toggle('wrong', !right && btn.dataset.id === guessId);
      btn.hidden = !right && btn.dataset.id !== guessId;
    });
    const cont = $('#continue');
    cont.textContent = q.i === q.queue.length - 1 ? 'See my score' : 'Next';
    cont.hidden = false;
    cont.scrollIntoView({ block: 'nearest' });
    updateStats();
  }

  function testTap(boneId) {                          // Find it: the tap is the answer
    const q = state.quiz;
    if (q?.type === 'find' && !q.answered && q.i < q.queue.length) grade(byId.get(boneId).item);
  }

  function advance() {
    if (Quiz.next(state.quiz)) prepareQuestion();
    else { selectItem(null); renderTest(); }
  }

  function renderResults(q) {
    panel.innerHTML = `
      <h2>Your score</h2>
      <ul>
        <li>Right: ${q.correct} of ${q.correct + q.missed.length} (${Quiz.accuracy(q)}%)</li>
        <li>Most in a row: ${q.bestStreak}</li>
        <li>Time: ${fmt(Quiz.elapsedMs(q))}</li>
      </ul>
      <div class="row">
        <button id="again">Go again</button>
        <button id="misses" ${q.missed.length ? '' : 'disabled'}>Practise the misses</button>
      </div>
      <button class="link" id="settings">Change the game</button>`;
    $('#again').onclick = () => beginQuiz(Quiz.restart(q));
    $('#misses').onclick = () => beginQuiz(Quiz.retryMisses(q));
    $('#settings').onclick = () => { state.quiz = null; renderTest(); };
  }

  function updateStats() {
    const q = state.quiz;
    const el = $('#stats');
    if (!q || !el || state.screen !== 'play') return;
    el.textContent = `${fmt(Quiz.elapsedMs(q))} · question ${q.i + 1} of ${q.queue.length} · ` +
      `right ${q.correct} · missed ${q.missed.length} · in a row ${q.streak}`;
  }
  setInterval(updateStats, 250);

  return {
    onTap,
    open(mode, { back: returnTo = null } = {}) {
      back = returnTo;
      state.only = null;
      state.highlight = new Set();
      state.peeled.clear();
      app.show('play');
      setMode(mode);
      app.refresh();
      viewer.resetView(0);
    },
    // Explore with one bone picked and the camera on it (from the bone book).
    showBone(id, { back: returnTo = null } = {}) {
      this.open('explore', { back: returnTo });
      ensureVisible([id]);
      select(id);
      // Close enough to see its shape, far enough to see the bones around it.
      const box = byId.get(id).box;
      const radius = box.getSize(box.min.clone()).length() / 2;
      app.updateInsets();
      viewer.flyToSphere(box.getCenter(box.min.clone()), Math.max(radius * 3.5, 0.04));
    },
  };
}
