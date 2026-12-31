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
/* More things for the planet: one set for each job. Same clay look as cast.js. */
(function () {
'use strict';
const { T, lin, COL, mat, mesh, group, rbox, cyl, sparkGeo, coins } = Cast, WHITE = '#EEF3FB', GREY = '#B9C7DD', NAVY = '#2B3550', WOOD = '#A9744A';
const tube = (pts, r) => new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p))), 32, r, 8);
const star = (col, s, x, y, z) => { const m = mesh(sparkGeo(), mat(col), x, y, z); m.scale.set(s, s, s * .7); return m; };
const lit = (col) => new T.MeshBasicMaterial({ color: lin(col), toneMapped: false });

function clock() {
  const g = group(mesh(cyl(.05, .07, 1.1, 14), NAVY, 0, .55, 0), mesh(cyl(.3, .34, .08, 28), NAVY, 0, .04, 0)), face = mesh(cyl(.56, .56, .16, 48), COL.blue, 0, 1.6, 0), w = mesh(cyl(.46, .46, .18, 48), WHITE, 0, 1.6, 0); face.rotation.x = w.rotation.x = Math.PI / 2; g.add(face, w);
  const hand = (l, r, c) => { const h = new T.Group(); h.position.set(0, 1.6, .11); h.add(mesh(rbox(r, l, .03, .015, 2), c, 0, l / 2 - .04, 0)); g.add(h); return h; };
  g.big = hand(.38, .05, NAVY); g.small = hand(.26, .07, COL.rose); return g;
}
function telephone() {
  const c = mat(COL.rose, { roughness: .5 }), g = group(mesh(rbox(1.15, .34, .85, .13, 10), c, 0, .19, 0), mesh(rbox(.7, .22, .5, .1, 8), c, 0, .42, -.08));
  const dial = mesh(cyl(.27, .29, .08, 36), WHITE, 0, .4, .22); dial.rotation.x = .35; g.add(dial); for (let i = 0; i < 9; i++) { const a = i / 10 * Math.PI * 2; g.add(mesh(new T.SphereGeometry(.035, 10, 8), NAVY, Math.cos(a) * .18, .445 - Math.sin(a) * .06, .235 + Math.sin(a) * .17)); }
  const h = g.handset = new T.Group(); h.add(mesh(tube([[-.5, 0, 0], [-.3, .16, 0], [.3, .16, 0], [.5, 0, 0]], .08), c)); for (const s of [-1, 1]) h.add(mesh(cyl(.17, .19, .16, 24), c, s * .52, -.06, 0)); h.position.set(0, .72, -.08); g.add(h); return g;
}
function gate() {
  const p = mat('#4A5F9A'), g = group(mesh(cyl(.13, .15, 2.5, 20), p, -1.05, 1.25, 0), mesh(cyl(.13, .15, 2.5, 20), p, 1.05, 1.25, 0), mesh(rbox(2.7, .5, .3, .12, 8), p, 0, 2.5, 0), star('#F7C765', .2, 0, 2.5, .2));
  g.bulbs = lit('#FFE2A0'); for (let i = 0; i < 6; i++) if (i !== 2 && i !== 3 || 1) { const x = -1.1 + i * .44; if (Math.abs(x) > .3) { const b = new T.Mesh(new T.SphereGeometry(.07, 12, 8), g.bulbs); b.position.set(x, 2.5, .18); g.add(b); } }
  g.doors = [-1, 1].map((s) => { const d = mesh(rbox(.94, 2.1, .1, .04, 4), COL.rose, s * .47, 1.1, 0); g.add(d); return d; }); return g;
}
function ticket(col = '#F7C765') { const g = group(mesh(rbox(.86, .44, .05, .02, 3), col), mesh(rbox(.02, .34, .06, .008, 2), WHITE, .2, 0, 0), star(WHITE, .11, -.12, 0, .03)); for (const s of [-1, 1]) { const n = mesh(cyl(.07, .07, .062, 16), '#E3AE45', s * .43, 0, 0); n.rotation.x = Math.PI / 2; g.add(n); } return g; }
function passport() {
  const g = group(mesh(rbox(1.2, 1.62, .16, .07, 8), mat('#2F55A8', { roughness: .6 })), mesh(rbox(1.16, 1.56, .12, .05, 6), WHITE, .035, 0, 0)), gold = '#F2C25C';
  const ring = mesh(new T.TorusGeometry(.3, .03, 10, 40), gold, 0, .16, .085); g.add(ring, star(gold, .18, 0, .16, .07), mesh(rbox(.62, .07, .03, .012, 2), gold, 0, .58, .08), mesh(rbox(.42, .06, .03, .012, 2), gold, 0, -.42, .08)); return g;
}
function stamp() { const g = group(mesh(new T.SphereGeometry(.2, 24, 16), COL.amber, 0, .86, 0), mesh(cyl(.09, .13, .5, 20), COL.amber, 0, .52, 0), mesh(rbox(.7, .2, .5, .06, 5), NAVY, 0, .2, 0), mesh(rbox(.62, .08, .42, .02, 2), COL.rose, 0, .07, 0)); return g; }
function papers(n = 6) { const g = new T.Group(); g.list = []; for (let i = 0; i < n; i++) { const s = group(mesh(rbox(.9, .035, 1.15, .012, 2), WHITE)); for (let k = 0; k < 4; k++) s.add(mesh(rbox(k ? .6 : .34, .01, .05, .004, 2), GREY, k ? 0 : -.13, .02, -.36 + k * .2)); s.rotation.y = Math.sin(i * 2.1) * .1; g.add(s); g.list.push(s); } return g; }
function cake() {
  const g = group(mesh(cyl(.86, .92, .08, 48), WHITE, 0, .04, 0), mesh(cyl(.72, .72, .42, 48), '#F7D9C4', 0, .29, 0), mesh(cyl(.74, .74, .1, 48), COL.rose, 0, .5, 0), mesh(cyl(.46, .46, .34, 40), '#F7D9C4', 0, .7, 0), mesh(cyl(.48, .48, .1, 40), WHITE, 0, .88, 0)); g.flames = [];
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2, x = Math.cos(a) * .28, z = Math.sin(a) * .28; g.add(mesh(cyl(.032, .032, .26, 10), [COL.blue, COL.amber, COL.green, COL.violet, COL.rose][i], x, 1.05, z)); const f = new T.Mesh(new T.SphereGeometry(.055, 12, 10), lit('#FFD27A')); f.scale.y = 1.7; f.position.set(x, 1.27, z); g.add(f); g.flames.push(f); }
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; g.add(mesh(new T.SphereGeometry(.06, 12, 8), WHITE, Math.cos(a) * .73, .56, Math.sin(a) * .73)); } return g;
}
function balloon(col) { const b = mesh(new T.SphereGeometry(.36, 32, 24), mat(col, { roughness: .28, envMapIntensity: .7 }), 0, 0, 0); b.scale.y = 1.18; const g = group(b, mesh(new T.ConeGeometry(.07, .1, 12), col, 0, -.45, 0), mesh(tube([[0, -.5, 0], [.05, -.85, 0], [-.03, -1.2, 0], [0, -1.6, 0]], .008), WHITE)); return g; }
function table(w = 2.2, d = 1, col = WOOD) { const g = group(mesh(rbox(w, .1, d, .04, 4), col, 0, .62, 0)); for (const x of [-w / 2 + .14, w / 2 - .14]) for (const z of [-d / 2 + .14, d / 2 - .14]) g.add(mesh(cyl(.05, .04, .6, 10), col, x, .3, z)); return g; }
function wardrobe() {
  const c = mat('#7C93C8'), inn = mat('#3A4C7C'), g = group(mesh(rbox(1.9, 2.3, .1, .04, 4), inn, 0, 1.2, -.38), mesh(rbox(.1, 2.3, .86, .04, 4), c, -.93, 1.2, 0), mesh(rbox(.1, 2.3, .86, .04, 4), c, .93, 1.2, 0), mesh(rbox(2.06, .14, .96, .05, 4), c, 0, 2.38, 0), mesh(rbox(2.06, .14, .96, .05, 4), c, 0, .09, 0), mesh(rbox(1.8, .06, .74, .02, 2), c, 0, 1.25, 0));
  g.doors = [-1, 1].map((s) => { const p = new T.Group(); p.position.set(s * .93, 1.23, .42); p.add(mesh(rbox(.92, 2.12, .08, .04, 4), c, -s * .46, 0, 0), mesh(new T.SphereGeometry(.05, 14, 10), '#F7C765', -s * .8, 0, .07)); g.add(p); return p; }); return g;
}
function vase(col) { return mesh(new T.LatheGeometry([[0, 0], [.16, 0], [.26, .16], [.24, .34], [.1, .5], [.14, .6]].map((p) => new T.Vector2(...p)), 28), mat(col, { side: T.DoubleSide, roughness: .4 })); }
function books() { const g = new T.Group(); [COL.blue, COL.amber, COL.green, COL.rose].forEach((c, i) => { const b = mesh(rbox(.62 - i * .04, .12, .44, .03, 3), c, 0, .06 + i * .125, 0); b.rotation.y = Math.sin(i * 3) * .25; g.add(b); }); return g; }
function tower(col = '#A9BBE0', nice) {
  const g = group(mesh(rbox(1.05, 2.1, .95, .08, 6), col, 0, 1.05, 0), mesh(rbox(1.15, .14, 1.05, .05, 4), nice ? COL.rose : '#6B80B4', 0, 2.14, 0)); g.win = lit('#FFD98A');
  for (const y of nice ? [.42, 1.72] : [.42, 1.07, 1.72]) for (const x of [-.26, .26]) { const w = new T.Mesh(rbox(.24, .32, .03, .02, 2), g.win); w.position.set(x, y, .475); g.add(w); }
  if (nice) { const d = new T.Mesh(rbox(.5, .5, .03, .02, 2), g.win); d.position.set(0, 1.18, .475); g.add(d, mesh(rbox(.98, .07, .46, .03, 3), WHITE, 0, .88, .66)); for (let i = 0; i < 6; i++) g.add(mesh(cyl(.018, .018, .28, 8), WHITE, -.43 + i * .172, 1.04, .86)); g.add(mesh(rbox(.98, .05, .05, .02, 2), WHITE, 0, 1.19, .86)); for (const x of [-.38, .38]) g.add(mesh(new T.SphereGeometry(.12, 16, 12), COL.green, x, 1.02, .7)); }
  return g;
}
function board() {
  const g = group(mesh(rbox(2.5, 1.6, .1, .06, 5), WOOD, 0, 1.75, 0)), c = document.createElement('canvas'); c.width = 768; c.height = 460; const x = c.getContext('2d'), t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4;
  const s = new T.Mesh(new T.PlaneGeometry(2.3, 1.38), new T.MeshStandardMaterial({ map: t, roughness: .95, envMapIntensity: .1 })); s.position.set(0, 1.75, .056); s.receiveShadow = true; g.add(s);
  for (const k of [-1, 1]) { const l = mesh(cyl(.05, .05, 1.3, 10), WOOD, k * .8, .5, -.12); l.rotation.z = k * .12; g.add(l); }
  g.write = (text, flip) => { if (g.was === text) return; g.was = text; x.setTransform(flip ? -1 : 1, 0, 0, 1, flip ? 768 : 0, 0); x.fillStyle = '#23483F'; x.fillRect(0, 0, 768, 460); x.fillStyle = '#F3F7EE'; x.textAlign = 'center'; x.textBaseline = 'middle'; let z = 170; do { z -= 6; x.font = `600 ${z}px Figtree, system-ui, sans-serif`; } while (x.measureText(text).width > 660 && z > 40); x.fillText(text, 384, 236); t.needsUpdate = true; };
  g.write(' '); return g;
}
function candle(col) { const g = group(mesh(cyl(.13, .13, .26, 20), mat(col, { roughness: .45 }), 0, .13, 0)); g.flame = new T.Mesh(new T.SphereGeometry(.045, 10, 8), lit('#FFD27A')); g.flame.scale.y = 1.7; g.flame.position.y = .34; g.add(g.flame); return g; }
function awning(w, d = .8) { const g = new T.Group(), n = 7; for (let i = 0; i < n; i++) { const s = mesh(rbox(w / n, .06, d, .025, 3), i % 2 ? WHITE : COL.rose, -w / 2 + w / n * (i + .5), 0, 0), e = mesh(new T.SphereGeometry(w / n / 2, 14, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), i % 2 ? WHITE : COL.rose, s.position.x, -.02, d / 2 - .03); e.scale.set(1, .8, .25); g.add(s, e); } g.rotation.x = .38; return g; }
function shop() {
  const g = group(mesh(rbox(2.3, 1.9, 1, .08, 6), '#C9D6EC', 0, .95, 0), mesh(rbox(2.45, .16, 1.12, .06, 4), '#5E86D9', 0, 1.94, 0), mesh(rbox(1.3, .42, .1, .06, 5), '#2F55A8', 0, 2.26, .3), star('#F7C765', .14, 0, 2.26, .37), mesh(rbox(.5, 1.05, .05, .04, 4), '#2F55A8', .76, .56, .49));
  const w = new T.Mesh(rbox(1.2, .74, .03, .03, 3), lit('#FFE3A6')); w.position.set(-.38, .84, .5); g.add(w, mesh(rbox(1.3, .07, .2, .03, 3), WHITE, -.38, .43, .55)); [COL.amber, COL.violet, COL.green].forEach((c, i) => { const k = candle(c); k.position.set(-.72 + i * .34, .46, .57); k.scale.setScalar(.9); g.add(k); });
  const a = awning(2.3); a.position.set(0, 1.5, .82); g.add(a); return g;
}
Object.assign(Cast, { clock, telephone, gate, ticket, passport, stamp, papers, cake, balloon, table, wardrobe, vase, books, tower, board, candle, awning, shop, star });
})();

