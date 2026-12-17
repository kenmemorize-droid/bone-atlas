// js/bones.js
import * as THREE from 'three';

export async function loadManifest(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Could not load ${url}`);
  return res.json();
}

// Attach scene objects, meshes and a bounding box to every manifest entry.
export function indexBones(manifest, root) {
  root.updateMatrixWorld(true);
  const byId = new Map();
  const missing = [];

  for (const b of manifest.bones) {
    b.objects = b.meshes.map((name) => root.getObjectByName(name)).filter(Boolean);
    if (b.objects.length !== b.meshes.length) missing.push(b.id);
    b.meshes3d = [];
    b.box = new THREE.Box3();
    b.visible = true;

    for (const obj of b.objects) {
      obj.traverse((m) => {
        if (!m.isMesh) return;
        m.material = m.material.clone();   // per-bone material: assumes one material per mesh
        m.userData.boneId = b.id;
        m.userData.baseColor = m.material.color.getHex();
        b.meshes3d.push(m);
      });
      b.box.expandByObject(obj);
    }
    byId.set(b.id, b);
  }

  const unmapped = [];
  root.traverse((m) => { if (m.isMesh && !m.userData.boneId) unmapped.push(m.name); });

  // A faint see-through copy of each bone, shown only while it is highlighted, so a bone that is
  // partly behind others still shows its outline. It shares the geometry and is never picked.
  for (const b of manifest.bones) {
    b.glows = b.meshes3d.map((m) => {
      const glow = new THREE.Mesh(m.geometry, glowMaterial);
      glow.visible = false;
      glow.renderOrder = 2;
      m.add(glow);
      return glow;
    });
  }
  return { bones: manifest.bones, byId, missing, unmapped };
}

const HIGHLIGHT = 0x3d9bff;
const glowMaterial = new THREE.MeshBasicMaterial({
  color: HIGHLIGHT, transparent: true, opacity: 0.22, depthTest: false, depthWrite: false,
});

// `only` is a Set of bone ids: when given, every other bone is hidden (a lesson's body area).
export function applyVisibility(bones, { side, peeled, only = null }) {
  for (const b of bones) {
    const sideOk = side === 'both' || b.side === 'midline' || b.side === side;
    b.visible = sideOk && !peeled.has(b.id) && (!only || only.has(b.id));
    for (const obj of b.objects) obj.visible = b.visible;
  }
}

// Appearance is derived from state: highlighted bones glow, others go translucent in X-ray.
// Bones in `keep` stay solid even in X-ray (the group that is spread out).
export function paint(bones, { xray, highlight, keep = new Set() }) {
  for (const b of bones) {
    const hl = highlight.has(b.id);
    const ghost = xray && !hl && !keep.has(b.id);
    for (const glow of b.glows) glow.visible = hl;
    for (const m of b.meshes3d) {
      m.material.color.setHex(hl ? HIGHLIGHT : m.userData.baseColor);
      m.material.emissive.setHex(hl ? 0x0d3a6b : 0x000000);
      m.material.transparent = ghost;
      m.material.opacity = ghost ? 0.2 : 1;
      m.material.depthWrite = !ghost;
    }
  }
}

const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();

function castAt(x, y, viewer, bones) {
  const rect = viewer.renderer.domElement.getBoundingClientRect();
  ndc.set(((x - rect.left) / rect.width) * 2 - 1, -((y - rect.top) / rect.height) * 2 + 1);
  raycaster.setFromCamera(ndc, viewer.camera);
  // Raycaster ignores `visible`, so filter hidden bones out ourselves.
  const targets = bones.filter((b) => b.visible).flatMap((b) => b.meshes3d);
  const ids = raycaster.intersectObjects(targets, false).map((h) => h.object.userData.boneId);
  return [...new Set(ids)];
}

// Returns bone ids under the pointer, nearest first, without duplicates.
export function pick(event, viewer, bones) {
  return castAt(event.clientX, event.clientY, viewer, bones);
}

// The bones in front at eight points on a small circle around the pointer. Used to forgive a
// near miss on a small bone: a finger is wider than a phalanx.
export function pickAround(event, viewer, bones, radius = 14) {
  const ids = new Set();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const hit = castAt(event.clientX + Math.cos(a) * radius, event.clientY + Math.sin(a) * radius, viewer, bones)[0];
    if (hit) ids.add(hit);
  }
  return ids;
}

export function regionBox(bones, regionId) {
  const box = new THREE.Box3();
  for (const b of bones) {
    if (b.region === regionId && !b.box.isEmpty()) box.union(b.box);
  }
  return box;
}
