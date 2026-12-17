// js/lesson.js
// One session: a few steps, each either "meet a new bone" or a question. The 3D view shows only
// the body area the bone is in, never the whole skeleton.
//
// Kinds of session and what they save:
//   daily     today's roadmap lesson: recap, two new bones, a check. Saves everything.
//   practice  the daily goal once all 60 days are done. Saves answers and the streak.
//   tricky    the bones answered wrongly. Saves answers.
//   replay    a finished day again. Saves answers.
//   preview   any day, for grown-ups. Saves nothing.
import { pick, pickAround } from './bones.js';
import * as Progress from './progress.js';
import { esc } from './account.js';

const shuffle = (a) => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const lower = (s) => (/^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);

export function initLesson(app) {
  const { $, icons, viewer, byId, items, itemById, areaById, manifest, state } = app;
  const cardEl = $('#lessoncard');
  const dots = $('#dots');
  let s = null;               // the running session

  // --- what the 3D view shows ----------------------------------------
  // Centre and "fit radius" of a set of bones: half its height or half its widest horizontal
  // span, whichever is larger. Tighter than the box's bounding sphere for tall, thin areas.
  function sphereOf(ids) {
    let box = null;
    for (const id of ids) box = box ? box.union(byId.get(id).box) : byId.get(id).box.clone();
    const size = box.max.clone().sub(box.min);
    return {
      center: box.min.clone().add(box.max).multiplyScalar(0.5),
      radius: Math.max(size.y, Math.hypot(size.x, size.z)) / 2,
    };
  }
  const shownBones = (item) => {
    const show = areaById.get(item.area).show;
    return item.bones.filter((id) => show.includes(id));
  };

  // Where the camera goes for a bone. focus = true: move in on the bone. false: the whole area.
  // A bone that is hard to see from the area's usual side has its own direction (item.dir).
  function viewFor(item, focus) {
    const area = areaById.get(item.area);
    const dir = item.dir ?? area.dir;
    const whole = sphereOf(area.frame);
    if (focus) {
      const bone = sphereOf(shownBones(item));
      // A big bone is shown with its whole area; a small one gets a closer look.
      if (bone.radius * 2.2 < whole.radius * 0.9) {
        return { center: bone.center, radius: Math.max(bone.radius * 2.2, whole.radius * 0.4), dir };
      }
    }
    return { center: whole.center, radius: whole.radius * 1.12, dir };
  }

  // focus = true: light the bone up and move in on it. false: show the whole area, nothing lit.
  function setView(item, focus) {
    const area = areaById.get(item.area);
    state.only = new Set(area.show);
    state.peeled.clear();
    state.side = 'both';
    state.selected = null;
    state.highlight = new Set(focus ? shownBones(item) : []);
    app.refresh();
    app.updateInsets();
    s.view = viewFor(item, focus);
    viewer.flyToSphere(s.view.center, s.view.radius, s.view.dir, 800);
  }

  // --- memory stories -------------------------------------------------
  // The learner's own story for a bone: written while meeting it, shown again after a question.
  function storyBox(it) {
    const note = Progress.noteOf(app.progress, it.id);
    const sci = app.realName(it) ? lower(it.name) : lower(it.kid);
    return `
      <details class="story-box"${note ? ' open' : ''}>
        <summary>${note ? 'My memory story' : 'Add a memory story'}</summary>
        <textarea id="lesson-note" rows="2" maxlength="${Progress.NOTE_MAX}" placeholder="A story or trick that helps you remember the ${esc(sci)}">${esc(note)}</textarea>
      </details>`;
  }
  function wireStory(it) {
    const area = $('#lesson-note');
    if (!area) return;
    let timer = null;
    const store = () => { clearTimeout(timer); timer = null; if (Progress.setNote(app.progress, it.id, area.value)) app.save(); };
    area.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(store, 700); });
    area.addEventListener('blur', () => { if (timer) store(); });
    area.closest('details').addEventListener('toggle', () => app.updateInsets());
  }

  // --- spread out ---------------------------------------------------
  // The crowded group (wrist, ankle, ear, inside the nose) a lesson bone belongs to, if any.
  const spreadBtn = $('#lesson-spread');
  function groupFor(item) {
    const id = shownBones(item).find((b) => app.spread.groupOf(b));
    return id ? app.spread.groupOf(id) : null;
  }
  const labelsNow = (step) => step.type === 'learn' || step.done;
  function drawSpreadButton() {
    const on = Boolean(app.spread.open);
    spreadBtn.textContent = on ? 'Put together' : 'Spread out';
    spreadBtn.setAttribute('aria-pressed', String(on));
  }
  // After a step has set up its view: keep the group spread out if it already was.
  function keepSpread(step, item) {
    const g = groupFor(item);
    if (g && app.spread.open === g) app.spread.show(g.id, { withLabels: labelsNow(step) });
    drawSpreadButton();
  }
  spreadBtn.onclick = () => {
    if (!s) return;
    const step = s.steps[s.i];
    const g = groupFor(itemById.get(step.id));
    if (!g) return;
    if (app.spread.open) {
      app.spread.hide();
      if (s.view) viewer.flyToSphere(s.view.center, s.view.radius, s.view.dir, 600);
    } else {
      app.spread.show(g.id, { withLabels: labelsNow(step) });
    }
    drawSpreadButton();
  };

  function reveal(item) {
    state.highlight = new Set(shownBones(item));
    app.refresh();
  }

  // --- the card -------------------------------------------------------
  const realLine = (it) => (app.realName(it) ? `<p class="real">Scientists call it the <b>${lower(it.name)}</b>.</p>` : '');
  const tagFor = (step, it) => {
    const area = areaById.get(it.area).label;
    if (step.type === 'learn') return `New bone · ${area}`;
    return `${step.retry ? 'One more try' : step.recap ? 'Recap' : 'Quick check'} · ${area}`;
  };

  function drawDots() {
    dots.innerHTML = s.steps.map((_, i) => `<i class="${i < s.i ? 'done' : i === s.i ? 'now' : ''}"></i>`).join('');
  }

  function showStep() {
    const step = s.steps[s.i];
    const it = itemById.get(step.id);
    drawDots();
    const g = groupFor(it);
    spreadBtn.hidden = !g;
    if (app.spread.open && app.spread.open !== g) app.spread.hide({ instant: true });
    if (step.type === 'learn') return showLearn(step, it);
    step.tries = 0;
    step.done = false;
    if (step.q === 'find') return showFind(step, it);
    showName(step, it);
  }

  function showLearn(step, it) {
    if (s.save === 'all') { Progress.learn(app.progress, it.id, app.today()); app.save(); }
    cardEl.innerHTML = `
      <p class="tag">${tagFor(step, it)}</p>
      <h2>${it.kid}</h2>
      ${realLine(it)}
      <p>${it.where}</p>
      <p class="fact"><b>Fun fact</b>${it.fact}</p>
      ${it.bones.length > 1 ? '<p class="meta">You have two of these: one on each side of your body.</p>' : ''}
      ${groupFor(it) && !app.spread.open ? `<p class="meta">Tip: tap <b>Spread out</b> at the top to pull the ${groupFor(it).label.toLowerCase()} apart and see each one.</p>` : ''}
      ${s.save === 'none' ? '' : storyBox(it)}
      <button class="primary" id="next">Got it!</button>`;
    wireStory(it);
    $('#next').onclick = next;
    setView(it, true);
    keepSpread(step, it);
  }

  function showFind(step, it) {
    cardEl.innerHTML = `
      <p class="tag">${tagFor(step, it)}</p>
      <h2>Tap the <em>${lower(it.kid)}</em></h2>
      ${app.realName(it) ? `<p class="real">${it.name}</p>` : ''}
      <p id="fb" class="feedback"></p>
      <p id="more" hidden></p>
      <button class="primary" id="next" hidden>Next</button>`;
    $('#next').onclick = next;
    setView(it, false);
    keepSpread(step, it);
  }

  function showName(step, it) {
    // Two other bones from the same area, known ones first.
    const known = (x) => Progress.isLearned(app.progress, x.id) || s.fresh.includes(x.id);
    const others = shuffle(items.filter((x) => x.area === it.area && x.id !== it.id));
    const wrong = [...others.filter(known), ...others.filter((x) => !known(x))].slice(0, 2);
    const options = shuffle([it, ...wrong]);
    cardEl.innerHTML = `
      <p class="tag">${tagFor(step, it)}</p>
      <h2>Which bone is glowing?</h2>
      <div class="options">${options.map((o) =>
        `<button data-id="${o.id}">${o.kid}${app.realName(o) ? `<small>${o.name}</small>` : ''}</button>`).join('')}</div>
      <p id="fb" class="feedback"></p>
      <p id="more" hidden></p>
      <button class="primary" id="next" hidden>Next</button>`;
    cardEl.querySelectorAll('.options button').forEach((btn) => {
      btn.onclick = () => {
        if (step.done) return;
        const ok = btn.dataset.id === it.id;
        cardEl.querySelectorAll('.options button').forEach((b) => {
          b.disabled = true;
          b.classList.toggle('right', b.dataset.id === it.id);
          b.classList.toggle('wrong', b === btn && !ok);
          b.hidden = b.dataset.id !== it.id && b !== btn;
        });
        settle(step, it, ok);
      };
    });
    $('#next').onclick = next;
    setView(it, true);
    keepSpread(step, it);
  }

  // The answer to a question is final: record it, show the bone, offer Next.
  function settle(step, it, ok) {
    step.done = true;
    if (s.save !== 'none') Progress.answer(app.progress, it.id, ok, app.today());
    if (s.save !== 'none') app.save();
    s.asked += step.retry ? 0 : 1;
    if (ok) {
      s.stars += 1;
      if (!step.retry) s.right += 1;
    } else if (!step.retry) {
      s.steps.push({ type: 'ask', id: it.id, q: 'name', recap: step.recap, retry: true });   // ask once more at the end
      drawDots();
    }
    reveal(it);
    if (app.spread.open) app.spread.setLabels(true);     // the answer is out: name tags back on
    const fb = $('#fb');
    fb.className = `feedback ${ok ? 'good' : 'bad'}`;
    fb.innerHTML = ok
      ? `${icons.check} Yes! That is the ${lower(it.kid)}.`
      : `This one is the ${lower(it.kid)}${app.realName(it) ? ` (${lower(it.name)})` : ''}.`;
    const more = $('#more');
    more.hidden = false;
    more.className = ok ? 'fact' : '';
    more.innerHTML = ok ? `<b>Fun fact</b>${it.fact}` : it.where;
    const story = Progress.noteOf(app.progress, it.id);
    if (story) more.insertAdjacentHTML('afterend', `<p class="fact story"><b>Your memory story</b>${esc(story)}</p>`);
    const btn = $('#next');
    btn.hidden = false;
    btn.textContent = s.i === s.steps.length - 1 ? 'Finish' : 'Next';
    btn.scrollIntoView({ block: 'nearest' });
    app.updateInsets();
  }

  function onTap(e) {
    if (!s) return;
    const step = s.steps[s.i];
    if (step?.type !== 'ask' || step.q !== 'find' || step.done) return;
    const hit = pick(e, viewer, app.pickable())[0];
    if (!hit) return;                                   // a tap on empty space is not an answer
    const it = itemById.get(step.id);
    // Forgive a near miss: a finger is wider than a small bone.
    const ok = byId.get(hit).item === it.id || [...pickAround(e, viewer, app.pickable())].some((id) => byId.get(id).item === it.id);
    if (ok) return settle(step, it, step.tries === 0);
    step.tries += 1;
    if (step.tries >= 2) return settle(step, it, false);
    const tapped = itemById.get(byId.get(hit).item);
    const fb = $('#fb');
    fb.className = 'feedback bad';
    fb.textContent = `Not quite. That is the ${lower(tapped.kid)}. Try once more!`;
    const more = $('#more');
    more.hidden = false;
    more.className = 'hint';
    more.textContent = `Hint: ${it.where}`;
    app.updateInsets();
  }

  function next() {
    s.i += 1;
    if (s.i < s.steps.length) return showStep();
    finish();
  }

  // --- the end --------------------------------------------------------
  function confetti() {
    const box = document.createElement('div');
    box.className = 'confetti';
    const colours = ['var(--go)', 'var(--flame)', 'var(--ice)', 'var(--good)', 'var(--glow)'];
    box.innerHTML = Array.from({ length: 36 }, (_, i) =>
      `<i style="left:${Math.random() * 100}%;background:${colours[i % colours.length]};animation-delay:${Math.random() * 0.6}s"></i>`).join('');
    document.body.appendChild(box);
    setTimeout(() => box.remove(), 3400);
  }

  function finish() {
    const p = app.progress;
    const today = app.today();
    let result = { counted: false, earnedFreeze: false };
    if (s.kind === 'daily') result = Progress.completeDay(p, today, { lesson: true });
    if (s.kind === 'practice') result = Progress.completeDay(p, today);
    if (s.save !== 'none') app.save();
    app.notice = null;
    drawDots();

    const total = manifest.lessons.length;
    const title = s.kind === 'daily' ? `Day ${s.day + 1} done!`
      : s.kind === 'preview' ? `End of the Day ${s.day + 1} preview` : 'Practice done!';
    const names = Progress.learnedIds(p).length;
    const known = Progress.learnedIds(p).reduce((n, id) => n + itemById.get(id).bones.length, 0);
    const rewards = [];
    if (result.counted) rewards.push(`<span class="reward flame">${icons.flame}${p.streak} ${p.streak === 1 ? 'day' : 'days'} in a row</span>`);
    if (s.stars && s.save !== 'none') rewards.push(`<span class="reward star">${icons.star}+${s.stars} ${s.stars === 1 ? 'star' : 'stars'}</span>`);
    if (result.earnedFreeze) rewards.push(`<span class="reward ice">${icons.snow}You earned a streak freeze!</span>`);
    const last = s.kind === 'daily' && p.lessonsDone >= total;
    cardEl.innerHTML = `
      <p class="tag">${s.asked ? `${s.right} of ${s.asked} right first time` : 'Well done'}</p>
      <h2>${last ? 'You finished the whole map!' : title}</h2>
      ${rewards.length ? `<div class="rewards">${rewards.join('')}</div>` : ''}
      ${s.kind === 'daily' ? `<p>You now know ${names} bone names. That is ${known} of your 206 bones.</p>` : ''}
      ${s.kind === 'daily' && !last ? '<p class="meta">Come back tomorrow for two new bones.</p>' : ''}
      ${s.kind === 'preview' ? '<p class="meta">This was a preview. Nothing was saved.</p>' : ''}
      <button class="primary" id="next">Back to my map</button>`;
    $('#next').onclick = close;
    app.spread.hide({ instant: true });
    spreadBtn.hidden = true;
    // Leave the session's last body area on show, with today's new bones lit.
    const lastItem = itemById.get(s.steps[s.steps.length - 1].id);
    const area = areaById.get(lastItem.area);
    state.highlight = new Set(s.fresh.flatMap((id) => itemById.get(id).bones).filter((id) => area.show.includes(id)));
    app.refresh();
    app.updateInsets();
    const whole = viewFor(lastItem, false);
    viewer.flyToSphere(whole.center, whole.radius, whole.dir, 800);
    if (s.kind === 'daily' || s.kind === 'practice') confetti();
  }

  function close() {
    s = null;
    app.home.open();
  }

  // --- starting -------------------------------------------------------
  function begin(kind, { day = null, recap = [], fresh = [], save }) {
    const steps = Progress.buildSteps({ recap, fresh, deep: (id) => itemById.get(id).deep || itemById.get(id).hard });
    if (!steps.length) return;
    s = { kind, day, save, steps, fresh, i: 0, right: 0, asked: 0, stars: 0, view: null };
    state.xray = false;
    state.peel = false;
    app.show('lesson');
    showStep();
  }

  $('#quit').onclick = close;
  $('#lesson-view').onclick = () => {
    if (app.spread.look()) return;
    if (s?.view) viewer.flyToSphere(s.view.center, s.view.radius, s.view.dir, 500);
  };

  return {
    onTap, viewFor,
    get session() { return s; },
    startDaily() {
      const p = app.progress;
      const day = p.lessonsDone;
      if (!Progress.lessonAvailable(p, app.today(), manifest.lessons.length)) return;
      const fresh = manifest.lessons[day];
      begin('daily', { day, fresh, recap: Progress.pickRecap(p, app.today(), fresh), save: 'all' });
    },
    startPractice() {
      begin('practice', { recap: Progress.pickRecap(app.progress, app.today(), [], 5), save: 'answers' });
    },
    startTricky() {
      begin('tricky', { recap: shuffle(Progress.trickyIds(app.progress)).slice(0, 8), save: 'answers' });
    },
    startReplay(day) {
      begin('replay', { day, fresh: manifest.lessons[day], save: 'answers' });
    },
    startPreview(day) {
      begin('preview', { day, fresh: manifest.lessons[day], save: 'none' });
    },
  };
}