;
/* The small planet: one scene behind the whole story. The page tells it where we are (s) and it does the rest.
   Every job is a stop, 60 degrees after the one before, so the planet turns more than twice. Only the stops near you exist on screen.
   s = 0 hero, 1 pizza, 2 refund, 3 tickets, 4 night, 5 morning, 6 passport, 7 party, 8 trip, 9 camera, 10 cupboard, 11 flat, 12 language, 13 shop. Halves are the roads between. */
(function () {
'use strict';
const { T, clamp, lerp, smooth, lin, calm, COL, mat, mesh, group, Vestie } = Cast, LAST = 13;
const R = 6, STEP = Math.PI / 3, UP = new T.Vector3(0, 1, 0);
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

window.Planet = function (canvas, o = {}) {
  const r = Cast.renderer(canvas, true), scene = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, .5, 90);
  scene.environment = Cast.studio(r);
  const world = new T.Group(); scene.add(world);

  /* light: one sun, one soft sky, one cool rim */
  const sun = new T.DirectionalLight(0xffffff, 1.6); sun.castShadow = true; sun.shadow.mapSize.set(1536, 1536); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03; sun.shadow.radius = 5;
  Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 40 }); scene.add(sun, sun.target);
  const sky = new T.HemisphereLight(0x9fbdf5, 0x1a2440, .5); scene.add(sky);
  const rim = new T.DirectionalLight(lin('#719FFE'), .7); rim.position.set(9, 4, -10); scene.add(rim);

  /* ground */
  const g = new T.IcosahedronGeometry(R, 40), p = g.attributes.position, col = new Float32Array(p.count * 3), A = lin('#40588F'), B = lin('#5674B4'), C = lin('#33487A'), q = new T.Vector3(), c = new T.Color();
  const field = (v) => Math.sin(v.x * .9 + 1.3) * Math.cos(v.z * .8 - .4) + Math.sin(v.y * 1.1 + v.z * .5) * .6;
  for (let i = 0; i < p.count; i++) { q.fromBufferAttribute(p, i); const f = field(q); c.copy(A).lerp(f > 0 ? B : C, smooth(.12, .3, Math.abs(f))); col.set([c.r, c.g, c.b], i * 3); }
  g.setAttribute('color', new T.BufferAttribute(col, 3)); for (let i = 0; i < p.count; i++) { q.fromBufferAttribute(p, i).normalize(); g.attributes.normal.setXYZ(i, q.x, q.y, q.z); }
  const ground = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: .95, envMapIntensity: .3 })); ground.receiveShadow = true; world.add(ground);
  const strip = []; for (let i = 0; i <= 12; i++) { const z = 1.05 + i / 12 * .9; strip.push(new T.Vector2(Math.sqrt(R * R - z * z) + .012, z)); }
  const road = new T.Mesh(new T.LatheGeometry(strip, 200), mat('#6A87C6', { roughness: 1, envMapIntensity: .25, side: T.DoubleSide })); road.rotation.x = Math.PI / 2; road.receiveShadow = true; world.add(road);
  /* the air round it */
  const air = new T.Mesh(new T.SphereGeometry(R * 1.16, 64, 48), new T.ShaderMaterial({ side: T.BackSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { k: { value: 1 } },
    vertexShader: 'varying vec3 n;varying vec3 w;void main(){n=normalize(normalMatrix*normal);vec4 m=modelViewMatrix*vec4(position,1.);w=normalize(-m.xyz);gl_Position=projectionMatrix*m;}',
    fragmentShader: 'uniform float k;varying vec3 n;varying vec3 w;void main(){float f=pow(clamp(-dot(n,w)*1.9,0.,1.),3.2);gl_FragColor=vec4(vec3(.28,.46,1.)*f*k,f*k);}' })); scene.add(air);

  /* put a thing on the ground. a = how far round the planet, z = nearer or farther */
  let into = world;
  const at = (o, a, x = 0, z = 0, lift = 0, turn = 0) => {
    const h = new T.Group(); h.rotation.z = -a - x / R; const t = new T.Group(); t.rotation.x = Math.asin(clamp(z / R, -1, 1)); t.add(o); h.add(t);
    o.position.y += R + lift; o.rotation.y += turn; into.add(h); return o;
  };

  /* trees, stones and grass, drawn as a few big batches */
  const M = new T.Matrix4(), Q = new T.Quaternion(), S = new T.Vector3();
  const inst = (geo, m, list) => { const im = new T.InstancedMesh(geo, typeof m === 'string' ? mat(m, { roughness: .9 }) : m, list.length); list.forEach((x, i) => im.setMatrixAt(i, x)); im.castShadow = im.receiveShadow = true; world.add(im); };
  const spots = [], place = (dir, lift, s, sy = s) => { Q.setFromUnitVectors(UP, dir); return new T.Matrix4().compose(dir.clone().multiplyScalar(R + lift), Q, S.set(s, sy, s)); };
  const free = (d, m) => spots.every((o) => o.distanceTo(d) > m);
  const trunk = [], crownA = [], crownB = [], stone = [], tuft = [], bush = [];
  /* houses on the side you see from far away */
  [[-.42, .1, .9, '#8EA6D6', '#E0607E'], [.34, -.28, .9, '#A9BBE0', '#F0A21E'], [-.05, .52, .85, '#7F98CE', '#5E86D9'], [.6, .42, .7, '#A9BBE0', '#E0607E']].forEach(([x, y, z, k, roof], i) => { const d = new T.Vector3(x, y, z).normalize(), h = Cast.house(k, true, roof); spots.push(d); place(d, 0, 1).decompose(h.position, h.quaternion, S); h.scale.setScalar(.58 + (i % 2) * .12); world.add(h); });
  for (let n = 0; n < 1100; n++) {
    const d = new T.Vector3(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1); if (d.lengthSq() > 1 || d.lengthSq() < .05) continue; d.normalize();
    const z = d.z * R, near = Math.abs(((Math.atan2(d.x, d.y) / STEP) % 1 + 1) % 1 - .5) > .24;/* near = close to a stop */
    if (z > -1.1 && z < 2.9) { if (z > 2.05 && rnd() < .5 && free(d, .06)) { spots.push(d); (rnd() < .5 ? stone : tuft).push(place(d, .02, .05 + rnd() * .07)); } continue; }
    if (z < 0 && near && z > -2.6) continue;
    if (!free(d, z > 0 ? .2 : .17)) continue; spots.push(d); const s = (z > 0 ? .55 : .85) + rnd() * .45;
    if (rnd() < .16) { stone.push(place(d, .04, .16 * s)); continue; }
    if (z > 0) { (rnd() < .6 ? bush : tuft).push(place(d, .1 * s, s * .3)); if (rnd() < .5) { const e = d.clone().add(new T.Vector3(.05, .035, 0)).normalize(); bush.push(place(e, .06 * s, s * .2)); } continue; }
    trunk.push(place(d, .16 * s, s)); (rnd() < .55 ? crownA : crownB).push(place(d, .62 * s, s));
  }
  inst(Cast.cyl(.05, .07, .36, 8), '#2B3A60', trunk);
  inst(new T.SphereGeometry(.36, 20, 14), '#2FA98A', crownA);
  const drop = new T.SphereGeometry(.31, 20, 16), dp = drop.attributes.position; for (let i = 0; i < dp.count; i++) { const y = dp.getY(i) / .31, k = y > 0 ? 1 - y * .28 : 1; dp.setXYZ(i, dp.getX(i) * k, dp.getY(i) * (y > 0 ? 2.1 : 1), dp.getZ(i) * k); } drop.computeVertexNormals(); inst(drop, '#4E78CE', crownB);
  inst(new T.IcosahedronGeometry(1, 1), '#7F93C0', stone); inst(new T.SphereGeometry(1, 12, 8), '#35B08F', tuft); inst(new T.SphereGeometry(1, 18, 12), '#2FA98A', bush);

  /* ---- the stops. Each builds its things once and returns what moves in it: (t, local 0..1, still, s) ---- */
  const crew = [], add = (o, a, x, z, lift = 0) => { const v = new Vestie(o); v.stop = now; at(v.root, a, x, z, lift); crew.push(v); return v; };
  let now = 0; const grow = (o, k) => o.scale.setScalar(Math.max(.001, k)), pop = (k, a, w = .14) => smooth(a, a + w, k);
  const BUILD = [
    /* 0: home. Everyone busy with something */
    (A) => {
      const h0 = at(Cast.house(), A - .22, -.3, -1.5, 0, .25); h0.scale.setScalar(1.15); at(Cast.parcel(.8, .55, .65), A, 2.15, -.65, 0, .3);
      add({ col: COL.amber, wear: 'cap', r: .46, yaw: .5, say: ['oven'] }, A, 1.55, .35); add({ col: COL.blue, shape: 'cloud', r: .44, float: .5, yaw: -.5, say: ['balcony'] }, A, -1.9, .5); add({ col: COL.rose, shape: 'star', r: .42, yaw: -.6, say: ['jumper'] }, A, 2.75, -.1);
      [[.02, .16, 1, COL.violet, 'block', 'emails'], [-.3, -.1, .92, COL.green, 'ball', 'hold'], [.42, .12, .9, COL.amber, 'ball', 'stock'], [-.32, .5, .8, COL.rose, 'ball', 'secret'], [.22, .62, .78, COL.blue, 'capsule', 'parcel']].forEach(([x, y, z, k, shape, say], i) => {
        const d = new T.Vector3(x, y, z).normalize(), h = new T.Group(), t = new T.Group(), v = new Vestie({ col: k, shape, r: .5, pitch: .35, wear: i === 1 ? 'phones' : null, say: [say] }); v.stop = 0; place(d, 0, 1).decompose(h.position, h.quaternion, S); h.add(t); t.add(v.root); v.root.rotation.x = -.95; v.root.position.y = .1; into.add(h); crew.push(v); });
    },
    /* 1: eight slices come together, drop in the box, the lid shuts */
    (A) => {
      const box = at(Cast.pizzaBox(2.1), A, .25, -.35), pie = Cast.pizza(.95), hold = at(group(pie), A, .25, -.35);
      add({ col: COL.amber, wear: 'cap', r: .52, yaw: -.7, pitch: .12, say: ['oven'] }, A, 2.0, .35); add({ col: COL.green, shape: 'capsule', r: .5, yaw: -.5, pitch: .05, say: ['stock'] }, A, 2.85, -.65);
      return (t, L, still) => {
        const join = smooth(.02, .5, L), drop = smooth(.55, .74, L), shut = smooth(.76, .95, L);
        pie.slices.forEach((h, j) => { const k = smooth(0, 1, clamp(join * 1.9 - j * .115, 0, 1)), d = (1 - k) * 1.5; h.position.set(h.dir[0] * d, h.dir[1] * d + (1 - k) * .5, (1 - k) * (j % 2 ? .6 : -.1)); grow(h, smooth(0, .3, k)); });
        hold.position.y = R + lerp(1.42, .1, drop); pie.rotation.x = lerp(-.42, -Math.PI / 2, drop); pie.rotation.z = still ? 0 : (1 - drop) * (t * .12); box.lid.rotation.x = lerp(-1.95, 0, shut); hold.visible = shut < .98 || L < .5;
      };
    },
    /* 2: on hold for hours, then the money comes back */
    (A) => {
      at(Cast.table(1.5, 1, '#54668F'), A, .3, -.2); const tel = at(Cast.telephone(), A, .3, -.2, .67, -.12), ck = at(Cast.clock(), A, 1.75, -.95, 0, -.2), pay = at(Cast.coins(11), A, 2.7, .35), old = at(Cast.parcel(.95, .7, .8, '#B78A62'), A, 2.75, -.75, 0, .35); old.rotation.z = -.09; tel.scale.setScalar(.86);
      add({ col: COL.green, wear: 'phones', r: .5, yaw: -.6, pitch: -.1, say: ['hold'] }, A, 1.62, .3);
      return (t, L, still) => {
        ck.big.rotation.z = -L * Math.PI * 10; ck.small.rotation.z = -.6 - L * Math.PI * 10 / 12; const ring = still || L > .7 ? 0 : Math.max(0, Math.sin(t * 2.1)) * Math.sin(t * 34) * .05; tel.handset.rotation.z = ring; tel.handset.position.y = .72 + Math.abs(ring) * .6 + smooth(.62, .7, L) * (1 - smooth(.72, .8, L)) * .4;
        rain(pay, smooth(.68, .96, L)); };
    },
    /* 3: the queue before the gate opens */
    (A) => {
      const g = at(Cast.gate(), A, 1.95, -.85, 0, -.16), tk = [Cast.ticket(), Cast.ticket('#FE9DB6')].map((k, i) => at(k, A, .55 + i * .7, .2)), q = [[1.15, COL.violet, 'block', 'front'], [.3, COL.amber, 'ball', 'hello2'], [-.5, COL.rose, 'star', 'front']].map(([x, k, shape, say]) => add({ col: k, shape, r: .43, yaw: .75, say: [say] }, A, x, -.55));
      const glow = new T.PointLight(lin('#FFC36B'), 0, 6, 1.6); at(glow, A, 1.9, .7, 2.2);
      return (t, L, still, s) => { const open = smooth(.4, .6, L), near = 1 - smooth(.4, .8, Math.abs(s - 3)); g.doors.forEach((d, i) => { d.position.x = (i ? 1 : -1) * (.47 + open * .5); d.scale.x = 1 - open * .75; }); glow.intensity = near * (1 + open * 1.6);
        q.forEach((v, i) => { v.root.position.x = open * .55 * (1 - i * .16); }); tk.forEach((k, i) => { const u = smooth(.62 + i * .08, .8 + i * .08, L); grow(k, u * 1.05); k.position.y = R + 1.2 + u * .75; k.rotation.set(-.12, (1 - u) * 5 + (still ? 0 : Math.sin(t + i) * .25), .14 - i * .3); }); };
    },
    /* 4: night. Desks, lamps, letters */
    (A) => {
      const lamps = []; [[.1, COL.blue, 'ball', 'phones', 'listings'], [1.6, COL.rose, 'star', null, 'morning'], [3.05, COL.amber, 'capsule', null, 'price']].forEach(([x, k, shape, wear, say]) => {
        at(Cast.desk(), A, x, .15); const lap = at(Cast.laptop(), A, x + .3, .12, .54, -1.15); lap.scale.setScalar(.8); lamps.push(at(Cast.lamp(), A, x - .5, .2, .54)); add({ col: k, shape, wear, r: .5, float: .45, yaw: .42, pitch: -.22, say: [say] }, A, x - .02, -.55); });
      const light = new T.PointLight(lin('#FFC36B'), 0, 7, 1.6); at(light, A, 1.2, .9, 1.5); at(Cast.house('#6C82B5', false, '#4A5C8C'), A, -2.3, -2.3, 0, .4).scale.setScalar(1.3);
      return (t, L, still, s) => { const k = 1 - smooth(.5, .8, Math.abs(s - 4)); light.intensity = k * 2.1; lamps.forEach((l) => { l.glow.material.opacity = k * .75; l.glow.visible = k > .02; }); };
    },
    /* 5: morning, everything on the grass */
    (A) => {
      at(Cast.phone(o.photo, o.flip), A, 1.45, -.75, 0, -.16); at(Cast.pizzaBox(1.2), A, -.45, -.6, 0, .25); at(Cast.parcel(.8, .56, .62), A, 2.75, -.95, 0, -.2); at(Cast.parcel(.5, .38, .45, '#D7B48A'), A, 2.7, -.95, .56, .3); at(Cast.coins(8), A, 3.35, -.25);
      [[-.05, COL.amber, 'ball', 'cap', 'morning'], [.6, COL.rose, 'star', null, 'hello2'], [2.5, COL.green, 'ball', null, 'asked'], [3.35, COL.blue, 'cloud', null, 'listings']].forEach(([x, k, shape, wear, say]) => add({ col: k, shape, wear, r: .4, happy: true, say: [say] }, A, x, .55));
    },
    /* 6: the forms pile up, the stamp comes down, the passport is there */
    (A) => {
      at(Cast.table(2.3, 1.1, '#54668F'), A, .75, -.3); const pile = at(Cast.papers(7), A, .25, -.3, .68), st = at(Cast.stamp(), A, .25, -.3, .68), pass = at(group(Cast.passport()), A, 1.5, -.1);
      add({ col: COL.violet, shape: 'block', r: .46, yaw: -.6, pitch: -.05, say: ['form'] }, A, 2.55, .25); add({ col: COL.green, shape: 'ball', r: .4, yaw: -.5, say: ['front'] }, A, 3.3, -.4);
      return (t, L, still) => { pile.list.forEach((p, i) => { const k = pop(L, .02 + i * .055, .1); p.position.set((1 - k) * (i % 2 ? 1.4 : -1.4), i * .037 + (1 - k) * 1.6, 0); grow(p, smooth(0, .3, k)); }); const d = smooth(.46, .54, L) * (1 - smooth(.58, .68, L)); st.position.y = R + .68 + .27 + (1 - d) * .75; st.rotation.z = (1 - d) * .18; const k = smooth(.6, .8, L); grow(pass, k * 1.02); pass.position.y = R + 1 + k * .72; pass.rotation.y = -.25 + (1 - k) * 4 + (still ? 0 : Math.sin(t * .8) * .16); };
    },
    /* 7: cake, balloons, lights */
    (A) => {
      at(Cast.table(1.7, 1.05), A, .75, -.35); const ck = at(Cast.cake(), A, .75, -.35, .67); ck.scale.setScalar(.92); at(Cast.parcel(.55, .45, .5, COL.violet), A, 2.35, -.75, 0, .3); at(Cast.parcel(.4, .34, .4, COL.blue), A, 2.42, -.72, .45, -.2);
      const bs = [[-.6, -.9, COL.rose, 2.3], [-.2, -1.2, COL.amber, 2.75], [2.0, -1.2, COL.blue, 2.7], [3.0, -.9, COL.green, 2.25], [2.6, -1.4, COL.rose, 3.05]].map(([x, z, k, y]) => { const b = at(Cast.balloon(k), A, x, z); b.up = y; return b; });
      const light = new T.PointLight(lin('#FFC36B'), 0, 6, 1.6); at(light, A, .8, .8, 1.9);
      add({ col: COL.amber, wear: 'beanie', r: .44, yaw: -.7, say: ['secret'] }, A, 2.05, .4); add({ col: COL.blue, shape: 'cloud', r: .42, yaw: -.6, say: ['secret'] }, A, 2.95, .1); add({ col: COL.rose, shape: 'dome', r: .4, yaw: -.4, say: ['stock'] }, A, 3.6, -.5);
      return (t, L, still, s) => { bs.forEach((b, i) => { const k = pop(L, .05 + i * .1, .22); grow(b, (.2 + k * .8) * (1 - smooth(7.45, 7.75, s)));/* gone before the next words stand there */ b.position.y = R + .3 + k * (b.up - .3) + (still ? 0 : Math.sin(t * .8 + i) * .06); b.rotation.z = still ? 0 : Math.sin(t * .5 + i * 2) * .06; }); let on = 0; ck.flames.forEach((f, i) => { const k = pop(L, .55 + i * .07, .05); on += k; f.scale.set(k + .001, 1.7 * k + .001, k + .001); }); light.intensity = on * .32 * (1 - smooth(.4, .8, Math.abs(s - 7))); };
    },
    /* 8: a trip for two, passed along the line */
    (A) => {
      at(Cast.suitcase(), A, .35, -.8, 0, .3); at(Cast.calendar(), A, 3.0, -.9, 0, -.35);
      const xs = [-.3, 1.0, 2.3]; [[COL.blue, 'cloud', 'flights'], [COL.amber, 'ball', 'room'], [COL.green, 'triangle', 'asked']].forEach(([k, shape, say], i) => add({ col: k, shape, r: .46, yaw: .3, wear: i === 1 ? 'beanie' : null, say: [say] }, A, xs[i], .35));
      const note = Cast.letter(), hold = at(group(note), A, 0, .75); note.scale.setScalar(1.05);
      return (t, L, still) => { const u = still ? .5 : (t * .42) % 3, n0 = Math.floor(u), k0 = smooth(.35, 1, u - n0), x = lerp(xs[n0], xs[(n0 + 1) % 3], k0); hold.parent.parent.rotation.z = -A - x / R; note.position.y = 1.12 + Math.sin(k0 * Math.PI) * .75; note.rotation.set(-.1, Math.sin(k0 * Math.PI) * 1.2, Math.sin(k0 * Math.PI * 2) * .25); };
    },
    /* 9: the camera arrives dusty, gets clean, has its photo taken, leaves as a parcel, comes back as coins */
    (A) => {
      at(group(mesh(Cast.cyl(1.15, 1.25, .22, 56), mat('#C9D6EC', { roughness: .5 }), 0, .11, 0)), A, .35, -.45); const film = Cast.filmCamera(), hold = at(group(film), A, .35, -.45), wrap = at(Cast.parcel(1.75, 1.15, 1.0), A, .35, -.45, .22), gold = [[9, 1.75, .35], [6, 2.35, .5], [12, 2.1, -.15]].map(([n, x, z]) => at(Cast.coins(n), A, x, z)), cB = new T.Color();
      add({ col: COL.violet, shape: 'block', r: .5, yaw: .7, say: ['shutter'] }, A, -1.25, -.55); add({ col: COL.rose, shape: 'star', r: .5, yaw: -.7, say: ['asked'] }, A, 3.0, -.6);
      return (t, L, still) => {
        const days = P.days(L), inn = smooth(0, .12, days), clean = smooth(.2, .4, days), pack = smooth(.72, .8, days), paid = smooth(.86, 1, days);
        film.body.color.copy(lin('#6D717C')).lerp(cB.copy(lin('#2F4A8F')), clean); film.metal.color.copy(lin('#857F78')).lerp(cB.copy(lin('#DDE5F1')), clean); film.metal.roughness = lerp(.9, .3, clean); film.body.roughness = lerp(1, .55, clean);
        hold.position.y = R + .72 + (1 - inn) * 1.6 + (still ? 0 : Math.sin(t * .9) * .03); film.rotation.y = still ? .5 : .4 + days * Math.PI * 4; grow(film, .92 * inn * (1 - smooth(.7, .77, days)));
        const snap = [.5, .57, .64].reduce((k, w) => Math.max(k, 1 - Math.abs(days - w) / .018), 0); film.flash.material.emissive.setScalar(clamp(snap, 0, 1) * .9);
        grow(wrap, pack * (1 - smooth(.84, .9, days))); wrap.position.y = R + .22 + smooth(.82, .9, days) * 2.2; gold.forEach((g, j) => rain(g, clamp(paid * 1.5 - j * .25, 0, 1)));
      };
    },
    /* 10: the cupboard empties, one parcel after another */
    (A) => {
      const w = at(Cast.wardrobe(), A, .25, -.75, 0, .12); w.scale.setScalar(.98);
      const old = [[Cast.lamp(), -.48, .2, 1.35], [Cast.books(), .4, .2, .95], [Cast.vase(COL.amber), -.5, 1.28, 1.1], [Cast.vase(COL.blue), .05, 1.28, .85], [Cast.suitcase(COL.violet), .55, 1.28, .5]].map(([k, x, y, s]) => { k.position.set(x, y, 0); k.k = s; w.add(k); return k; });
      const out = [[1.75, -.55, .8, .55], [2.55, -.7, .7, .5], [1.8, -.55, .6, .42, .56], [2.55, -.7, .55, .38, .51], [3.2, -.5, .6, .45]].map(([x, z, a, h, y = 0], i) => { const p = at(Cast.parcel(a, h, a * .85, i % 2 ? '#D7B48A' : '#C99A6B'), A, x, z, y, .2 - i * .12); p.rest = p.position.y; return p; }), pay = at(Cast.coins(12), A, 1.35, .55);
      add({ col: COL.green, shape: 'ball', wear: 'cap', r: .44, yaw: -.5, say: ['jumper'] }, A, 2.25, .45); add({ col: COL.amber, shape: 'capsule', r: .42, yaw: -.6, say: ['asked'] }, A, 3.3, .3);
      return (t, L) => { const open = smooth(.0, .16, L); w.doors[0].rotation.y = -open * 2.0; w.doors[1].rotation.y = open * 2.0; old.forEach((k, i) => { const u = pop(L, .2 + i * .12, .1); grow(k, k.k * (1 - u)); const v = pop(L, .26 + i * .12, .12); grow(out[i], v); out[i].position.y = out[i].rest + (1 - v) * .9; }); rain(pay, smooth(.45, .98, L)); };
    },
    /* 11: one listing after another goes, until the one with the balcony stays */
    (A) => {
      const no = [[-.55, -1.1, '#8EA6D6'], [.3, -.5, '#A9BBE0'], [2.15, -.5, '#7F98CE'], [3.0, -1.1, '#8EA6D6'], [1.2, -1.5, '#7F98CE']].map(([x, z, k], i) => { const h = at(i % 2 ? Cast.tower(k) : Cast.house(k, true, ['#5E86D9', '#E0607E', '#F0A21E'][i % 3]), A, x, z, 0, .1 - i * .05); h.k = i % 2 ? .72 : .92; return h; }), yes = at(Cast.tower('#F3DCC9', true), A, 1.25, -.55, 0, -.1);
      add({ col: COL.blue, shape: 'cloud', r: .42, float: .5, yaw: -.4, pitch: .2, say: ['balcony'] }, A, 2.55, .5); add({ col: COL.rose, shape: 'star', r: .4, yaw: .5, pitch: .2, say: ['listings'] }, A, .15, .5);
      return (t, L) => { no.forEach((h, i) => { const k = 1 - pop(L, .1 + i * .11, .12); grow(h, h.k * (.001 + k)); }); const k = smooth(.6, .82, L); grow(yes, .55 + k * .62); yes.win.color.copy(lin(k > .5 ? '#FFD98A' : '#7C8DB3')); };
    },
    /* 12: a few words a day */
    (A) => {
      const b = at(Cast.board(), A, .75, -.7, 0, -.08), bk = at(Cast.books(), A, 2.4, -.45, 0, .2), cal = at(Cast.calendar(), A, 3.15, -.95, 0, -.35); bk.scale.setScalar(1.15); const words = o.words || ['olá'];
      add({ col: COL.violet, shape: 'ball', wear: 'glasses', r: .44, yaw: .3, say: ['verb'] }, A, 2.45, .4); add({ col: COL.green, shape: 'triangle', r: .4, yaw: -.4, say: ['hello2'] }, A, 3.2, .1);
      return (t, L) => { b.write(words[clamp(Math.floor(L * words.length * .999), 0, words.length - 1)], o.flip); cal.position.y = R + Math.max(0, Math.sin(L * Math.PI * 6)) * .06; };
    },
    /* 13: a table, then a stall, then a shop */
    (A) => {
      const tb = at(Cast.table(1.9, .9), A, .6, -.1), cs = [COL.amber, COL.rose, COL.violet, COL.green, COL.blue].map((k, i) => { const c = at(Cast.candle(k), A, -.1 + i * .35, -.05, .67); c.scale.setScalar(.8 + (i % 2) * .35); return c; }), aw = at(Cast.awning(2.2), A, .6, -.1), posts = [-.95, .95].map((x) => at(mesh(Cast.cyl(.045, .045, 2, 10), '#EEF3FB', 0, 1, 0), A, .6 + x, -.4)), sh = at(Cast.shop(), A, 1.75, -1.15, 0, -.1), bx = [[3.3, -.2, .5], [3.05, .25, .4]].map(([x, z, w]) => at(Cast.parcel(w, w * .7, w * .85), A, x, z, 0, .3));
      add({ col: COL.amber, wear: 'cap', r: .44, yaw: -.4, say: ['orders'] }, A, 1.95, .5); add({ col: COL.blue, shape: 'block', r: .4, yaw: -.5, say: ['orders'] }, A, 2.65, .35);
      return (t, L, still) => { const a = smooth(.22, .42, L), b = smooth(.55, .85, L); cs.forEach((c, i) => { grow(c, (.8 + (i % 2) * .35) * pop(L, i * .035, .08)); c.flame.scale.y = 1.7 + (still ? 0 : Math.sin(t * 7 + i * 2) * .18); }); const up = a * (1 - smooth(.5, .66, L)); posts.forEach((p) => { p.scale.y = .001 + up; p.visible = up > .01; }); grow(aw, up); aw.position.y = R + 1.98 * up + .05; grow(sh, b * 1.02); bx.forEach((p, i) => grow(p, pop(L, .8 + i * .08, .1))); };
    }
  ];
  function rain(pile, k) { pile.list.forEach((c, n) => { const u = smooth(0, 1, clamp(k * 2 - n / pile.list.length, 0, 1)); c.visible = u > .001; c.position.y = .055 + n * .108 + (1 - u) * 1.6; grow(c, smooth(0, .4, u)); }); }
  const stage = [], jet = Cast.plane(), jetHold = group(jet); jet.scale.setScalar(.95); scene.add(jetHold);
  function build(i) { if (stage[i]) return stage[i]; const g = into = new T.Group(); now = i; g.play = BUILD[i](i * STEP) || null; into = world; world.add(g); return (stage[i] = g); }

  /* Tick leads. He stays with you and the planet turns under him */
  const tick = new Vestie({ tick: true, r: .62, float: .35, say: ['hello1', 'hello2', 'hello3'] }); scene.add(tick.root); crew.push(tick);

  /* the vestie you made walks behind Tick */
  let mine = null; const spot = new T.Vector3();
  /* moods: sun colour, strength, height, sky light, air */
  const DAY = ['#FFF4E4', 1.42, 9, .55, .8], DUSK = ['#FFD9A8', 1.35, 6.5, .5, .8], NIGHT = ['#86A8FF', .34, 9, .2, .55], DAWN = ['#FFF6E8', 1.55, 8, .65, 1.1], EVE = ['#FFB98A', .8, 6.5, .34, .7];
  const HOME = { night: ['#A9C0FF', .82, 8, .34, 1], dawn: ['#FFD8B4', 1.4, 6.5, .52, 1], day: ['#FFF4E2', 1.65, 9, .62, 1], dusk: ['#FFC79A', 1.25, 6.2, .46, 1] };
  const KEY = [HOME[o.hour] || HOME.dusk, DUSK, DAY, EVE, NIGHT, DAWN, DAY, EVE, DAWN, DAY, DAY, DAWN, DAY, DUSK, DUSK];
  const ptr = new T.Vector2(0, 0), ray = new T.Raycaster(), eye = new T.Vector3(), plan = new T.Plane(new T.Vector3(0, 0, 1), -3);
  const P = { s: 0, W: 1, H: 1, open: 1, look: false, q: 0 }, side = o.flip ? -1 : 1;
  P.days = (L) => clamp((L - .06) / .88, 0, 1);
  const wide = () => P.W / P.H > .95;
  /* a slow machine gets fewer pixels and fewer shadow updates, never a slower story */
  const SHARP = [1.5, 1.2, 1, .8]; let slow = 0, seenFrames = 0, tickTock = 0; r.shadowMap.autoUpdate = false;
  function size() { P.W = canvas.clientWidth || innerWidth; P.H = canvas.clientHeight || innerHeight; r.setPixelRatio(Math.min(devicePixelRatio || 1, SHARP[P.q])); r.setSize(P.W, P.H, false); cam.aspect = P.W / P.H; P.low = wide() ? 0 : clamp(800 - P.H, 0, 250) * .5;/* a short phone: the planet makes room for the words */ P.beside = wide() && P.H < 520 ? P.W * .25 : 0;/* a phone on its side: words on one half, planet on the other */ }
  new ResizeObserver(size).observe(canvas); size();
  P.eyes = (cx, cy) => { ptr.set((cx / P.W * 2 - 1) * side, 1 - cy / P.H * 2); P.look = true; };
  P.adopt = (v) => { if (mine) { scene.remove(mine.root); crew.splice(crew.indexOf(mine), 1); } mine = null; if (!v) return; mine = new Vestie({ ...v, r: .42, float: .22, say: ['mine'] }); mine.stop = -1; mine.happyUntil = performance.now() / 1000 + 2; scene.add(mine.root); crew.push(mine); };

  const view = (s, out) => {
    const w = wide(), far = w ? { x: -6.4, y: 5.6, z: 26, ly: 3.55 } : { x: 0, y: 12.4, z: 37, ly: 9.7 };
    const near = w ? { x: -1.05, y: R + 2.3, z: 10.4, ly: R + 1.36 } : { x: .7, y: R + 4.4, z: 18.4, ly: R + 2.7 };
    const k = smooth(.12, .8, s), e = k * k * (3 - 2 * k);/* fly down in an arc, not straight */
    out.x = lerp(far.x, near.x, e); out.y = lerp(far.y, near.y, Math.pow(e, .7)); out.z = lerp(far.z, near.z, e); out.ly = lerp(far.ly, near.ly, Math.pow(e, .7)); out.e = e;
    if (P.open < 1) { const u = 1 - Math.pow(1 - P.open, 3), c = w ? { x: -2.5, y: 8.3, z: 11, ly: 7.1 } : { x: -.1, y: 8.6, z: 13, ly: 7.6 }; for (const j in c) out[j] = lerp(c[j], out[j], u); }
    return out;
  };
  const V = {}, cA = new T.Color(), cB = new T.Color();

  P.frame = function (t, dt) {
    const s = P.s, i = clamp(Math.floor(s), 0, LAST), f = s - i, a = KEY[i], b = KEY[i + 1], m = smooth(.25, .75, f), mix = (k) => lerp(a[k], b[k], m), still = calm.matches;
    /* the planet turns between two stops and rests at each */
    world.rotation.z = (i + smooth(.18, .82, f)) * STEP + (still ? 0 : Math.sin(t * .12) * .02 + (1 - smooth(0, .5, s)) * Math.sin(t * .16) * .16) - (1 - smooth(0, 1, P.open)) * .9;
    view(s, V); cam.setViewOffset(P.W, P.H, -P.beside * V.e, -P.low * lerp(1, .6, V.e), P.W, P.H); cam.position.set(V.x, V.y, V.z); cam.lookAt(V.x, V.ly, 0);
    for (let j = 0; j <= LAST; j++) { const on = Math.abs(j - s) < 1.7 || (s < 1 && j < 6); if (on) { const g = build(j); g.visible = true; if (g.play) g.play(t, P.local(j), still, s); } else if (stage[j]) stage[j].visible = false; }

    /* over the camera job the days go by */
    const days = P.days(P.local(9)), over = smooth(8.6, 8.82, s) * (1 - smooth(9.18, 9.4, s)), wave = still ? 0 : days * Math.PI * 10;
    cA.copy(lin(a[0])).lerp(cB.copy(lin(b[0])), m); sun.color.copy(cA); sun.intensity = mix(1) * (1 - over * .24 * (1 - Math.cos(wave)) / 2);
    sun.position.set(-6 + over * Math.sin(wave) * 4, R + mix(2) - 1, 8); sun.target.position.set(.5, V.e > .5 ? R * .8 : 1, 0); sky.intensity = mix(3); rim.intensity = .5 + mix(3) * .6; air.material.uniforms.k.value = mix(4);

    const pa = still ? 1.1 : t * .2, pr = lerp(R + 2.6, R + 2.85, V.e); jetHold.position.set(Math.sin(pa) * pr, Math.cos(pa) * pr, V.e > .5 ? -2.2 : 1.6); jetHold.rotation.z = -pa; jet.rotation.x = Math.sin(t * .6) * .08; jetHold.visible = V.e < .75 || Math.abs(s - 8) < .5;

    const lead = V.e, w = wide(), z = lerp(.9, 1.3, lead); tick.root.position.set(lerp(-.15, w ? -2.0 : -.62, lead), Math.sqrt(R * R - z * z) + lerp(0, -.12, lead), z); tick.root.scale.setScalar(lerp(1.75, 1, lead)); tick.home = lerp(0, .55, lead); tick.lid = P.open < 1 ? smooth(.16, .34, P.open) : 1;
    if (mine) { const sway = still ? 0 : Math.sin(t * .45) * .16, x = lerp(1.0, w ? -1.1 : -1.5, lead) + sway, zz = lerp(1.75, w ? 2.0 : 1.9, lead); spot.set(x, Math.sqrt(R * R - zz * zz - x * x * .9) - .05, zz); mine.root.position.lerp(spot, mine.set ? 1 - Math.exp(-4 * dt) : 1); mine.set = true; mine.root.scale.setScalar(lerp(1.45, 1, lead)); mine.home = lerp(-.35, .4, lead); }

    /* only Tick follows the pointer, and only at the top of the page */
    const watch = P.look && s < .5; if (watch) { ray.setFromCamera(ptr, cam); ray.ray.intersectPlane(plan, eye); }
    for (const v of crew) if (v === tick || v === mine || stage[v.stop].visible) v.update(t, dt, v === tick && watch ? eye : null);
    r.shadowMap.needsUpdate = P.q < 1 || tickTock++ % (P.q + 1) === 0; r.render(scene, cam);
    if (++seenFrames > 30 && dt < .049) { slow += ((dt > .021 ? 1 : 0) - slow) * .04; if (slow > .6 && P.q < SHARP.length - 1) { P.q++; slow = 0; seenFrames = 0; size(); } }
  };
  P.local = () => 0;
  /* the other stops are built while nothing else happens */
  P.warm = () => { const idle = window.requestIdleCallback || ((f) => setTimeout(f, 120)); let i = 6; const go = () => { if (i > LAST) return; build(i++).visible = false; idle(go); }; idle(go); };
  /* a tap: who is under it, and what do they say */
  P.tap = function (cx, cy, t) {
    ray.setFromCamera(new T.Vector2((cx / P.W * 2 - 1) * side, 1 - cy / P.H * 2), cam); const hits = ray.intersectObjects(crew.filter((v) => v.stop < 0 || v === tick || stage[v.stop].visible).map((v) => v.body).concat(ground), false); if (!hits.length || !hits[0].object.userData.v) return null;
    const v = hits[0].object.userData.v; v.poke(t); v.n = ((v.n == null ? -1 : v.n) + 1) % v.say.length; return { v, say: v.say[v.n] };
  };
  P.where = function (v) { const o = v.head.getWorldPosition(new T.Vector3()); o.y += v.k * 1.25 * v.root.scale.y; o.project(cam); return [(o.x * side + 1) / 2 * P.W, (1 - o.y) / 2 * P.H]; };
  P.info = () => ({ ...r.info.render, q: P.q });
  return P;
};
})();

