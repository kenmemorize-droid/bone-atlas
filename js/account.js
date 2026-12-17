// js/account.js
// Logging in, and keeping a learner's progress the same on every device.
//
// The app always works from a copy of the progress in this browser, so it stays fast and keeps
// working without internet. When someone is logged in, that copy is sent to their account after
// every change, and fetched again whenever the home screen opens.
//
// What is kept in this browser:
//   bone-atlas-progress-v1          progress made on this device without logging in
//   bone-atlas-progress-v1:<uid>    the copy of an account's progress
//   bone-atlas-sync-v1:<uid>        { rev, dirty } for that copy
//   bone-atlas-session-v1           who is logged in
//   bone-atlas-guest                "1" once someone chose to play without logging in
import * as Progress from './progress.js';
import { createCloud, CloudError } from './cloud.js';

const SESSION_KEY = 'bone-atlas-session-v1';
const GUEST_KEY = 'bone-atlas-guest';
const metaKey = (uid) => `bone-atlas-sync-v1:${uid}`;
const cacheKey = (uid) => `${Progress.KEY}:${uid}`;

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const MESSAGES = {
  'wrong-login': 'That name or email and password do not match. Check the spelling and try again.',
  'too-many': 'Too many tries. Wait a few minutes, then try again.',
  disabled: 'This account has been switched off. Ask your teacher.',
  offline: 'There is no internet right now. Check the connection and try again.',
  'weak-password': 'The new password needs at least 6 letters or numbers.',
  'signed-out': 'Please log in again.',
  setup: 'Logging in is not set up properly yet. Ask your teacher.',
  denied: 'Logging in is not set up properly yet. Ask your teacher.',
};
const messageFor = (err) => MESSAGES[err instanceof CloudError ? err.code : ''] ?? 'Something went wrong. Try again.';

