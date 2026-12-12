import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildCar } from './car.js';
import { PARTS, UI } from './parts.js';

const $ = (id) => document.getElementById(id);
const canvasHost = $('stage');

let lang = 'zh';
const params = new URLSearchParams(location.search);
if (params.get('lang') === 'en') lang = 'en';

function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch {
    return false;
  }
}

if (!webglAvailable()) {
  $('loading').textContent = UI[lang].noWebgl;
  throw new Error('WebGL not available');
}

// ---------- Renderer, scene, camera ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
canvasHost.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.1, 100);

const hemi = new THREE.HemisphereLight(0xdfe9ff, 0x1b1d22, 0.6);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffffff, 1.6);
sun.position.set(4, 7, 3);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -4;
sun.shadow.camera.right = 4;
sun.shadow.camera.top = 4;
sun.shadow.camera.bottom = -4;
sun.shadow.radius = 6;
sun.shadow.bias = -0.0005;
sun.shadow.normalBias = 0.02;
scene.add(sun);

// ---------- Floor: soft disc that fades into the page background, plus a contact shadow ----------
function radialTexture(stops) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  for (const [o, col] of stops) grad.addColorStop(o, col);
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const floor = new THREE.Mesh(
  new THREE.CircleGeometry(9, 64),
  new THREE.MeshBasicMaterial({
    map: radialTexture([[0, 'rgba(70,80,96,0.55)'], [0.45, 'rgba(50,58,72,0.35)'], [1, 'rgba(30,34,42,0)']]),
    transparent: true,
    depthWrite: false,
  }),
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);
const shadowCatcher = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.ShadowMaterial({ opacity: 0.35 }));
shadowCatcher.rotation.x = -Math.PI / 2;
shadowCatcher.position.y = 0.001;
shadowCatcher.receiveShadow = true;
scene.add(shadowCatcher);
const blob = new THREE.Mesh(
  new THREE.PlaneGeometry(5.2, 2.6),
  new THREE.MeshBasicMaterial({
    map: radialTexture([[0, 'rgba(0,0,0,0.75)'], [0.6, 'rgba(0,0,0,0.35)'], [1, 'rgba(0,0,0,0)']]),
    transparent: true,
    depthWrite: false,
  }),
);
blob.rotation.x = -Math.PI / 2;
blob.position.y = 0.002;
scene.add(blob);

// ---------- Car ----------
const car = buildCar();
scene.add(car.group);
const carCenter = new THREE.Vector3(0, 0.62, 0);

const pickables = [];
car.group.traverse((o) => {
  if (o.isMesh && o.userData.part) pickables.push(o);
});
const meshesByPart = {};
for (const m of pickables) (meshesByPart[m.userData.part] ||= []).push(m);
// Glass is see-through, so it never hides a hint dot.
const occluders = pickables.filter((m) => m.userData.part !== 'glass');
const INSIDE_PARTS = new Set(['seat', 'steering', 'dashboard', 'console']);

// Headlight glow sprites, shown when the lights are on.
const glowTex = radialTexture([[0, 'rgba(255,248,225,1)'], [0.25, 'rgba(255,240,200,0.55)'], [1, 'rgba(255,240,200,0)']]);
const glows = car.beams.map((b) => {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  s.position.copy(b.position).add(new THREE.Vector3(0.06, 0, 0));
  s.scale.setScalar(0.7);
  car.group.add(s);
  return s;
});

// ---------- Controls (one finger rotates, two fingers pinch to zoom) ----------
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.enablePan = false;
controls.rotateSpeed = 0.8;
controls.zoomSpeed = 0.9;
controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
controls.maxPolarAngle = Math.PI / 2 - 0.04;
controls.minPolarAngle = 0.15;
controls.autoRotateSpeed = 0.9;
controls.target.copy(carCenter);

const homeDir = new THREE.Vector3(1.0, 0.42, 0.95).normalize();
let homeDistance = 8;