;
/* The crowd: 240 small vesties that line up into whatever you ask for. One draw for the bodies, one for the eyes. */
(function () {
'use strict';
const { T, clamp, lerp, smooth, lin, calm } = Cast;
const N = 240, W = '#EEF3FB', A = '#F0A21E', AD = '#C9812F', RO = '#FE799D', RD = '#D9506F', BL = '#63B0FD', BD = '#3E6FC4', G = '#17C893', V = '#BA92FE', NV = '#54668F', Y = '#F7C765';
const el = (x, c, f) => { x.fillStyle = c; x.beginPath(); f(x); x.fill(); }, rr = (X, Y0, w, h, r) => (x) => x.roundRect(X, Y0, w, h, r), ci = (X, Y0, r) => (x) => x.arc(X, Y0, r, 0, 7), po = (...p) => (x) => { p.forEach((q, i) => i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1])); x.closePath(); };
/* pictures on a 100 by 100 sheet; every ball takes the colour under it */
const ART = {
  pizza(x) { el(x, AD, (x) => { x.moveTo(50, 98); x.lineTo(6, 20); x.quadraticCurveTo(50, -8, 94, 20); }); el(x, Y, (x) => { x.moveTo(50, 92); x.lineTo(13, 29); x.quadraticCurveTo(50, 8, 87, 29); }); el(x, RD, ci(36, 34, 9)); el(x, RD, ci(64, 38, 9)); el(x, RD, ci(50, 62, 8)); },
  phone(x) { el(x, NV, rr(22, 2, 56, 96, 12)); el(x, W, rr(30, 12, 40, 72, 3)); el(x, RO, (x) => { x.moveTo(50, 66); x.bezierCurveTo(24, 48, 34, 28, 50, 40); x.bezierCurveTo(66, 28, 76, 48, 50, 66); }); },
  plane(x) { x.save(); x.translate(50, 50); x.rotate(.7); x.translate(-50, -50); el(x, BL, po([50, 34], [98, 66], [98, 76], [50, 60], [2, 76], [2, 66])); el(x, BL, po([50, 78], [72, 92], [72, 99], [50, 93], [28, 99], [28, 92])); el(x, W, rr(41, 0, 18, 94, 9)); x.restore(); },
  clock(x) { el(x, BD, ci(50, 50, 48)); el(x, W, ci(50, 50, 38)); el(x, RO, rr(46, 18, 8, 36, 4)); el(x, RO, rr(46, 46, 28, 8, 4)); },
  scissors(x) { el(x, BL, rr(3, 22, 94, 60, 9)); el(x, NV, rr(3, 34, 94, 12, 0)); el(x, Y, rr(12, 56, 18, 13, 3)); x.save(); x.globalCompositeOperation = 'destination-out'; x.lineWidth = 9; x.beginPath(); x.moveTo(78, 6); x.lineTo(44, 98); x.stroke(); x.restore(); },
  gift(x) { el(x, V, rr(10, 42, 80, 56, 4)); el(x, V, rr(4, 28, 92, 18, 4)); el(x, Y, rr(43, 28, 14, 70, 0)); x.lineWidth = 9; x.strokeStyle = Y; x.beginPath(); x.ellipse(34, 16, 15, 9, .5, 0, 7); x.stroke(); x.beginPath(); x.ellipse(66, 16, 15, 9, -.5, 0, 7); x.stroke(); },
  letter(x) { el(x, W, rr(2, 18, 96, 66, 6)); x.lineWidth = 8; x.strokeStyle = BL; x.beginPath(); x.moveTo(6, 24); x.lineTo(50, 58); x.lineTo(94, 24); x.stroke(); el(x, RO, ci(90, 20, 12)); },
  carrot(x) { x.save(); x.translate(50, 50); x.rotate(.6); x.translate(-50, -50); el(x, G, po([50, 26], [26, -6], [44, 4], [50, -12], [58, 4], [76, -6])); el(x, A, (x) => { x.moveTo(28, 28); x.quadraticCurveTo(50, 14, 72, 28); x.lineTo(54, 104); x.quadraticCurveTo(50, 110, 46, 104); }); x.restore(); },
  camera(x) { el(x, NV, rr(2, 26, 96, 62, 9)); el(x, W, rr(2, 26, 96, 15, 5)); el(x, W, rr(32, 14, 36, 18, 5)); el(x, W, ci(50, 60, 26)); el(x, BD, ci(50, 60, 17)); el(x, BL, ci(50, 60, 8)); el(x, RO, rr(78, 17, 12, 10, 3)); },
  house(x) { el(x, W, rr(14, 46, 72, 52, 3)); el(x, RO, po([50, 2], [100, 50], [0, 50])); el(x, BD, rr(42, 68, 17, 30, 2)); el(x, Y, rr(22, 58, 13, 13, 2)); el(x, Y, rr(66, 58, 13, 13, 2)); },
  box(x) { el(x, AD, rr(8, 40, 84, 58, 4)); el(x, A, po([8, 40], [0, 20], [44, 28], [50, 40])); el(x, A, po([92, 40], [100, 20], [56, 28], [50, 40])); el(x, W, rr(44, 40, 12, 24, 0)); el(x, Y, ci(50, 12, 12)); },
  flag(x) { el(x, W, rr(12, 0, 9, 100, 4)); for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) el(x, (i + j) % 2 ? W : BD, rr(21 + i * 18, 6 + j * 18, 18.2, 18.2, 0)); },
  lamp(x) { el(x, NV, rr(26, 88, 48, 10, 5)); el(x, W, rr(46, 40, 8, 52, 3)); el(x, Y, po([34, 4], [66, 4], [88, 46], [12, 46])); el(x, W, ci(50, 52, 9)); },
  tick(x) { el(x, W, ci(50, 50, 46)); el(x, NV, rr(31, 34, 10, 26, 5)); el(x, NV, rr(59, 34, 10, 26, 5)); }
};
const sheet = document.createElement('canvas'); sheet.width = sheet.height = 280; const sx = sheet.getContext('2d', { willReadFrequently: true }), done = {};
function points(name) {
  if (done[name]) return done[name];
  sx.setTransform(1, 0, 0, 1, 0, 0); sx.clearRect(0, 0, 280, 280);
  if (ART[name]) { sx.setTransform(2.4, 0, 0, 2.4, 20, 20); ART[name](sx); } else { /* a system picture (one sign), or a short word */
    const word = name.startsWith('w:'), text = word ? name.slice(2) : name; let z = word ? 190 : 210; sx.textAlign = 'center'; sx.textBaseline = 'middle'; sx.fillStyle = BL; do { z -= 6; sx.font = `800 ${z}px system-ui, sans-serif`; } while (sx.measureText(text).width > 270 && z > 30); sx.fillText(text, 140, 150); }
  const d = sx.getImageData(0, 0, 280, 280).data, grid = (h) => { const o = []; let row = 0; for (let y = 4; y < 276; y += h * .866, row++) for (let x = 4 + (row % 2) * h / 2; x < 276; x += h) { const i = (Math.round(y) * 280 + Math.round(x)) * 4; if (d[i + 3] > 130) o.push([x, y, d[i], d[i + 1], d[i + 2]]); } return o; };
  let a = 6, b = 40, best; for (let k = 0; k < 16; k++) { const m = (a + b) / 2, o = grid(m); if (o.length > N) a = m; else { b = m; best = { o, h: m }; } }
  /* the ones left over wander round the picture */
  const list = best.o.map((q) => ({ x: (q[0] - 140) / 120, y: (140 - q[1]) / 120, r: best.h / 240 * .985, c: new T.Color(q[2] / 255, q[3] / 255, q[4] / 255).convertSRGBToLinear() }));
  for (let i = list.length, k = 0; i < N; i++, k++) list.push({ ring: k * 2.399, x: 0, y: 0, r: best.h / 240 * .8, c: lin([W, BL, RO, G, A, V][k % 6]) });
  return (done[name] = list);
}