export function initAccount(app, { storage, config }) {
  const { $ } = app;
  const el = $('#login');
  const enabled = Boolean(config.apiKey && config.databaseURL);
  const cloud = enabled ? createCloud(config) : null;

  const read = (key) => { try { return JSON.parse(storage.getItem(key)); } catch { return null; } };
  const write = (key, value) => { try { storage.setItem(key, JSON.stringify(value)); } catch { /* full or blocked */ } };
  const remove = (key) => { try { storage.removeItem(key); } catch { /* blocked */ } };

  let session = enabled ? read(SESSION_KEY) : null;
  if (session && !(session.uid && session.refreshToken)) session = null;
  let status = 'saved';        // saved | saving | offline | setup
  let pushTimer = null;
  let pushing = null;
  let lastPull = 0;

  const meta = () => read(metaKey(session.uid)) ?? { rev: null, dirty: false };
  const setMeta = (m) => write(metaKey(session.uid), m);
  const progressKey = () => (session ? cacheKey(session.uid) : Progress.KEY);

  function setStatus(next) {
    status = next;
    app.home?.syncStatus();
  }

  function fault(err) {
    if (!(err instanceof CloudError)) { console.warn(err); return setStatus('offline'); }
    if (err.code === 'signed-out' || err.code === 'disabled') return kick(messageFor(err));
    if (err.code === 'setup' || err.code === 'denied') {
      console.warn('Bone Atlas accounts:', err.message, '- check js/firebase-config.js and the database rules (README, "Accounts").');
      return setStatus('setup');
    }
    setStatus('offline');
  }

  // The saved session stopped working: back to the login screen, keeping the local copy.
  function kick(message) {
    session = null;
    remove(SESSION_KEY);
    showLogin(message);
  }

  // --- sending and fetching ------------------------------------------
  async function push() {
    if (!session) return;
    clearTimeout(pushTimer);
    if (pushing) { await pushing; if (!session || !meta().dirty) return; }
    const who = session;
    setStatus('saving');
    pushing = (async () => {
      try {
        const sent = JSON.stringify(app.progress);
        const { rev } = await cloud.save(who, app.progress);
        write(SESSION_KEY, who);                                  // tokens may have been renewed
        if (session !== who) return;
        // Changes made while the request was on its way still need sending.
        const changed = JSON.stringify(app.progress) !== sent;
        setMeta({ rev, dirty: changed });
        if (changed) schedule(); else setStatus('saved');
      } catch (err) {
        if (session === who) fault(err);
      }
    })();
    await pushing;
    pushing = null;
  }

  function schedule() {
    clearTimeout(pushTimer);
    pushTimer = setTimeout(push, 1200);
  }

  function adopt(progress) {
    app.progress = progress;
    Progress.save(storage, progress, progressKey());
    const r = Progress.rollover(app.progress, app.today());
    app.notice = r.frozen || r.lost ? r : null;
    if (r.frozen || r.lost) changed();
  }

  // Fetch the account's progress. If this device has changes that were never sent and the
  // account changed elsewhere too, the one that is further along is kept.
  async function pull({ force = false } = {}) {
    if (!session || (!force && Date.now() - lastPull < 20000)) return false;
    lastPull = Date.now();
    const who = session;
    try {
      const remote = await cloud.load(who);
      write(SESSION_KEY, who);
      if (session !== who) return false;
      const m = meta();
      const theirs = remote && Progress.parse(remote.json);
      if (!theirs) { await push(); return false; }               // nothing stored yet
      if (remote.rev === m.rev) {
        if (m.dirty) await push(); else setStatus('saved');
        return false;
      }
      if (m.dirty && Progress.compare(app.progress, theirs) >= 0) {
        // Keep this device's copy, with any stories written on the other device.
        if (Progress.mergeNotes(app.progress, theirs)) Progress.save(storage, app.progress, progressKey());
        await push();
        return false;
      }
      const keptStories = m.dirty && Progress.mergeNotes(theirs, app.progress);
      setMeta({ rev: remote.rev, dirty: false });
      adopt(theirs);                                            // may mark it dirty again (a streak rollover)
      if (keptStories) changed();                               // stories written here still need sending
      else setStatus('saved');
      return true;
    } catch (err) {
      if (session === who) fault(err);
      return false;
    }
  }

  // Call after every change to the progress.
  function changed() {
    Progress.save(storage, app.progress, progressKey());
    if (!session) return;
    setMeta({ ...meta(), dirty: true });
    setStatus('saving');
    schedule();
  }

  // --- the login screen -----------------------------------------------
  function showLogin(message = '') {
    app.show('login');
    el.innerHTML = `
      <form class="wrap login" id="login-form" autocomplete="on">
        <h1>Bone Atlas</h1>
        <p>Log in to keep your streak and your bones on every phone, tablet and computer.</p>
        <label>Your name or email<input id="login-name" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" required></label>
        <label>Password<input id="login-password" name="password" type="password" autocomplete="current-password" required></label>
        <p id="login-error" class="feedback bad" role="alert">${esc(message)}</p>
        <button class="primary" id="login-go">Log in</button>
        <button type="button" class="link" id="login-skip">Play without logging in</button>
        <p class="meta">Without logging in, your progress stays on this device only.</p>
      </form>`;
    $('#login-form').onsubmit = (e) => { e.preventDefault(); submit(); };
    $('#login-skip').onclick = () => {
      write(GUEST_KEY, '1');
      app.progress = Progress.load(storage);
      app.notice = Progress.rollover(app.progress, app.today());
      app.home.open();
    };
  }

  async function submit() {
    const button = $('#login-go');
    const error = $('#login-error');
    button.disabled = true;
    button.textContent = 'Logging in…';
    error.textContent = '';
    try {
      const who = await cloud.signIn($('#login-name').value, $('#login-password').value);
      const remote = await cloud.load(who);
      session = who;
      write(SESSION_KEY, session);
      remove(GUEST_KEY);
      lastPull = Date.now();

      // What the account holds: the stored copy, unless this device has an unsent copy of the
      // same account that is further along.
      const theirs = remote && Progress.parse(remote.json);
      const m = meta();
      const cached = m.dirty ? Progress.load(storage, cacheKey(session.uid)) : null;
      let mine = theirs ?? cached ?? Progress.fresh();
      let dirty = !theirs;
      if (theirs && cached && Progress.compare(cached, theirs) > 0) { mine = cached; dirty = true; }
      // Memory stories from both copies are kept, the later one where both have one.
      if (theirs && cached && Progress.mergeNotes(mine, mine === cached ? theirs : cached)) dirty = true;
      setMeta({ rev: remote?.rev ?? null, dirty });

      // Progress made on this device before anyone logged in: ask whose it is.
      const device = Progress.load(storage);
      if (Progress.hasProgress(device) && Progress.compare(device, mine) > 0) return askWhose(device, mine);
      enter(mine);
    } catch (err) {
      if (err instanceof CloudError && (err.code === 'setup' || err.code === 'denied')) console.warn('Bone Atlas accounts:', err.message);
      else if (!(err instanceof CloudError)) console.warn(err);
      error.textContent = messageFor(err);
      button.disabled = false;
      button.textContent = 'Log in';
    }
  }

  function askWhose(device, mine) {
    const names = Object.keys(device.items).length;
    el.innerHTML = `
      <div class="wrap login">
        <h1>Hi, ${esc(session.name)}!</h1>
        <p>Someone has already been learning on this device:</p>
        <p class="card"><span><b>${device.lessonsDone} ${device.lessonsDone === 1 ? 'day' : 'days'} done</b>, ${names} bone names learned, a ${device.streak}-day streak.</span></p>
        <p>Was that you?</p>
        <button class="primary" id="whose-yes">Yes, that was me</button>
        <button id="whose-no">No, that was someone else</button>
        <p class="meta">"Yes" moves that progress into your account. "No" leaves it on this device and opens your account${Progress.hasProgress(mine) ? ` (${mine.lessonsDone} ${mine.lessonsDone === 1 ? 'day' : 'days'} done)` : ', which is new'}.</p>
      </div>`;
    $('#whose-yes').onclick = () => {
      remove(Progress.KEY);                         // it now lives in the account
      setMeta({ ...meta(), dirty: true });
      Progress.mergeNotes(device, mine);
      enter(device);
    };
    $('#whose-no').onclick = () => enter(mine);
  }

  function enter(progress) {
    adopt(progress);
    app.home.open();
    if (meta().dirty) push(); else setStatus('saved');
  }

  async function logout() {
    if (!session) return;
    if (meta().dirty) await push();
    // A copy that could not be sent stays on the device and is sent at the next login.
    if (!meta().dirty) { remove(cacheKey(session.uid)); remove(metaKey(session.uid)); }
    clearTimeout(pushTimer);
    session = null;
    remove(SESSION_KEY);
    showLogin();
  }

  async function changePassword(current, next) {
    try {
      await cloud.changePassword(session, current, next);
      write(SESSION_KEY, session);
      return '';
    } catch (err) {
      if (!(err instanceof CloudError)) console.warn(err);
      return err instanceof CloudError && err.code === 'wrong-login' ? 'The current password is not right.' : messageFor(err);
    }
  }

  // Back online: send what could not be sent.
  window.addEventListener('online', () => { if (session && meta().dirty) push(); });

  // Coming back to the tab: someone may have played on another device meanwhile.
  document.addEventListener('visibilitychange', async () => {
    if (document.visibilityState !== 'visible' || !session || app.state.screen !== 'home') return;
    if (await pull()) app.home.render();
  });

  return {
    enabled, changed, pull, push, logout, changePassword, showLogin,
    get session() { return session; },
    get status() { return status; },
    get guest() { return enabled && !session; },
    // The progress to start with, and whether the login screen comes first.
    initial() {
      return {
        progress: Progress.load(storage, progressKey()),
        needsLogin: enabled && !session && !read(GUEST_KEY),
      };
    },
  };
}
