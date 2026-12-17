// js/viewer.js
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

export function createViewer(container) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0d1b2a);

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

  // Screen space covered by bars and cards on each edge, in CSS pixels. The picture is shifted
  // so the camera target sits in the middle of what is left. `goal` is what the page asked for;
  // `shift` eases toward it so the picture never jumps.
  const goal = { top: 0, bottom: 0, left: 0, right: 0 };
  const shift = { x: 0, y: 0 };
  const wanted = () => ({ x: (goal.right - goal.left) / 2, y: (goal.bottom - goal.top) / 2 });
  function applyShift() {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (!w || !h) return;
    const x = Math.round(shift.x);
    const y = Math.round(shift.y);
    if (x || y) camera.setViewOffset(w, h, x, y, w, h);
    else camera.clearViewOffset();
  }
  // Half-angles of the free area: the narrower one limits how close the camera can come.
  function freeHalfAngles() {
    const w = container.clientWidth || 1;
    const h = container.clientHeight || 1;
    const freeV = Math.max(h - goal.top - goal.bottom, h * 0.3) / h;
    const freeH = Math.max(w - goal.left - goal.right, w * 0.3) / w;
    const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    return { tanV: tanV * freeV, tanH: tanV * camera.aspect * freeH };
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
    const want = wanted();
    if (shift.x === want.x && shift.y === want.y) return;
    for (const k of ['x', 'y']) {
      shift[k] += (want[k] - shift[k]) * 0.2;
      if (Math.abs(want[k] - shift[k]) < 0.5) shift[k] = want[k];
    }
    applyShift();
  }

  // Distance at which a sphere of this radius just fits the free area.
  function distanceFor(radius) {
    const { tanV, tanH } = freeHalfAngles();
    return radius / Math.sin(Math.atan(Math.min(tanV, tanH)));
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

  // Frame a sphere. dir = [x, y, z] sets where the camera looks from; without it the current
  // viewing direction is kept.
  function flyToSphere(center, radius, dir = null, ms = 600) {
    const from = dir
      ? new THREE.Vector3(...dir).normalize()
      : camera.position.clone().sub(controls.target).normalize();
    moveTo(center.clone().addScaledVector(from, distanceFor(radius)), center.clone(), ms);
  }

  // Frame a box from the current viewing direction, with some padding. Never frames less than
  // about a centimetre, so tiny bones keep some context.
  function flyTo(box, ms = 600) {
    if (!box || box.isEmpty()) return;
    const radius = Math.max(box.getSize(new THREE.Vector3()).length() / 2, 0.006);
    flyToSphere(box.getCenter(new THREE.Vector3()), radius * 1.5, null, ms);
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

  let paused = false;
  const frameFns = [];
  renderer.setAnimationLoop(() => {
    if (paused) return;
    stepTween();
    stepShift();
    const d = camera.position.distanceTo(controls.target);
    camera.near = Math.max(d / 100, 0.0005);     // keeps tiny bones from being clipped
    camera.updateProjectionMatrix();
    controls.update();
    camera.updateMatrixWorld();
    for (const fn of frameFns) fn();
    renderer.render(scene, camera);
  });

  // --- model ----------------------------------------------------------
  const api = {
    scene, camera, renderer, controls, homeBox: null,
    flyTo, flyToSphere,
    // Run fn on every drawn frame, after the camera has moved.
    onFrame(fn) { frameFns.push(fn); },
    // Stop drawing while the 3D view is covered by another screen.
    setPaused(value) { paused = value; },
    // snap = true applies the shift at once (used when a screen first appears).
    setInsets({ top = 0, bottom = 0, left = 0, right = 0 }, snap = false) {
      Object.assign(goal, { top, bottom, left, right });
      if (snap) { Object.assign(shift, wanted()); applyShift(); }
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