window.Swarm = function (canvas, o = {}) {
  const r = Cast.renderer(canvas, false), scene = new T.Scene(), cam = new T.PerspectiveCamera(24, 1, .1, 50); scene.environment = Cast.studio(r);
  const sun = new T.DirectionalLight(0xffffff, 1.5); sun.position.set(-4, 6, 6); scene.add(sun, new T.HemisphereLight(0x9fbdf5, 0x1a2440, .55));
  const body = new T.InstancedMesh(new T.SphereGeometry(1, 22, 16), new T.MeshStandardMaterial({ color: 0xffffff, roughness: .55, envMapIntensity: .4 }), N);
  const eyeG = Cast.eyeGeo('pill', 1.1, 1), eyes = new T.InstancedMesh(eyeG, Cast.inkMat, N * 2); body.frustumCulled = eyes.frustumCulled = false; scene.add(body, eyes);
  const B = Array.from({ length: N }, (_, i) => { const a = i * 2.399, d = 1.2 + (i % 7) * .25; return { x: Math.cos(a) * d, y: Math.sin(a) * d, z: -2, vx: 0, vy: 0, vz: 0, r: .001, c: lin(W), yaw: 0, pitch: 0, ph: Math.random() * 9, wait: 0, blink: Math.random() * 6, i }; });
  const white = lin(W); for (let i = 0; i < N; i++) body.setColorAt(i, white);
  let goal = points(o.start || 'tick'), order = B.map((_, i) => i), since = 0; 
  const S = { W: 1, H: 1, name: o.start || 'tick' };
  function size() { S.W = canvas.clientWidth || 600; S.H = canvas.clientHeight || 600; r.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5)); r.setSize(S.W, S.H, false); cam.aspect = S.W / S.H; const need = 1.2; cam.position.z = need / Math.tan(12 * Math.PI / 180) / Math.min(1, cam.aspect); cam.updateProjectionMatrix(); }
  new ResizeObserver(size).observe(canvas); size();
  S.show = function (name) {
    S.name = name; goal = points(name); since = 0;
    /* each ball takes a place near its own height, so they cross like people, not like static */
    const a = B.map((b) => b.i).sort((i, j) => (B[i].y + B[i].x * .35) - (B[j].y + B[j].x * .35)), g = goal.map((_, i) => i).sort((i, j) => (goal[i].y + goal[i].x * .35) - (goal[j].y + goal[j].x * .35)); a.forEach((b, k) => { order[b] = g[k]; });
    B.forEach((b) => { const q = goal[order[b.i]]; b.wait = calm.matches ? 0 : (q.x + 1) * .16 + Math.random() * .12; b.swing = (Math.random() - .5) * 2; });
  };
  S.show(S.name);
  const m = new T.Matrix4(), e4 = new T.Matrix4(), q = new T.Quaternion(), eu = new T.Euler(), pos = new T.Vector3(), sc = new T.Vector3(), off = [-1, 1].map((s) => { const h = new T.Object3D(), a = s * .36, u = .07; h.position.set(Math.sin(a) * Math.cos(u), Math.sin(u), Math.cos(a) * Math.cos(u)); h.lookAt(h.position.clone().multiplyScalar(2)); h.updateMatrix(); return h.matrix.clone(); }), bl = new T.Matrix4();
  S.frame = function (t, dt) {
    since += dt; const still = calm.matches;
    for (let i = 0; i < N; i++) {
      const b = B[i], g = goal[order[i]]; let gx = g.x, gy = g.y, gz = 0;
      if (g.ring != null) { const a = g.ring + (still ? 0 : t * .12), R = 1.1 + (order[i] % 3) * .06; gx = Math.cos(a) * R * 1.05; gy = Math.sin(a) * R; gz = -.3; }
      if (since > b.wait) {
        const k = still ? 400 : 46, d = still ? 40 : 11.5, far = Math.min(1, Math.hypot(gx - b.x, gy - b.y)); gz += far * .7 * (1 + b.swing * .4);
        const fx = (gx - b.x) * k - b.vx * d, fy = (gy - b.y) * k - b.vy * d, fz = (gz - b.z) * k - b.vz * d;
        b.vx += fx * dt; b.vy += fy * dt; b.vz += fz * dt;
      }
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; const e = 1 - Math.exp(-6 * dt); b.r += (g.r - b.r) * e; b.c.lerp(g.c, e * .8);
      const ty = clamp(b.vx * .5, -.8, .8) + (still ? 0 : Math.sin(t * .5 + b.ph) * .14), tp = clamp(b.vy * .35, -.5, .5); b.yaw += (ty - b.yaw) * e; b.pitch += (tp - b.pitch) * e;
      eu.set(-b.pitch, b.yaw, 0); q.setFromEuler(eu); m.compose(pos.set(b.x, b.y, b.z), q, sc.setScalar(b.r)); body.setMatrixAt(i, m); body.setColorAt(i, b.c);
      const w = (t + b.blink) % 5, lid = !still && w < .15 ? Math.max(.1, Math.abs(w / .075 - 1)) : 1; bl.makeScale(1, lid, 1);
      for (let s = 0; s < 2; s++) { e4.multiplyMatrices(m, off[s]).multiply(bl); eyes.setMatrixAt(i * 2 + s, e4); }
    }
    body.instanceMatrix.needsUpdate = eyes.instanceMatrix.needsUpdate = body.instanceColor.needsUpdate = true; r.render(scene, cam);
  };
  return S;
};
})();

