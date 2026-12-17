// js/home.js
// The home screen: streak, freezes and stars, today's lesson, the week, and the 60-day map.
import * as Progress from './progress.js';
import { esc } from './account.js';

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

export function initHome(app) {
  const { $, icons, manifest, itemById } = app;
  const el = $('#home');
  const total = manifest.lessons.length;
  let picked = null;          // day shown in the detail strip under the map
  let resetArmed = false;

  const names = (day) => manifest.lessons[day].map((id) => itemById.get(id));
  const bonesKnown = (p) => Progress.learnedIds(p).reduce((n, id) => n + (itemById.get(id)?.bones.length ?? 0), 0);

  function todayCard(p, today) {
    const day = p.lessonsDone;
    const list = (d) => `<ul>${names(d).map((it) =>
      `<li>${it.kid}${app.realName(it) ? ` <small>${it.name}</small>` : ''}</li>`).join('')}</ul>`;
    if (Progress.lessonAvailable(p, today, total)) {
      const recap = Math.min(Progress.RECAP_COUNT, Progress.learnedIds(p).length);
      return `
        <p class="tag">Today · Day ${day + 1} of ${total}</p>
        <h2>${day === 0 ? 'Meet your first two bones!' : 'Two new bones today'}</h2>
        ${list(day)}
        ${recap ? `<p class="meta">Then a quick recap of ${plural(recap, 'bone')} you already know.</p>` : ''}
        <button class="primary" id="start">Start</button>`;
    }
    if (!Progress.allLessonsDone(p, total)) {
      return `
        <p class="tag">Day ${day} is done</p>
        <h2>Great work today!</h2>
        <p>Come back tomorrow for Day ${day + 1}:</p>
        ${list(day)}`;
    }
    if (!Progress.doneToday(p, today)) {
      return `
        <p class="tag">All ${total} days done</p>
        <h2>You know all 206 bones!</h2>
        <p>Keep your streak going with today's practice: 5 bones.</p>
        <button class="primary" id="start">Practise</button>`;
    }
    return `
      <p class="tag">All ${total} days done</p>
      <h2>Practice done for today!</h2>
      <p>You know all 206 bones. Come back tomorrow to keep your streak.</p>`;
  }

  function notice() {
    const n = app.notice;
    if (n?.frozen) {
      return `<p class="notice ice">${icons.snow} ${n.frozen === 1 ? 'A streak freeze' : `${n.frozen} streak freezes`} kept your streak safe while you were away.</p>`;
    }
    if (n?.lost) return `<p class="notice">Your ${n.lost}-day streak ended. Start a new one today!</p>`;
    return '';
  }

  // Who is logged in, and whether their progress has reached their account.
  const SYNC = {
    saved: 'Saved to your account',
    saving: 'Saving…',
    offline: 'Not saved online yet. It will be sent when the internet is back.',
    setup: 'Could not save online. Ask your teacher.',
  };
  function who() {
    const a = app.account;
    if (a.session) {
      return `<p class="who">Hi, ${esc(a.session.name)}! <span id="sync" class="meta${a.status === 'saved' || a.status === 'saving' ? '' : ' warn'}">${SYNC[a.status]}</span></p>`;
    }
    if (a.guest) return '<p class="notice">You are not logged in, so your progress stays on this device.<button class="small" id="to-login">Log in</button></p>';
    return '';
  }

  function accountPanel() {
    const a = app.account;
    if (!a.enabled) return '<p>Progress is saved in this browser on this device only. It is not sent anywhere, and it is lost if the browser\'s site data is cleared.</p>';
    if (!a.session) return '<p>Nobody is logged in. Progress made now stays in this browser on this device only.</p>';
    return `
      <p>Logged in as <b>${esc(a.session.name)}</b>. Progress is saved to this account and follows it to any device.</p>
      <div class="row"><button class="small" id="logout">Log out</button></div>
      <form class="account" id="password-form">
        <b>Change password</b>
        <label>Current password <input id="pw-current" type="password" autocomplete="current-password" required></label>
        <label>New password (6 or more letters or numbers) <input id="pw-new" type="password" autocomplete="new-password" minlength="6" required></label>
        <div class="row"><button class="small" id="pw-go">Change password</button></div>
        <p id="pw-message" class="feedback" role="status"></p>
      </form>`;
  }

  function weekStrip(p, today) {
    return `<div class="week">${Progress.week(p, today).map(({ day, state }) => {
      const letter = WEEKDAYS[(((day + 4) % 7) + 7) % 7];     // day 0 was a Thursday
      const mark = state === 'done' ? icons.flame : state === 'frozen' ? icons.snow : '';
      return `<div class="${state}"><span>${mark}</span>${letter}</div>`;
    }).join('')}</div>`;
  }

  function roadmap(p, today) {
    const open = Progress.lessonAvailable(p, today, total) ? p.lessonsDone : -1;
    return manifest.chapters.map((c, i) => {
      const days = [];
      for (let d = c.from; d <= c.to; d++) {
        const cls = d < p.lessonsDone ? 'done' : d === open ? 'now' : 'locked';
        days.push(`<button class="day ${cls}${d === picked ? ' picked' : ''}" data-day="${d}" aria-label="Day ${d + 1}">${cls === 'done' ? icons.check : d + 1}</button>`);
      }
      return `<section class="chapter"><h3>Chapter ${i + 1}: ${c.label}<small>Days ${c.from + 1} to ${c.to + 1}</small></h3><div class="days">${days.join('')}</div></section>`;
    }).join('');
  }

  function dayDetail(p, today) {
    if (picked == null) return '<span class="meta">Tap a day to see its bones.</span>';
    const text = `<span><b>Day ${picked + 1}:</b> ${names(picked).map((it) => it.kid).join(' and ')}</span>`;
    if (picked < p.lessonsDone) return `${text}<button class="small" id="replay">Practise again</button>`;
    if (picked === p.lessonsDone && Progress.lessonAvailable(p, today, total)) return `${text}<button class="small" id="start2">Start</button>`;
    const wait = picked - p.lessonsDone + (Progress.lessonAvailable(p, today, total) ? 0 : 1);
    return `${text}<span class="meta">${icons.lock} Opens ${wait <= 1 ? 'tomorrow' : `in ${wait} days`}</span>`;
  }

  function render() {
    const p = app.progress;
    const today = app.today();
    const known = bonesKnown(p);
    const tricky = Progress.trickyIds(p).length;
    el.innerHTML = `
      <div class="wrap">
        <header class="top">
          <h1>Bone Atlas</h1>
          <div class="stats">
            <span class="pill flame" title="Days in a row">${icons.flame}<b id="stat-streak">${p.streak}</b></span>
            <span class="pill ice" title="Streak freezes: each one saves your streak for one missed day">${icons.snow}<b id="stat-freezes">${p.freezes}</b></span>
            <span class="pill star" title="Stars: one for every right answer">${icons.star}<b id="stat-stars">${p.stars}</b></span>
          </div>
        </header>
        ${who()}
        ${notice()}
        <section id="today" class="card">${todayCard(p, today)}</section>
        ${weekStrip(p, today)}
        <div class="known">
          <span>You know ${known} of your 206 bones</span>
          <div class="bar"><i style="width:${(known / 206) * 100}%"></i></div>
        </div>
        <div class="more">
          <button id="tricky" ${tricky ? '' : 'disabled'}>${tricky ? `Practise ${plural(tricky, 'tricky bone')}` : 'No tricky bones'}</button>
          <button id="explore">Explore the skeleton</button>
          <button id="freequiz">Free quiz</button>
          <button id="open-book">My bone book</button>
        </div>
        <h2>Your 60-day map</h2>
        <div id="daydetail">${dayDetail(p, today)}</div>
        ${roadmap(p, today)}
        <details id="grownups">
          <summary>For grown-ups</summary>
          <div class="body">
            <p>One short lesson unlocks each day: two new bones, plus a recap of up to three older ones. A missed day uses a streak freeze. A child earns a freeze every ${Progress.FREEZE_EVERY} days in a row and can hold ${Progress.MAX_FREEZES}.</p>
            ${accountPanel()}
            <div class="row">
              <label>Preview day <input id="preview-day" type="number" min="1" max="${total}" value="${Math.min(p.lessonsDone + 1, total)}"></label>
              <button class="small" id="preview">Open preview</button>
            </div>
            <p>A preview does not change the child's progress.</p>
            <div class="row"><button class="small" id="wipe">${resetArmed ? 'Tap again to erase all progress' : 'Reset progress'}</button></div>
          </div>
        </details>
        <p class="home-credit">3D model: Z-Anatomy (CC BY-SA 4.0), based on BodyParts3D, Database Center for Life Science.</p>
      </div>`;
    wire(p, today);
  }

  function wire(p, today) {
    const on = (id, fn) => { const b = el.querySelector(id); if (b) b.onclick = fn; };
    const startToday = () => (Progress.allLessonsDone(p, total) ? app.lesson.startPractice() : app.lesson.startDaily());
    on('#start', startToday);
    on('#start2', startToday);
    on('#replay', () => app.lesson.startReplay(picked));
    on('#tricky', () => app.lesson.startTricky());
    on('#to-login', () => app.account.showLogin());
    on('#logout', () => app.account.logout());
    const form = el.querySelector('#password-form');
    if (form) {
      form.onsubmit = async (e) => {
        e.preventDefault();
        const message = el.querySelector('#pw-message');
        const button = el.querySelector('#pw-go');
        button.disabled = true;
        const problem = await app.account.changePassword(el.querySelector('#pw-current').value, el.querySelector('#pw-new').value);
        button.disabled = false;
        message.className = `feedback ${problem ? 'bad' : 'good'}`;
        message.textContent = problem || 'Password changed. Other devices will ask you to log in again.';
        if (!problem) form.reset();
      };
    }
    on('#explore', () => app.play.open('explore'));
    on('#freequiz', () => app.play.open('test'));
    on('#open-book', () => app.book.open());
    on('#preview', () => {
      const n = Math.round(Number(el.querySelector('#preview-day').value));
      if (n >= 1 && n <= total) app.lesson.startPreview(n - 1);
    });
    on('#wipe', () => {
      if (!resetArmed) { resetArmed = true; return keepOpen(render); }
      resetArmed = false;
      app.progress = Progress.fresh();
      app.notice = null;
      app.save();
      picked = null;
      render();
    });
    el.querySelectorAll('.day').forEach((b) => {
      b.onclick = () => {
        picked = Number(b.dataset.day);
        el.querySelectorAll('.day').forEach((x) => x.classList.toggle('picked', x === b));
        el.querySelector('#daydetail').innerHTML = dayDetail(p, today);
        wire(p, today);
      };
    });
  }

  // Re-render without closing the grown-ups section or losing the scroll position.
  function keepOpen(fn) {
    const scroll = el.scrollTop;
    fn();
    el.querySelector('#grownups').open = true;
    el.scrollTop = scroll;
  }

  return {
    open() {
      resetArmed = false;
      // The day may have changed while the page stayed open.
      const r = Progress.rollover(app.progress, app.today());
      if (r.frozen || r.lost) { app.notice = r; app.save(); }
      app.state.only = null;
      app.state.highlight = new Set();
      app.state.selected = null;
      app.show('home');
      render();
      el.scrollTop = 0;
      // Someone may have played on another device: fetch the account's copy and redraw.
      app.account.pull().then((fresh) => { if (fresh && app.state.screen === 'home') render(); });
    },
    render,
    syncStatus() {
      const line = el.querySelector('#sync');
      if (!line) return;
      const s = app.account.status;
      line.textContent = SYNC[s];
      line.classList.toggle('warn', s !== 'saved' && s !== 'saving');
    },
  };
}
