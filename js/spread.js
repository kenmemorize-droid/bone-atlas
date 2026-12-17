// js/spread.js
// "Spread out": zoom into a crowded group of small bones (the wrist, the ankle, the ear bones,
// the bones inside the nose), pull them apart so each one stands on its own, fade everything
// else, and put a short name tag beside each one. Only the bones of the open group can be
// tapped while it is spread out.
import * as THREE from 'three';

const MS = 550;
const ease = (k) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);

export function initSpread(app) {
  const { $, viewer, byId, manifest, state } = app;
  const groups = new Map(manifest.groups.map((g) => [g.id, g]));
  const groupIdOf = new Map();
  for (const g of manifest.groups) for (const id of g.bones) groupIdOf.set(id, g.id);
  const tagsEl = $('#tags');

  let group = null;          // the group that is spread out, or still closing
  let amount = 0;            // 0: in place. 1: fully spread
  let anim = null;           // { from, to, t0, done }
  let labels = false;
  let tagEls = [];
  const homes = new Map();   // scene object -> where it sits normally

  // Bone boxes are measured once, with the bones in place, so these never drift.
  const centreOf = (id) => byId.get(id).box.getCenter(new THREE.Vector3());
  const radiusOf = (id) => byId.get(id).box.getSize(new THREE.Vector3()).length() / 2;
  function centreOfGroup(g) {
    g.centre ??= g.bones.reduce((c, id) => c.add(centreOf(id)), new THREE.Vector3()).divideScalar(g.bones.length);
    return g.centre;
  }
  // How far a bone moves when fully spread: away from the middle of its group, plus any nudge.
  const offsetOf = (g, id) => {
    const off = centreOf(id).sub(centreOfGroup(g)).multiplyScalar(g.factor);
    const n = g.nudge?.[id];
    return n ? off.add(new THREE.Vector3(...n)) : off;
  };

  function place(g, a) {
    for (const id of g.bones) {
      for (const obj of byId.get(id).objects) {
        if (!homes.has(obj)) homes.set(obj, obj.position.clone());
        // The offset is in world space; the object's position is in its parent's space.
        const toParent = new THREE.Matrix3().setFromMatrix4(obj.parent.matrixWorld).invert();
        obj.position.copy(homes.get(obj)).add(offsetOf(g, id).multiplyScalar(a).applyMatrix3(toParent));
        obj.updateMatrixWorld(true);
      }
    }
  }

  // The view of a group once it is spread out.
  function viewOf(g) {
    const box = new THREE.Box3();
    for (const id of g.bones) {
      if (byId.get(id).visible) box.union(byId.get(id).box.clone().translate(offsetOf(g, id)));
    }
    if (box.isEmpty()) return null;
    return {
      center: box.getCenter(new THREE.Vector3()),
      radius: box.getSize(new THREE.Vector3()).length() / 2 * 1.08,
      dir: g.dir,
    };
  }

  function clearTags() {
    for (const el of tagEls) el.remove();
    tagEls = [];
  }

  function makeTags() {
    clearTags();
    if (!labels || !group) return;
    // A pair's two bones share a tag text; only bones on screen get one.
    tagEls = group.bones.filter((id) => group.tags[id] && byId.get(id).visible).map((id) => {
      const el = document.createElement('span');
      el.textContent = group.tags[id];
      el.dataset.id = id;
      tagsEl.appendChild(el);
      el.size = [el.offsetWidth, el.offsetHeight];
      return el;
    });
  }

  // Each tag sits on the outer edge of its bone, away from the middle of the group. Tags that
  // would overlap are pushed apart up and down.
  function drawTags() {
    if (!tagEls.length) return;
    const rect = viewer.renderer.domElement.getBoundingClientRect();
    const lit = new Set(state.highlight);
    if (state.selected) lit.add(state.selected);
    const spots = [];
    for (const el of tagEls) {
      const id = el.dataset.id;
      const off = offsetOf(group, id);
      const out = off.lengthSq() > 1e-12 ? off.clone().normalize() : new THREE.Vector3(0, -1, 0);
      const p = centreOf(id).addScaledVector(off, amount).addScaledVector(out, radiusOf(id) * 0.55).project(viewer.camera);
      el.hidden = !(p.z < 1 && Math.abs(p.x) <= 1.05 && Math.abs(p.y) <= 1.05);
      el.classList.toggle('lit', lit.has(id));
      if (!el.hidden) {
        spots.push({ el, x: rect.left + ((p.x + 1) / 2) * rect.width, y: rect.top + ((1 - p.y) / 2) * rect.height, w: el.size[0], h: el.size[1] });
      }
    }
    for (let pass = 0; pass < 6; pass++) {
      let moved = false;
      for (let i = 0; i < spots.length; i++) {
        for (let j = i + 1; j < spots.length; j++) {
          const a = spots[i];
          const b = spots[j];
          const overlapX = (a.w + b.w) / 2 + 4 - Math.abs(a.x - b.x);
          const overlapY = (a.h + b.h) / 2 + 2 - Math.abs(a.y - b.y);
          if (overlapX <= 0 || overlapY <= 0) continue;
          const push = overlapY / 2 + 0.5;
          const up = a.y < b.y || (a.y === b.y && i < j);
          a.y += up ? -push : push;
          b.y += up ? push : -push;
          moved = true;
        }
      }
      if (!moved) break;
    }
    for (const s of spots) s.el.style.transform = `translate(${s.x}px, ${s.y}px) translate(-50%, -50%)`;
  }

  viewer.onFrame(() => {
    if (anim && group) {
      const k = Math.min((performance.now() - anim.t0) / MS, 1);
      amount = anim.from + (anim.to - anim.from) * ease(k);
      place(group, amount);
      if (k === 1) { const { done } = anim; anim = null; done?.(); }
    }
    drawTags();
  });

  // Put a group back in place at once.
  function reset() {
    if (group) place(group, 0);
    amount = 0;
    anim = null;
    group = null;
    clearTags();
  }

  const api = {
    // The group a bone belongs to, or null.
    groupOf(boneId) { return groups.get(groupIdOf.get(boneId)) ?? null; },
    get open() { return state.spread ? group : null; },

    // Spread a group out. withLabels: show name tags. fly: move the camera to see it.
    show(groupId, { withLabels = true, fly = true } = {}) {
      const g = groups.get(groupId);
      if (!g) return;
      if (group && group !== g) reset();
      group = g;
      labels = withLabels;
      state.spread = new Set(g.bones);
      app.refresh();
      makeTags();
      if (amount < 1) anim = { from: amount, to: 1, t0: performance.now() };
      const view = viewOf(g);
      if (fly && view) { app.updateInsets(); viewer.flyToSphere(view.center, view.radius, view.dir, 700); }
    },

    // Put the bones back. instant: no animation (when leaving the screen).
    hide({ instant = false } = {}) {
      if (!group) return;
      state.spread = null;
      app.refresh();
      clearTags();
      if (instant || amount === 0) return reset();
      anim = { from: amount, to: 0, t0: performance.now(), done: reset };
    },

    setLabels(value) {
      labels = value;
      if (state.spread) makeTags();
    },

    // Fly back to the spread-out view (the lesson's "Turn back").
    look(ms = 500) {
      const view = group && state.spread ? viewOf(group) : null;
      if (view) viewer.flyToSphere(view.center, view.radius, view.dir, ms);
      return Boolean(view);
    },
  };
  return api;
}
