// 用程式碼組出一台風格化的通用轎車（非任何真實品牌或車款）。第二版：曲面車身、可開的車門、內裝。
// A stylised, generic sedan built from code. Not modelled on any real brand or model.
// v2: lofted body surfaces, four opening doors, and an interior.
// Units are metres. +X is the front of the car, +Y is up, +Z is the car's right-hand side.
// The driver sits on the left (-Z), as in Taiwan.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const WHEEL_X = 1.35;
export const WHEEL_R = 0.34;
const TRACK_Z = 0.76;
const ARCH_R = 0.43;
const ARCH_Y = 0.34;
const X_FRONT = 2.16;
const X_REAR = -2.14;
const ROUND_F = 0.42; // how far back the rounded nose reaches (plan view)
const ROUND_R = 0.38;
const CROWN = 0.035; // sideways curve of the bonnet and boot lid
const YD = 0.42; // bottom edge of the doors
const LIP = 0.72; // inner edge of the body rail around the open cabin
const OPEN_F = 0.8; // the cabin opening in the lower body, front and back
const OPEN_R = -1.62;
const GH_F = 0.84; // greenhouse (glass and roof) front and back ends
const GH_R = -1.72;
const GH_ZB = 0.755; // greenhouse half-width at the base
const GH_ZS = 0.675; // greenhouse half-width at the top of the side windows
const GAP = 0.005; // half-width of a panel gap
const DOOR_DEPTH = 0.05;
const WS_TOP = -0.04; // where the windscreen meets the roof
const RW_TOP = -1.06; // where the roof meets the rear window

// Front and rear door on each side. Hinges are at the front edge.
const DOOR_SPANS = [
  { front: 0.72, rear: -0.48, win: [-0.42, 0.66], maxAngle: 1.12 },
  { front: -0.53, rear: -1.38, win: [-1.3, -0.59], maxAngle: 1.05 },
];

// ---------- Shape helpers ----------

// Smooth curve through points that never overshoots (monotone cubic). Returns y(x).
function smoothCurve(pts) {
  const p = pts.slice().sort((a, b) => a[0] - b[0]);
  const n = p.length;
  const X = p.map((a) => a[0]);
  const Y = p.map((a) => a[1]);
  const d = [];
  const m = new Array(n);
  for (let i = 0; i < n - 1; i++) d.push((Y[i + 1] - Y[i]) / (X[i + 1] - X[i]));
  m[0] = d[0];
  m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) {
      m[i] = m[i + 1] = 0;
      continue;
    }
    const a = m[i] / d[i];
    const b = m[i + 1] / d[i];
    const s = a * a + b * b;
    if (s > 9) {
      const t = 3 / Math.sqrt(s);
      m[i] = t * a * d[i];
      m[i + 1] = t * b * d[i];
    }
  }
  return (x) => {
    if (x <= X[0]) return Y[0];
    if (x >= X[n - 1]) return Y[n - 1];
    let k = 0;
    while (x > X[k + 1]) k++;
    const h = X[k + 1] - X[k];
    const t = (x - X[k]) / h;
    const t2 = t * t;
    const t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * Y[k] + (t3 - 2 * t2 + t) * h * m[k]
      + (-2 * t3 + 3 * t2) * Y[k + 1] + (t3 - t2) * h * m[k + 1];
  };
}

// Height of the bonnet, beltline and boot lid along the car's centre line.
const topY = smoothCurve([
  [2.16, 0.54], [2.13, 0.635], [2.04, 0.715], [1.8, 0.79], [1.35, 0.845], [0.84, 0.905],
  [0.3, 0.93], [-0.6, 0.95], [-1.4, 0.975], [-1.75, 0.99], [-1.96, 0.968], [-2.06, 0.915], [-2.115, 0.83], [-2.14, 0.72],
]);
// Roofline of the glass house (side view).
const roofY = smoothCurve([
  [0.86, 0.84], [0.62, 1.05], [0.35, 1.2], [0.05, 1.33], [-0.3, 1.395], [-0.7, 1.41],
  [-1.0, 1.385], [-1.25, 1.3], [-1.48, 1.15], [-1.76, 0.86],
]);

// Half-width of the body seen from above: slightly barrel-shaped, with rounded nose and tail.
function halfWidth(x) {
  let w = 0.9 - 0.03 * (x / 2.15) ** 2;
  const xf = X_FRONT - ROUND_F;
  const xr = X_REAR + ROUND_R;
  if (x > xf) {
    const u = Math.min(1, (x - xf) / ROUND_F);
    w *= Math.pow(Math.max(0, 1 - u ** 2.7), 1 / 2.7);
  }
  if (x < xr) {
    const u = Math.min(1, (xr - x) / ROUND_R);
    w *= Math.pow(Math.max(0, 1 - u ** 2.8), 1 / 2.8);
  }
  return w;
}

function archTop(x) {
  for (const cx of [WHEEL_X, -WHEEL_X]) {
    const dx = x - cx;
    if (Math.abs(dx) <= ARCH_R) return ARCH_Y + Math.sqrt(ARCH_R * ARCH_R - dx * dx);
  }
  return -Infinity;
}

// Underside of the body; it rises at the bumpers and over the wheels.
function underY(x) {
  let y = 0.27;
  if (x > 1.8) y += 0.07 * ((x - 1.8) / (X_FRONT - 1.8)) ** 2;
  if (x < -1.7) y += 0.15 * ((-1.7 - x) / (-1.7 - X_REAR)) ** 2;
  return Math.max(y, archTop(x));
}