;
/* The toy box: vesties you can pick up, throw and drop. Round bodies for the physics, any body to look at.
   They land softly (almost no bounce) and never squash. Tick is among them but he does not fall: he floats. */
(function () {
'use strict';
const { T, clamp, lin, calm, COL, Vestie } = Cast;
window.Pile = function (canvas, o = {}) {
  const r = Cast.renderer(canvas, true), scene = new T.Scene(), H = 10, cam = new T.PerspectiveCamera(20, 1, 1, 80); scene.environment = Cast.studio(r);
  const sun = new T.DirectionalLight(0xffffff, 1.7); sun.position.set(-7, 14, 12); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -.0005; sun.shadow.normalBias = .03; sun.shadow.radius = 5; Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 12, bottom: -8, near: 1, far: 50 }); scene.add(sun, new T.HemisphereLight(0x9fbdf5, 0x1a2440, .6));
  const floor = new T.Mesh(new T.PlaneGeometry(80, 30), new T.ShadowMaterial({ opacity: .34 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const P = { W: 1, H: 1 }, shapes = ['ball', 'ball', 'cloud', 'star', 'block', 'ball', 'capsule', 'dome', 'triangle'], cols = [COL.amber, COL.blue, COL.rose, COL.green, COL.violet, '#EEF3FB', '#5E86D9'], wear = [null, 'cap', null, null, 'phones', null, 'beanie', null];
  let halfW = 8; const list = [];
  function size() {
    P.W = canvas.clientWidth || innerWidth; P.H = canvas.clientHeight || innerHeight; r.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5)); r.setSize(P.W, P.H, false); cam.aspect = P.W / P.H; const z = H / 2 / Math.tan(10 * Math.PI / 180); cam.position.set(0, H / 2 + 1.6, z); cam.lookAt(0, H / 2 - .35, 0); cam.updateProjectionMatrix(); halfW = H / 2 * cam.aspect;
  }
  new ResizeObserver(size).observe(canvas); size();
  const n = o.count || Math.round(clamp(halfW * 4.2, 15, 38));
  for (let i = 0; i < n; i++) {
    const s = shapes[i % shapes.length], rad = (.5 + ((i * 37) % 10) / 10 * .42) * (halfW < 4 ? .82 : 1), v = new Vestie({ shape: s, col: cols[(i * 3 + (i / 7 | 0)) % cols.length], r: rad * (s === 'capsule' || s === 'block' ? .92 : s === 'star' ? 1.02 : 1), wear: s === 'ball' ? wear[i % wear.length] : null, tex: i % 8 === 5 && s === 'ball' ? 'lowpoly' : null });
    v.lift.position.y = 0; const b = { v, r: rad, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, a: 0, m: rad ** 3 }; v.b = b; scene.add(v.root); list.push(b);
  }
  /* the vestie you made is in the box too */
  P.adopt = (o) => { const b = list[0]; scene.remove(b.v.root); b.r = 1; b.m = 1; const v = b.v = new Vestie({ ...o, r: 1 }); v.b = b; v.happy = true; scene.add(v.root); };
  P.drop = () => list.forEach((b, i) => { b.x = (((i * 61) % 100) / 100 * 2 - 1) * (halfW - 1); b.y = 11 + i * .55; b.z = ((i * 29) % 10 / 10 - .5) * 1.6; b.vx = b.vy = b.vz = 0; }); P.drop();
  if (calm.matches) list.forEach((b, i) => { b.y = 1 + (i % 3) * 1.6; });
  const ptr = { x: 0, y: 4, held: null }, ray = new T.Raycaster(), pl = new T.Plane(new T.Vector3(0, 0, 1), 0), hit = new T.Vector3(), look = new T.Vector3(0, 3, 9);
  const aim = (e) => { const q = canvas.getBoundingClientRect(); ray.setFromCamera(new T.Vector2((e.clientX - q.left) / q.width * 2 - 1, 1 - (e.clientY - q.top) / q.height * 2), cam); ray.ray.intersectPlane(pl, hit); };
  /* the pointer counts only while somebody is held */
  canvas.addEventListener('pointermove', (e) => { if (!ptr.held) return; aim(e); ptr.x = hit.x; ptr.y = hit.y; look.set(hit.x, hit.y, 5); }, { passive: true });
  canvas.addEventListener('pointerdown', (e) => { aim(e); ptr.x = hit.x; ptr.y = hit.y; look.set(hit.x, hit.y, 5); const h = ray.intersectObjects(list.map((b) => b.v.body), false)[0]; if (h) { ptr.held = h.object.userData.v.b; ptr.held.v.happyUntil = performance.now() / 1000 + 1.5; if (e.pointerType === 'mouse') canvas.setPointerCapture(e.pointerId); canvas.style.cursor = 'grabbing'; } });
  const free = () => { ptr.held = null; canvas.style.cursor = ''; }; addEventListener('pointerup', free); addEventListener('pointercancel', free);
  function step(dt) {
    for (const b of list) {
      if (b === ptr.held) { b.vx = (ptr.x - b.x) * 14; b.vy = (Math.max(ptr.y, b.r) - b.y) * 14; b.vz = -b.z * 6; } else { b.vy -= 22 * dt; b.vz -= b.z * 1.4 * dt; }
      const f = Math.exp(-.7 * dt); b.vx *= f; b.vz *= f; const sp = Math.hypot(b.vx, b.vy); if (sp > 20) { b.vx *= 20 / sp; b.vy *= 20 / sp; } b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
    }
    for (let it = 0; it < 4; it++) {
      for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
        const a = list[i], b = list[j], dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, R = a.r + b.r, d2 = dx * dx + dy * dy + dz * dz; if (d2 >= R * R || d2 < 1e-8) continue;
        const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, nz = dz / d, w = a.m + b.m, p = (R - d) * .82, pa = p * b.m / w, pb = p * a.m / w; a.x -= nx * pa; a.y -= ny * pa; a.z -= nz * pa; b.x += nx * pb; b.y += ny * pb; b.z += nz * pb;
        const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny + (b.vz - a.vz) * nz; if (rv < 0) { const J = -(1.06) * rv / w; a.vx -= J * b.m * nx; a.vy -= J * b.m * ny; a.vz -= J * b.m * nz; b.vx += J * a.m * nx; b.vy += J * a.m * ny; b.vz += J * a.m * nz; }
      }
      for (const b of list) { if (b.y < b.r) { b.y = b.r; if (b.vy < 0) b.vy *= -.08; b.vx *= .965; b.vz *= .9; } const w = halfW - b.r - .1; if (b.x < -w) { b.x = -w; b.vx = Math.abs(b.vx) * .15; } if (b.x > w) { b.x = w; b.vx = -Math.abs(b.vx) * .15; } const zz = 1.1; if (b.z < -zz) { b.z = -zz; b.vz *= -.1; } if (b.z > zz) { b.z = zz; b.vz *= -.1; } }
    }
  }
  let acc = 0;
  P.frame = function (t, dt) {
    acc += Math.min(dt, .05); while (acc > 1 / 90) { step(1 / 90); acc -= 1 / 90; }
    for (const b of list) { const v = b.v; v.root.position.set(b.x, b.y, b.z); v.base = 0; b.a += (clamp(-b.vx * .09, -.6, .6) - b.a) * (1 - Math.exp(-5 * dt)); v.roll = b.a; v.update(t, dt, ptr.held ? look : null); v.lift.position.y = 0; }
    r.render(scene, cam);
  };
  return P;
};
})();