function fitDistance() {
  const vfov = THREE.MathUtils.degToRad(camera.fov);
  const hfov = 2 * Math.atan(Math.tan(vfov / 2) * camera.aspect);
  // Keep the whole car in view from the default 3/4 angle, on tall phones and wide screens alike.
  const dH = 2.25 / Math.tan(hfov / 2) + 1.5;
  const dV = 1.25 / Math.tan(vfov / 2) + 2.5;
  return Math.max(dH, dV, 7);
}

let inside = false;

function applyLimits() {
  homeDistance = fitDistance();
  if (fly) return; // limits are restored when the camera move ends
  if (inside) {
    controls.minDistance = 0.005;
    controls.maxDistance = 0.02;
    controls.minPolarAngle = 0.35;
    controls.maxPolarAngle = 2.5;
  } else {
    controls.minDistance = 2.3;
    controls.maxDistance = homeDistance * 1.7;
    controls.minPolarAngle = 0.15;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;
  }
}

function setHome(immediate) {
  applyLimits();
  const to = carCenter.clone().add(homeDir.clone().multiplyScalar(homeDistance));
  if (immediate) {
    camera.position.copy(to);
    controls.target.copy(carCenter);
    controls.update();
  } else {
    flyTo(carCenter, to);
  }
}

// ---------- Camera fly animation ----------
let fly = null;
function flyTo(target, position, ms = 700) {
  fly = {
    t0: performance.now(),
    ms,
    fromT: controls.target.clone(),
    fromP: camera.position.clone(),
    toT: target.clone(),
    toP: position.clone(),
  };
  // Let the camera pass freely while it moves (for example into or out of the car).
  controls.minDistance = 0.001;
  controls.maxDistance = 100;
  controls.minPolarAngle = 0;
  controls.maxPolarAngle = Math.PI;
}
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

// ---------- UI text ----------
function applyLang() {
  const t = UI[lang];
  document.documentElement.lang = lang === 'zh' ? 'zh-Hant' : 'en';
  $('title').textContent = t.title;
  $('hint').textContent = inside ? t.hintInside : t.hint;
  $('btn-inside').textContent = inside ? t.outside : t.inside;
  $('btn-reset').textContent = t.reset;
  $('btn-dots').textContent = t.dots;
  $('btn-lang').textContent = t.lang;
  $('card-close').setAttribute('aria-label', t.close);
  $('paint-label').textContent = t.paint;
  for (const el of document.querySelectorAll('.hotspot')) {
    el.setAttribute('aria-label', PARTS[el.dataset.part][lang].name);
  }
  for (const el of document.querySelectorAll('.swatch')) {
    el.setAttribute('aria-label', el.dataset[lang]);
    el.title = el.dataset[lang];
  }
  if (current) showCard(current, false);
}

// ---------- Info card and highlight ----------
let current = null;
let highlighted = [];

function clearHighlight() {
  for (const m of highlighted) {
    if (m.userData.baseMaterial) {
      m.material.dispose();
      m.material = m.userData.baseMaterial;
      delete m.userData.baseMaterial;
    }
  }
  highlighted = [];
}

function highlight(part, only) {
  clearHighlight();
  if (['body', 'hood', 'trunk', 'bumper', 'roof', 'cabin'].includes(part)) return; // big panels: the tap ring shows the spot instead
  for (const m of meshesByPart[part] || []) {
    if (only && !only(m)) continue;
    const base = m.material;
    const h = base.clone();
    if (h.emissive) {
      h.emissive = new THREE.Color(0x2f9bff);
      h.emissiveIntensity = Math.max(base.emissiveIntensity || 0, 0) + 0.45;
    }
    m.userData.baseMaterial = base;
    m.material = h;
    highlighted.push(m);
  }
}

function showCard(part, animate = true) {
  const info = PARTS[part][lang];
  current = part;
  $('card-title').textContent = info.name;
  $('card-text').textContent = info.text;
  const tags = $('card-tags');
  tags.replaceChildren(...info.tags.map((x) => {
    const s = document.createElement('span');
    s.textContent = x;
    return s;
  }));
  const card = $('card');
  card.hidden = false;
  if (animate) {
    card.classList.remove('show');
    void card.offsetWidth;
  }
  card.classList.add('show');
  document.body.classList.add('card-open');
}