// Lower body cross-section (left half), from the top centre line around to the bottom centre line.
// Point index ranges: 0-7 top, 8-12 shoulder, 13-18 upper side (18 is the door's bottom edge),
// 19-20 sill, 21-22 lower corner, 23 underside centre.
function lowerSection(x) {
  const W = halfWidth(x);
  const s = W / 0.9;
  const yt = topY(x);
  const yb = underY(x);
  const Wt = W - Math.min(0.12, 0.5 * W);
  const zi = Math.min(LIP, Wt * 0.94);
  const topAt = (z) => yt - (W > 1e-6 ? CROWN * (z / W) ** 2 : 0);
  const pts = [];
  for (let k = 0; k <= 5; k++) {
    const z = (zi * k) / 5;
    pts.push([z, topAt(z)]);
  }
  for (let k = 1; k <= 2; k++) {
    const z = zi + ((Wt - zi) * k) / 2;
    pts.push([z, topAt(z)]);
  }
  const yEdge = topAt(Wt);
  const ysh = Math.max(yt - 0.09, YD + 0.05);
  for (let k = 1; k <= 5; k++) {
    const a = ((k / 5) * Math.PI) / 2;
    pts.push([Wt + (W - Wt) * Math.sin(a), ysh + (yEdge - ysh) * Math.cos(a)]);
  }
  const sideZ = (y) => W - 0.05 * s * Math.pow(Math.max(0, (ysh - y) / (ysh - 0.27)), 1.6);
  for (let k = 1; k <= 6; k++) {
    const y = ysh + ((YD - ysh) * k) / 6;
    pts.push([sideZ(y), y]);
  }
  pts.push([sideZ(YD - 0.008), YD - 0.008]);
  pts.push([sideZ(0.31), 0.31]);
  const zc = sideZ(0.31);
  pts.push([zc - 0.05 * s, yb + 0.012]);
  pts.push([zc - 0.11 * s, yb]);
  pts.push([0, yb]);
  for (const p of pts) {
    if (p[1] < yb) p[1] = yb;
    p[0] = Math.max(0, p[0]);
  }
  return pts;
}

function doorIndex(d, sign) {
  return d + (sign > 0 ? 0 : 2);
}

// What each patch of the lower body is (cell j sits between section points j and j+1).
function lowerLabel(x, j, sign) {
  if (j >= 20) return 'under';
  for (let d = 0; d < 2; d++) {
    const s = DOOR_SPANS[d];
    const inDoor = x > s.rear + GAP && x < s.front - GAP;
    const nearDoor = x > s.rear - GAP && x < s.front + GAP;
    if (j >= 5 && j <= 17) {
      if (inDoor) return 'door' + doorIndex(d, sign);
      if (nearDoor) return 'gap';
    }
    if (j === 18 && nearDoor) return 'gap';
  }
  if (j < 5 && x > OPEN_R && x < OPEN_F) return null; // the open cabin
  return 'body';
}

// Glass house cross-section (left half), from the roof centre line down to the base on the body rail.
// Point index ranges: 0-6 roof / windscreen, 7-11 roof edge, 12-17 side (window rows 12-15).
function upperSection(x) {
  const W = halfWidth(x);
  const base = topY(x) - CROWN * (GH_ZB / Math.max(W, 0.1)) ** 2 - 0.004;
  const h = Math.max(0, roofY(x) - base);
  const c = Math.min(0.055, 0.5 * h);
  const crownR = Math.min(0.03, 0.3 * h);
  const yTopAt = (z) => base + h - crownR * (z / GH_ZS) ** 2;
  const zTopEdge = GH_ZS - c;
  const yTopEdge = yTopAt(zTopEdge);
  const y1 = Math.max(base, yTopEdge - c);
  const pts = [];
  for (const f of [0, 0.25, 0.5, 0.7, 0.85, 0.95, 1]) {
    const z = zTopEdge * f;
    pts.push([z, yTopAt(z)]);
  }
  for (let k = 1; k <= 5; k++) {
    const a = ((k / 5) * Math.PI) / 2;
    pts.push([zTopEdge + c * Math.sin(a), y1 + (yTopEdge - y1) * Math.cos(a)]);
  }
  for (const f of [0.1, 0.3, 0.5, 0.7, 0.9, 1.0]) {
    pts.push([GH_ZS + (GH_ZB - GH_ZS) * Math.pow(f, 1.4), y1 + (base - y1) * f]);
  }
  return pts;
}

function upperLabel(x, j, sign) {
  if (j <= 5) {
    if (x > WS_TOP || x < RW_TOP) return j === 5 ? 'frit' : 'glass';
    return 'roof';
  }
  if (j <= 10) return 'roof';
  for (let d = 0; d < 2; d++) {
    const s = DOOR_SPANS[d];
    const k = doorIndex(d, sign);
    if (x > s.rear + GAP && x < s.front - GAP) {
      return j >= 12 && j <= 15 && x > s.win[0] && x < s.win[1] ? 'dglass' + k : 'dframe' + k;
    }
    if (x > s.rear - GAP && x < s.front + GAP) return 'gap';
  }
  if (x > DOOR_SPANS[1].front && x < DOOR_SPANS[0].rear) return 'pillar';
  return 'roof';
}

// Positions along the car where cross-sections are taken. Panel edges get exact stations.
function stations() {
  const keys = [X_FRONT, X_REAR, OPEN_F, OPEN_R, WS_TOP, RW_TOP, GH_F, GH_R];
  for (const d of DOOR_SPANS) {
    keys.push(d.front - GAP, d.front + GAP, d.rear - GAP, d.rear + GAP, ...d.win);
  }
  const extra = [];
  for (let x = X_REAR; x <= X_FRONT; x += 0.04) extra.push(x);
  const xf = X_FRONT - ROUND_F;
  const xr = X_REAR + ROUND_R;
  for (let k = 0; k <= 18; k++) {
    const u = 1 - (1 - k / 18) ** 2.2;
    extra.push(xf + ROUND_F * u, xr - ROUND_R * u);
  }
  for (const cx of [WHEEL_X, -WHEEL_X]) {
    for (let k = 0; k <= 28; k++) extra.push(cx + ARCH_R * Math.cos((k / 28) * Math.PI));
    extra.push(cx + ARCH_R + 0.003, cx - ARCH_R - 0.003);
  }
  const all = keys.concat(extra.filter((x) => x <= X_FRONT && x >= X_REAR && keys.every((k) => Math.abs(k - x) > 0.004)));
  all.sort((a, b) => a - b);
  const out = [];
  for (const x of all) if (!out.length || x - out[out.length - 1] > 0.0008) out.push(x);
  return out;
}

