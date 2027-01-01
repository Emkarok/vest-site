/* The vesties and their things as real 3D objects (three.js r128, global THREE).
   Bodies, sizes and eye places come from web/landing/home/vestie.js, so they are the same characters as in the app.
   No mouths. Tick glides and turns; he never hops, and nobody squashes. */
(function () {
'use strict';
const T = THREE;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const lin = (h) => new T.Color(h).convertSRGBToLinear();
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const INK = '#141418';
const COL = { tick: '#DCE2EC', green: '#17C893', violet: '#BA92FE', amber: '#F0A21E', blue: '#63B0FD', rose: '#FE799D' };

function renderer(canvas, shadows) {
  const r = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  r.outputEncoding = T.sRGBEncoding; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
  r.setClearColor(0, 0);
  if (shadows) { r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; }
  return r;
}
/* the film kit's studio: soft panels, so a matte body still has a highlight */
function studio(r) {
  const st = new T.Scene();
  st.add(new T.Mesh(new T.SphereGeometry(60, 32, 16), new T.MeshBasicMaterial({ color: 0x1b2130, side: T.BackSide })));
  const panel = (c, k, x, y, z, w, h) => {
    const m = new T.MeshBasicMaterial({ color: c, side: T.DoubleSide }); m.color.multiplyScalar(k);
    const q = new T.Mesh(new T.PlaneGeometry(w, h), m); q.position.set(x, y, z); q.lookAt(0, 0, 0); st.add(q);
  };
  panel(0xffffff, 7, -14, 36, 22, 40, 20); panel(0xffffff, 3.2, -40, 4, 14, 8, 40); panel(0xa0bddb, 3.4, 36, 8, -20, 16, 44);
  panel(0xffffff, 1.4, 0, -40, 10, 60, 30); panel(0xa0bddb, 1.6, 0, 10, -46, 40, 40);
  return new T.PMREMGenerator(r).fromScene(st, 0.035).texture;
}

const matCache = {};
function mat(col, o = {}) {
  const k = col + JSON.stringify(o); if (matCache[k]) return matCache[k];
  const m = new T.MeshStandardMaterial(Object.assign({ color: lin(col), roughness: .72, metalness: 0, envMapIntensity: .38 }, o));
  if (o.emissive) m.emissive = lin(o.emissive);
  return (matCache[k] = m);
}
const mesh = (g, m, x = 0, y = 0, z = 0) => { const q = new T.Mesh(g, typeof m === 'string' ? mat(m) : m); q.position.set(x, y, z); q.castShadow = q.receiveShadow = true; return q; };
const group = (...c) => { const g = new T.Group(); c.forEach((q) => g.add(q)); return g; };

/* a box with round edges */
function rbox(w, h, d, r, s = 6) {
  s = Math.max(6, s - s % 6);
  const g = new T.BoxGeometry(1, 1, 1, s, s, s), p = g.attributes.position, n = g.attributes.normal, v = new T.Vector3(), c = new T.Vector3();
  r = Math.min(r, w / 2, h / 2, d / 2);
  /* the inner third of the grid is the flat face, the outer two thirds bend round the edge */
  const hw = w / 2 - r, hh = h / 2 - r, hd = d / 2 - r, spread = (t, half) => { const u = Math.abs(t) * 2; return Math.sign(t) * (u < .34 ? u * 3 * half : half + (u - .3334) * 1.5 * r); };
  for (let i = 0; i < p.count; i++) {
    v.set(spread(p.getX(i), hw), spread(p.getY(i), hh), spread(p.getZ(i), hd));
    c.set(clamp(v.x, -hw, hw), clamp(v.y, -hh, hh), clamp(v.z, -hd, hd)); v.sub(c);
    if (v.lengthSq() < 1e-12) v.set(n.getX(i), n.getY(i), n.getZ(i));
    v.normalize(); n.setXYZ(i, v.x, v.y, v.z); p.setXYZ(i, c.x + v.x * r, c.y + v.y * r, c.z + v.z * r);
  }
  return g;
}
const arc = (cx, cy, r, a0, a1, n) => { const o = []; for (let i = 0; i <= n; i++) { const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; o.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } return o; };
const lathe = (pts, seg = 48) => new T.LatheGeometry(pts.map((q) => new T.Vector2(q[0], q[1])), seg);

/* ---- bodies ---- */
const puffs = [[0, .2, 0, .62], [-.56, -.02, .02, .5], [.56, -.02, .02, .5], [-.3, .48, -.04, .46], [.34, .46, -.04, .48], [-.92, -.2, -.06, .36], [.92, -.2, -.06, .36], [0, -.22, .08, .5], [-.46, -.3, .1, .36], [.46, -.3, .1, .36]];
const cloudF = (x, y, z) => { let t = 0; for (const b of puffs) t += Math.exp(-(Math.hypot(x - b[0], y - b[1], z - b[2]) - b[3]) / .022); return -.022 * Math.log(t); };
function cloudGeo(sw = 72, sh = 48) {
  const g = new T.SphereGeometry(1, sw, sh), p = g.attributes.position, n = g.attributes.normal, oy = .08, e = .004;
  for (let i = 0; i < p.count; i++) {
    const dx = p.getX(i), dy = p.getY(i), dz = p.getZ(i), l = Math.hypot(dx, dy, dz), f = (t) => cloudF(dx / l * t, oy + dy / l * t, dz / l * t);
    let t = 2; while (t > 0 && f(t) > 0) t -= .04; let a = t, b = t + .04; for (let k = 0; k < 7; k++) { const m = (a + b) / 2; f(m) > 0 ? b = m : a = m; } t = (a + b) / 2;
    const x = dx / l * t, y = oy + dy / l * t, z = dz / l * t; p.setXYZ(i, x, y, z);
    const gx = cloudF(x + e, y, z) - cloudF(x - e, y, z), gy = cloudF(x, y + e, z) - cloudF(x, y - e, z), gz = cloudF(x, y, z + e) - cloudF(x, y, z - e), q = Math.hypot(gx, gy, gz) || 1;
    n.setXYZ(i, gx / q, gy / q, gz / q);
  }
  return g;
}
function flatGeo(P, r, d, bev, bs = 7, cs = 10) {
  const sh = new T.Shape(), N = P.length, at = (i) => P[(i + N) % N];
  P.forEach((q, i) => {
    const pv = at(i - 1), nx = at(i + 1), l1 = Math.hypot(q[0] - pv[0], q[1] - pv[1]), l2 = Math.hypot(nx[0] - q[0], nx[1] - q[1]);
    const a = [q[0] + (pv[0] - q[0]) * r / l1, q[1] + (pv[1] - q[1]) * r / l1], b = [q[0] + (nx[0] - q[0]) * r / l2, q[1] + (nx[1] - q[1]) * r / l2];
    i ? sh.lineTo(a[0], a[1]) : sh.moveTo(a[0], a[1]); sh.quadraticCurveTo(q[0], q[1], b[0], b[1]);
  });
  const g = new T.ExtrudeGeometry(sh, { depth: d, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: bs, curveSegments: cs }); g.center(); if (bs < 3) return g;
  /* one normal per place, so the soft edge has no facets */
  const p = g.attributes.position, n = g.attributes.normal, acc = new Map(), key = (i) => `${Math.round(p.getX(i) * 1e4)},${Math.round(p.getY(i) * 1e4)},${Math.round(p.getZ(i) * 1e4)}`;
  const A = new T.Vector3(), B = new T.Vector3(), D = new T.Vector3();
  for (let i = 0; i < p.count; i += 3) { A.fromBufferAttribute(p, i); B.fromBufferAttribute(p, i + 1); D.fromBufferAttribute(p, i + 2); const f = B.sub(A).cross(D.sub(A)); for (let j = 0; j < 3; j++) { const k = key(i + j); acc.has(k) ? acc.get(k).add(f) : acc.set(k, f.clone()); } }
  for (let i = 0; i < p.count; i++) { const s = acc.get(key(i)).clone().normalize(); n.setXYZ(i, s.x, s.y, s.z); }
  return g;
}
const starPts = (n, ro, ri) => Array.from({ length: 2 * n }, (_, i) => { const a = Math.PI / 2 + i * Math.PI / n, r = i % 2 ? ri : ro; return [r * Math.cos(a), r * Math.sin(a)]; });
const ball = (r, side, up, cx = 0, cy = 0) => ({ p: [cx + r * Math.sin(side) * Math.cos(up), cy + r * Math.sin(up), r * Math.cos(side) * Math.cos(up)], n: [Math.sin(side) * Math.cos(up), Math.sin(up), Math.cos(side) * Math.cos(up)], r });
const face = (x, y, z) => ({ p: [x, y, z], n: [0, 0, 1], r: 0 });
/* low = how far the body reaches below its middle, so it can stand on the ground */
const BODY = {
  ball: { geo: () => new T.SphereGeometry(.9, 48, 32), low: .9, eye: .9, eyes: [ball(.9, -.36, .07), ball(.9, .36, .07)] },
  block: { geo: () => rbox(1.64, 1.84, 1.02, .46, 16), low: .92, eye: .8, eyes: [face(-.3, .2, .515), face(.3, .2, .515)] },
  capsule: { geo: () => lathe(arc(0, -.44, .64, -90, 0, 16).concat(arc(0, .44, .64, 0, 90, 16))), low: 1.08, eye: .74, eyes: [ball(.655, -.4, .1, 0, .44), ball(.655, .4, .1, 0, .44)] },
  dome: { geo: () => { const top = []; for (let i = 0; i <= 24; i++) { const a = i / 24 * Math.PI / 2; top.push([Math.cos(a), -.4 + 1.15 * Math.sin(a)]); } return lathe([[0, -.6]].concat(arc(.8, -.4, .2, -90, 0, 8), top)); }, low: .6, eye: .84, eyes: [ball(.96, -.36, .06, 0, -.03), ball(.96, .36, .06, 0, -.03)] },
  cloud: { geo: cloudGeo, low: .66, eye: .62, eyes: [ball(.63, -.3, .02, 0, .2), ball(.63, .3, .02, 0, .2)] },
  star: { geo: () => flatGeo(starPts(5, .98, .44), .1, .42, .16), low: .92, eye: .62, eyes: [face(-.17, -.04, .375), face(.17, -.04, .375)] },
  triangle: { geo: () => flatGeo([[0, .8], [-.82, -.56], [.82, -.56]], .3, .5, .22), low: .78, eye: .72, eyes: [face(-.22, -.1, .475), face(.22, -.1, .475)] },
  star6: { geo: () => flatGeo(starPts(6, .94, .56), .12, .42, .16), low: .98, eye: .7, eyes: [face(-.2, 0, .375), face(.2, 0, .375)] }
};
/* the same bodies with few, flat sides */
const FACET = { ball: () => new T.IcosahedronGeometry(.93, 1), block: () => { const g = new T.IcosahedronGeometry(1, 1); g.scale(.92, 1, .62); return g; }, capsule: () => lathe(arc(0, -.44, .66, -90, 0, 3).concat(arc(0, .44, .66, 0, 90, 3)), 9), dome: () => lathe([[0, -.6], [.8, -.6], [1, -.4], [.9, .1], [.55, .55], [0, .76]], 9), cloud: () => cloudGeo(16, 10), star: () => flatGeo(starPts(5, .98, .46), .02, .42, .16, 1, 1), triangle: () => flatGeo([[0, .8], [-.82, -.56], [.82, -.56]], .1, .5, .22, 1, 1), star6: () => flatGeo(starPts(6, .94, .56), .02, .42, .16, 1, 1) };
const geos = {}, eyeGeos = {};
const geoOf = (s) => geos[s] || (geos[s] = BODY[s].geo());
/* an eye that lies on the body: a pill, or a happy arc, bent to the ball it sits on */
function eyeGeo(kind, k, r) {
  const id = kind + k + r; if (eyeGeos[id]) return eyeGeos[id];
  const pos = [], idx = [], drop = (x, y) => (r ? Math.sqrt(Math.max(0, r * r - x * x - y * y)) - r : 0) + .012;
  if (kind === 'pill') {
    const w = .17 * k, h = .4 * k, R = w / 2, seg = 28, rings = 6;
    for (let i = 0; i <= rings; i++) for (let j = 0; j < seg; j++) { const a = j / seg * Math.PI * 2, f = i / rings, x = f * R * Math.cos(a), y = f * (R * Math.sin(a) + Math.sign(Math.sin(a)) * (h / 2 - R)); pos.push(x, y, drop(x, y)); }
    for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) { const a = i * seg + j, b = i * seg + (j + 1) % seg; idx.push(a, a + seg, b, b, a + seg, b + seg); }
  } else {
    const w = .3 * k, s = .11 * k / 2, n = 18; let m = 0;
    for (let i = 0; i <= n; i++) { const u = i / n * 2 - 1, x = u * w / 2, y = .09 * k * (1 - u * u) - .03 * k, e = Math.sqrt(Math.max(.02, 1 - Math.pow(Math.abs(u), 5))) * s; for (const q of [-1, 0, 1]) { pos.push(x, y + q * e, drop(x, y + q * e)); m++; } }
    for (let i = 0; i < n; i++) for (let q = 0; q < 2; q++) { const a = i * 3 + q; idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4); }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return (eyeGeos[id] = g);
}
const inkMat = new T.MeshBasicMaterial({ color: lin(INK), side: T.DoubleSide, toneMapped: false });
const sparkGeo = () => geos.spark || (geos.spark = (() => {
  const s = new T.Shape(), q = .16; s.moveTo(0, 1); s.quadraticCurveTo(q, q, 1, 0); s.quadraticCurveTo(q, -q, 0, -1); s.quadraticCurveTo(-q, -q, -1, 0); s.quadraticCurveTo(-q, q, 0, 1);
  const g = new T.ExtrudeGeometry(s, { depth: .1, bevelEnabled: true, bevelSize: .05, bevelThickness: .05, bevelSegments: 2, curveSegments: 10 }); g.center(); return g;
})());

const WEAR = {
  cap() {
    const c = mat('#3E5079', { roughness: .85, side: T.DoubleSide }), d = mat('#33436A', { roughness: .85 });
    const dome = mesh(new T.SphereGeometry(.945, 40, 16, 0, Math.PI * 2, 0, Math.PI * .36), c);
    const brim = mesh(new T.CylinderGeometry(.62, .62, .07, 36, 1), d, .42, .42, .74); brim.scale.z = .7; brim.rotation.set(.2, .5, 0);
    const b = mesh(new T.SphereGeometry(.07, 12, 8), d, 0, .95, 0); const g = group(dome, brim, b); g.rotation.x = -.12; return g;
  },
  phones() {
    const band = mesh(new T.TorusGeometry(1.0, .06, 12, 40, Math.PI), '#34343B'), g = group(band);
    for (const s of [-1, 1]) { const c = mesh(new T.CylinderGeometry(.3, .3, .2, 28), mat('#5B7DB8', { roughness: .45 }), s * 1.0, .02, 0); c.rotation.z = Math.PI / 2; const k = mesh(new T.CylinderGeometry(.26, .26, .12, 28), '#4A4A52', s * .88, .02, 0); k.rotation.z = Math.PI / 2; g.add(c, k); }
    return g;
  },
  beanie() {
    const g = group(mesh(new T.SphereGeometry(.96, 40, 16, 0, Math.PI * 2, 0, Math.PI * .37), mat('#E0785C', { roughness: .95, side: T.DoubleSide })), mesh(new T.TorusGeometry(.87, .1, 12, 40), mat('#CC6A50', { roughness: .95 }), 0, .4, 0), mesh(new T.SphereGeometry(.17, 20, 14), mat('#F6EEDD', { roughness: 1 }), 0, 1.06, 0));
    g.children[1].rotation.x = Math.PI / 2; g.rotation.x = -.14; return g;
  }
};

/* where a hat, a pair of headphones and a bow sit on each body: [y, scale, how wide] and [x, y, z] */
const FIT = { ball: { hat: [0, 1], ph: [0, 1, 1], bow: [.42, .74, .4] }, block: { hat: [.3, .8], ph: [.06, 1, .92], bow: [.5, .9, .3] }, capsule: { hat: [.44, .71], ph: [.42, .74, .72], bow: [.32, .94, .3] }, dome: { hat: [-.1, .98], ph: [-.16, 1.02, 1.05], bow: [.42, .6, .4] }, cloud: { hat: [.34, .8], ph: [.02, 1.06, 1.1], bow: [.42, .86, .24] }, star: { hat: [.84, .38], ph: [.26, 1.04, 1.04], bow: [.3, .72, .3] }, triangle: { hat: [.5, .42], ph: [.02, .86, .76], bow: [.26, .6, .3] }, star6: { hat: [.86, .36], ph: [.1, 1, 1], bow: [.34, .74, .3] } };
function glasses(B, off) {
  const m = mat('#14161E', { roughness: .12, envMapIntensity: 1.5 }), g = new T.Group(), R = .235 * B.eye / .9, [a, b] = B.eyes, z = Math.max(a.p[2], b.p[2]) + off + .07;
  for (const e of B.eyes) { const h = new T.Group(); h.position.set(...e.p.map((v, i) => v + e.n[i] * (off + .06))); h.lookAt(...e.p.map((v, i) => v + e.n[i] * 2)); const l = mesh(new T.CylinderGeometry(R, R, .07, 30), m); l.rotation.x = Math.PI / 2; l.scale.x = 1.12; h.add(l); g.add(h); }
  g.add(mesh(rbox(Math.max(.08, b.p[0] - a.p[0] - R * 1.5), .06, .06, .025, 3), m, 0, a.p[1] + R * .25, z + (a.r ? .03 : -.02))); return g;
}
function bow() { const m = mat('#F6EEDD', { roughness: .8 }), g = group(mesh(new T.SphereGeometry(.09, 16, 12), m)); for (const s of [-1, 1]) { const c = mesh(new T.ConeGeometry(.2, .34, 20), m, s * .2, 0, 0); c.rotation.z = s * Math.PI / 2; c.scale.z = .55; g.add(c); } g.rotation.z = -.35; return g; }
function dress(kind, shape, off = 0) {
  if (kind === 'glasses') return glasses(BODY[shape], off); const F = FIT[shape], g = kind === 'bow' ? bow() : WEAR[kind](), h = group(g);
  if (kind === 'bow') h.position.set(...F.bow.map((v) => v * (1 + off))); else if (kind === 'phones') { h.position.y = F.ph[0]; h.scale.set(F.ph[2] + off, F.ph[1] + off, F.ph[1]); } else { h.position.y = F.hat[0] + off * .7; h.scale.setScalar(F.hat[1] + off * .9); }
  return h;
}
/* fur: short soft spikes over the whole body, none over the eyes */
function fur(shape, col) {
  const g = geoOf(shape), p = g.attributes.position, ix = g.index, n = ix ? ix.count / 3 : p.count / 3, id = (i) => ix ? ix.getX(i) : i, A = new T.Vector3(), B = new T.Vector3(), C = new T.Vector3(), N = new T.Vector3(), sum = []; let all = 0, seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const tri = (k) => { A.fromBufferAttribute(p, id(k * 3)); B.fromBufferAttribute(p, id(k * 3 + 1)); C.fromBufferAttribute(p, id(k * 3 + 2)); N.copy(B).sub(A).cross(C.clone().sub(A)); return N.length() / 2; };
  for (let k = 0; k < n; k++) sum.push(all += tri(k));
  const cone = new T.ConeGeometry(.034, .15, 5, 1, true); cone.translate(0, .045, 0); for (let i = 0, m = cone.attributes.normal; i < m.count; i++) m.setXYZ(i, 0, 1, 0);/* lit like the skin under it, so it reads as soft */ const count = 5200, im = new T.InstancedMesh(cone, mat('#FFFFFF', { roughness: 1, envMapIntensity: .3 }), count), M = new T.Matrix4(), Q = new T.Quaternion(), up = new T.Vector3(0, 1, 0), one = new T.Vector3(1, 1, 1), base = lin(col), c = new T.Color();
  for (let i = 0; i < count; i++) {
    const w = rnd() * all; let a = 0, b = n - 1; while (a < b) { const m = a + b >> 1; sum[m] < w ? a = m + 1 : b = m; } tri(a); N.normalize(); let u = rnd(), v = rnd(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const q = A.clone().addScaledVector(B.sub(A), u).addScaledVector(C.sub(A), v);
    const eye = BODY[shape].eyes.some((e) => Math.hypot((q.x - e.p[0]) * 1.5, q.y - e.p[1], q.z - e.p[2]) < .27 * BODY[shape].eye); N.x += (rnd() - .5) * .7; N.y += (rnd() - .5) * .7 - .12; N.z += (rnd() - .5) * .7; Q.setFromUnitVectors(up, N.normalize());
    im.setMatrixAt(i, M.compose(q, Q, one.setScalar(eye ? .001 : .8 + rnd() * .45))); im.setColorAt(i, c.copy(base).multiplyScalar(.88 + rnd() * .2));
  }
  im.castShadow = im.receiveShadow = true; return im;
}
/* cubes: the body cut into small blocks, only the outside ones */
const cells = {};
function cubes(shape, col) {
  const h = .19, K = cells[shape] || (cells[shape] = (() => {
    const m = new T.Mesh(geoOf(shape), new T.MeshBasicMaterial({ side: T.DoubleSide })), ray = new T.Raycaster(), O = new T.Vector3(), D = new T.Vector3(), n = 6, inside = new Set(), key = (x, y, z) => x + ',' + y + ',' + z, out = [];
    for (let x = -n; x <= n; x++) for (let y = -n; y <= n; y++) for (let z = -n; z <= n; z++) { D.set(x, y, z).multiplyScalar(h); const d = D.length(); if (d > 1.25) continue; if (d < .2) { inside.add(key(x, y, z)); continue; } ray.set(O, D.normalize()); const q = ray.intersectObject(m).pop(); if (q && q.distance > d - .02) inside.add(key(x, y, z)); }
    const SIDES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]; [...inside].forEach((k) => { const [x, y, z] = k.split(',').map(Number); if (SIDES.filter((e) => inside.has(key(x + e[0], y + e[1], z + e[2]))).length < 2) inside.delete(k); });
    inside.forEach((k) => { const [x, y, z] = k.split(',').map(Number); if (SIDES.some((e) => !inside.has(key(x + e[0], y + e[1], z + e[2])))) out.push([x * h, y * h, z * h]); }); return out;
  })()), im = new T.InstancedMesh(new T.BoxGeometry(h * .97, h * .97, h * .97), mat('#FFFFFF', { roughness: .6 }), K.length), M = new T.Matrix4(), base = lin(col), c = new T.Color();
  K.forEach((q, i) => { im.setMatrixAt(i, M.makeTranslation(...q)); im.setColorAt(i, c.copy(base).multiplyScalar(.9 + ((i * 37) % 10) / 45)); }); im.castShadow = im.receiveShadow = true;
  im.front = (x, y) => Math.max(...K.filter((q) => Math.abs(q[0] - x) < h && Math.abs(q[1] - y) < h * 1.2).map((q) => q[2])) + h / 2; return im;
}

const tmp = new T.Vector3();
class Vestie {
  constructor(o = {}) {
    const B = this.B = BODY[o.shape || 'ball'], r = o.r || .5; this.o = o; this.k = r / .9;
    this.root = new T.Group(); this.lift = new T.Group(); this.head = new T.Group(); this.root.add(this.lift); this.lift.add(this.head);
    this.lift.scale.setScalar(this.k); this.base = (B.low + (o.float || 0)); this.lift.position.y = this.base * this.k;
    const shape = o.shape || 'ball', tex = o.tex, col = o.col || COL.tick, low = tex === 'lowpoly';
    const m = tex === 'flat' ? new T.MeshBasicMaterial({ color: lin(col), toneMapped: false }) : low ? mat(col, { flatShading: true, roughness: .5 }) : tex === 'pearl' || o.tick ? mat(col, { roughness: tex === 'pearl' ? .22 : .42, envMapIntensity: tex === 'pearl' ? .8 : .42 }) : mat(col, { roughness: tex === 'plush' ? 1 : .6 });
    this.body = mesh(low ? geos['low' + shape] || (geos['low' + shape] = FACET[shape]()) : geoOf(shape), m); this.head.add(this.body); this.body.userData.v = this;
    let skin; if (tex === 'plush') this.head.add(fur(shape, col)); if (tex === 'voxel') { skin = cubes(shape, col); this.head.add(skin); this.body.visible = false; }
    const off = tex === 'plush' ? .07 : low ? .03 : 0;
    this.eyes = B.eyes.map((e) => {
      const g = new T.Group(); if (skin) g.position.set(e.p[0], e.p[1], skin.front(e.p[0], e.p[1])); else { g.position.set(...e.p.map((v, i) => v + e.n[i] * off)); g.lookAt(e.p[0] + e.n[0] * 2, e.p[1] + e.n[1] * 2, e.p[2] + e.n[2] * 2); }
      const pill = new T.Mesh(eyeGeo('pill', B.eye, skin ? 0 : e.r), inkMat), arcs = new T.Mesh(eyeGeo('arc', B.eye, skin ? 0 : e.r), inkMat); arcs.visible = false;
      g.add(pill, arcs); g.pill = pill; g.arcs = arcs; this.head.add(g); return g;
    });
    if (o.wear) this.head.add(dress(o.wear, shape, skin ? .1 : off));
    if (o.tick) { this.spark = new T.Mesh(sparkGeo(), new T.MeshBasicMaterial({ color: lin('#EAF2FC'), toneMapped: false })); this.spark.position.set(.86, .98, .1); this.spark.scale.setScalar(.2); this.lift.add(this.spark); }
    this.yaw = this.pitch = this.roll = 0; this.spin = 0; this.ph = Math.random() * 10; this.blinkAt = 1 + Math.random() * 4; this.happyUntil = -1; this.happy = !!o.happy; this.hopAt = -9;
    this.target = null; this.say = o.say; this.home = o.yaw || 0; this.workPitch = o.pitch || 0;
  }
  poke(t) { this.happyUntil = t + 1.8; if (this.o.tick) this.spinAt = t; else this.hopAt = t; }
  /* look: a place in the world, or nothing (then he minds his work) */
  update(t, dt, look) {
    let y = this.home, p = this.workPitch;
    if (look) {
      this.root.updateWorldMatrix(true, false); tmp.copy(look); this.root.worldToLocal(tmp); tmp.y -= this.lift.position.y;
      y = clamp(Math.atan2(tmp.x, tmp.z), -1.15, 1.15); p = clamp(Math.atan2(tmp.y, Math.hypot(tmp.x, tmp.z)), -.5, .55);
    } else if (!calm.matches) { y += Math.sin(t * .5 + this.ph) * .16; p += Math.sin(t * .37 + this.ph * 2) * .06; }
    const e = 1 - Math.exp(-5 * dt); this.yaw += (y - this.yaw) * e; this.pitch += (p - this.pitch) * e;
    let turn = 0, up = 0;
    if (!calm.matches) {
      if (this.spinAt && t - this.spinAt < 1) turn = smooth(0, 1, t - this.spinAt) * Math.PI * 2;
      const h = (t - this.hopAt) / .55; if (h > 0 && h < 1) up = Math.sin(h * Math.PI) * .5;
      up += Math.sin(t * 1.1 + this.ph) * (this.o.float ? .05 : .012);
    }
    this.head.rotation.set(-this.pitch, this.yaw + turn, this.roll + (calm.matches ? 0 : Math.sin(t * .6 + this.ph) * .03));
    this.lift.position.y = (this.base + up) * this.k;
    if (t > this.blinkAt) { this.blinkFrom = t; this.blinkAt = t + 2.4 + Math.random() * 4; }
    const b = (t - (this.blinkFrom || -9)) / .16, lid = Math.min(this.lid == null ? 1 : Math.max(.08, this.lid), calm.matches ? 1 : b < 1 ? Math.max(.08, Math.abs(b * 2 - 1)) : 1), glad = this.happy || t < this.happyUntil;
    for (const g of this.eyes) { g.pill.visible = !glad; g.arcs.visible = glad; g.scale.y = lid; }
    if (this.spark) { this.spark.rotation.z = calm.matches ? 0 : Math.sin(t * .7) * .08; this.spark.scale.setScalar(.2 * (1 + (calm.matches ? 0 : Math.sin(t * 1.1) * .05) + (glad ? .25 : 0))); }
  }
}

/* ---- things ---- */
const cyl = (r1, r2, h, s = 32) => new T.CylinderGeometry(r1, r2, h, s);
function pizza(R = 1) {
  const g = new T.Group(), n = 8, crust = mat('#C9812F', { roughness: .85 }), cheese = mat('#F5BE55', { roughness: .55 }), salami = mat('#C9485B', { roughness: .6 }), leaf = mat('#17A87B', { roughness: .8 });
  const wedge = (r, d, bev) => { const s = new T.Shape(), a = Math.PI / n - .012; s.moveTo(.03, 0); s.lineTo(r * Math.cos(-a), r * Math.sin(-a)); s.absarc(0, 0, r, -a, a, false); s.lineTo(.03, 0); return new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: bev, bevelThickness: bev, bevelSegments: 2, curveSegments: 8 }); };
  const base = wedge(R, .05, .015), top = wedge(R * .88, .025, .012), rim = new T.TorusGeometry(R * .97, .075, 10, 10, Math.PI * 2 / n - .02);
  const disc = cyl(.125, .125, .035, 20); disc.rotateX(Math.PI / 2);
  g.slices = [];
  for (let i = 0; i < n; i++) {
    const s = new T.Group(), a = i / n * Math.PI * 2; s.rotation.z = a;
    const r = mesh(rim, crust, 0, 0, .05); r.rotation.z = -Math.PI / n + .01; s.add(mesh(base, crust), mesh(top, cheese, 0, 0, .055), r);
    [[.62, .12], [.36, -.03], [.7, -.17]].forEach((q, j) => { if ((i + j) % 4 !== 3) s.add(mesh(disc, salami, q[0] * R, q[1] * R, .105)); });
    const l = mesh(new T.SphereGeometry(.05, 10, 6), leaf, (.48 + (i % 3) * .06) * R, (i % 2 ? .1 : -.1) * R, .1); l.scale.set(1.5, .8, .4); l.rotation.z = i; s.add(l);
    const hold = new T.Group(); hold.add(s); hold.dir = [Math.cos(a), Math.sin(a)]; g.add(hold); g.slices.push(hold);
  }
  return g;
}
function pizzaBox(w = 2.3) {
  const c = mat('#D9E2F0', { roughness: .85 }), d = mat('#B9C7DD', { roughness: .9 }), h = .26, t = .05, g = new T.Group();
  g.add(mesh(rbox(w, t, w, .02, 2), d, 0, t / 2, 0));
  [[0, w / 2, w, t], [0, -w / 2, w, t], [w / 2, 0, t, w], [-w / 2, 0, t, w]].forEach((q) => g.add(mesh(rbox(q[2], h, q[3], .02, 2), c, q[0], h / 2, q[1])));
  g.lid = new T.Group(); g.lid.position.set(0, h, -w / 2);
  const s = mesh(sparkGeo(), mat('#5F86D8'), 0, .05, w / 2); s.scale.set(.34, .34, .25); s.rotation.x = -Math.PI / 2;
  g.lid.add(mesh(rbox(w + .04, t, w + .04, .02, 2), c, 0, t / 2, w / 2), s); g.add(g.lid); return g;
}
function filmCamera() {
  const g = new T.Group(); g.body = mat('#3A4A6E', { roughness: .75 }).clone(); g.metal = mat('#D7DFEC', { roughness: .32, metalness: .35, envMapIntensity: .8 }).clone();
  const dark = mat('#191C26', { roughness: .4 }), glass = mat('#0B1020', { roughness: .08, envMapIntensity: 1.8 });
  const round = (r1, r2, h, z, m, y = 0) => { const c = mesh(cyl(r1, r2, h, 40), m, 0, y, z); c.rotation.x = Math.PI / 2; return c; };
  g.add(mesh(rbox(1.9, .74, .56, .12, 10), g.body, 0, 0, 0), mesh(rbox(1.92, .28, .58, .1, 8), g.metal, 0, .46, 0), mesh(rbox(.62, .26, .5, .09, 8), g.metal, 0, .66, 0));
  g.add(round(.42, .44, .2, .36, g.metal), round(.38, .38, .28, .5, dark), round(.33, .33, .06, .66, g.metal), round(.28, .28, .04, .69, glass));
  g.add(mesh(cyl(.13, .13, .12, 24), g.metal, .66, .64, 0), mesh(cyl(.08, .08, .1, 20), mat('#FE799D'), .36, .64, .08), mesh(cyl(.17, .17, .1, 24), g.metal, -.66, .63, 0));
  g.flash = mesh(rbox(.36, .15, .06, .04, 4), mat('#F4F8FF', { roughness: .2 }).clone(), 0, .67, .25); g.add(g.flash);
  return g;
}
function coins(n) {
  const g = new T.Group(), a = mat('#F0B23A', { roughness: .38, metalness: .25, envMapIntensity: .7 }), b = mat('#D8921A', { roughness: .45 }); g.list = [];
  for (let i = 0; i < n; i++) { const c = group(mesh(cyl(.3, .3, .1, 32), a), mesh(cyl(.22, .22, .11, 28), b)); c.position.set(Math.sin(i * 2.3) * .025, .055 + i * .108, Math.cos(i * 1.7) * .025); g.add(c); g.list.push(c); }
  return g;
}
function parcel(w = 1, h = .7, d = .8, col = '#C99A6B') {
  const g = group(mesh(rbox(w, h, d, .05, 4), mat(col, { roughness: .9 }), 0, h / 2, 0), mesh(rbox(.16, h + .012, d + .012, .05, 4), mat('#E9D3B4', { roughness: .7 }), 0, h / 2, 0));
  g.add(mesh(rbox(w * .26, h * .3, .02, .01, 2), mat('#F2F5FA'), w * .27, h * .45, d / 2)); return g;
}
function suitcase(col = COL.rose) {
  const g = group(mesh(rbox(1.1, 1.4, .5, .16, 10), mat(col, { roughness: .55 }), 0, .8, 0)); const m = mat('#2B3550');
  for (const x of [-.3, 0, .3]) g.add(mesh(rbox(.05, 1.2, .53, .02, 2), mat(col, { roughness: .8 }), x, .8, 0));
  for (const x of [-.38, .38]) g.add(mesh(new T.SphereGeometry(.09, 16, 10), m, x, .08, 0));
  for (const x of [-.2, .2]) g.add(mesh(cyl(.03, .03, .5, 10), m, x, 1.7, 0)); g.add(mesh(rbox(.5, .08, .1, .04, 3), m, 0, 1.95, 0)); return g;
}
function plane() {
  const w = mat('#EEF3FB', { roughness: .42 }), b = mat(COL.blue, { roughness: .5 }), g = new T.Group();
  const body = mesh(lathe(arc(0, -.7, .24, -90, 0, 10).concat(arc(0, .5, .24, 0, 90, 10)), 28), w); body.rotation.z = -Math.PI / 2; body.scale.y = 1.1; g.add(body);
  const wing = flatGeo([[-.28, 0], [.22, 0], [-.12, 1.15], [-.36, 1.15]], .06, .02, .025); for (const s of [1, -1]) { const m = mesh(wing, b, -.05, -.05, s * .62); m.rotation.x = s * Math.PI / 2; g.add(m); }
  const tail = mesh(flatGeo([[-.2, 0], [.16, 0], [-.1, .5], [-.26, .5]], .05, .02, .02), b, -.8, .34, 0); g.add(tail);
  for (let i = 0; i < 5; i++) g.add(mesh(new T.SphereGeometry(.035, 8, 6), '#2B3550', -.35 + i * .2, .07, .235)); return g;
}
function laptop() { const m = mat('#C9D4E6', { roughness: .45 }), g = group(mesh(rbox(.62, .035, .42, .015, 2), m, 0, .02, 0)); const s = new T.Group(); s.position.set(0, .03, -.2); s.rotation.x = -.28; s.add(mesh(rbox(.62, .42, .03, .015, 2), m, 0, .21, 0)); const lit = new T.Mesh(new T.PlaneGeometry(.55, .35), new T.MeshBasicMaterial({ color: lin('#A9C8FF'), toneMapped: false })); lit.position.set(0, .21, .018); s.add(lit); g.add(s); return g; }
function desk(w = 1.25) { const m = mat('#54668F'), g = group(mesh(rbox(w, .08, .7, .035, 4), m, 0, .5, 0)); for (const x of [-w / 2 + .1, w / 2 - .1]) for (const z of [-.26, .26]) g.add(mesh(cyl(.03, .025, .5, 8), '#3A486C', x, .25, z)); return g; }
function lamp() {
  const m = mat('#EEF3FB'), g = group(mesh(cyl(.12, .14, .04, 20), m, 0, .02, 0), mesh(cyl(.018, .018, .55, 8), m, 0, .29, 0));
  const s = mesh(cyl(.07, .19, .2, 24), mat('#F0A21E', { side: T.DoubleSide }), 0, .58, .04); s.rotation.x = .25; g.add(s);
  g.bulb = new T.Mesh(new T.SphereGeometry(.075, 14, 10), new T.MeshBasicMaterial({ color: lin('#FFE2A0'), toneMapped: false })); g.bulb.position.set(0, .51, .05); g.add(g.bulb); g.glow = glow('#FFC766', 2.4); g.glow.position.set(0, .45, .08); g.add(g.glow); return g;
}
let glowTex;
function glow(col, s) {
  if (!glowTex) { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), r = x.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,.75)'); r.addColorStop(.25, 'rgba(255,255,255,.28)'); r.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = r; x.fillRect(0, 0, 128, 128); glowTex = new T.CanvasTexture(c); }
  const q = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: lin(col), transparent: true, depthWrite: false, blending: T.AdditiveBlending })); q.scale.set(s, s, 1); return q;
}
function letter() { const g = group(mesh(rbox(.44, .3, .03, .015, 2), '#F2F6FC')); const f = mesh(flatGeo([[-.2, .13], [.2, .13], [0, -.03]], .03, .004, .006), '#C5D3EA', 0, 0, .018); g.add(f); return g; }
function house(col = '#8EA6D6', lit = true, roof = '#E0607E') {
  const g = group(mesh(rbox(1, .9, .9, .08, 5), mat(col), 0, .45, 0)), r = mesh(cyl(.02, .92, .62, 4), roof, 0, 1.18, 0); r.rotation.y = Math.PI / 4; g.add(r);
  g.win = new T.MeshBasicMaterial({ color: lin(lit ? '#FFD98A' : '#22304F'), toneMapped: false }); for (const x of [-.24, .24]) { const w = new T.Mesh(rbox(.2, .24, .03, .02, 2), g.win); w.position.set(x, .55, .45); g.add(w); } g.add(mesh(rbox(.2, .34, .04, .03, 3), '#3A486C', 0, .17, .45)); return g;
}
function calendar() { const g = group(mesh(rbox(.9, .8, .12, .06, 5), '#EEF3FB', 0, .42, 0), mesh(rbox(.92, .2, .14, .05, 4), COL.rose, 0, .76, 0)); for (let i = 0; i < 12; i++) g.add(mesh(rbox(.12, .1, .02, .02, 2), i === 6 || i === 7 ? COL.blue : '#B9C7DD', -.27 + (i % 4) * .18, .54 - Math.floor(i / 4) * .16, .065)); return g; }