function hideCard() {
  current = null;
  $('card').classList.remove('show');
  $('card').hidden = true;
  document.body.classList.remove('card-open');
  clearHighlight();
}
$('card-close').addEventListener('click', hideCard);

// ---------- Part actions ----------
let lightsOn = false;
let brakeUntil = 0;
let spinUntil = 0;

let steerStart = -1;

function setLights(on) {
  lightsOn = on;
  for (const b of car.beams) b.intensity = on ? 60 : 0;
}

// ---------- Doors ----------
function toggleDoor(i, open) {
  const d = car.doors[i];
  if (!d) return;
  d.open = open === undefined ? !d.open : open;
}
function closeAllDoors() {
  for (let i = 0; i < car.doors.length; i++) toggleDoor(i, false);
}

function selectPart(part, worldPoint, obj) {
  if (!PARTS[part]) return;
  showCard(part);
  const doorIdx = obj && obj.userData ? obj.userData.door : undefined;
  if (part === 'door' && doorIdx !== undefined) {
    highlight(part, (m) => m.userData.door === doorIdx);
    toggleDoor(doorIdx);
  } else {
    highlight(part);
  }
  if (part === 'headlight') setLights(!lightsOn);
  if (part === 'taillight') brakeUntil = performance.now() + 1600;
  if (part === 'tyre' || part === 'rim') spinUntil = performance.now() + 1800;
  if (part === 'steering') steerStart = performance.now();

  // Swing the view gently toward what was tapped (not while sitting inside).
  if (worldPoint && !inside) {
    const target = carCenter.clone().lerp(worldPoint, 0.4);
    target.y = THREE.MathUtils.clamp(target.y, 0.45, 1.0);
    const dir = camera.position.clone().sub(controls.target).normalize();
    const cur = camera.position.distanceTo(controls.target);
    const dist = Math.min(cur, Math.max(homeDistance * 0.75, cur * 0.85));
    flyTo(target, target.clone().add(dir.multiplyScalar(Math.max(dist, controls.minDistance + 0.4))), 650);
  }
}

// ---------- Tap detection (a short touch that does not move) ----------
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const activePointers = new Map();
let tapCandidate = null;

function pick(clientX, clientY) {
  const r = renderer.domElement.getBoundingClientRect();
  ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  const hits = raycaster.intersectObjects(pickables, false);
  let hit;
  if (inside) {
    hit = hits.find((h) => h.object.userData.part !== 'glass');
  } else {
    hit = hits[0];
    // Through a window, a tap on a seat or the dashboard picks that rather than the glass.
    if (hit && hit.object.userData.part === 'glass') {
      const behind = hits.find((h) => h.object.userData.part !== 'glass');
      if (behind && INSIDE_PARTS.has(behind.object.userData.part)) hit = behind;
    }
  }
  if (!hit) return null;
  let part = hit.object.userData.part;
  const local = car.group.worldToLocal(hit.point.clone());
  if (part === 'body') part = car.bodyRegion(local);
  return { part, hit };
}

const ping = new THREE.Mesh(
  new THREE.RingGeometry(0.05, 0.075, 40),
  new THREE.MeshBasicMaterial({ color: 0x5fb8ff, transparent: true, opacity: 0, depthTest: false, side: THREE.DoubleSide }),
);
ping.renderOrder = 10;
scene.add(ping);
let pingStart = -1;

function showPing(hit) {
  const n = hit.face ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld) : new THREE.Vector3(0, 1, 0);
  ping.position.copy(hit.point).add(n.clone().multiplyScalar(0.01));
  ping.lookAt(hit.point.clone().add(n));
  pingStart = performance.now();
}

function handleTap(clientX, clientY) {
  const res = pick(clientX, clientY);
  if (!res) {
    hideCard();
    return;
  }
  showPing(res.hit);
  selectPart(res.part, res.hit.point, res.hit.object);
}