;
/* One drawing room for the single vesties on the page (the asker and the maker): one WebGL context, copied to small canvases. */
(function () {
'use strict';
const { T, Vestie, lin } = Cast;
window.Booth = function () {
  const gl = document.createElement('canvas'), r = Cast.renderer(gl, false), scene = new T.Scene(), cam = new T.PerspectiveCamera(22, 1, .1, 50); scene.environment = Cast.studio(r);
  const sun = new T.DirectionalLight(0xffffff, 1.6); sun.position.set(-4, 6, 6); const rim = new T.DirectionalLight(lin('#719FFE'), .8); rim.position.set(6, 3, -6); scene.add(sun, rim, new T.HemisphereLight(0x9fbdf5, 0x1a2440, .6)); cam.position.set(0, .35, 8.4); cam.lookAt(0, .08, 0);
  let was = 0;
  return function (canvas, o) {
    const x = canvas.getContext('2d'), B = { v: null, set(q) { if (B.v) scene.remove(B.v.root); B.v = new Vestie({ r: .9, float: .06, ...q }); B.v.root.position.y = -B.v.base; scene.add(B.v.root); B.v.root.visible = false; },
      frame(t, dt, look) {
        const k = Math.min(devicePixelRatio || 1, 1.75), s = Math.round(canvas.clientWidth * k); if (!s) return; if (canvas.width !== s) canvas.width = canvas.height = s; if (was !== s) { r.setPixelRatio(1); r.setSize(s, s, false); was = s; }
        B.v.root.visible = true; B.v.update(t, dt, look || null); r.render(scene, cam); B.v.root.visible = false; x.clearRect(0, 0, s, s); x.drawImage(gl, 0, 0);
      } }; B.set(o); return B;
  };
};
})();

