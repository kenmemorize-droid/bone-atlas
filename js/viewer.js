// js/viewer.js
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

export function createViewer(container) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0a0f14);

  const camera = new THREE.PerspectiveCamera(40, 1, 0.01, 100);
  camera.position.set(0, 1, 4);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  container.appendChild(renderer.domElement);

  scene.add(new THREE.HemisphereLight(0xffffff, 0x223344, 1.1));
  const key = new THREE.DirectionalLight(0xffffff, 1.6);
  key.position.set(2, 4, 3);
  scene.add(key);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.minDistance = 0.002;       // allow very close views of tiny bones

  // Screen space covered by the toolbar (top) and the panel or name card (bottom), in CSS pixels.
  // The picture is shifted so the camera target sits in the middle of what is left. `goal` is
  // what the page asked for; `shift` eases toward it so the picture never jumps.
  const goal = { top: 0, bottom: 0 };
  let shift = 0;
  function applyShift() {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (!w || !h) return;
    if (Math.round(shift)) camera.setViewOffset(w, h, 0, Math.round(shift), w, h);
    else camera.clearViewOffset();
  }

  function resize() {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    applyShift();
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(container);
  resize();

  // --- camera flights -------------------------------------------------
  let tween = null;

  function stepShift() {
    const want = (goal.bottom - goal.top) / 2;
    if (shift === want) return;
    shift += (want - shift) * 0.2;
    if (Math.abs(want - shift) < 0.5) shift = want;
    applyShift();
  }
  // Half-angles of the free area: the narrower one limits how close the camera can come.
  function freeHalfAngles() {
    const h = container.clientHeight || 1;
    const free = Math.max(h - goal.top - goal.bottom, h * 0.3) / h;
    const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    return { tanV: tanV * free, tanH: tanV * camera.aspect };
  }

  function fit(box) {
    const center = box.getCenter(new THREE.Vector3());
    // Pad the box, and never frame less than about a centimetre, so tiny bones keep some context.
    const radius = Math.max(box.getSize(new THREE.Vector3()).length() / 2, 0.006);
    const { tanV, tanH } = freeHalfAngles();
    const dist = (radius * 1.5) / Math.sin(Math.atan(Math.min(tanV, tanH)));
    return { center, dist };
  }

  // Move the camera to toPos looking at toTarget, over ms milliseconds (0 = jump).
  function moveTo(toPos, toTarget, ms) {
    // Drop any leftover orbit inertia, or it keeps turning the camera during and after the flight.
    controls.enableDamping = false;
    controls.update();
    controls.enableDamping = true;
    if (ms === 0) {
      camera.position.copy(toPos);
      controls.target.copy(toTarget);
      tween = null;
      return;
    }
    tween = {
      t0: performance.now(), ms,
      fromPos: camera.position.clone(), toPos,
      fromTarget: controls.target.clone(), toTarget,
    };
  }

  // Frame a box from the current viewing direction.
  function flyTo(box, ms = 600) {
    if (!box || box.isEmpty()) return;
    const { center, dist } = fit(box);
    const dir = camera.position.clone().sub(controls.target).normalize();
    moveTo(center.clone().addScaledVector(dir, dist), center, ms);
  }

  function stepTween() {
    if (!tween) return;
    const k = Math.min(Math.max((performance.now() - tween.t0) / tween.ms, 0), 1);
    const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;   // ease in-out
    camera.position.lerpVectors(tween.fromPos, tween.toPos, e);
    controls.target.lerpVectors(tween.fromTarget, tween.toTarget, e);
    if (k === 1) tween = null;
  }

  // A drag during a flight takes over from it instead of fighting it.
  controls.addEventListener('start', () => { tween = null; });

  renderer.setAnimationLoop(() => {
    stepTween();
    stepShift();
    const d = camera.position.distanceTo(controls.target);
    camera.near = Math.max(d / 100, 0.0005);     // keeps tiny bones from being clipped
    camera.updateProjectionMatrix();
    controls.update();
    renderer.render(scene, camera);
  });

  // --- model ----------------------------------------------------------
  const api = {
    scene, camera, renderer, controls, homeBox: null,
    flyTo,
    // snap = true applies the shift at once (used before the first frame).
    setInsets(top, bottom, snap = false) {
      goal.top = top;
      goal.bottom = bottom;
      if (snap) { shift = (bottom - top) / 2; applyShift(); }
    },
    async loadModel(url) {
      const loader = new GLTFLoader();
      loader.setMeshoptDecoder(MeshoptDecoder);
      const gltf = await loader.loadAsync(url);
      scene.add(gltf.scene);
      return gltf.scene;
    },
    // Fixed front view of the whole skeleton, whatever the camera was doing before.
    setHome(root) {
      api.homeBox = new THREE.Box3().setFromObject(root);
      api.resetView(0);
    },
    resetView(ms = 600) {
      const box = api.homeBox;
      if (!box) return;
      // Seen from the front the box is a rectangle, so fit its width and height, not its sphere.
      const center = box.getCenter(new THREE.Vector3());
      const size = box.getSize(new THREE.Vector3());
      const { tanV, tanH } = freeHalfAngles();
      const dist = 1.08 * Math.max(size.y / 2 / tanV, size.x / 2 / tanH) + size.z / 2;
      moveTo(center.clone().add(new THREE.Vector3(0, 0, dist)), center, ms);
    },
  };
  return api;
}