// A surface swept along the car: cross-sections at each station, mirrored to both sides.
// Every cell gets a label; patches with the same label can be pulled out as their own mesh.
function loft(xs, sectionFn, labelFn, sideIndex) {
  const N = xs.length;
  const secs = xs.map(sectionFn);
  const M = secs[0].length;
  const pos = new Float32Array(2 * N * M * 3);
  const vid = (s, i, j) => (s * N + i) * M + j;
  for (let s = 0; s < 2; s++) {
    const sg = s === 0 ? 1 : -1;
    for (let i = 0; i < N; i++) {
      for (let j = 0; j < M; j++) {
        const k = vid(s, i, j) * 3;
        pos[k] = xs[i];
        pos[k + 1] = secs[i][j][1];
        pos[k + 2] = sg * secs[i][j][0];
      }
    }
  }
  let flip = false;
  const cellTris = (s, i, j) => {
    const a = vid(s, i, j);
    const b = vid(s, i + 1, j);
    const c = vid(s, i + 1, j + 1);
    const d = vid(s, i, j + 1);
    return (s === 0) !== flip ? [a, b, d, b, c, d] : [a, d, b, b, d, c];
  };
  const all = [];
  for (let s = 0; s < 2; s++) for (let i = 0; i < N - 1; i++) for (let j = 0; j < M - 1; j++) all.push(...cellTris(s, i, j));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(all);
  g.computeVertexNormals();
  const nrm = g.getAttribute('normal').array;
  // Make the normals point outward.
  const probe = vid(0, Math.floor(N / 2), sideIndex) * 3;
  if (nrm[probe + 2] < 0) {
    flip = true;
    for (let k = 0; k < nrm.length; k++) nrm[k] = -nrm[k];
  }
  for (let k = 0; k < nrm.length; k += 3) {
    if (nrm[k] * nrm[k] + nrm[k + 1] * nrm[k + 1] + nrm[k + 2] * nrm[k + 2] < 0.5) {
      nrm[k] = 0;
      nrm[k + 1] = 1;
      nrm[k + 2] = 0;
    }
  }
  g.dispose();

  const labels = [];
  for (let s = 0; s < 2; s++) {
    const sg = s === 0 ? 1 : -1;
    for (let i = 0; i < N - 1; i++) {
      for (let j = 0; j < M - 1; j++) labels.push(labelFn((xs[i] + xs[i + 1]) / 2, j, sg));
    }
  }
  const labelAt = (s, i, j) => {
    if (i < 0 || i >= N - 1 || j >= M - 1) return null;
    if (j < 0) return labelAt(1 - s, i, 0); // across the centre line
    return labels[(s * (N - 1) + i) * (M - 1) + j];
  };

  // Pull out the cells whose label passes `pred` as one geometry. `offset` moves it along the normal
  // (negative = inward); `inner` flips it so it faces the other way (for inside skins).
  function extract(pred, opt = {}) {
    const off = opt.offset || 0;
    const inner = !!opt.inner;
    const map = new Map();
    const P = [];
    const Nn = [];
    const I = [];
    const add = (v) => {
      let r = map.get(v);
      if (r === undefined) {
        r = P.length / 3;
        map.set(v, r);
        const nx = nrm[v * 3];
        const ny = nrm[v * 3 + 1];
        const nz = nrm[v * 3 + 2];
        P.push(pos[v * 3] + nx * off, pos[v * 3 + 1] + ny * off, pos[v * 3 + 2] + nz * off);
        Nn.push(inner ? -nx : nx, inner ? -ny : ny, inner ? -nz : nz);
      }
      return r;
    };
    for (let s = 0; s < 2; s++) {
      for (let i = 0; i < N - 1; i++) {
        for (let j = 0; j < M - 1; j++) {
          if (!pred(labelAt(s, i, j))) continue;
          const t = cellTris(s, i, j);
          if (inner) [t[1], t[2], t[4], t[5]] = [t[2], t[1], t[5], t[4]];
          for (const v of t) I.push(add(v));
        }
      }
    }
    if (!I.length) return null;
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    out.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3));
    out.setIndex(I);
    return out;
  }

  // Inward walls along the edges between `inPred` cells and `outPred` neighbours (door edges, jambs).
  function walls(inPred, outPred, depth) {
    const P = [];
    const quad = (v1, v2) => {
      const p = (v, d) => [pos[v * 3] - nrm[v * 3] * d, pos[v * 3 + 1] - nrm[v * 3 + 1] * d, pos[v * 3 + 2] - nrm[v * 3 + 2] * d];
      const a = p(v1, 0);
      const b = p(v2, 0);
      const c = p(v2, depth);
      const d = p(v1, depth);
      P.push(...a, ...b, ...c, ...a, ...c, ...d);
    };
    for (let s = 0; s < 2; s++) {
      for (let i = 0; i < N - 1; i++) {
        for (let j = 0; j < M - 1; j++) {
          if (!inPred(labelAt(s, i, j))) continue;
          if (outPred(labelAt(s, i - 1, j))) quad(vid(s, i, j), vid(s, i, j + 1));
          if (outPred(labelAt(s, i + 1, j))) quad(vid(s, i + 1, j), vid(s, i + 1, j + 1));
          if (j > 0 && outPred(labelAt(s, i, j - 1))) quad(vid(s, i, j), vid(s, i + 1, j));
          if (outPred(labelAt(s, i, j + 1))) quad(vid(s, i, j + 1), vid(s, i + 1, j + 1));
        }
      }
    }
    if (!P.length) return null;
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    out.computeVertexNormals();
    return out;
  }

  return { extract, walls };
}