/* a phone with a real photo of the app. The photo comes through fetch, so WebGL may use it in a sandboxed page too */
function phone(src, flip) {
  const h = 2.5, w = h * 1206 / 2622, g = group(mesh(rbox(w + .09, h + .09, .13, .06, 12), mat('#10141E', { roughness: .35 }), 0, h / 2 + .045, 0)), shape = new T.Shape(), r = .17, x = -w / 2, y = -h / 2;
  shape.moveTo(x + r, y); shape.lineTo(x + w - r, y); shape.quadraticCurveTo(x + w, y, x + w, y + r); shape.lineTo(x + w, y + h - r); shape.quadraticCurveTo(x + w, y + h, x + w - r, y + h); shape.lineTo(x + r, y + h); shape.quadraticCurveTo(x, y + h, x, y + h - r); shape.lineTo(x, y + r); shape.quadraticCurveTo(x, y, x + r, y);
  const s = new T.ShapeGeometry(shape, 10), p = s.attributes.position, uv = s.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, (flip ? -1 : 1) * p.getX(i) / w + .5, p.getY(i) / h + .5);
  const m = new T.MeshBasicMaterial({ color: lin('#1B2D55'), toneMapped: false }), scr = new T.Mesh(s, m); scr.position.set(0, h / 2 + .045, .068); g.add(scr);
  fetch(src).then((q) => q.blob()).then((b) => { const i = new Image(); i.onload = () => { const t = new T.Texture(i); t.encoding = T.sRGBEncoding; t.anisotropy = 8; t.needsUpdate = true; m.map = t; m.color.set(0xffffff); m.needsUpdate = true; }; i.src = URL.createObjectURL(b); }).catch(() => {});
  return g;
}

