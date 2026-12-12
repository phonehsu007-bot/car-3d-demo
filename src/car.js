// 用程式碼組出一台風格化的通用轎車（非任何真實品牌或車款）。
// A stylised, generic sedan built from code. Not modelled on any real brand or model.
// Units are metres. +X is the front of the car, +Y is up, +Z is the car's left side.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const WHEEL_X = 1.35;
export const WHEEL_R = 0.34;

function extrude(shape, depth, bevelT, bevelS, segs = 5) {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevelT,
    bevelSize: bevelS,
    // A negative offset keeps the side wall on the outline we drew, so parts line up with it.
    bevelOffset: -bevelS,
    bevelSegments: segs,
    curveSegments: 24,
  });
  g.translate(0, 0, -depth / 2);
  g.computeVertexNormals();
  return g;
}

function tag(obj, part) {
  obj.traverse((o) => {
    if (o.isMesh) {
      o.userData.part = part;
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return obj;
}

// Thin strip following a curve, pushed outward from it (used for the windscreen and rear glass).
function bandShape(curve, t0, t1, offset, thickness, n = 32) {
  const outer = [];
  const inner = [];
  for (let i = 0; i <= n; i++) {
    const t = t0 + ((t1 - t0) * i) / n;
    const p = curve.getPoint(t);
    const tg = curve.getTangent(t);
    const nx = tg.y;
    const ny = -tg.x; // outward for a path drawn front-to-back over the top
    outer.push(new THREE.Vector2(p.x + nx * (offset + thickness), p.y + ny * (offset + thickness)));
    inner.push(new THREE.Vector2(p.x + nx * offset, p.y + ny * offset));
  }
  return new THREE.Shape([...outer, ...inner.reverse()]);
}

export function buildCar() {
  const car = new THREE.Group();
  car.name = 'car';

  // ---------- Materials ----------
  const paint = new THREE.MeshPhysicalMaterial({
    color: 0xc8102e,
    metalness: 0.55,
    roughness: 0.32,
    clearcoat: 1,
    clearcoatRoughness: 0.06,
  });
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0x0b1118,
    metalness: 0.2,
    roughness: 0.04,
    clearcoat: 1,
    clearcoatRoughness: 0.02,
    envMapIntensity: 0.9,
  });
  const trimBlack = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.55, metalness: 0.2 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xe8ecf0, roughness: 0.12, metalness: 1 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xbfc5cc, roughness: 0.25, metalness: 0.95 });
  const rimDark = new THREE.MeshStandardMaterial({ color: 0x2a2d31, roughness: 0.4, metalness: 0.8 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.92, metalness: 0 });
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xf4f7ff, emissive: 0xfff6e0, emissiveIntensity: 0.35, roughness: 0.1, metalness: 0.3,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0x7a0008, emissive: 0xff1a1a, emissiveIntensity: 0.6, roughness: 0.2, metalness: 0.2,
  });

  // ---------- Body (side profile, extruded across the width) ----------
  const s = new THREE.Shape();
  const archR = 0.48;
  const archY = 0.32;
  s.moveTo(-2.05, 0.32);
  s.lineTo(-WHEEL_X - archR, archY);
  s.absarc(-WHEEL_X, archY, archR, Math.PI, 0, true);
  s.lineTo(WHEEL_X - archR, archY);
  s.absarc(WHEEL_X, archY, archR, Math.PI, 0, true);
  s.lineTo(2.0, 0.32);
  s.quadraticCurveTo(2.14, 0.33, 2.14, 0.48);
  s.lineTo(2.12, 0.66);
  s.quadraticCurveTo(2.1, 0.8, 1.92, 0.83);
  s.quadraticCurveTo(1.3, 0.9, 0.72, 0.96);
  s.lineTo(-1.55, 0.99);
  s.quadraticCurveTo(-2.0, 0.98, -2.08, 0.86);
  s.lineTo(-2.12, 0.55);
  s.quadraticCurveTo(-2.12, 0.33, -2.05, 0.32);

  const BODY_DEPTH = 1.62;
  const BODY_BT = 0.08;
  const bodyHalf = BODY_DEPTH / 2 + BODY_BT; // 0.89, where the flat side panels sit
  const body = new THREE.Mesh(extrude(s, BODY_DEPTH, BODY_BT, 0.06, 6), paint);
  body.name = 'body';
  tag(body, 'body');
  car.add(body);

  // ---------- Cabin (pillars and roof, body colour) ----------
  const windshield = new THREE.QuadraticBezierCurve(
    new THREE.Vector2(0.8, 0.9), new THREE.Vector2(0.35, 1.2), new THREE.Vector2(-0.05, 1.38));
  const roofCurve = new THREE.QuadraticBezierCurve(
    new THREE.Vector2(-0.05, 1.38), new THREE.Vector2(-0.55, 1.45), new THREE.Vector2(-1.05, 1.38));
  const rearCurve = new THREE.QuadraticBezierCurve(
    new THREE.Vector2(-1.05, 1.38), new THREE.Vector2(-1.45, 1.2), new THREE.Vector2(-1.72, 0.94));

  const c = new THREE.Shape();
  c.moveTo(0.8, 0.9);
  c.quadraticCurveTo(0.35, 1.2, -0.05, 1.38);
  c.quadraticCurveTo(-0.55, 1.45, -1.05, 1.38);
  c.quadraticCurveTo(-1.45, 1.2, -1.72, 0.94);
  c.lineTo(0.8, 0.9);
  const CAB_DEPTH = 1.3;
  const CAB_BT = 0.06;
  const cabHalf = CAB_DEPTH / 2 + CAB_BT; // 0.71
  const cabin = new THREE.Mesh(extrude(c, CAB_DEPTH, CAB_BT, 0.05, 6), paint);
  cabin.name = 'cabin';
  tag(cabin, 'roof');
  car.add(cabin);

  // ---------- Glass ----------
  const glassParts = new THREE.Group();
  const ws = new THREE.Mesh(extrude(bandShape(windshield, 0.06, 0.94, 0.004, 0.012), 1.16, 0.004, 0.004, 1), glass);
  const rw = new THREE.Mesh(extrude(bandShape(rearCurve, 0.08, 0.9, 0.004, 0.012), 1.12, 0.004, 0.004, 1), glass);
  glassParts.add(ws, rw);

  // Side windows: follow the inside of the cabin outline, split at the B-pillar.
  const upper = new THREE.CurvePath();
  upper.add(windshield);
  upper.add(roofCurve);
  upper.add(rearCurve);
  const inset = 0.085;
  const sill = 1.02;
  const top = [];
  for (let i = 0; i <= 160; i++) {
    const t = i / 160;
    const p = upper.getPointAt(t);
    const tg = upper.getTangentAt(t);
    top.push(new THREE.Vector2(p.x - tg.y * inset, p.y + tg.x * inset));
  }
  const windowShape = (xFront, xBack) => {
    const pts = top.filter((p) => p.x <= xFront && p.x >= xBack && p.y > sill + 0.03);
    const first = pts[0];
    const last = pts[pts.length - 1];
    return new THREE.Shape([
      new THREE.Vector2(first.x, sill),
      ...pts,
      new THREE.Vector2(last.x, sill),
    ].reverse());
  };
  const frontWin = windowShape(0.7, -0.42);
  const rearWin = windowShape(-0.52, -1.7);
  for (const side of [1, -1]) {
    for (const shp of [frontWin, rearWin]) {
      const g = new THREE.ExtrudeGeometry(shp, { depth: 0.006, bevelEnabled: false });
      const m = new THREE.Mesh(g, glass);
      m.position.z = side > 0 ? cabHalf + 0.001 : -cabHalf - 0.007;
      glassParts.add(m);
    }
  }
  tag(glassParts, 'glass');
  car.add(glassParts);

  // ---------- Doors (panels on both sides, with a cut-out around the rear arch) ----------
  const frontDoor = new THREE.Shape();
  frontDoor.moveTo(0.68, 0.42);
  frontDoor.lineTo(0.68, 0.78);
  frontDoor.quadraticCurveTo(0.66, 0.87, 0.56, 0.87);
  frontDoor.lineTo(-0.46, 0.87);
  frontDoor.lineTo(-0.46, 0.42);
  frontDoor.lineTo(0.68, 0.42);

  const capArch = archR + 0.06 + 0.04;
  const rearDoor = new THREE.Shape();
  const yTop = 0.87;
  const yBot = 0.42;
  const aTop = Math.asin((yTop - archY) / capArch);
  const aBot = Math.asin((yBot - archY) / capArch);
  rearDoor.moveTo(-0.5, yBot);
  rearDoor.lineTo(-0.5, yTop);
  rearDoor.lineTo(-WHEEL_X + Math.cos(aTop) * capArch, yTop);
  rearDoor.absarc(-WHEEL_X, archY, capArch, aTop, aBot, true);
  rearDoor.lineTo(-0.5, yBot);

  const doors = new THREE.Group();
  const handleGeo = new RoundedBoxGeometry(0.16, 0.035, 0.03, 2, 0.012);
  for (const side of [1, -1]) {
    for (const [shp, hx] of [[frontDoor, -0.3], [rearDoor, -1.0]]) {
      const g = new THREE.ExtrudeGeometry(shp, {
        depth: 0.01, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.012, bevelOffset: -0.012,
        bevelSegments: 2, curveSegments: 20,
      });
      const d = new THREE.Mesh(g, paint);
      d.position.z = side > 0 ? bodyHalf + 0.004 : -bodyHalf - 0.014;
      doors.add(d);
      const h = new THREE.Mesh(handleGeo, chrome);
      h.position.set(hx, 0.8, side * (bodyHalf + 0.03));
      doors.add(h);
    }
  }
  tag(doors, 'door');
  car.add(doors);

  // ---------- Mirrors ----------
  const mirrors = new THREE.Group();
  const housingGeo = new RoundedBoxGeometry(0.12, 0.11, 0.2, 3, 0.04);
  for (const side of [1, -1]) {
    const housing = new THREE.Mesh(housingGeo, paint);
    housing.position.set(0.5, 1.0, side * (bodyHalf + 0.12));
    const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.03, 0.14), trimBlack);
    stalk.position.set(0.53, 0.97, side * (bodyHalf + 0.03));
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.08), chrome);
    face.rotation.y = -Math.PI / 2;
    face.position.set(0.438, 1.0, side * (bodyHalf + 0.12));
    mirrors.add(housing, stalk, face);
  }
  tag(mirrors, 'mirror');
  car.add(mirrors);

  // ---------- Lights ----------
  const headlights = new THREE.Group();
  const headGeo = new THREE.CapsuleGeometry(0.055, 0.3, 6, 16);
  headGeo.rotateX(Math.PI / 2);
  headGeo.scale(0.6, 1, 1);
  const headPos = [];
  for (const side of [1, -1]) {
    const h = new THREE.Mesh(headGeo, headMat);
    h.position.set(2.105, 0.71, side * 0.56);
    h.rotation.z = -0.25;
    headlights.add(h);
    headPos.push(h.position.clone());
  }
  tag(headlights, 'headlight');
  car.add(headlights);

  const taillights = new THREE.Group();
  const tailGeo = new THREE.CapsuleGeometry(0.04, 0.34, 6, 16);
  tailGeo.rotateX(Math.PI / 2);
  tailGeo.scale(0.6, 1, 1);
  for (const side of [1, -1]) {
    const t = new THREE.Mesh(tailGeo, tailMat);
    t.position.set(-2.09, 0.8, side * 0.56);
    taillights.add(t);
  }
  const bar = new THREE.Mesh(new RoundedBoxGeometry(0.03, 0.025, 0.7, 2, 0.01), tailMat);
  bar.position.set(-2.095, 0.8, 0);
  taillights.add(bar);
  tag(taillights, 'taillight');
  car.add(taillights);

  // ---------- Grille ----------
  const grille = new THREE.Group();
  const frame = new THREE.Mesh(new RoundedBoxGeometry(0.06, 0.2, 0.86, 3, 0.03), trimBlack);
  frame.position.set(2.13, 0.54, 0);
  grille.add(frame);
  for (let i = 0; i < 4; i++) {
    const slat = new THREE.Mesh(new RoundedBoxGeometry(0.02, 0.018, 0.8, 2, 0.008), chrome);
    slat.position.set(2.165, 0.47 + i * 0.045, 0);
    grille.add(slat);
  }
  tag(grille, 'grille');
  car.add(grille);

  // ---------- Exhaust ----------
  const exhaust = new THREE.Group();
  for (const side of [1, -1]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.14, 24, 1, true), chrome);
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(-2.12, 0.37, side * 0.5);
    const inner = new THREE.Mesh(new THREE.CircleGeometry(0.04, 24), trimBlack);
    inner.rotation.y = -Math.PI / 2;
    inner.position.set(-2.17, 0.37, side * 0.5);
    exhaust.add(pipe, inner);
  }
  tag(exhaust, 'exhaust');
  car.add(exhaust);

  // ---------- Wheels ----------
  const tyreProfile = [
    [0.22, -0.12], [0.3, -0.12], [0.33, -0.108], [0.34, -0.085], [0.34, 0.085], [0.33, 0.108], [0.3, 0.12], [0.22, 0.12],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const tyreGeo = new THREE.LatheGeometry(tyreProfile, 56);
  tyreGeo.rotateX(Math.PI / 2); // axis along Z
  const grooveGeo = new THREE.TorusGeometry(0.341, 0.004, 6, 56);

  const barrelGeo = new THREE.CylinderGeometry(0.225, 0.225, 0.2, 40, 1, true);
  barrelGeo.rotateX(Math.PI / 2);
  const discGeo = new THREE.CircleGeometry(0.22, 40);
  const lipGeo = new THREE.TorusGeometry(0.215, 0.014, 8, 48);
  const spokeGeo = new RoundedBoxGeometry(0.05, 0.19, 0.03, 2, 0.012);
  const hubGeo = new THREE.CylinderGeometry(0.045, 0.05, 0.04, 20);
  hubGeo.rotateX(Math.PI / 2);

  const wheels = [];
  for (const x of [WHEEL_X, -WHEEL_X]) {
    for (const side of [1, -1]) {
      const pivot = new THREE.Group();
      pivot.position.set(x, WHEEL_R, side * 0.76);
      if (side < 0) pivot.rotation.y = Math.PI; // outer face always points away from the car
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
      const disc = new THREE.Mesh(discGeo, rimDark);
      disc.position.z = 0.04;
      rim.add(disc);
      const lip = new THREE.Mesh(lipGeo, rimMat);
      lip.position.z = 0.1;
      rim.add(lip);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const sp = new THREE.Mesh(spokeGeo, rimMat);
        sp.position.set(Math.sin(a) * 0.12, Math.cos(a) * 0.12, 0.085);
        sp.rotation.z = -a;
        rim.add(sp);
      }
      const hub = new THREE.Mesh(hubGeo, chrome);
      hub.position.z = 0.09;
      rim.add(hub);
      tag(rim, 'rim');

      spinner.add(tyre, rim);
      car.add(pivot);
      wheels.push({ pivot, spinner, side });
    }
  }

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
    if (p.x > 1.98 && p.y < 0.72) return 'bumper';
    if (p.x < -1.98 && p.y < 0.76) return 'bumper';
    if (p.y > 0.8 && p.x > 0.76) return 'hood';
    if (p.y > 0.86 && p.x < -1.5) return 'trunk';
    return 'body';
  }

  // Points used for the on-screen hint dots (left side; mirrored to whichever side faces the camera).
  const hotspots = [
    { part: 'headlight', pos: new THREE.Vector3(2.12, 0.71, 0.56) },
    { part: 'grille', pos: new THREE.Vector3(2.19, 0.54, 0), center: true },
    { part: 'hood', pos: new THREE.Vector3(1.3, 0.92, 0), center: true },
    { part: 'glass', pos: new THREE.Vector3(0.33, 1.2, 0), center: true },
    { part: 'mirror', pos: new THREE.Vector3(0.5, 1.07, bodyHalf + 0.12) },
    { part: 'door', pos: new THREE.Vector3(0.12, 0.62, bodyHalf + 0.02) },
    { part: 'tyre', pos: new THREE.Vector3(WHEEL_X, WHEEL_R + 0.29, 0.89) },
    { part: 'rim', pos: new THREE.Vector3(-WHEEL_X, WHEEL_R, 0.9) },
    { part: 'trunk', pos: new THREE.Vector3(-1.85, 0.98, 0), center: true },
    { part: 'taillight', pos: new THREE.Vector3(-2.11, 0.8, 0.56) },
    { part: 'exhaust', pos: new THREE.Vector3(-2.19, 0.37, 0.5) },
  ];

  return {
    group: car,
    paint,
    headMat,
    tailMat,
    beams,
    wheels,
    bodyRegion,
    hotspots,
    size: new THREE.Vector3(4.3, 1.46, 2.0),
  };
}