const el = renderer.domElement;
el.addEventListener('pointerdown', (e) => {
  activePointers.set(e.pointerId, e);
  noteActivity();
  if (activePointers.size === 1) {
    tapCandidate = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() };
  } else {
    tapCandidate = null; // a second finger means pinch, not tap
  }
});
el.addEventListener('pointermove', (e) => {
  if (tapCandidate && e.pointerId === tapCandidate.id) {
    if (Math.hypot(e.clientX - tapCandidate.x, e.clientY - tapCandidate.y) > 10) tapCandidate = null;
  }
});
const endPointer = (e) => {
  activePointers.delete(e.pointerId);
  if (tapCandidate && e.pointerId === tapCandidate.id && e.type === 'pointerup') {
    const quick = performance.now() - tapCandidate.t < 450;
    const still = Math.hypot(e.clientX - tapCandidate.x, e.clientY - tapCandidate.y) <= 10;
    if (quick && still) handleTap(e.clientX, e.clientY);
  }
  tapCandidate = null;
};
el.addEventListener('pointerup', endPointer);
el.addEventListener('pointercancel', endPointer);
el.addEventListener('contextmenu', (e) => e.preventDefault());
// Stop iOS Safari from zooming the whole page on pinch.
document.addEventListener('gesturestart', (e) => e.preventDefault());

// ---------- Hint dots ----------
const dotsLayer = $('hotspots');
let dotsOn = true;
const hotspotEls = car.hotspots.map((h) => {
  const b = document.createElement('button');
  b.className = 'hotspot';
  b.dataset.part = h.part;
  b.type = 'button';
  b.addEventListener('click', () => {
    noteActivity();
    const p = hotspotWorld(h);
    const obj = h.part === 'door' ? { userData: { door: hotspotSide() === 0 ? 0 : 2 } } : null;
    selectPart(h.part, p, obj);
  });
  dotsLayer.appendChild(b);
  return b;
});

const tmpV = new THREE.Vector3();
// 0 when the camera is on the car's left side, 1 on the right.
function hotspotSide() {
  return car.group.worldToLocal(camera.position.clone()).z >= 0 ? 0 : 1;
}
function hotspotWorld(h) {
  const side = hotspotSide();
  if (h.objs) return h.objs[side].localToWorld(h.local[side].clone());
  const p = h.pos.clone();
  if (!h.center) p.z = Math.abs(p.z) * (side === 0 ? 1 : -1);
  return car.group.localToWorld(p);
}

let frame = 0;
function updateHotspots() {
  if (!dotsOn) return;
  const w = window.innerWidth;
  const hgt = window.innerHeight;
  const check = frame % 3 === 0;
  const showInterior = inside || car.doors.some((d) => d.t > 0.3);
  car.hotspots.forEach((h, i) => {
    const elx = hotspotEls[i];
    if (h.interior && !showInterior) {
      elx.classList.add('hidden');
      return;
    }
    const wp = hotspotWorld(h);
    tmpV.copy(wp).project(camera);
    const x = (tmpV.x * 0.5 + 0.5) * w;
    const y = (-tmpV.y * 0.5 + 0.5) * hgt;
    elx.style.transform = `translate(${x}px, ${y}px)`;
    if (check) {
      let visible = tmpV.z < 1;
      if (visible) {
        const dir = wp.clone().sub(camera.position);
        const dist = dir.length();
        raycaster.set(camera.position, dir.normalize());
        raycaster.far = dist;
        const hit = raycaster.intersectObjects(occluders, false)[0];
        raycaster.far = Infinity;
        let hitPart = hit && hit.object.userData.part;
        if (hitPart === 'body') hitPart = car.bodyRegion(car.group.worldToLocal(hit.point.clone()));
        // A dot sitting on its own part counts as visible; anything else in front hides it.
        visible = !hit || hitPart === h.part || hit.distance > dist - 0.08;
      }
      elx.classList.toggle('hidden', !visible);
    }
  });
}

// ---------- Buttons ----------
// ---------- Inside view ----------
function setInside(on) {
  if (on === inside) return;
  inside = on;
  hideCard();
  if (on) {
    controls.enableZoom = false;
    controls.rotateSpeed = -0.45; // drag the view like a photo, not like orbiting an object
    camera.near = 0.02;
    camera.fov = 68; // a wider lens, like looking around with your own eyes
    camera.updateProjectionMatrix();
    const eye = car.group.localToWorld(car.interior.eye.clone());
    const look = car.group.localToWorld(car.interior.look.clone());
    const dir = look.sub(eye).normalize();
    flyTo(eye, eye.clone().sub(dir.multiplyScalar(0.01)), 1100);
  } else {
    controls.enableZoom = true;
    controls.rotateSpeed = 0.8;
    camera.near = 0.1;
    camera.fov = 38;
    camera.updateProjectionMatrix();
    setHome(false);
  }
  document.body.classList.toggle('inside', on);
  applyLang();
}