window.Cast = { phone, T, clamp, lerp, smooth, lin, calm, COL, renderer, studio, mat, mesh, group, rbox, cyl, geoOf, eyeGeo, sparkGeo, inkMat, BODY, Vestie, glow, pizza, pizzaBox, filmCamera, coins, parcel, suitcase, plane, laptop, desk, lamp, letter, house, calendar };
})();

;
/* "Make one of your own": the one place on the page with real 3D, because any shape meets any finish, hat and colour. Until somebody touches the buttons a picture stands here; then page.js loads this, with three.js and cast.js. */
(function () {
'use strict';
const { T, Vestie, lin } = Cast;
window.Maker = function (canvas, o) {
  const r = Cast.renderer(canvas, false), scene = new T.Scene(), cam = new T.PerspectiveCamera(22, 1, .1, 50); scene.environment = Cast.studio(r);
  const sun = new T.DirectionalLight(0xffffff, 1.6); sun.position.set(-4, 6, 6); const rim = new T.DirectionalLight(lin('#719FFE'), .8); rim.position.set(6, 3, -6); scene.add(sun, rim, new T.HemisphereLight(0x9fbdf5, 0x1a2440, .6)); cam.position.set(0, .35, 8.4); cam.lookAt(0, .08, 0);
  const M = { v: null }; let was = 0;
  M.set = (q) => { if (M.v) scene.remove(M.v.root); M.v = new Vestie({ r: .9, float: .06, ...q }); M.v.root.position.y = -M.v.base; scene.add(M.v.root); };
  const size = (s) => { if (was === s) return; r.setPixelRatio(1); r.setSize(s, s, false); was = s; };
  M.frame = (t, dt) => { const s = Math.round(canvas.clientWidth * Math.min(devicePixelRatio || 1, 1.75)); if (!s) return; size(s); M.v.update(t, dt, null); r.render(scene, cam); };
  /* a still picture of him, for the planet and the toy box */
  M.photo = (n = 360) => { size(n); M.v.blinkAt = Infinity; M.v.update(0, 9, null); r.render(scene, cam); const c = document.createElement('canvas'); c.width = c.height = n; c.getContext('2d').drawImage(canvas, 0, 0); M.v.blinkAt = 0; return c; };
  M.set(o); return M;
};
})();
