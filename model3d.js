// Real 3D character: loads .glb models, lights them, turns toward the cursor and acts out moods.
// `urls` is { happy, laugh, surprise, angry, sad } (any of them) or { main }. Missing moods reuse the first model.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const MODEL_UP = 0;   // degrees. Extra tilt if a model arrives lying down (the current one already stands upright).
const MODEL_TURN = 0; // degrees. Change to 90, -90 or 180 if a model arrives facing the wrong way.

export async function createModelHero(el, urls, { still = false } = {}) {
  // load everything first, so a broken file leaves the canvas untouched for the picture version
  const loader = new GLTFLoader();
  const loaded = Object.fromEntries(await Promise.all(Object.entries(urls).map(async ([k, u]) => [k, (await loader.loadAsync(u)).scene])));

  const renderer = new THREE.WebGLRenderer({ canvas: el, alpha: true, antialias: true });
  renderer.toneMapping = THREE.NeutralToneMapping;
  const scene = new THREE.Scene();
  const room = new THREE.PMREMGenerator(renderer);
  scene.environment = room.fromScene(new RoomEnvironment(), 0.03).texture;
  scene.environmentIntensity = 0.8;
  const key = new THREE.DirectionalLight(0xfff1e0, 2);
  key.position.set(1.6, 2.2, 3);
  const front = new THREE.DirectionalLight(0xffffff, 0.5);
  front.position.set(-1, 0.2, 3);
  const rim = new THREE.DirectionalLight(0xff8f24, 3);
  const fill = new THREE.DirectionalLight(0x8fd8ff, 0.3);
  fill.position.set(-3, 0.5, -1);
  scene.add(key, front, rim, fill);

  // shading: AI-made textures mark odd parts as metal, which turns skin dull and dark.
  // Treat everything as soft plastic and cloth instead.
  const aniso = renderer.capabilities.getMaxAnisotropy();
  for (const model of new Set(Object.values(loaded))) {
    model.traverse((o) => {
      if (!o.isMesh) return;
      const m = o.material;
      m.metalness = 0;
      m.metalnessMap = null;
      // the file asks for double-strength shine (specular 2.0), which washes skin and glasses to grey: tone it right down
      if (m.specularColor) m.specularColor.set(0.22, 0.22, 0.22);
      for (const t of [m.map, m.normalMap, m.roughnessMap]) if (t) t.anisotropy = aniso;
      m.needsUpdate = true;
    });
  }

  // stand each model up and line it up with the first one
  const pivot = new THREE.Group();
  scene.add(pivot);
  const camera = new THREE.PerspectiveCamera(24, 1100 / 1190, 0.01, 100);
  const holders = {};
  let shown = 1, ref = null;
  const measure = (model) => {
    model.position.set(0, 0, 0);
    model.scale.setScalar(1);
    model.rotation.set(THREE.MathUtils.degToRad(MODEL_UP), 0, THREE.MathUtils.degToRad(MODEL_TURN));
    const box = new THREE.Box3().setFromObject(model);
    return { box, size: box.getSize(new THREE.Vector3()), centre: box.getCenter(new THREE.Vector3()) };
  };
  for (const [name, model] of Object.entries(loaded)) {
    const f = measure(model);
    if (!ref) {
      ref = f;
      // a tall model is a full body: frame only its top part
      shown = f.size.y / f.size.x > 1.4 ? f.size.y * 0.6 : f.size.y;
    }
    const s = ref.size.x / f.size.x; // same width as the first model
    model.scale.setScalar(s);
    // centred sideways, top edge at the same height for every model
    model.position.set(-f.centre.x * s, shown / 2 - f.box.max.y * s, -f.centre.z * s);
    const holder = new THREE.Group();
    holder.add(model);
    holder.visible = false;
    pivot.add(holder);
    holders[name] = holder;
  }
  camera.near = shown / 50;
  camera.far = shown * 50;
  camera.updateProjectionMatrix();
  camera.position.set(0, 0, (shown * 1.14) / 2 / Math.tan(THREE.MathUtils.degToRad(12)) + ref.size.z / 2);
  el.classList.add('model');

  const holderFor = (mood) => holders[mood] || Object.values(holders)[0];
  let mood = 'happy', since = -1e5, tx = 0, ty = 0, x = 0, y = 0, droop = 0, visible = true, last = 0, current = null;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(el);

  function frame(now) {
    requestAnimationFrame(frame);
    if (!visible) return;
    const dt = Math.min(50, now - last || 16);
    last = now;
    const ease = 1 - Math.pow(0.975, dt / 16); // slow, heavy follow
    x += (tx - x) * ease;
    y += (ty - y) * ease;
    droop += ((mood === 'sad' ? 1 : 0) - droop) * ease * 2;

    const w = el.clientWidth, h = el.clientHeight;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (el.width !== Math.round(w * dpr) || el.height !== Math.round(h * dpr)) {
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }

    const want = holderFor(mood);
    if (want !== current) { if (current) current.visible = false; want.visible = true; current = want; }

    // reactions fade out over about a second
    const t = (now - since) / 1000;
    const kick = still || t > 1.4 ? 0 : Math.exp(-t * 3);
    let jump = 0, shake = 0, nod = 0, grow = 0;
    if (mood === 'laugh') jump = Math.abs(Math.sin(t * 12)) * 0.03 * kick;
    if (mood === 'surprise') { jump = 0.03 * kick; nod = -0.08 * kick; grow = 0.04 * kick; }
    if (mood === 'angry') shake = Math.sin(t * 22) * 0.12 * kick;
    if (mood === 'happy') nod = Math.sin(t * 8) * 0.05 * kick;
    if (mood === 'sad') nod = 0.07 * droop;

    const sway = still ? 0 : Math.sin(now / 2400) * 0.03;
    pivot.rotation.set(y * 0.13 + nod, x * 0.45 + sway + shake, 0);
    pivot.position.y = shown * (jump - droop * 0.02 + (still ? 0 : Math.sin(now / 900) * 0.003));
    pivot.scale.setScalar(1 + grow);
    rim.position.set(x >= 0 ? 2.5 : -2.5, 1 - y, -2);
    renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);

  return {
    scene, lights: { key, front, rim, fill }, 
    look(nx, ny) { tx = Math.max(-1, Math.min(1, nx)); ty = Math.max(-1, Math.min(1, ny)); },
    emote(name) { if (name !== mood) { mood = name; since = performance.now(); } },
  };
}