$('btn-inside').addEventListener('click', () => {
  noteActivity();
  setInside(!inside);
});
$('btn-reset').addEventListener('click', () => {
  noteActivity();
  hideCard();
  closeAllDoors();
  if (inside) setInside(false);
  else setHome(false);
});
$('btn-dots').addEventListener('click', () => {
  dotsOn = !dotsOn;
  dotsLayer.hidden = !dotsOn;
  $('btn-dots').classList.toggle('off', !dotsOn);
});
$('btn-lang').addEventListener('click', () => {
  lang = lang === 'zh' ? 'en' : 'zh';
  applyLang();
});

// ---------- Paint colours ----------
let paintFrom = car.paint.color.clone();
let paintTo = car.paint.color.clone();
let paintT = 1;
for (const sw of document.querySelectorAll('.swatch')) {
  sw.style.setProperty('--c', sw.dataset.color);
  sw.addEventListener('click', () => {
    noteActivity();
    document.querySelectorAll('.swatch').forEach((x) => x.classList.toggle('active', x === sw));
    paintFrom = car.paint.color.clone();
    paintTo = new THREE.Color(sw.dataset.color);
    paintT = 0;
    showCard('body');
    highlight('body');
  });
}

// ---------- Idle "attract mode" for kiosks and signage ----------
let lastActivity = performance.now();
let idle = false;
function noteActivity() {
  lastActivity = performance.now();
  controls.autoRotate = false;
  if (idle) idle = false;
  document.body.classList.add('touched');
}
controls.addEventListener('start', noteActivity);

// ---------- Resize ----------
function onResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  applyLimits();
}
window.addEventListener('resize', onResize);

