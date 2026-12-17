// js/main.js
// Boots the viewer and the data, owns the shared state, and switches between the three screens:
//   login   name and password, when accounts are set up    (account.js)
//   home    streak, today's lesson and the 60-day map   (home.js)
//   lesson  one body area in 3D with a card of text      (lesson.js)
//   play    the whole skeleton: Explore and Quiz         (play.js)
import { createViewer } from './viewer.js';
import { loadManifest, indexBones, applyVisibility, paint } from './bones.js';
import * as Progress from './progress.js';
import * as icons from './icons.js';
import config from './firebase-config.js';
import { initAccount } from './account.js';
import { initHome } from './home.js';
import { initLesson } from './lesson.js';
import { initPlay } from './play.js';
import { initSpread } from './spread.js';
import { initBook } from './book.js';

const $ = (sel) => document.querySelector(sel);
const card = $('#namecard');

const state = {
  screen: 'home',
  mode: 'explore', side: 'both', region: 'all',     // free play
  xray: false, peel: false, peeled: new Set(),
  only: null,                // Set of bone ids a lesson keeps visible, or null for all
  selected: null,            // one bone picked in Explore
  highlight: new Set(),      // bones lit up by a lesson or a quiz
  spread: null,              // Set of bone ids spread out (spread.js), or null
  quiz: null,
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
  $('#loading').textContent = 'The skeleton could not load. Check the internet connection and open the page again.';
  throw err;
}

const { bones, byId, missing, unmapped } = indexBones(manifest, root);
if (missing.length) console.warn('Manifest entries with no matching mesh:', missing);
if (unmapped.length) console.warn('Meshes with no manifest entry:', unmapped);
const items = manifest.items;
const itemById = new Map(items.map((it) => [it.id, it]));
const areaById = new Map(manifest.areas.map((a) => [a.id, a]));

// Progress is kept in this browser, and in the learner's account when they are logged in.
// If storage is blocked the app still works for the day.
let storage = null;
try { storage = window.localStorage; } catch { /* blocked */ }
const memory = { getItem: () => null, setItem: () => {}, removeItem: () => {} };

// Keep the 3D picture centred in the space the bars and cards leave free. On a wide screen the
// lesson card sits at the right-hand side; on a narrow one cards sit along the bottom.
function updateInsets(snap = false) {
  const lesson = state.screen === 'lesson';
  const bar = lesson ? $('#lessonbar') : $('#toolbar');
  const top = bar.hidden ? 0 : bar.getBoundingClientRect().bottom;
  const narrow = window.innerWidth <= 700;
  const side = lesson && window.innerWidth >= 900;
  const cover = lesson ? $('#lessoncard') : narrow && !$('#panel').hidden ? $('#panel') : null;
  const rect = cover && !cover.hidden ? cover.getBoundingClientRect() : null;
  viewer.setInsets({
    top: Math.round(top),
    bottom: Math.round(rect && !side ? window.innerHeight - rect.top : side ? 16 : narrow ? 96 : 76),
    right: Math.round(rect && side ? window.innerWidth - rect.left : 0),
  }, snap);
}
const insetWatcher = new ResizeObserver(() => updateInsets());
for (const el of [$('#toolbar'), $('#lessonbar'), $('#lessoncard'), $('#panel'), document.body]) insetWatcher.observe(el);

// All appearance comes from state through this one function.
function refresh() {
  applyVisibility(bones, state);
  const lit = new Set(state.highlight);
  if (state.selected) lit.add(state.selected);
  const deep = [...lit].some((id) => byId.get(id)?.deep);
  paint(bones, { xray: state.xray || deep || Boolean(state.spread), highlight: lit, keep: state.spread ?? undefined });
}

// The name card: everyday name on top, the real name (and side) below.
function showName(kid, sub) {
  card.hidden = !kid;
  card.innerHTML = kid ? `<b>${kid}</b>${sub ? `<span>${sub}</span>` : ''}` : '';
}
const realName = (x) => (x.kid.toLowerCase() === x.name.toLowerCase() ? '' : x.name);

const app = {
  $, icons, viewer, manifest, bones, byId, items, itemById, areaById, state,
  progress: null,            // set below, once we know who is logged in
  notice: null,              // what happened to the streak since the last visit
  today: () => Progress.dayNumber(),
  save() { app.account.changed(); },    // keeps the copy in this browser and sends it to the account
  refresh, showName, realName, updateInsets,
  // The bones a tap can reach: only the spread-out group while one is open.
  pickable() { return state.spread ? bones.filter((b) => state.spread.has(b.id)) : bones; },
  show(screen) {
    app.spread?.hide({ instant: true });
    state.screen = screen;
    $('#home').hidden = screen !== 'home';
    $('#login').hidden = screen !== 'login';
    $('#book').hidden = screen !== 'book';
    $('#lessonbar').hidden = $('#lessoncard').hidden = screen !== 'lesson';
    $('#toolbar').hidden = screen !== 'play';
    $('#credit').hidden = screen !== 'play';
    if (screen !== 'play') $('#panel').hidden = true;
    showName(null);
    viewer.setPaused(screen === 'home' || screen === 'login' || screen === 'book');
    updateInsets(true);
  },
};
app.account = initAccount(app, { storage: storage ?? memory, config });
const start = app.account.initial();
app.progress = start.progress;
app.notice = Progress.rollover(app.progress, app.today());
if (app.notice.frozen || app.notice.lost) app.save();

app.spread = initSpread(app);
app.home = initHome(app);
app.book = initBook(app);
app.lesson = initLesson(app);
app.play = initPlay(app);

// --- tapping ----------------------------------------------------------
// A tap is a pointerdown and pointerup within 6 px; anything more is an orbit drag.
const dom = viewer.renderer.domElement;
let down = null;
dom.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY }; });
dom.addEventListener('pointerup', (e) => {
  if (!down) return;
  const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
  down = null;
  if (moved >= 6) return;
  if (state.screen === 'lesson') app.lesson.onTap(e);
  else if (state.screen === 'play') app.play.onTap(e);
});

$('#quit').innerHTML = icons.home;
$('#go-home').innerHTML = icons.home;
viewer.setHome(root);
if (start.needsLogin) app.account.showLogin();
else app.home.open();
$('#loading').remove();

// Handle for the test scripts in tools/; the app itself never reads it.
window.boneAtlas = app;