;
/* Which small picture fits a typed job. w = { word: picture } for the visitor's language. Runs in the page; nothing is sent. */
function pictureOf(text, w) {
  const t = text.toLowerCase().replace(/[.,!?¿¡"“”„«»()、。！？「」]/g, ' ').trim(), parts = t.split(/\s+/); let best = null;
  if (/[\u3040-\u30ff\u4e00-\u9fff]/.test(t)) { for (const k in w) if (t.includes(k) && (!best || k.length > best.length)) best = k; return best && w[best]; }
  for (let n = 3; n > 1; n--) for (let i = parts.length - n; i >= 0; i--) { const k = parts.slice(i, i + n).join(' '); if (Object.hasOwn(w, k)) return w[k]; }
  /* the last word first (the thing usually comes last): as it is, without the Arabic "the", or with another ending */
  for (const p0 of parts.reverse()) for (const p of new Set([p0, p0.replace(/^[وب]?ال/, '')])) {
    if (Object.hasOwn(w, p)) return w[p]; let len = 3; best = null;
    if (p.length > 3) for (const k in w) { let n = 0; while (n < p.length && p[n] === k[n]) n++; if (n > len && n >= p.length - 3 && n >= k.length - 2) { len = n; best = k; } }
    if (best) return w[best];
  }
  return null;
}
if (typeof module !== 'undefined') module.exports = { pictureOf };

;
/* Quiet sounds, made here (no files): a breeze by day, crickets at night, a small wooden note for a tap. Off until asked for. */
window.Sound = function () {
  let c, out, beds, on = false;
  const make = () => {
    c = new (window.AudioContext || window.webkitAudioContext)(); out = c.createGain(); out.gain.value = 0; out.connect(c.destination);
    /* pink-ish noise, 6 s, its end faded into its start */
    const n = c.sampleRate * 6, x = Math.floor(c.sampleRate / 2), buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0), raw = new Float32Array(n + x); let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < n + x; i++) { const w = Math.random() * 2 - 1; b0 = .997 * b0 + .03 * w; b1 = .963 * b1 + .1 * w; b2 = .57 * b2 + .3 * w; raw[i] = (b0 + b1 + b2) * .3; }
    for (let i = 0; i < n; i++) { const k = i < x ? i / x : 1; d[i] = raw[i] * Math.sqrt(k) + (i < x ? raw[n + i] * Math.sqrt(1 - k) : 0); }
    const bed = (freq, depth, rate) => { const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), l = c.createOscillator(), a = c.createGain(); s.buffer = buf; s.loop = true; f.type = 'lowpass'; f.frequency.value = freq; g.gain.value = 0; l.frequency.value = rate; a.gain.value = depth; l.connect(a).connect(f.frequency); s.connect(f).connect(g).connect(out); s.start(); l.start(); return g; };
    beds = { air: bed(620, 260, .09), night: bed(240, 60, .06) };
    /* crickets: three short chirps, then a rest; two of them, not in step */
    const chirp = c.createBuffer(1, c.sampleRate * 2.6, c.sampleRate), e = chirp.getChannelData(0); for (const [f, at, v] of [[4350, .1, 1], [4050, 1.35, .55]]) for (let k = 0; k < 3; k++) for (let i = 0; i < c.sampleRate * .07; i++) { const t = i / c.sampleRate; e[Math.floor((at + k * .1) * c.sampleRate) + i] += Math.sin(2 * Math.PI * f * t) * Math.pow(Math.sin(Math.PI * t / .07), 2) * v * .05; }
    const s = c.createBufferSource(); s.buffer = chirp; s.loop = true; s.connect(beds.night); s.start();
  };
  const note = (f, at, v = .16) => { for (const [m, k, len] of [[1, 1, .34], [3.93, .22, .09], [9.2, .06, .04]]) { const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at; o.frequency.value = f * m; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * k, t + .004); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len + .02); } };
  return {
    turn(want) { on = want; if (on && !c) make(); if (!c) return; if (on) c.resume(); out.gain.setTargetAtTime(on ? 1 : 0, c.currentTime, .12); if (!on) setTimeout(() => on || c.suspend(), 600); },
    tap() { if (on) note(523.25, 0); }, yes() { if (on) { note(523.25, 0); note(783.99, .11); } },
    /* which bed: 'air', 'night' or none */
    bed(name) { if (on) for (const k in beds) beds[k].gain.setTargetAtTime(k === name ? .5 : 0, c.currentTime, .8); }
  };
};

;
/* The front page: where we are in the story, the sky, the words, the jobs, the maker. The 3D lives in planet.js, swarm.js, pile.js and booth.js. */
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const { clamp, smooth, calm } = Cast;/* page.js is a classic script: these names live beside the scenes, which keep theirs inside functions */
const S = JSON.parse($('#strings').textContent), rtl = document.dir === 'rtl', here = document.currentScript.src.replace(/files\/[^/]*$/, ''), hour = document.documentElement.dataset.hour;
const keep = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* private window: it simply is not kept */ } } };
const OPT = { shape: ['ball', 'cloud', 'star', 'block', 'triangle', 'capsule', 'star6'], tex: ['matte', 'pearl', 'plush', 'voxel', 'lowpoly', 'flat'], wear: ['phones', 'cap', 'beanie', 'glasses', 'bow', ''], col: ['#63B0FD', '#FE799D', '#17C893', '#E39A01', '#BA92FE', '#FF7A45', '#E4E8EE', '#5E86D9'] };
const mine = { shape: 'ball', tex: 'plush', wear: 'phones', col: '#FE799D' }; let made = false;
try { const m = JSON.parse(keep.get('vest.mine')); if (m && Object.keys(OPT).every((k) => OPT[k].includes(m[k]))) { Object.assign(mine, m); made = true; } } catch { /* an old or broken note: start fresh */ }
const noise = Sound(); let bed = null;
const look = () => ({ ...mine, wear: mine.wear || null });

/* ---- scenes, drawn only while they can be seen. The lower ones are made when you get near them ---- */
const live = new Set(), watch = new IntersectionObserver((es) => es.forEach((e) => { e.isIntersecting ? live.add(e.target.id) : live.delete(e.target.id); }), { rootMargin: '80px' });
/* a phone or a browser without 3D still gets every word and every button: the scene is then this empty one */
const NONE = { s: 0, open: 1, v: { poke() {} }, days: (L) => clamp((L - .06) / .88, 0, 1), ...Object.fromEntries(['frame', 'adopt', 'warm', 'eyes', 'tap', 'show', 'drop', 'set'].map((k) => [k, () => null])) };
const draw3d = (make) => { try { return make(); } catch { return NONE; } };
const later = (id, make) => { let v; return () => v || (v = draw3d(() => make($('#' + id)))); };
const planet = draw3d(() => Planet($('#planet'), { photo: here + 'files/plan.webp', hour, words: S.words.split('|'), flip: rtl }));
const swarm = later('swarm', (c) => Swarm(c, { start: 'phone' })), pile = later('pile', (c) => { const p = Pile(c); if (made) p.adopt(look()); return p; });
const booth = later('mine', () => Booth()), asker = later('asker', (c) => booth()(c, { tick: true })), model = later('mine', (c) => booth()(c, look()));
['story', 'ask', 'yes', 'maker', 'end'].forEach((id) => watch.observe($('#' + id)));
if (made) planet.adopt(look());
planet.warm();

/* stars, painted once */
(() => { const c = $('#stars'), x = c.getContext('2d'); let w = 0; const draw = () => { if (innerWidth === w) return; w = innerWidth; c.width = innerWidth; c.height = innerHeight; let s = 9; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < innerWidth * innerHeight / 5200; i++) { x.globalAlpha = .15 + r() * .6; x.fillStyle = '#DCE8FF'; x.beginPath(); x.arc(r() * c.width, r() * c.height, .4 + r() * .9, 0, 7); x.fill(); } }; draw(); addEventListener('resize', draw); })();