// ---------- Loop ----------
const timer = new THREE.Timer();
let frameMs = 16;
function tick() {
  timer.update();
  const rawDt = timer.getDelta();
  frameMs += (rawDt * 1000 - frameMs) * 0.1;
  const dt = Math.min(rawDt, 0.05);
  const now = performance.now();
  frame++;

  if (fly) {
    const t = Math.min((now - fly.t0) / fly.ms, 1);
    const k = ease(t);
    controls.target.lerpVectors(fly.fromT, fly.toT, k);
    camera.position.lerpVectors(fly.fromP, fly.toP, k);
    if (t >= 1) {
      fly = null;
      applyLimits();
    }
  }

  if (!idle && now - lastActivity > 25000) {
    idle = true;
    hideCard();
    closeAllDoors();
    if (inside) setInside(false);
    else setHome(false);
    controls.autoRotate = true;
  }

  // Doors swing open and shut.
  let anyOpen = 0;
  for (const d of car.doors) {
    const goal = d.open ? 1 : 0;
    if (d.t !== goal) d.t = goal > d.t ? Math.min(1, d.t + dt * 1.7) : Math.max(0, d.t - dt * 1.9);
    const k = d.open ? 1 - Math.pow(1 - d.t, 3) : d.t * d.t * (3 - 2 * d.t);
    d.group.rotation.y = d.sign * d.maxAngle * k;
    anyOpen = Math.max(anyOpen, d.t);
  }
  const domeGoal = inside || anyOpen > 0.05 ? 1 : 0;
  const dome = car.interior.domeLight;
  dome.intensity += (domeGoal * 2.2 - dome.intensity) * 0.12;
  car.interior.domeLens.material.emissiveIntensity = dome.intensity * 0.9;

  // Steering wheel turns left and right when tapped.
  if (steerStart >= 0) {
    const t = (now - steerStart) / 1800;
    if (t >= 1) {
      car.interior.steering.rotation.z = 0;
      steerStart = -1;
    } else {
      car.interior.steering.rotation.z = Math.sin(t * Math.PI * 2) * 1.2 * (1 - t);
    }
  }

  // Wheels spin when tapped, then ease to a stop.
  if (now < spinUntil) {
    const left = (spinUntil - now) / 1800;
    for (const w of car.wheels) w.spinner.rotation.z -= dt * 14 * Math.min(1, left * 1.6) * w.side;
  }

  // Lights
  const headTarget = lightsOn ? 3.2 : 0.35;
  car.headMat.emissiveIntensity += (headTarget - car.headMat.emissiveIntensity) * 0.15;
  for (const g of glows) g.material.opacity += ((lightsOn ? 0.9 : 0) - g.material.opacity) * 0.15;
  const tailTarget = now < brakeUntil ? 3.5 : 0.6;
  car.tailMat.emissiveIntensity += (tailTarget - car.tailMat.emissiveIntensity) * 0.2;
  for (const m of highlighted) {
    if (m.userData.baseMaterial === car.headMat) m.material.emissiveIntensity = car.headMat.emissiveIntensity + 0.45;
    if (m.userData.baseMaterial === car.tailMat) m.material.emissiveIntensity = car.tailMat.emissiveIntensity + 0.45;
  }

  // Paint colour fade
  if (paintT < 1) {
    paintT = Math.min(1, paintT + dt * 2.5);
    car.paint.color.lerpColors(paintFrom, paintTo, ease(paintT));
    for (const m of highlighted) if (m.userData.baseMaterial === car.paint) m.material.color.copy(car.paint.color);
  }

  // Highlight pulse
  const pulse = 0.35 + 0.25 * Math.sin(now / 220);
  for (const m of highlighted) {
    if (m.material.emissive && m.userData.baseMaterial !== car.headMat && m.userData.baseMaterial !== car.tailMat) {
      m.material.emissiveIntensity = pulse;
    }
  }

  // Tap ring
  if (pingStart >= 0) {
    const t = (now - pingStart) / 700;
    if (t >= 1) {
      ping.material.opacity = 0;
      pingStart = -1;
    } else {
      ping.scale.setScalar(1 + t * 2.5);
      ping.material.opacity = 1 - t;
    }
  }

  controls.update();
  renderer.render(scene, camera);
  updateHotspots();
}

setHome(true);
applyLang();
renderer.setAnimationLoop(tick);
$('loading').remove();
document.body.classList.add('ready');

// Small hook used by the automated test (projects a part's hint point to screen pixels).
window.__carDemo = {
  screenPoint(part) {
    const h = car.hotspots.find((x) => x.part === part);
    if (!h) return null;
    tmpV.copy(hotspotWorld(h)).project(camera);
    return { x: (tmpV.x * 0.5 + 0.5) * window.innerWidth, y: (-tmpV.y * 0.5 + 0.5) * window.innerHeight };
  },
  state: () => ({
    card: current,
    lightsOn,
    inside,
    doors: car.doors.map((d) => Math.round(d.t * 100) / 100),
    doorOpen: car.doors.map((d) => d.open),
    doorAngles: car.doors.map((d) => Math.round(d.group.rotation.y * 100) / 100),
    distance: camera.position.distanceTo(controls.target),
    azimuth: controls.getAzimuthalAngle(),
    camera: camera.position.toArray().map((v) => Math.round(v * 100) / 100),
  }),
  setInside(on) {
    noteActivity();
    setInside(on);
  },
  toggleDoor(i, open) {
    noteActivity();
    toggleDoor(i, open);
  },
  look(az, polar) {
    noteActivity();
    const r = camera.position.distanceTo(controls.target);
    const s = new THREE.Spherical(r, polar, az);
    camera.position.copy(controls.target).sub(new THREE.Vector3().setFromSpherical(s));
    controls.update();
  },
  sun,
  frameMs: () => frameMs,
  info: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }),
  view(dir, dist) {
    noteActivity();
    fly = null;
    applyLimits();
    const d = new THREE.Vector3(...dir).normalize();
    camera.position.copy(carCenter.clone().add(d.multiplyScalar(dist || homeDistance)));
    controls.target.copy(carCenter);
    controls.update();
  },
};