function tag(obj, part, extra) {
  obj.traverse((o) => {
    if (o.isMesh) {
      o.userData.part = part;
      if (extra) Object.assign(o.userData, extra);
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return obj;
}

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

// Instrument cluster: two simple dials and a gear letter. No logos.
function clusterTexture() {
  return canvasTexture(512, 192, (g, w, h) => {
    g.fillStyle = '#06080c';
    g.fillRect(0, 0, w, h);
    const dial = (cx, label, frac) => {
      g.lineCap = 'round';
      g.lineWidth = 10;
      g.strokeStyle = '#1d2733';
      g.beginPath();
      g.arc(cx, 104, 70, Math.PI * 0.8, Math.PI * 2.2);
      g.stroke();
      g.strokeStyle = '#4aa8ff';
      g.beginPath();
      g.arc(cx, 104, 70, Math.PI * 0.8, Math.PI * (0.8 + 1.4 * frac));
      g.stroke();
      g.fillStyle = '#e8f1ff';
      g.font = 'bold 40px sans-serif';
      g.textAlign = 'center';
      g.fillText(label[0], cx, 112);
      g.fillStyle = '#7f93a8';
      g.font = '18px sans-serif';
      g.fillText(label[1], cx, 140);
    };
    dial(110, ['0', 'km/h'], 0.02);
    dial(402, ['78%', 'battery'], 0.78);
    g.fillStyle = '#9fd0ff';
    g.font = 'bold 44px sans-serif';
    g.textAlign = 'center';
    g.fillText('P', 256, 112);
    g.fillStyle = '#56687a';
    g.font = '18px sans-serif';
    g.fillText('22°C', 256, 146);
  });
}

// Centre screen: generic map and a few tiles.
function screenTexture() {
  return canvasTexture(512, 320, (g, w, h) => {
    g.fillStyle = '#0b1220';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#13243a';
    roundRect(g, 14, 14, 320, 292, 14);
    g.fill();
    g.strokeStyle = '#2a4466';
    g.lineWidth = 6;
    for (const [x1, y1, x2, y2] of [[30, 260, 300, 60], [40, 90, 320, 200], [150, 20, 190, 300]]) {
      g.beginPath();
      g.moveTo(x1, y1);
      g.lineTo(x2, y2);
      g.stroke();
    }
    g.strokeStyle = '#4aa8ff';
    g.lineWidth = 8;
    g.beginPath();
    g.moveTo(80, 270);
    g.quadraticCurveTo(170, 170, 260, 80);
    g.stroke();
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(80, 270, 10, 0, Math.PI * 2);
    g.fill();
    const tiles = [['#1f3b2e', '♪'], ['#3a2a1a', '22°'], ['#2a2440', '⚙']];
    tiles.forEach(([col, txt], i) => {
      g.fillStyle = col;
      roundRect(g, 348, 14 + i * 100, 150, 88, 14);
      g.fill();
      g.fillStyle = '#e8eef6';
      g.font = 'bold 38px sans-serif';
      g.textAlign = 'center';
      g.fillText(txt, 423, 72 + i * 100);
    });
  });
}

export function buildCar() {
  const car = new THREE.Group();
  car.name = 'car';

  // ---------- Materials ----------
  const paint = new THREE.MeshPhysicalMaterial({
    color: 0xc8102e, metalness: 0.5, roughness: 0.34, clearcoat: 1, clearcoatRoughness: 0.16, side: THREE.DoubleSide,
  });
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0x0e151d, metalness: 0, roughness: 0.03, transparent: true, opacity: 0.5,
    side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.2,
  });
  const trimBlack = new THREE.MeshStandardMaterial({ color: 0x111316, roughness: 0.5, metalness: 0.2, side: THREE.DoubleSide });
  const gapMat = new THREE.MeshBasicMaterial({ color: 0x050607, side: THREE.DoubleSide });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xe8ecf0, roughness: 0.12, metalness: 1 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xbfc5cc, roughness: 0.25, metalness: 0.95 });
  const rimDark = new THREE.MeshStandardMaterial({ color: 0x2a2d31, roughness: 0.4, metalness: 0.8 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.92, metalness: 0 });
  const discMat = new THREE.MeshStandardMaterial({ color: 0x6d7278, roughness: 0.45, metalness: 0.9 });
  const caliperMat = new THREE.MeshStandardMaterial({ color: 0xd9a21b, roughness: 0.35, metalness: 0.3 });
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xf4f7ff, emissive: 0xfff6e0, emissiveIntensity: 0.35, roughness: 0.1, metalness: 0.3,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0x7a0008, emissive: 0xff1a1a, emissiveIntensity: 0.6, roughness: 0.2, metalness: 0.2,
  });
  // Interior
  const trimDark = new THREE.MeshStandardMaterial({ color: 0x2a2d33, roughness: 0.8, metalness: 0.05, side: THREE.DoubleSide });
  const trimLight = new THREE.MeshStandardMaterial({ color: 0xcfc8bc, roughness: 0.92, metalness: 0, side: THREE.DoubleSide });
  const carpet = new THREE.MeshStandardMaterial({ color: 0x1d2024, roughness: 1, metalness: 0 });
  const leather = new THREE.MeshStandardMaterial({ color: 0xb08f6c, roughness: 0.62, metalness: 0 });
  const leatherDark = new THREE.MeshStandardMaterial({ color: 0x2f2b28, roughness: 0.7, metalness: 0 });
  const alu = new THREE.MeshStandardMaterial({ color: 0xa9b0b8, roughness: 0.3, metalness: 0.9 });
  const clusterTex = clusterTexture();
  const screenTex = screenTexture();
  const clusterMat = new THREE.MeshStandardMaterial({ map: clusterTex, emissive: 0xffffff, emissiveMap: clusterTex, emissiveIntensity: 0.7, roughness: 0.3 });
  const screenMat = new THREE.MeshStandardMaterial({ map: screenTex, emissive: 0xffffff, emissiveMap: screenTex, emissiveIntensity: 0.7, roughness: 0.3 });

  const add = (geo, mat, part, extra, parent = car) => {
    if (!geo) return null;
    const m = new THREE.Mesh(geo, mat);
    tag(m, part, extra);
    parent.add(m);
    return m;
  };

  // ---------- Body surfaces ----------
  const xs = stations();
  const lower = loft(xs, lowerSection, lowerLabel, 15);
  const upper = loft(xs.filter((x) => x >= GH_R - 1e-6 && x <= GH_F + 1e-6), upperSection, upperLabel, 14);

  const bodyMesh = add(lower.extract((l) => l === 'body'), paint, 'body');
  const gapMesh = add(lower.extract((l) => l === 'gap'), gapMat, 'body');
  add(lower.extract((l) => l === 'under'), trimBlack, 'body');
  add(lower.walls((l) => l === 'body' || l === 'gap', (l) => !!l && l.startsWith('door'), DOOR_DEPTH), paint, 'body');

  add(upper.extract((l) => l === 'roof'), paint, 'roof');
  add(upper.extract((l) => l === 'roof', { offset: -0.015, inner: true }), trimLight, 'cabin');
  add(upper.extract((l) => l === 'pillar' || l === 'gap'), trimBlack, 'roof');
  add(upper.extract((l) => l === 'frit'), trimBlack, 'glass');
  const glassMeshes = [];
  glassMeshes.push(add(upper.extract((l) => l === 'glass'), glass, 'glass'));

  // ---------- Doors ----------
  const doors = [];
  for (let k = 0; k < 4; k++) {
    const d = k % 2;
    const sign = k < 2 ? 1 : -1;
    const span = DOOR_SPANS[d];
    const hinge = new THREE.Vector3(span.front, 0.7, sign * halfWidth(span.front));
    const group = new THREE.Group();
    group.position.copy(hinge);
    group.name = 'door' + k;
    const lab = 'door' + k;
    const info = { door: k };
    const parts = [
      [lower.extract((l) => l === lab), paint, 'door'],
      [lower.extract((l) => l === lab, { offset: -DOOR_DEPTH, inner: true }), trimDark, 'door'],
      [lower.walls((l) => l === lab, (l) => l !== lab, DOOR_DEPTH), paint, 'door'],
      [upper.extract((l) => l === 'dframe' + k), trimBlack, 'door'],
      [upper.extract((l) => l === 'dglass' + k), glass, 'glass'],
    ];
    for (const [geo, mat, part] of parts) {
      if (!geo) continue;
      geo.translate(-hinge.x, -hinge.y, -hinge.z);
      const m = add(geo, mat, part, part === 'door' ? info : null, group);
      if (part === 'glass') glassMeshes.push(m);
    }
    car.add(group);
    doors.push({ group, sign, maxAngle: span.maxAngle, t: 0, open: false, span });
  }

  // Raycasting against the finished surfaces places lamps, handles and trim exactly on the body.
  car.updateMatrixWorld(true);
  const surf = [bodyMesh, gapMesh, ...doors.map((d) => d.group.children[0])].filter(Boolean);
  const caster = new THREE.Raycaster();
  function onSurface(origin, dir) {
    caster.set(origin, dir.clone().normalize());
    const hit = caster.intersectObjects(surf, false).pop(); // the last hit is the outer skin
    if (!hit) return null;
    const n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
    if (n.dot(dir) < 0) n.negate();
    return { point: hit.point.clone(), normal: n, object: hit.object };
  }
  function strip(origin, angles, yFn, offset) {
    const pts = [];
    for (let i = 0; i < angles.length; i++) {
      const a = angles[i];
      const o = origin.clone();
      o.y = yFn(i / (angles.length - 1));
      const h = onSurface(o, new THREE.Vector3(Math.cos(a), 0, Math.sin(a)));
      if (h) pts.push(h.point.add(h.normal.multiplyScalar(offset)));
    }
    return pts;
  }
  const range = (a0, a1, n) => Array.from({ length: n }, (_, i) => a0 + ((a1 - a0) * i) / (n - 1));
  const deg = Math.PI / 180;

  // ---------- Lights ----------
  const headlights = new THREE.Group();
  const headPos = [];
  for (const sign of [1, -1]) {
    const angs = range(16 * deg, 60 * deg, 14).map((a) => sign * a);
    const lens = strip(new THREE.Vector3(1.55, 0, 0), angs, (t) => 0.69 - 0.03 * t, 0.002);
    const drl = strip(new THREE.Vector3(1.55, 0, 0), angs, (t) => 0.645 - 0.025 * t, 0.002);
    if (lens.length > 3) {
      headlights.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lens), 40, 0.03, 12), headMat));
      headPos.push(lens[Math.floor(lens.length / 2)].clone());
    }
    if (drl.length > 3) headlights.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(drl), 40, 0.009, 8), headMat));
  }
  tag(headlights, 'headlight');
  car.add(headlights);

  const taillights = new THREE.Group();
  const tailBar = strip(new THREE.Vector3(-1.55, 0, 0), range(122 * deg, 238 * deg, 31), () => 0.855, 0.002);
  if (tailBar.length > 3) taillights.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(tailBar), 80, 0.016, 8), tailMat));
  for (const sign of [1, -1]) {
    const angs = range(150 * deg, 120 * deg, 8).map((a) => sign * a);
    const p = strip(new THREE.Vector3(-1.55, 0, 0), angs, () => 0.82, 0.002);
    if (p.length > 3) taillights.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 20, 0.03, 10), tailMat));
  }
  tag(taillights, 'taillight');
  car.add(taillights);

  // ---------- Grille and front intake ----------
  const grille = new THREE.Group();
  const nose = onSurface(new THREE.Vector3(1.6, 0.5, 0), new THREE.Vector3(1, 0, 0));
  const nx = nose ? nose.point.x : X_FRONT;
  const frame = new THREE.Mesh(new RoundedBoxGeometry(0.06, 0.16, 0.74, 3, 0.03), trimBlack);
  frame.position.set(nx - 0.015, 0.5, 0);
  grille.add(frame);
  for (let i = 0; i < 4; i++) {
    const slat = new THREE.Mesh(new RoundedBoxGeometry(0.02, 0.014, 0.68, 2, 0.006), chrome);
    slat.position.set(nx + 0.016, 0.445 + i * 0.037, 0);
    grille.add(slat);
  }
  const intake = new THREE.Mesh(new RoundedBoxGeometry(0.06, 0.07, 1.0, 3, 0.03), trimBlack);
  intake.position.set(nx - 0.03, 0.37, 0);
  grille.add(intake);
  tag(grille, 'grille');
  car.add(grille);

  // ---------- Exhaust and rear diffuser ----------
  const exhaust = new THREE.Group();
  for (const sign of [1, -1]) {
    const back = onSurface(new THREE.Vector3(-1.6, 0.4, sign * 0.48), new THREE.Vector3(-1, 0, 0));
    const ex = back ? back.point.x : X_REAR;
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.12, 24, 1, true), chrome);
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(ex - 0.0, 0.335, sign * 0.48);
    const inner = new THREE.Mesh(new THREE.CircleGeometry(0.037, 24), trimBlack);
    inner.rotation.y = -Math.PI / 2;
    inner.position.set(ex - 0.055, 0.335, sign * 0.48);
    exhaust.add(pipe, inner);
  }
  tag(exhaust, 'exhaust');
  car.add(exhaust);
  // Blank number-plate holder (no text).
  const plateAt = onSurface(new THREE.Vector3(-1.6, 0.6, 0), new THREE.Vector3(-1, 0, 0));
  if (plateAt) {
    const plate = new THREE.Mesh(new RoundedBoxGeometry(0.03, 0.13, 0.5, 2, 0.012),
      new THREE.MeshStandardMaterial({ color: 0x2a2e34, roughness: 0.6, metalness: 0.3 }));
    plate.position.copy(plateAt.point).add(new THREE.Vector3(-0.004, 0, 0));
    tag(plate, 'trunk');
    car.add(plate);
  }
  const diffuser = new THREE.Mesh(new RoundedBoxGeometry(0.3, 0.05, 1.2, 2, 0.02), trimBlack);
  diffuser.position.set(-1.93, 0.33, 0);
  tag(diffuser, 'bumper');
  car.add(diffuser);

  // ---------- Door handles and mirrors (they move with the doors) ----------
  const handleGeo = new RoundedBoxGeometry(0.17, 0.028, 0.03, 2, 0.012);
  for (const d of doors) {
    const xh = d.span.rear + 0.2;
    const h = onSurface(new THREE.Vector3(xh, 0.82, 0), new THREE.Vector3(0, 0, d.sign));
    if (h) {
      const m = new THREE.Mesh(handleGeo, chrome);
      m.position.copy(d.group.worldToLocal(h.point.clone().add(h.normal.clone().multiplyScalar(0.006))));
      tag(m, 'door', { door: doors.indexOf(d) });
      d.group.add(m);
    }
    // Inside: armrest and pull handle on the door card.
    const inner = d.group.children[1];
    if (inner) {
      caster.set(new THREE.Vector3(xh + 0.25, 0.68, 0), new THREE.Vector3(0, 0, d.sign));
      const hit = caster.intersectObject(inner, false)[0];
      if (hit) {
        const arm = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.045, 0.08, 2, 0.02), leatherDark);
        arm.position.copy(d.group.worldToLocal(hit.point.clone().add(new THREE.Vector3(-0.02, 0, -d.sign * 0.035))));
        tag(arm, 'door', { door: doors.indexOf(d) });
        d.group.add(arm);
        const pull = new THREE.Mesh(new RoundedBoxGeometry(0.1, 0.025, 0.03, 2, 0.01), alu);
        pull.position.copy(d.group.worldToLocal(hit.point.clone().add(new THREE.Vector3(0.12, 0.13, -d.sign * 0.012))));
        tag(pull, 'door', { door: doors.indexOf(d) });
        d.group.add(pull);
      }
    }
  }
  const mirrorParts = [];
  const housingGeo = new RoundedBoxGeometry(0.13, 0.11, 0.21, 3, 0.045);
  for (const d of doors.filter((x) => x.span === DOOR_SPANS[0])) {
    const g = new THREE.Group();
    const zOut = d.sign * (halfWidth(0.6) + 0.07);
    const housing = new THREE.Mesh(housingGeo, paint);
    housing.position.set(0.58, 1.0, zOut);
    const stalk = new THREE.Mesh(new RoundedBoxGeometry(0.1, 0.04, 0.2, 2, 0.015), trimBlack);
    stalk.position.set(0.6, 0.96, d.sign * (GH_ZB + 0.08));
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.08), chrome);
    face.rotation.y = -Math.PI / 2;
    face.position.set(0.513, 1.0, zOut);
    g.add(housing, stalk, face);
    tag(g, 'mirror');
    for (const c of [...g.children]) {
      const wp = c.position.clone();
      c.position.copy(d.group.worldToLocal(wp));
      d.group.add(c);
    }
    mirrorParts.push({ door: d, local: d.group.worldToLocal(new THREE.Vector3(0.58, 1.07, zOut)) });
  }

  // ---------- Wheel arch liners ----------
  const linerGeo = new THREE.CylinderGeometry(ARCH_R - 0.004, ARCH_R - 0.004, 0.36, 40, 1, true, Math.PI / 2, Math.PI);
  linerGeo.rotateX(Math.PI / 2);
  for (const x of [WHEEL_X, -WHEEL_X]) {
    for (const sign of [1, -1]) {
      const l = new THREE.Mesh(linerGeo, trimBlack);
      l.position.set(x, ARCH_Y, sign * 0.74);
      l.receiveShadow = true;
      car.add(l);
    }
  }

  // ---------- Wheels ----------
  const tyreProfile = [
    [0.22, -0.12], [0.3, -0.12], [0.33, -0.108], [0.34, -0.085], [0.34, 0.085], [0.33, 0.108], [0.3, 0.12], [0.22, 0.12],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const tyreGeo = new THREE.LatheGeometry(tyreProfile, 56);
  tyreGeo.rotateX(Math.PI / 2);
  const grooveGeo = new THREE.TorusGeometry(0.341, 0.004, 6, 56);
  const barrelGeo = new THREE.CylinderGeometry(0.225, 0.225, 0.2, 40, 1, true);
  barrelGeo.rotateX(Math.PI / 2);
  const lipGeo = new THREE.TorusGeometry(0.215, 0.014, 8, 48);
  const spokeGeo = new RoundedBoxGeometry(0.032, 0.17, 0.028, 2, 0.01);
  const hubGeo = new THREE.CylinderGeometry(0.045, 0.05, 0.04, 20);
  hubGeo.rotateX(Math.PI / 2);
  const discGeo = new THREE.CylinderGeometry(0.17, 0.17, 0.025, 36);
  discGeo.rotateX(Math.PI / 2);
  const caliperGeo = new RoundedBoxGeometry(0.1, 0.16, 0.06, 2, 0.02);

  const wheels = [];
  for (const x of [WHEEL_X, -WHEEL_X]) {
    for (const side of [1, -1]) {
      const pivot = new THREE.Group();
      pivot.position.set(x, WHEEL_R, side * TRACK_Z);
      if (side < 0) pivot.rotation.y = Math.PI;
      const spinner = new THREE.Group();
      pivot.add(spinner);

      const tyre = new THREE.Group();
      tyre.add(new THREE.Mesh(tyreGeo, rubber));
      for (const gz of [-0.04, 0.04]) {
        const groove = new THREE.Mesh(grooveGeo, trimBlack);
        groove.position.z = gz;
        tyre.add(groove);
      }
      tag(tyre, 'tyre');

      const rim = new THREE.Group();
      rim.add(new THREE.Mesh(barrelGeo, rimDark));
      const disc = new THREE.Mesh(discGeo, discMat);
      disc.position.z = -0.02;
      rim.add(disc);
      const lip = new THREE.Mesh(lipGeo, rimMat);
      lip.position.z = 0.1;
      rim.add(lip);
      for (let i = 0; i < 10; i++) {
        const a = (Math.floor(i / 2) / 5) * Math.PI * 2 + (i % 2 ? 0.13 : -0.13);
        const sp = new THREE.Mesh(spokeGeo, rimMat);
        sp.position.set(Math.sin(a) * 0.125, Math.cos(a) * 0.125, 0.085);
        sp.rotation.z = -a;
        rim.add(sp);
      }
      const hub = new THREE.Mesh(hubGeo, chrome);
      hub.position.z = 0.09;
      rim.add(hub);
      tag(rim, 'rim');
      spinner.add(tyre, rim);

      // The brake caliper stays put while the wheel turns.
      const caliper = new THREE.Mesh(caliperGeo, caliperMat);
      caliper.position.set(x > 0 ? -0.13 : 0.13, 0.04, 0.0);
      tag(caliper, 'rim');
      pivot.add(caliper);

      car.add(pivot);
      wheels.push({ pivot, spinner, side });
    }
  }

  // ---------- Interior ----------
  const interior = new THREE.Group();
  interior.name = 'interior';
  car.add(interior);
  const box = (w, h, d, mat, x, y, z, part, r = 0.02) => {
    const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2, h / 2, d / 2)), mat);
    m.position.set(x, y, z);
    tag(m, part);
    interior.add(m);
    return m;
  };

  // Floor (narrower over the rear wheels), centre tunnel, parcel shelf, rear side trims.
  box(1.72, 0.03, 1.64, carpet, -0.06, 0.345, 0, 'cabin', 0.01);
  box(0.7, 0.03, 1.16, carpet, -1.27, 0.345, 0, 'cabin', 0.01);
  box(1.1, 0.08, 0.24, carpet, 0.2, 0.39, 0, 'cabin');
  box(0.22, 0.02, 1.4, trimDark, -1.51, 0.915, 0, 'cabin', 0.008);
  for (const sign of [1, -1]) box(0.24, 0.44, 0.02, trimDark, -1.5, 0.68, sign * 0.79, 'cabin', 0.008);

  // Dashboard: side profile extruded across the car.
  const dashShape = new THREE.Shape();
  dashShape.moveTo(0.86, 0.5);
  dashShape.lineTo(0.86, 0.885);
  dashShape.quadraticCurveTo(0.7, 0.915, 0.52, 0.915);
  dashShape.quadraticCurveTo(0.42, 0.912, 0.42, 0.85);
  dashShape.quadraticCurveTo(0.42, 0.76, 0.47, 0.7);
  dashShape.lineTo(0.62, 0.52);
  dashShape.lineTo(0.86, 0.5);
  const dashGeo = new THREE.ExtrudeGeometry(dashShape, {
    depth: 1.32, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.015, bevelSegments: 3, curveSegments: 16,
  });
  dashGeo.translate(0, 0, -0.66);
  const dash = new THREE.Mesh(dashGeo, trimDark);
  tag(dash, 'dashboard');
  interior.add(dash);
  box(0.012, 0.022, 1.3, alu, 0.43, 0.8, 0, 'dashboard', 0.006);
  for (const z of [-0.55, -0.12, 0.12, 0.55]) box(0.02, 0.04, 0.16, trimBlack, 0.425, 0.86, z, 'dashboard', 0.01);
  // Cluster hood and the two screens.
  box(0.14, 0.03, 0.36, trimDark, 0.52, 1.005, -0.37, 'dashboard', 0.015);
  const clusterHolder = new THREE.Group();
  clusterHolder.position.set(0.49, 0.95, -0.37);
  clusterHolder.rotation.z = -0.35;
  const cluster = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.1125), clusterMat);
  cluster.rotation.y = -Math.PI / 2;
  clusterHolder.add(cluster);
  tag(clusterHolder, 'dashboard');
  interior.add(clusterHolder);
  const screenHolder = new THREE.Group();
  screenHolder.position.set(0.52, 1.0, 0);
  screenHolder.rotation.z = -0.22;
  const screenBack = new THREE.Mesh(new RoundedBoxGeometry(0.02, 0.2, 0.32, 2, 0.008), trimBlack);
  screenBack.position.x = 0.012;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.1875), screenMat);
  screen.rotation.y = -Math.PI / 2;
  screenHolder.add(screenBack, screen);
  const stem = new THREE.Mesh(new RoundedBoxGeometry(0.03, 0.08, 0.06, 2, 0.01), trimBlack);
  stem.position.set(0.03, -0.11, 0);
  screenHolder.add(stem);
  tag(screenHolder, 'dashboard');
  interior.add(screenHolder);

  // Steering wheel (driver on the left), on a column that runs into the dashboard.
  const steerTilt = new THREE.Group();
  steerTilt.position.set(0.28, 0.88, -0.37);
  steerTilt.rotation.z = -0.42;
  const steerFace = new THREE.Group();
  steerFace.rotation.y = -Math.PI / 2;
  steerTilt.add(steerFace);
  const steerSpin = new THREE.Group();
  steerFace.add(steerSpin);
  steerSpin.add(new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.022, 14, 64), leatherDark));
  const hubS = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.05, 28), trimDark);
  hubS.rotation.x = Math.PI / 2;
  steerSpin.add(hubS);
  for (const a of [0, Math.PI, -Math.PI / 2]) {
    const sp = new THREE.Mesh(new RoundedBoxGeometry(0.12, 0.035, 0.02, 2, 0.01), alu);
    sp.position.set(Math.cos(a) * 0.11, Math.sin(a) * 0.11, 0);
    sp.rotation.z = a;
    steerSpin.add(sp);
  }
  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.24, 16), trimDark);
  column.rotation.x = Math.PI / 2;
  column.position.z = -0.13;
  steerFace.add(column);
  tag(steerTilt, 'steering');
  interior.add(steerTilt);

  // Seats.
  function seat(width, cushionH, headrests, bolsters) {
    const g = new THREE.Group();
    const cushion = new THREE.Mesh(new RoundedBoxGeometry(0.5, cushionH, width, 3, 0.045), leather);
    cushion.position.set(0, cushionH / 2, 0);
    g.add(cushion);
    const back = new THREE.Group();
    back.position.set(-0.24, cushionH * 0.7, 0);
    back.rotation.z = 0.26;
    g.add(back);
    const pad = new THREE.Mesh(new RoundedBoxGeometry(0.11, 0.6, width * (bolsters ? 0.82 : 0.98), 3, 0.045), leather);
    pad.position.set(0, 0.32, 0);
    back.add(pad);
    if (bolsters) {
      for (const sz of [1, -1]) {
        const b = new THREE.Mesh(new RoundedBoxGeometry(0.15, 0.56, 0.08, 3, 0.035), leatherDark);
        b.position.set(0.02, 0.3, sz * (width / 2 - 0.035));
        back.add(b);
        const cb = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.05, 0.07, 3, 0.022), leatherDark);
        cb.position.set(0.0, cushionH + 0.01, sz * (width / 2 - 0.03));
        g.add(cb);
      }
    }
    for (const hz of headrests) {
      const hr = new THREE.Mesh(new RoundedBoxGeometry(0.1, 0.16, 0.25, 3, 0.04), leatherDark);
      hr.position.set(-0.01, 0.74, hz);
      back.add(hr);
    }
    return g;
  }
  for (const sign of [1, -1]) {
    const s = seat(0.5, 0.11, [0], true);
    s.position.set(-0.1, 0.4, sign * 0.37);
    tag(s, 'seat');
    interior.add(s);
    box(0.36, 0.05, 0.3, trimBlack, -0.12, 0.38, sign * 0.37, 'seat', 0.01);
  }
  const rear = seat(1.14, 0.14, [-0.38, 0, 0.38], false);
  rear.position.set(-0.95, 0.36, 0);
  rear.children[1].rotation.z = 0.22;
  for (const c of rear.children[1].children) if (c.position.y > 0.6) c.position.y = 0.68;
  tag(rear, 'seat');
  interior.add(rear);

  // Centre console with armrest and gear selector.
  box(0.78, 0.22, 0.22, trimDark, -0.04, 0.48, 0, 'console', 0.04);
  box(0.3, 0.035, 0.2, leatherDark, -0.28, 0.6, 0, 'console', 0.015);
  box(0.2, 0.3, 0.2, trimDark, 0.44, 0.62, 0, 'console', 0.04);
  const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.06, 16), alu);
  knob.position.set(0.22, 0.62, 0);
  tag(knob, 'console');
  interior.add(knob);

  // Dome light: comes on when a door is open or the camera is inside.
  const domeLight = new THREE.PointLight(0xfff1dc, 0, 3.2, 1.6);
  domeLight.position.set(-0.45, 1.28, 0);
  car.add(domeLight);
  const domeLens = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.02, 0.1, 2, 0.008),
    new THREE.MeshStandardMaterial({ color: 0xf4efe6, emissive: 0xfff1dc, emissiveIntensity: 0 }));
  domeLens.position.set(-0.45, 1.36, 0);
  tag(domeLens, 'cabin');
  car.add(domeLens);

  for (const m of glassMeshes) if (m) m.castShadow = false;
  // Two-sided panels cast shadows from their back faces to avoid speckled self-shadowing.
  for (const mat of [paint, trimBlack, trimDark, trimLight]) mat.shadowSide = THREE.BackSide;

  // ---------- Headlight beams (hidden until the lights are turned on) ----------
  const beams = [];
  for (const p of headPos) {
    const spot = new THREE.SpotLight(0xfff3d6, 0, 14, 0.42, 0.55, 1.2);
    spot.position.copy(p);
    spot.target.position.set(p.x + 5, 0, p.z * 1.2);
    car.add(spot, spot.target);
    beams.push(spot);
  }

  // Which named area of the painted body a point (in car coordinates) belongs to.
  function bodyRegion(p) {
    if (p.x > 1.95 && p.y < 0.62) return 'bumper';
    if (p.x < -1.95 && p.y < 0.8) return 'bumper';
    if (p.x > 0.84 && p.y > 0.74 && Math.abs(p.z) < 0.8) return 'hood';
    if (p.x < -1.7 && p.y > 0.88) return 'trunk';
    return 'body';
  }

  // Points used for the on-screen hint dots. Side points are mirrored to whichever side faces the camera;
  // points on a door follow the door.
  const leftHead = headPos[0] || new THREE.Vector3(2.05, 0.68, 0.55);
  const tailPt = onSurface(new THREE.Vector3(-1.55, 0.855, 0), new THREE.Vector3(Math.cos(150 * deg), 0, Math.sin(150 * deg)));
  const exPt = onSurface(new THREE.Vector3(-1.6, 0.4, 0.48), new THREE.Vector3(-1, 0, 0));
  const doorDot = [doors[0], doors[2]].map((d) => d.group.worldToLocal(new THREE.Vector3(0.12, 0.62, d.sign * (halfWidth(0.12) + 0.01))));
  const hotspots = [
    { part: 'headlight', pos: leftHead.clone().add(new THREE.Vector3(0.02, 0, 0)) },
    { part: 'grille', pos: new THREE.Vector3(nx + 0.05, 0.5, 0), center: true },
    { part: 'hood', pos: new THREE.Vector3(1.3, topY(1.3) + 0.01, 0), center: true },
    { part: 'glass', pos: new THREE.Vector3(0.45, roofY(0.45) - 0.03, 0.25), center: true },
    { part: 'mirror', objs: mirrorParts.map((m) => m.door.group), local: mirrorParts.map((m) => m.local) },
    { part: 'door', objs: [doors[0].group, doors[2].group], local: doorDot },
    { part: 'tyre', pos: new THREE.Vector3(WHEEL_X, WHEEL_R + 0.29, 0.89) },
    { part: 'rim', pos: new THREE.Vector3(-WHEEL_X, WHEEL_R, 0.9) },
    { part: 'trunk', pos: new THREE.Vector3(-1.9, topY(-1.9) + 0.01, 0), center: true },
    { part: 'taillight', pos: tailPt ? tailPt.point.add(new THREE.Vector3(-0.02, 0, 0)) : new THREE.Vector3(-2.1, 0.87, 0.56) },
    { part: 'exhaust', pos: exPt ? new THREE.Vector3(exPt.point.x - 0.07, 0.335, 0.48) : new THREE.Vector3(-2.19, 0.34, 0.48) },
    { part: 'seat', pos: new THREE.Vector3(-0.1, 0.53, 0.37), interior: true },
    { part: 'steering', pos: new THREE.Vector3(0.25, 0.9, -0.37), center: true, interior: true },
    { part: 'dashboard', pos: new THREE.Vector3(0.505, 1.0, 0.0), center: true, interior: true },
  ];

  return {
    group: car,
    paint,
    headMat,
    tailMat,
    beams,
    wheels,
    doors,
    glassMeshes: glassMeshes.filter(Boolean),
    interior: {
      steering: steerSpin,
      domeLight,
      domeLens,
      screens: [clusterMat, screenMat],
      eye: new THREE.Vector3(-0.38, 1.15, -0.37),
      look: new THREE.Vector3(1.2, 0.88, -0.2),
    },
    bodyRegion,
    hotspots,
    size: new THREE.Vector3(4.3, 1.41, 1.8),
  };
}