/* ---- the story ---- */
const LAST = 13, bump = (s, i) => smooth(i - .75, i - .25, s) * (1 - smooth(i + .25, i + .75, s)), any = (...l) => (s) => l.reduce((a, i) => a + bump(s, i), 0);
const stops = $$('.stop'), pins = $$('.stop .pin'), local = stops.map(() => 0), pinOp = pins.map(() => ({ was: 1 })), starOp = { was: -1 }, starry = { night: .95, day: 0 }[hour] ?? .5;
const skies = [['.s1', any(1, 3, 7, 13)], ['.s2', any(2, 6, 9, 10, 12)], ['.s3', any(4)], ['.s5', any(5, 8, 11)]].map(([q, f]) => ({ el: $(q), f, was: -1 }));
const DAYS = [1, 4, 7, 11, 15, 19, 23]; let shownDay = 0, place = [];
const measure = () => { place = stops.map((e) => ({ top: e.offsetTop + $('#story').offsetTop, h: e.offsetHeight })); }; measure(); new ResizeObserver(measure).observe($('#story'));
const fade = (el, v, o) => { v = Math.round(clamp(v, 0, 1) * 100) / 100; if (o.was === v) return; o.was = v; el.style.opacity = v; el.style.visibility = v ? '' : 'hidden'; };
planet.local = (i) => local[i];
function story() {
  const vh = innerHeight, y = scrollY; let s = 0;
  place.forEach((b, i) => {
    const top = b.top - y, k = clamp(-top / Math.max(1, b.h - vh), 0, 1); local[i] = k;
    if (top <= 0) s = i - (i ? .18 : 0) + (i ? .36 : .18) * k; else if (top < vh) s = Math.max(s, i - .18 - .64 * (top / vh));
    if (i) fade(pins[i], Math.min(1 - smooth(.15, .6, top / vh), i === LAST ? 1 : 1 - smooth(.12, .5, (vh - top - b.h) / vh)), pinOp[i]);
  });
  planet.s = Math.min(s, LAST + .18); skies.forEach((k) => fade(k.el, k.f(s), k)); fade($('#stars'), starry * (1 - smooth(.3, .9, s)) + bump(s, 4) + bump(s, 3) * .35, starOp);
  $('#alljobs').classList.toggle('on', s > .5 && y < place[LAST].top + place[LAST].h - vh * .9);
  const n = 1 + Math.round(planet.days(local[9]) * 22); if (n !== shownDay) { shownDay = n; $('#day').textContent = n; $('#dayline').textContent = S['d' + DAYS.filter((d) => d <= n).pop()]; }
}

/* the short opening: he opens his eyes and the planet starts to turn. Once a visit, never over the words */
let opened = 0; try { if (!calm.matches && scrollY < 40 && !sessionStorage.getItem('vest.open')) { opened = performance.now() + 150; planet.open = 0; sessionStorage.setItem('vest.open', 1); } } catch { /* no storage, no opening */ }

/* Tick's eyes are the only thing that follows the mouse, and only at the top */
addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && planet.s < .5) planet.eyes(e.clientX, e.clientY); }, { passive: true });

/* a tap on somebody: they say what they are doing */
const bubble = $('#bubble'); let talk = null;
$('#story').addEventListener('click', (e) => {/* on the story itself: an iPhone sends no tap to a listener on the window */
  if (e.target.closest('a,button')) return; const h = planet.tap(e.clientX, e.clientY, performance.now() / 1000);
  if (h) { bubble.textContent = S[h.say]; bubble.classList.add('on'); talk = { v: h.v, until: performance.now() + 3200 }; noise.tap(); } else hush();
});
const hush = () => { talk = null; bubble.classList.remove('on'); };

/* every job in one list, for people who do not want to scroll */
const list = $('#joblist'); $('#alljobs').addEventListener('click', () => list.showModal()); list.addEventListener('click', (e) => { if (e.target === list) list.close(); });
$('#jobnames').append(...place.slice(1).map((_, i) => { const li = document.createElement('li'), b = document.createElement('button'); b.textContent = S['j' + (i + 1)]; b.addEventListener('click', () => { list.close(); const p = place[i + 1]; scrollTo({ top: p.top + (p.h - innerHeight) * .35, behavior: 'instant' }); }); li.append(b); return li; }));

/* ---- the jobs ---- */
const JOBS = [['phone', 'clock', 'plane'], ['scissors', 'gift', 'letter'], ['carrot', 'flag', 'lamp']], NOW = [1, 2];
const asks = $('#asks'), tabs = $$('[data-tab]'); let tab = 0, pick = 0, touched = false, nextAt = 0;
function choose(i) { pick = i; $$('button', asks).forEach((b, k) => b.setAttribute('aria-pressed', k === i)); swarm().show(JOBS[tab][i]); nextAt = performance.now() + 4600; }
function openTab(i) {
  tab = i; tabs.forEach((b, k) => { b.setAttribute('aria-selected', k === i); b.tabIndex = k === i ? 0 : -1; });
  asks.replaceChildren(...JOBS[i].map((_, k) => { const n = i * 3 + k + 1, b = document.createElement('button'); b.innerHTML = '<span></span><span class="more"><span><em></em></span></span>'; b.firstChild.textContent = S['q' + n]; const m = document.createElement('i'); m.textContent = S[NOW.includes(n) ? 'today' : 'soon']; $('em', b).append(S['a' + n] + ' ', m); b.setAttribute('aria-pressed', k === 0); b.addEventListener('click', () => { touched = true; choose(k); }); return b; }));
}
tabs.forEach((b, i) => { b.addEventListener('click', () => { touched = true; openTab(i); choose(0); }); b.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key] * (rtl ? -1 : 1); if (d) { touched = true; openTab((i + d + 3) % 3); choose(0); tabs[tab].focus(); } }); });
openTab(0);

/* ---- your own job: nothing leaves the page. A word finds its picture in a small list; if it has none, the crowd spells it ---- */
const DRAWN = { '🍕': 'pizza', '📱': 'phone', '☎': 'phone', '✈': 'plane', '⏰': 'clock', '🎁': 'gift', '✉': 'letter', '🥕': 'carrot', '📷': 'camera', '🏠': 'house', '📦': 'box', '🏁': 'flag', '✂': 'scissors', '💡': 'lamp' }; let words;
const book = () => words || (words = fetch(here + 'words/' + S.lang + '.json').then((r) => r.json()).catch(() => ({})));
$('#ownjob').addEventListener('focus', book, { once: true });
$('#own').addEventListener('submit', async (e) => {
  e.preventDefault(); const text = $('#ownjob').value.trim(); if (!text) return $('#ownjob').focus(); touched = true; const pic = pictureOf(text, await book()), word = text.split(/\s+/).sort((a, b) => b.length - a.length)[0];
  $$('button', asks).forEach((b) => b.setAttribute('aria-pressed', false)); swarm().show(pic ? DRAWN[pic.replace('\ufe0f', '')] || pic : word.length < 8 ? 'w:' + word : 'tick'); $('#ownsay').textContent = S.ownok; noise.tap(); if (innerWidth < 900) $('#swarm').scrollIntoView({ block: 'center', behavior: calm.matches ? 'auto' : 'smooth' });
});

/* ---- yes or no ---- */
const q = $('#q'); let back;
const answer = (say, glad) => { q.textContent = say; clearTimeout(back); if (glad) asker().v.poke(performance.now() / 1000); glad ? noise.yes() : noise.tap(); back = setTimeout(() => { q.textContent = S.q; }, 4200); };
$('#ok').addEventListener('click', () => answer(S.okd, true)); $('#nope').addEventListener('click', () => answer(S.noped, false));

/* ---- the maker: what you make is kept in this browser and moves in on the planet ---- */
let pileMade = false;
$$('.set').forEach((set) => { const key = set.dataset.key; OPT[key].forEach((v, i) => { const b = document.createElement('button'); if (key === 'col') { b.style.setProperty('--c', v); b.setAttribute('aria-label', S.mkcol + ' ' + (i + 1)); } else b.textContent = S[v || 'none']; b.setAttribute('aria-pressed', mine[key] === v); b.addEventListener('click', () => { mine[key] = v; made = true; $$('button', set).forEach((o) => o.setAttribute('aria-pressed', o === b)); model().set(look()); model().v.happyUntil = performance.now() / 1000 + 1.1; keep.set('vest.mine', JSON.stringify(mine)); planet.adopt(look()); if (pileMade) pile().adopt(look()); $('#moved').hidden = false; noise.tap(); }); set.append(b); }); });

/* ---- sound: off until you turn it on ---- */
$('#sound').addEventListener('click', (e) => { const b = e.currentTarget, on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', on ? S.soundoff : S.soundon); noise.turn(on); bed = null; noise.tap(); });
document.addEventListener('visibilitychange', () => { if ($('#sound').getAttribute('aria-pressed') === 'true') { noise.turn(!document.hidden); bed = null; } });
function hum(on) { const s = planet.s, want = !on ? '' : Math.abs(s - 4) < .6 || (s < .5 && hour === 'night') ? 'night' : 'air'; if (want !== bed) noise.bed(bed = want); }

/* ---- languages ---- */
$('#lang').addEventListener('change', (e) => { keep.set('vest.lang', e.target.selectedOptions[0].lang); location.href = e.target.value; });

/* ---- things arrive ---- */
$$('.askhead,.yestext,.yesplay,.tools,.big,.own,.endtext').forEach((e) => e.classList.add('in'));
const arrive = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('seen'); arrive.unobserve(e.target); } }), { threshold: .12 }); $$('.in').forEach((e) => arrive.observe(e));
new IntersectionObserver(([e], o) => { if (e.isIntersecting) { pileMade = true; pile().drop(); o.disconnect(); } }, { threshold: .3 }).observe($('#end'));

let was = performance.now(), solid = null, shown = null, askAt = 0; const where = () => { askAt = $('#ask').offsetTop; }; where(); new ResizeObserver(where).observe(document.body);
/* a page nobody touches costs less battery: every second picture, and with Reduce Motion none, because nothing moves then */
let touchedAt = was, skip = false; for (const e of ['scroll', 'resize', 'pointerdown', 'pointermove', 'keydown', 'focusin', 'pageshow']) addEventListener(e, () => { touchedAt = performance.now(); }, { passive: true });
function frame(now) {
  requestAnimationFrame(frame); if (now - touchedAt > 5000 && (calm.matches || (skip = !skip))) return;
  const dt = Math.min(.05, (now - was) / 1000), t = now / 1000, on = live.has('story'), under = scrollY > askAt - 40; was = now;
  if (opened) { planet.open = clamp((now - opened) / 1900, 0, 1); if (planet.open === 1) opened = 0; }
  if (on && !under) { story(); planet.frame(t, dt); if (talk) { if (now > talk.until) hush(); else { const [x, y] = planet.where(talk.v), w = bubble.offsetWidth; bubble.style.transform = `translate(${clamp(x - w / 2, 12, innerWidth - w - 12)}px,${Math.max(72, y - bubble.offsetHeight - 6)}px)`; } } }
  if (shown !== (on && !under)) { shown = on && !under; $('#planet').style.visibility = $('.skies').style.visibility = shown ? '' : 'hidden'; if (!shown) { hush(); $('#alljobs').classList.remove('on'); } }
  if (under !== solid) $('.bar').classList.toggle('solid', solid = under);
  if (live.has('ask')) { if (!touched && !calm.matches && now > nextAt) { if (!nextAt) choose(0); else if (pick < 2) choose(pick + 1); else { openTab((tab + 1) % 3); choose(0); } } swarm().frame(t, dt); }
  if (live.has('yes')) asker().frame(t, dt); if (live.has('maker')) model().frame(t, dt); if (pileMade && live.has('end')) pile().frame(t, dt); hum(on && !under);
}
requestAnimationFrame(frame);
