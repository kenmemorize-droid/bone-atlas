// js/book.js
// "My bone book": every bone name in one list, in the order of the 60-day map. Each row has a
// picture of the bone on its own, its scientific name, its everyday name, and the learner's own
// memory story, which is saved with their progress (and so to their account).
//
// "Test myself" hides the names and stories: look at the shape, say the scientific name, then
// tap to check.
import * as THREE from 'three';
import * as Progress from './progress.js';
import { esc } from './account.js';

const PICTURE = 180;          // pixels, square

export function initBook(app) {
  const { $, icons, manifest, itemById, byId, areaById } = app;
  const el = $('#book');
  const dayOf = new Map();
  manifest.lessons.forEach((ids, day) => ids.forEach((id) => dayOf.set(id, day)));
  let filter = 'learned';
  let query = '';
  let testing = false;
  const revealed = new Set();

  // --- pictures ---------------------------------------------------------
  // Each bone is drawn once, on its own, by a small second renderer, and kept as an image.
  const pictures = new Map();
  let painter = null;
  const stage = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, 1, 0.0001, 10);
  const surface = new THREE.MeshStandardMaterial({ color: 0xe8dfca, roughness: 0.6 });
  stage.add(new THREE.HemisphereLight(0xffffff, 0x334455, 1.2));
  const keyLight = new THREE.DirectionalLight(0xffffff, 1.7);
  stage.add(keyLight);

  // The bones a lesson shows for this name (the left one of a pair).
  const shownBones = (item) => {
    const show = areaById.get(item.area).show;
    return item.bones.filter((id) => show.includes(id));
  };

  function picture(item) {
    if (pictures.has(item.id)) return pictures.get(item.id);
    if (!painter) {
      painter = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
      painter.setPixelRatio(1);
      painter.setSize(PICTURE, PICTURE);
    }
    const group = new THREE.Group();
    const box = new THREE.Box3();
    for (const id of shownBones(item)) {
      const b = byId.get(id);
      box.union(b.box);
      for (const m of b.meshes3d) {
        const copy = new THREE.Mesh(m.geometry, surface);
        copy.matrixAutoUpdate = false;
        copy.matrix.copy(m.matrixWorld);
        group.add(copy);
      }
    }
    stage.add(group);
    const centre = box.getCenter(new THREE.Vector3());
    const radius = box.getSize(new THREE.Vector3()).length() / 2;
    const from = new THREE.Vector3(...(item.dir ?? areaById.get(item.area).dir)).normalize();
    camera.position.copy(centre).addScaledVector(from, radius / Math.sin(THREE.MathUtils.degToRad(14)));
    camera.near = radius / 50;
    camera.far = radius * 20;
    camera.lookAt(centre);
    camera.updateProjectionMatrix();
    keyLight.position.copy(camera.position).add(new THREE.Vector3(radius, radius * 2, 0));
    painter.render(stage, camera);
    stage.remove(group);
    const url = painter.domElement.toDataURL('image/png');
    pictures.set(item.id, url);
    return url;
  }

  // Draw pictures as their rows come into view, a couple per frame so scrolling stays smooth.
  const queue = [];
  let drawing = false;
  function drawSome() {
    for (let n = 0; n < 2 && queue.length; n++) {
      const img = queue.shift();
      if (img.isConnected && !img.src) img.src = picture(itemById.get(img.dataset.id));
    }
    if (queue.length) requestAnimationFrame(drawSome);
    else drawing = false;
  }
  const watcher = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      watcher.unobserve(e.target);
      queue.push(e.target);
    }
    if (queue.length && !drawing) { drawing = true; requestAnimationFrame(drawSome); }
  }, { root: el, rootMargin: '300px 0px' });

  // --- the list ---------------------------------------------------------
  const statusOf = (id) => {
    const p = app.progress;
    if (!Progress.isLearned(p, id)) return { key: 'coming', text: `Day ${dayOf.get(id) + 1}` };
    if (p.items[id].tricky > 0) return { key: 'tricky', text: 'Tricky' };
    return { key: 'learned', text: 'Learned' };
  };
  const matches = (item) => {
    if (filter === 'learned' && !Progress.isLearned(app.progress, item.id)) return false;
    if (filter === 'tricky' && statusOf(item.id).key !== 'tricky') return false;
    if (!query) return true;
    const text = `${item.name} ${item.kid} ${Progress.noteOf(app.progress, item.id)}`.toLowerCase();
    return text.includes(query);
  };

  function row(item) {
    const status = statusOf(item.id);
    const note = Progress.noteOf(app.progress, item.id);
    const hide = testing && !revealed.has(item.id);
    const sci = app.realName(item) ? item.name : item.kid;
    return `
      <article class="bone-row${hide ? ' hide' : ''}" data-id="${item.id}">
        <button class="pic" data-see="${item.id}" aria-label="See the ${esc(item.kid.toLowerCase())} in 3D"><img data-id="${item.id}" alt=""></button>
        <div class="names">
          <button class="small reveal" data-reveal="${item.id}">Show the name</button>
          <h3>${esc(sci)}</h3>
          ${app.realName(item) ? `<p class="kid">${esc(item.kid)}</p>` : ''}
          <p class="meta">${esc(item.where)}</p>
          <p class="chips"><span class="chip ${status.key}">${status.text}</span>${item.bones.length > 1 ? '<span class="chip">One on each side</span>' : ''}</p>
        </div>
        <label class="story">
          <span>My memory story</span>
          <textarea data-note="${item.id}" rows="3" maxlength="${Progress.NOTE_MAX}" placeholder="A story or trick that helps you remember the ${esc(sci)}">${esc(note)}</textarea>
          <span class="saved meta" data-saved="${item.id}"></span>
        </label>
      </article>`;
  }

  function drawList() {
    const list = el.querySelector('#book-list');
    const sections = manifest.chapters.map((c, i) => {
      const chapterItems = [];
      for (let d = c.from; d <= c.to; d++) for (const id of manifest.lessons[d]) chapterItems.push(itemById.get(id));
      const shown = chapterItems.filter(matches);
      if (!shown.length) return '';
      return `<section class="book-chapter"><h2>Chapter ${i + 1}: ${c.label}</h2>${shown.map(row).join('')}</section>`;
    }).join('');
    list.innerHTML = sections || `<p class="card">${filter === 'learned' && !Progress.learnedIds(app.progress).length
      ? 'Bones you learn in your daily lessons appear here. Choose "All bone names" to see every one.'
      : 'No bone matches. Try another name, or choose "All bone names".'}</p>`;
    list.querySelectorAll('img[data-id]').forEach((img) => {
      if (pictures.has(img.dataset.id)) img.src = pictures.get(img.dataset.id);
      else watcher.observe(img);
    });
  }

  function counts() {
    const p = app.progress;
    return { learned: Progress.learnedIds(p).length, tricky: Progress.trickyIds(p).length };
  }

  function render() {
    const n = counts();
    el.innerHTML = `
      <div class="wrap book">
        <header class="top">
          <button class="round" id="book-home" aria-label="Back to my map">${icons.home}</button>
          <h1>My bone book</h1>
        </header>
        <p>Every bone in the order of your 60-day map, with its scientific name first. Write a memory story for the ones you mix up${app.account.session ? '. Your stories are saved to your account.' : '. Your stories are saved on this device.'}</p>
        <div class="book-tools">
          <input id="book-search" type="search" placeholder="Search a name or a story" value="${esc(query)}" aria-label="Search">
          <select id="book-filter" aria-label="Which bones">
            <option value="learned" ${filter === 'learned' ? 'selected' : ''}>Bones I have learned (${n.learned})</option>
            <option value="tricky" ${filter === 'tricky' ? 'selected' : ''}>Tricky bones (${n.tricky})</option>
            <option value="all" ${filter === 'all' ? 'selected' : ''}>All bone names (${manifest.items.length})</option>
          </select>
          <label class="check"><input type="checkbox" id="book-test" ${testing ? 'checked' : ''}> Test myself: hide the names</label>
        </div>
        <div id="book-list"></div>
      </div>`;
    el.querySelector('#book-home').onclick = () => app.home.open();
    el.querySelector('#book-search').oninput = (e) => { query = e.target.value.trim().toLowerCase(); drawList(); };
    el.querySelector('#book-filter').onchange = (e) => { filter = e.target.value; drawList(); };
    el.querySelector('#book-test').onchange = (e) => {
      testing = e.target.checked;
      revealed.clear();
      el.querySelectorAll('.bone-row').forEach((r) => r.classList.toggle('hide', testing));
    };
    drawList();
  }

  // --- saving stories -------------------------------------------------
  const timers = new Map();
  function saveNote(area) {
    const id = area.dataset.note;
    clearTimeout(timers.get(id));
    timers.delete(id);
    if (!Progress.setNote(app.progress, id, area.value)) return;
    app.save();
    const tag = el.querySelector(`[data-saved="${id}"]`);
    if (tag) tag.textContent = app.account.session ? 'Saved to your account' : 'Saved';
  }
  el.addEventListener('input', (e) => {
    const area = e.target.closest('textarea[data-note]');
    if (!area) return;
    const tag = el.querySelector(`[data-saved="${area.dataset.note}"]`);
    if (tag) tag.textContent = '';
    clearTimeout(timers.get(area.dataset.note));
    timers.set(area.dataset.note, setTimeout(() => saveNote(area), 700));
  });
  el.addEventListener('focusout', (e) => {
    const area = e.target.closest('textarea[data-note]');
    if (area && timers.has(area.dataset.note)) saveNote(area);
  });

  el.addEventListener('click', (e) => {
    const reveal = e.target.closest('[data-reveal]');
    if (reveal) {
      revealed.add(reveal.dataset.reveal);
      reveal.closest('.bone-row').classList.remove('hide');
      return;
    }
    const see = e.target.closest('[data-see]');
    if (see) {
      const item = itemById.get(see.dataset.see);
      app.play.showBone(shownBones(item)[0], { back: () => app.book.open() });
    }
  });

  return {
    open() {
      // Save any story still being typed before the page is drawn again.
      el.querySelectorAll('textarea[data-note]').forEach((a) => { if (timers.has(a.dataset.note)) saveNote(a); });
      app.state.only = null;
      app.state.highlight = new Set();
      app.state.selected = null;
      app.show('book');
      const scroll = el.scrollTop;
      render();
      el.scrollTop = scroll;
    },
  };
}
