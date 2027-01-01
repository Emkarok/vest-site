/* The way through the story, in numbers only. The film set (bake/planet.js) and the player (film.js) both read it, so the pictures and the eyes drawn on them always agree.
   s = 0 hero, 1 pizza ... 13 shop; i - .18 to i + .18 is a rest at stop i, and between two rests the planet turns. L = how far you are through the job at a rest, 0 to 1. */
(function () {
'use strict';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const R = 6, STEP = Math.PI / 3, LAST = 13, REST = .18;
/* how many pictures: at a rest, and on the road after it */
const AT = (i) => (i === 0 || i === 5 ? 1 : i === 9 ? 73 : 25), ROAD = (i) => (i === 0 ? 36 : 24);
/* the sizes of the two films. A screen between them gets the nearest one, cut at the sides */
const SETS = { wide: { w: 1720, h: 860, top: 0, bottom: 64 }, tall: { w: 800, h: 1200, top: 24, bottom: 72 } };
const turn = (s) => { const i = clamp(Math.floor(s), 0, LAST); return (i + smooth(REST, 1 - REST, s - i)) * STEP; };
const unsmooth = (y) => { let a = 0, b = 1; for (let n = 0; n < 24; n++) { const m = (a + b) / 2; m * m * (3 - 2 * m) < y ? a = m : b = m; } return (a + b) / 2; };
/* on the road: picture number <-> place. The camera flies on the first road; on the others equal steps are equal turns */
const roadS = (i, j) => i + REST + (1 - 2 * REST) * (i ? unsmooth(j / ROAD(i)) : j / ROAD(i));
const roadJ = (i, s) => { const q = clamp((s - i - REST) / (1 - 2 * REST), 0, 1); return (i ? smooth(0, 1, q) : q) * ROAD(i); };
function view(s, wide, out = {}) {
  const far = wide ? { x: -6.4, y: 5.6, z: 26, ly: 3.55 } : { x: 0, y: 12.4, z: 37, ly: 9.7 };
  const near = wide ? { x: -1.05, y: R + 2.3, z: 10.4, ly: R + 1.36 } : { x: .7, y: R + 4.4, z: 18.4, ly: R + 2.7 };
  const k = smooth(.12, .8, s), e = k * k * (3 - 2 * k);/* fly down in an arc, not straight */
  out.x = lerp(far.x, near.x, e); out.y = lerp(far.y, near.y, Math.pow(e, .7)); out.z = lerp(far.z, near.z, e); out.ly = lerp(far.ly, near.ly, Math.pow(e, .7)); out.e = e; return out;
}
/* Tick stays with you and the planet turns under him */
function tick(e, wide) { const z = lerp(.9, 1.3, e); return { x: lerp(-.15, wide ? -2.0 : -.62, e), y: Math.sqrt(R * R - z * z) - .12 * e, z, k: lerp(1.75, 1, e), yaw: .55 * e }; }
/* the whole film on one line: where the pictures of a rest begin */
const START = [0]; for (let i = 0; i < LAST; i++) START.push(START[i] + AT(i) - 1 + ROAD(i));
const toU = (s, local) => { const i = clamp(Math.round(s), 0, LAST); if (Math.abs(s - i) <= REST + 1e-6) return START[i] + local(i) * (AT(i) - 1); const r = Math.floor(s); return START[r] + AT(r) - 1 + roadJ(r, s); };
const fromU = (u) => { let i = LAST; while (i && u < START[i]) i--; const a = AT(i) - 1, x = u - START[i]; return x <= a || i === LAST ? { i, rest: true, j: Math.min(x, a), s: i, L: a ? Math.min(1, x / a) : 0 } : { i, rest: false, j: x - a, s: roadS(i, x - a), L: 1 }; };
const LENGTH = START[LAST] + AT(LAST) - 1;
window.Way = { START, LENGTH, toU, fromU, clamp, lerp, smooth, R, STEP, LAST, REST, AT, ROAD, SETS, turn, roadS, roadJ, view, tick };
})();

;
/* Eyes, drawn flat on a ready-made picture of a body. Places and sizes are those of Cast.BODY (js/cast.js), so a drawn face sits where the real one does. */
(function () {
'use strict';
const INK = '#141418', { clamp, smooth } = Way, calm = matchMedia('(prefers-reduced-motion: reduce)');
/* round bodies: how big the ball under the eyes is, where its middle is, how far apart the eyes are and how high. Flat bodies: a place */
const ROUND = { ball: [.9, 0, .36, .07, .9], capsule: [.655, .44, .4, .1, .74], dome: [.96, -.03, .36, .06, .84], cloud: [.63, .2, .3, .02, .62] }, FLAT = { block: [.3, .2, .8], star: [.17, -.04, .62], triangle: [.22, -.1, .72] };
const PILL = new Path2D(), GLAD = new Path2D(), SPARK = new Path2D(); PILL.moveTo(-.085, -.115); PILL.arc(0, -.115, .085, Math.PI, 0); PILL.lineTo(.085, .115); PILL.arc(0, .115, .085, 0, Math.PI); PILL.closePath(); GLAD.moveTo(-.145, .03); GLAD.quadraticCurveTo(0, -.15, .145, .03);
SPARK.moveTo(0, -1); for (const [a, b, x, y] of [[.16, -.16, 1, 0], [.16, .16, 0, 1], [-.16, .16, -1, 0], [-.16, -.16, 0, -1]]) SPARK.quadraticCurveTo(a, b, x, y);
/* one eye where the brush already is */
function eye(x, lid, glad) { if (glad) { x.strokeStyle = INK; x.lineWidth = .09; x.lineCap = 'round'; x.stroke(GLAD); } else { if (lid < 1) x.scale(1, lid); x.fillStyle = INK; x.fill(PILL); } }
/* both eyes. The brush stands in the middle of the body and 1 is as long as in Cast. yaw, pitch = where he looks, seen from you */
function face(x, shape, l) {
  const q = ROUND[shape], f = FLAT[shape];
  for (const side of [-1, 1]) {
    x.save();
    if (f) { x.translate(side * f[0] + l.yaw * .14, -f[1] - l.pitch * .14); x.scale(f[2], f[2]); } else {
      const [R, cy, a0, u0, k] = q, sa = Math.sin(side * a0), ca = Math.cos(a0), su = Math.sin(u0), cu = Math.cos(u0), Y = Math.sin(l.yaw), C = Math.cos(l.yaw), P = Math.sin(l.pitch), D = Math.cos(l.pitch);
      const go = (a, b, c) => { const X = a * C + c * Y, Z = c * C - a * Y; return [X, b * D + Z * P, Z * D - b * P]; }, n = go(sa * cu, su, ca * cu), ex = go(ca, 0, -sa), ey = go(-sa * su, cu, -ca * su);
      if (n[2] < .12) { x.restore(); continue; } x.transform(ex[0] * k, -ex[1] * k, -ey[0] * k, ey[1] * k, n[0] * R, -cy - n[1] * R);
    }
    eye(x, l.lid, l.glad); x.restore();
  }
}
/* what keeps somebody alive: small looks, blinks, a happy moment after a tap */
function Life(o = {}) { const ph = Math.random() * 10; let from = -9, next = 1 + Math.random() * 4; const L = { yaw: 0, pitch: 0, lid: 1, glad: false, until: -1, ph, home: o.yaw || 0, at: -9 };
  L.poke = (t) => { L.until = t + 1.8; L.at = t; };
  L.step = (t, dt, look) => { const still = calm.matches, e = 1 - Math.exp(-5 * dt), y = look ? look[0] : L.home + (still ? 0 : Math.sin(t * .5 + ph) * .16), p = look ? look[1] : still ? 0 : Math.sin(t * .37 + ph * 2) * .06; L.was = (L.was || 0) + (y - (L.was || 0)) * e; L.pitch += (p - L.pitch) * e; L.yaw = L.was + (o.spins && !still && t - L.at < 1 ? smooth(0, 1, t - L.at) * Math.PI * 2 : 0);
    if (t > next) { from = t; next = t + 2.4 + Math.random() * 4; } const b = (t - from) / .16; L.lid = !still && b < 1 ? Math.max(.08, Math.abs(b * 2 - 1)) : 1; L.glad = !!o.glad || t < L.until; return L; };
  return L; }
/* Tick from a picture of his body. r = his size on the screen */
function tick(x, pic, cell, px, py, r, l, t, mix) {
  const put = (c, a) => { if (!c) return; x.globalAlpha = a; x.drawImage(c[0], c[1] * c[0].height, 0, c[0].height, c[0].height, px - r * 1.1, py - r * 1.1, r * 2.2, r * 2.2); x.globalAlpha = 1; }; if (pic) put([pic, cell], 1); if (mix && mix[2] > .01) put(mix, mix[2]);
  const u = r / .9, still = calm.matches; x.save(); x.translate(px, py); x.scale(u, u); x.save(); x.rotate(still ? 0 : Math.sin(t * .6) * -.03); face(x, 'ball', l); x.restore();
  x.translate(.86, -.98); const s = .21 * (1 + (still ? 0 : Math.sin(t * 1.1) * .05) + (l.glad ? .25 : 0)); x.rotate(still ? 0 : Math.sin(t * .7) * -.08); x.scale(s, s); x.fillStyle = '#EAF2FC'; x.fill(SPARK); x.restore();
}
const picture = (src) => { const i = new Image(); i.decoding = 'async'; i.src = src; return i; }, ready = (i) => i && i.complete && i.naturalWidth > 0;
window.Face = { eye, face, tick, Life, picture, ready, calm };
})();

;
/* Plays the story from ready-made pictures, like the product pages of Apple do, so no 3D runs while you scroll. bake/ makes the pictures.
   At a rest only the part that changes is stored, and it is laid on the first picture of that rest. On the road between two rests every picture is whole, and the one on the
   screen is turned by the last degree, so the planet moves smoothly between two pictures. Eyes, Tick, the plane and the word on the blackboard are drawn here: they stay alive. */
(function () {
'use strict';
const { clamp, lerp, smooth, R, LAST, REST, AT, ROAD, SETS, START, LENGTH } = Way, { ready, picture, calm } = Face, TAN = Math.tan(Math.PI / 12);
window.Film = function (canvas, o) {
  const x = canvas.getContext('2d'), side = o.flip ? -1 : 1, url = (f) => o.base + f + '?v=' + o.v, P = { s: 0, open: 1, W: 1, H: 1, local: () => 0, days: (L) => clamp((L - .06) / .88, 0, 1) };
  let K, k = 1, set = '', film = null, u = -1, dir = 1, e = 0, dpr = 1;

  /* ---- the pictures: packs come over the network, a few pictures round you are unpacked ---- */
  const cells = new Map(), packs = new Map(); let pulling = 0, opening = 0, moved = false;
  const name = (i, rest) => (rest ? 'at' : 'road') + i + (i === 0 ? '-' + o.hour : o.flip && (rest ? i === 5 : i === 4 || i === 5) ? '-rtl' : '');
  const index = (i, rest, j) => START[i] + (rest ? j : AT(i) - 1 + j);
  /* a slow line takes every second picture (they come far apart first), and leaves a job you have already passed */
  let speed = navigator.connection?.saveData ? 1 : 1e6; const spot = (i, rest) => i * 2 + (rest ? 0 : 1), passed = (i, rest) => { const d = (spot(i, rest) - here) * dir; return d < -2 || d > 5; }; let here = 0;/* fetchRound asks up to 4 ahead: a smaller number here would fetch and drop the same job for ever */
  async function pull(i, rest) {
    const id = name(i, rest); if (packs.has(id) || !film || pulling > 1) return; packs.set(id, 1); pulling++; const mine = set;
    try {
      const reader = (await fetch(url(mine + '/' + id + '.bin'))).body.getReader(), list = film.packs[id]; let n = 0, have = 0, bits = [], got = 0; const t0 = performance.now();
      for (;;) {
        const { done, value } = await reader.read(); if (mine !== set || passed(i, rest)) { reader.cancel(); break; } if (done) break; bits.push(value); have += value.length; got += value.length; if (got > 1e5 && speed > 1) speed = got / (performance.now() - t0) * 1000;
        while (n < list.length && have >= list[n][1]) { const all = bits.length > 1 ? new Blob(bits) : new Blob([bits[0]]), [j, size, see, box] = list[n++]; cells.set(index(i, rest, j), { blob: all.slice(0, size), see, box, i, rest, j }); bits = [all.slice(size)]; have -= size; }
        if (speed < 4e5 && n >= Math.ceil(list.length / 2)) { n = list.length; reader.cancel(); break; }
      }
      if (mine === set && n < list.length) packs.delete(id);/* cut off half-way: ask again later */
    } catch { packs.delete(id); await new Promise((r) => setTimeout(r, 1500)); } finally { pulling--; }
  }
  const unpack = window.createImageBitmap ? (b) => createImageBitmap(b) : (b) => new Promise((ok, no) => { const i = new Image(), a = URL.createObjectURL(b); i.onload = () => { URL.revokeObjectURL(a); ok(i); }; i.onerror = no; i.src = a; });
  function open(c, at) { if (!c || c.bmp || c.busy || opening > 3) return; c.busy = true; opening++; unpack(c.blob).then((b) => { if (cells.get(at) === c) c.bmp = b; else b.close?.(); }).catch(() => { c.bad = true; }).finally(() => { c.busy = c.bad; opening--; }); }
  /* ask for what you will need next: first here, then ahead of you, then a little behind */
  function fetchRound(at, w) {
    here = spot(w.i, w.rest);
    const go = [[w.i, w.rest]]; for (let n = 1, i = w.i, r = w.rest; n < 5; n++) { if (dir > 0) { if (!r) i++; r = !r; } else { if (r) i--; r = !r; } if (i >= 0 && i <= LAST && !(i === LAST && !r)) go.push([i, r]); }
    if (w.rest && w.i) go.splice(2, 0, [w.i - 1, false]); else if (!w.rest) go.splice(2, 0, [w.i, true]); if (!moved) go.length = Math.min(go.length, 2);/* somebody who only looks at the top does not pay for the whole story */ for (const [i, r] of go) pull(i, r);
    const base = w.rest ? START[w.i] : -1, near = [at, base]; for (let n = 1; n <= 12; n++) { near.push(at + n * dir); if (n < 5) near.push(at - n * dir); } for (const n of near) { const c = cells.get(n); if (c && c.rest) open(cells.get(START[c.i]), START[c.i]); open(c, n); }
    for (const [n, c] of cells) if (c.bmp && n !== base && Math.abs(n - at) > 15 && !(c.rest && c.j === 0 && Math.abs(n - at) < 40)) { c.bmp.close?.(); c.bmp = null; }
  }
  const usable = (n) => { const c = cells.get(n); return c && c.bmp && (!c.rest || !c.j || cells.get(START[c.i])?.bmp) ? c : null; };
  function nearest(at) { for (let n = 0; n < 14; n++) { const c = usable(at - n) || usable(at + n); if (c) return c; } return null; }
  /* a patch is laid on its base once, not for every picture on the screen */
  const table = document.createElement('canvas'), tx = table.getContext('2d'); let laid = null;
  function sheet(c) {
    if (!c.rest || !c.j) return c.bmp; if (laid === c) return table; const b = cells.get(START[c.i]).bmp, q = c.box;
    if (laid && laid.i === c.i && table.width === b.width) { const l = laid.box; tx.clearRect(...l); tx.drawImage(b, ...l, ...l); } else { table.width = b.width; table.height = b.height; tx.drawImage(b, 0, 0); }/* only the last patch is taken off */
    tx.clearRect(...q); tx.drawImage(c.bmp, q[0], q[1]); laid = c; return table;
  }

  /* a machine that cannot keep up gets fewer pixels, never a slower story */
  const SHARP = [P.W < 700 ? 2 : 1.5, 1, .75, .5]; let level = 0, slow = 0, count = 0;
  const pace = (ms) => { if (ms > 400) return; slow += ((ms > 24 ? 1 : 0) - slow) * .06; if (++count > 20 && slow > .6 && level < 3) { level++; slow = count = 0; size(); } };
  function size() {
    P.W = canvas.clientWidth || innerWidth; P.H = canvas.clientHeight || innerHeight; dpr = Math.min(devicePixelRatio || 1, SHARP[level]); canvas.width = Math.round(P.W * dpr); canvas.height = Math.round(P.H * dpr);
    const want = P.W / P.H > .95 ? 'wide' : 'tall'; K = SETS[want]; k = Math.max(P.H / K.h, P.W / K.w);
    P.low = want === 'wide' ? 0 : clamp(800 - P.H, 0, 250) * .5;/* a short phone: the planet makes room for the words */ P.beside = want === 'wide' && P.H < 520 ? P.W * .25 : 0;/* a phone on its side: words on one half, planet on the other */
    if (want !== set) { set = want; film = null; cells.clear(); packs.clear(); laid = null; fetch(url(want + '/film.json')).then((r) => r.json()).then((f) => { if (set === want) { film = f; P.cast = f.cast.map((c, n) => c && { ...c, n, life: Face.Life({ glad: c.glad }), turnSay: -1 }); } }).catch(() => { set = ''; }); tickPics = [picture(url(want + '/tick-' + o.hour + '.webp')), picture(url(want + '/tick.webp'))]; }
  }
  let tickPics = []; const plane = picture(url('plane.webp')); new ResizeObserver(size).observe(canvas); size();

  /* ---- from the planet to the screen. Places are in the size of the film, before it is fitted to your screen ---- */
  const V = {}, B = {}; const eyeAt = (s, out) => { Way.view(s, set === 'wide', out); const dy = out.ly - out.y, l = Math.hypot(dy, out.z); out.fy = dy / l; out.fz = -out.z / l; return out; };
  const project = (c, px, py, pz) => { const X = px - c.x, a = py - c.y, b = pz - c.z, D = a * c.fy + b * c.fz, F = K.h / 2 / TAN / D; return [K.w / 2 + X * F, K.h / 2 + (a * c.fz - b * c.fy) * F, F, D]; };
  const spin = (p, a, d) => { const X = p[0] + (d ? d[0] : 0), Y = p[1] + (d ? d[1] : 0), c = Math.cos(a), s = Math.sin(a); return [X * c - Y * s, X * s + Y * c, p[2] + (d ? d[2] : 0)]; };
  const moves = { a: 0, r: 1, from: [0, 0], to: [0, 0] };
  const sway = (q) => { const X = (q[0] - moves.from[0]) * moves.r, Y = (q[1] - moves.from[1]) * moves.r, c = Math.cos(moves.a), s = Math.sin(moves.a); return [moves.to[0] + X * c - Y * s, moves.to[1] + X * s + Y * c, q[2] * moves.r]; };
  const fit = (q) => [P.W / 2 + P.beside * e + (q[0] - K.w / 2) * k, P.H / 2 + P.low * lerp(1, .6, e) + (q[1] - K.h / 2) * k, q[2] * k];

  const halo = document.createElement('canvas'); halo.width = halo.height = 128; { const y = halo.getContext('2d'), g = y.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,199,102,.75)'); g.addColorStop(.25, 'rgba(255,199,102,.28)'); g.addColorStop(1, 'rgba(255,199,102,0)'); y.fillStyle = g; y.fillRect(0, 0, 128, 128); }
  const me = Face.Life({ spins: true }), hello = ['hello1', 'hello2', 'hello3']; let shown = null, seen = 0, ptr = null, mine = null, people = [], first = 0;
  const tickV = { life: me, say: hello, turnSay: -1 }, mineV = { life: Face.Life(), say: ['mine'], turnSay: -1 };
  P.eyes = (cx, cy) => { ptr = [o.flip ? P.W - cx : cx, cy]; };
  P.adopt = (pic) => { if (!pic) { mine = null; return; } const c = document.createElement('canvas'); c.width = c.height = pic.width; const y = c.getContext('2d'); y.drawImage(pic, 0, 0); y.globalCompositeOperation = 'source-atop'; y.fillStyle = 'rgba(24,38,84,.34)'; y.fillRect(0, 0, c.width, c.height); mine = { pic, dark: c }; };

  P.frame = function (t, dt, ms) {
    pace(ms);
    /* the film follows your finger softly: a mouse wheel jumps, the planet does not */
    const goal = Way.toU(clamp(P.s, 0, LAST + REST), P.local), still = calm.matches; if (u < 0 || Math.abs(goal - u) > 70 || still) u = goal; else u += (goal - u) * (1 - Math.exp(-13 * dt)); if (Math.abs(goal - u) < .004) u = goal; else { dir = goal > u ? 1 : -1; moved = true; }
    const w = Way.fromU(clamp(u, 0, LENGTH)), s = w.s, at = Math.round(u); if (film) fetchRound(at, w);
    eyeAt(s, V); e = V.e; const turn = Way.turn(s), idle = still ? 0 : Math.sin(t * .12) * .02 + (1 - smooth(0, .5, s)) * Math.sin(t * .16) * .04, c = film && nearest(at);
    x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, canvas.width, canvas.height); x.setTransform(dpr, 0, 0, dpr, 0, 0);

    /* Tick's place, and the short opening that starts close to him */
    const q = Way.tick(e, set === 'wide'), bob = still ? 0 : Math.sin(t * 1.1) * .034, tp = fit(project(V, q.x, q.y + (.861 + bob) * q.k, q.z)), tr = .62 * q.k * tp[2];
    if (P.open < 1) { const f = 1 - Math.pow(1 - P.open, 3), z = lerp(1.3, 1, f); x.translate(tp[0], tp[1]); x.rotate((1 - f) * -.05); x.scale(z, z); x.translate(-tp[0], -tp[1]); }

    if ((e < .75 || Math.abs(s - 8) < .5) && ready(plane)) { const a = still ? 1.1 : t * .2, r = lerp(R + 2.6, R + 2.85, e), p = fit(project(V, Math.sin(a) * r, Math.cos(a) * r, e > .5 ? -2.2 : 1.6)), h = 1.1 * p[2]; x.save(); x.translate(p[0], p[1]); x.rotate(a); x.drawImage(plane, -h, -h, 2 * h, 2 * h); x.restore(); }

    people = []; const far = c && Math.abs(Way.turn(c.rest ? c.i : Way.roadS(c.i, c.j)) - turn) > .7; seen = clamp(seen + (c && !far ? dt * 5 : -dt * 5), 0, 1); if (c && (!far || !shown)) shown = c;
    if (shown && seen > 0 && (shown.bmp || shown === laid)) {
      const bs = shown.rest ? shown.i : Way.roadS(shown.i, shown.j), bt = Way.turn(bs); eyeAt(bs, B); const a = project(B, 0, 0, .3), b = project(V, 0, 0, .3); moves.from = a; moves.to = b; moves.r = b[2] / a[2]; moves.a = bt - turn - idle;
      x.save(); x.globalAlpha = seen; x.translate(P.W / 2 + P.beside * e, P.H / 2 + P.low * lerp(1, .6, e)); x.scale(k, k); x.translate(b[0] - K.w / 2, b[1] - K.h / 2); x.rotate(moves.a); x.scale(moves.r, moves.r); x.translate(-a[0], -a[1]); const lit = (1 - smooth(.5, .8, Math.abs(bs - 4))) * seen; if (lit > .02) for (const p0 of film.lamps) { const p = project(B, ...spin(p0, bt)), r = 1.2 * p[2]; x.globalAlpha = lit * .75; x.drawImage(halo, p[0] - r, p[1] - r, 2 * r, 2 * r); x.globalAlpha = seen; }
      x.drawImage(sheet(shown), 0, -K.top);
      for (const [n, both, ...d] of shown.see) {
        const v = P.cast[n], mv = d.length ? d : null, l = v.life.step(t, dt), m = project(B, ...spin(v.at, bt, mv)); people.push({ v, p: fit(sway(m)), r: v.r * m[2] * moves.r * k, z: m[3] });
        v.eyes.forEach(([c0, ax, ay], i) => { if (!(both >> i & 1)) return; const gx = l.yaw * .45, gy = l.pitch * .45, p0 = [0, 1, 2].map((j) => c0[j] + ax[j] * gx + ay[j] * gy), at3 = (w3) => project(B, ...spin(w3, bt, mv)), m0 = at3(p0), mx = at3(p0.map((q0, j) => q0 + ax[j] * .1)), my = at3(p0.map((q0, j) => q0 - ay[j] * .1)); x.save(); x.transform((mx[0] - m0[0]) * 10, (mx[1] - m0[1]) * 10, (my[0] - m0[0]) * 10, (my[1] - m0[1]) * 10, m0[0], m0[1]); Face.eye(x, l.lid, l.glad); x.restore(); });
      }
      if (Math.abs(bs - 12) < .9) board(B, bt);
      x.restore();
      const days = w.i === 9 && w.rest ? P.days(w.L) : 0; if (days > 0 && !still) { x.globalCompositeOperation = 'source-atop'; x.fillStyle = `rgba(18,34,104,${(.2 * (1 - Math.cos(days * Math.PI * 10)) / 2).toFixed(3)})`; x.fillRect(-9, -9, P.W + 18, P.H + 18); x.globalCompositeOperation = 'source-over'; }/* over the camera job the days go by */
    }

    let look = null; if (ptr && s < .5) look = [clamp(Math.atan2(ptr[0] - tp[0], tr * 4), -1, 1), clamp(Math.atan2(tp[1] - ptr[1], tr * 4), -.5, .5)];
    me.home = q.yaw - .1 * e; const l = me.step(t, dt, look), lid = P.open < 1 ? Math.max(.08, smooth(.16, .34, P.open)) : 1, i = clamp(Math.floor(s), 0, LAST), mix = smooth(.25, .75, s - i), cell = (n) => (n ? [tickPics[1], Math.min(n, LAST) - 1] : [tickPics[0], 0]), a0 = cell(i), b0 = cell(i + 1);
    const face = { yaw: l.yaw, pitch: l.pitch - .19 * e,/* the camera stands a little above him */ lid: Math.min(l.lid, lid), glad: l.glad }; if (ready(a0[0])) Face.tick(x, ...a0, tp[0], tp[1], tr, face, t, ready(b0[0]) ? [...b0, mix] : null); else if (ready(b0[0])) Face.tick(x, ...b0, tp[0], tp[1], tr, face, t);
    people.push({ v: tickV, p: tp, r: tr, z: 0 });

    /* the vestie you made walks beside Tick */
    if (mine) {
      const wide = set === 'wide', m = still ? 0 : Math.sin(t * .45) * .16, mx = lerp(1.0, wide ? -1.1 : -1.5, e) + m, mz = lerp(1.75, wide ? 2.0 : 1.9, e), ks = lerp(1.45, 1, e) * .467, my = Math.sqrt(R * R - mz * mz - mx * mx * .9) - .05, f = fit(project(V, mx, my + 1.12 * ks + (still ? 0 : Math.sin(t * .9) * .02), mz)), g = fit(project(V, mx, my + .02, mz)), h = 3.266 * ks * f[2] / 2, night = clamp(1 - Math.abs(s - 4) / .7, 0, 1);
      x.fillStyle = 'rgba(12,20,52,.3)'; x.beginPath(); x.ellipse(g[0], g[1], h * .5, h * .14, 0, 0, 7); x.fill(); x.drawImage(mine.pic, f[0] - h, f[1] - h, 2 * h, 2 * h); if (night > 0) { x.globalAlpha = night; x.drawImage(mine.dark, f[0] - h, f[1] - h, 2 * h, 2 * h); x.globalAlpha = 1; } people.push({ v: mineV, p: f, r: h * .55, z: -1 });
    }
    if (c && !first) { first = 1; canvas.classList.add('ready'); }
  };

  /* the word of the day on the blackboard */
  function board(c, bt) {
    const [a, b, d] = film.board.map((p) => project(c, ...spin(p, bt))), text = o.words[clamp(Math.floor(clamp((u - START[12]) / (AT(12) - 1), 0, 1) * o.words.length), 0, o.words.length - 1)];
    x.save(); x.transform((b[0] - a[0]) / 768, (b[1] - a[1]) / 768, (d[0] - a[0]) / 460, (d[1] - a[1]) / 460, a[0], a[1]); x.translate(384, 236); x.scale(side, 1); x.fillStyle = '#E4EBE2'; x.textAlign = 'center'; x.textBaseline = 'middle'; let z = 170; do { z -= 6; x.font = `600 ${z}px Figtree, system-ui, sans-serif`; } while (x.measureText(text).width > 660 && z > 40); x.fillText(text, 0, 0); x.restore();
  }

  /* a tap: who is under it, and what do they say */
  P.tap = function (cx, cy, t) {
    if (o.flip) cx = P.W - cx; const hit = people.filter((h) => Math.hypot(h.p[0] - cx, h.p[1] - cy) < Math.max(h.r * 1.08, 22)).sort((a, b) => a.z - b.z || Math.hypot(a.p[0] - cx, a.p[1] - cy) - Math.hypot(b.p[0] - cx, b.p[1] - cy))[0]; if (!hit) return null;
    const v = hit.v; v.life.poke(t); v.turnSay = (v.turnSay + 1) % v.say.length; return { v, say: v.say[v.turnSay] };
  };
  P.where = (v) => { const h = people.find((q) => q.v === v); return h ? [o.flip ? P.W - h.p[0] : h.p[0], h.p[1] - h.r * 1.3] : [-999, -999]; };
  P.info = () => ({ u, level, set, shown: shown && [shown.i, shown.rest, shown.j], at: Math.round(u), cells: cells.size, open: [...cells.values()].filter((c) => c.bmp).length, packs: packs.size });
  return P;
};
})();

;
/* The crowd: 240 small vesties that line up into whatever you ask for. Every body is one picture of a white ball, tinted; no 3D. */
(function () {
'use strict';
const { clamp } = Way, { calm } = Face;
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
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
  const list = best.o.map((q) => ({ x: (q[0] - 140) / 120, y: (140 - q[1]) / 120, r: best.h / 240 * .985, c: [q[2], q[3], q[4]] }));
  for (let i = list.length, k = 0; i < N; i++, k++) list.push({ ring: k * 2.399, x: 0, y: 0, r: best.h / 240 * .8, c: rgb([W, BL, RO, G, A, V][k % 6]) });
  return (done[name] = list);
}

window.Swarm = function (canvas, o = {}) {
  const x = canvas.getContext('2d'), ball = Face.picture(o.ball), tints = new Map();
  /* a ball in a colour: the colour over the shape of the light, and a little of the white light on top. 30 steps of each colour are enough to change from one to the next */
  function tint(c, px) { const q = c.map((v) => Math.round(v / 8.5)), id = q[0] << 10 | q[1] << 5 | q[2]; let g = tints.get(id); if (!g || g.width < px) { const z = Math.min(128, px * 1.3 | 0); g = document.createElement('canvas'); g.width = g.height = z; const y = g.getContext('2d'); y.drawImage(ball, 0, 0, z, z); y.globalCompositeOperation = 'multiply'; y.fillStyle = `rgb(${q.map((v) => 255 * Math.pow(v / 30, .82))})`; y.fillRect(0, 0, z, z); y.globalCompositeOperation = 'lighter'; y.globalAlpha = .1; y.drawImage(ball, 0, 0, z, z); y.globalAlpha = 1; y.globalCompositeOperation = 'destination-in'; y.drawImage(ball, 0, 0, z, z); tints.set(id, g); } return g; }
  const B = Array.from({ length: N }, (_, i) => { const a = i * 2.399, d = 1.2 + (i % 7) * .25; return { x: Math.cos(a) * d, y: Math.sin(a) * d, z: -2, vx: 0, vy: 0, vz: 0, r: .001, c: rgb(W), yaw: 0, pitch: 0, ph: Math.random() * 9, wait: 0, blink: Math.random() * 6, i }; });
  let goal = points(o.start || 'tick'), order = B.map((_, i) => i), since = 0; 
  let u = 1; const S = { W: 1, H: 1, name: o.start || 'tick' };
  function size() { const d = Math.min(devicePixelRatio || 1, 2); S.W = canvas.clientWidth || 600; S.H = canvas.clientHeight || 600; canvas.width = S.W * d; canvas.height = S.H * d; x.setTransform(d, 0, 0, d, 0, 0); u = Math.min(S.W, S.H) / 2.4; tints.clear(); }
  new ResizeObserver(size).observe(canvas); size();
  S.show = function (name) {
    S.name = name; goal = points(name); since = 0;
    /* each ball takes a place near its own height, so they cross like people, not like static */
    const a = B.map((b) => b.i).sort((i, j) => (B[i].y + B[i].x * .35) - (B[j].y + B[j].x * .35)), g = goal.map((_, i) => i).sort((i, j) => (goal[i].y + goal[i].x * .35) - (goal[j].y + goal[j].x * .35)); a.forEach((b, k) => { order[b] = g[k]; });
    B.forEach((b) => { const q = goal[order[b.i]]; b.wait = calm.matches ? 0 : (q.x + 1) * .16 + Math.random() * .12; b.swing = (Math.random() - .5) * 2; });
  };
  S.show(S.name);
  /* 480 eyes: one small picture, placed by hand, is much lighter than drawing each of them */
  const pill = document.createElement('canvas'); pill.width = 20; pill.height = 44; { const y = pill.getContext('2d'); y.translate(10, 22); y.scale(100, 100); Face.eye(y, 1, false); }
  const line = B.slice(), l = { lid: 1 };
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
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; const e = 1 - Math.exp(-6 * dt); b.r += (g.r - b.r) * e; for (let j = 0; j < 3; j++) b.c[j] += (g.c[j] - b.c[j]) * e * .8;
      const ty = clamp(b.vx * .5, -.8, .8) + (still ? 0 : Math.sin(t * .5 + b.ph) * .14), tp = clamp(b.vy * .35, -.5, .5); b.yaw += (ty - b.yaw) * e; b.pitch += (tp - b.pitch) * e;
    }
    if (!Face.ready(ball)) return; x.clearRect(0, 0, S.W, S.H); line.sort((a, b) => a.z - b.z);/* the near ones over the far ones */ const dpr = canvas.width / S.W;
    for (const b of line) {
      const k = u * 5.65 / (5.65 - b.z), r = b.r * k, px = S.W / 2 + b.x * k, py = S.H / 2 - b.y * k; if (r < .4) continue; x.drawImage(tint(b.c, r * 2.06 * dpr), px - r * 1.03, py - r * 1.03, r * 2.06, r * 2.06);
      const w = (t + b.blink) % 5; l.lid = !still && w < .15 ? Math.max(.1, Math.abs(w / .075 - 1)) : 1; const sp = Math.sin(.07 + b.pitch), cp = Math.cos(.07 + b.pitch); for (const e of [-.36, .36]) { const c = Math.cos(e + b.yaw); if (c * cp < .15) continue; const w = r * .22 * c, h = r * .484 * cp * l.lid; x.drawImage(pill, px + Math.sin(e + b.yaw) * cp * r - w / 2, py - sp * r - h / 2, w, h); }
    }
  };
  return S;
};
})();

;
/* The toy box: vesties you can pick up, throw and drop. Round bodies for the physics, any body to look at.
   They land softly (almost no bounce) and never squash. Every body is a picture (files/film/toys.webp, made by bake/toys.js); only the eyes are drawn. */
(function () {
'use strict';
const { clamp } = Way, { calm, face, Life } = Face;
window.Pile = function (canvas, o = {}) {
  const x = canvas.getContext('2d'), pics = Face.picture(o.toys), H = 10, EYE = 4.65, FAR = 28.4, P = { W: 1, H: 1 }, shapes = ['ball', 'ball', 'cloud', 'star', 'block', 'ball', 'capsule', 'dome', 'triangle'];
  /* one soft dark spot, under everybody and on whoever is behind */
  const shade = document.createElement('canvas'); shade.width = shade.height = 128; { const y = shade.getContext('2d'), g = y.createRadialGradient(64, 64, 20, 64, 64, 64); g.addColorStop(0, 'rgba(8,14,38,.55)'); g.addColorStop(1, 'rgba(8,14,38,0)'); y.fillStyle = g; y.fillRect(0, 0, 128, 128); }
  let halfW = 8, quiet = 0; const list = [];
  function size() { const d = Math.min(devicePixelRatio || 1, 2); P.W = canvas.clientWidth || innerWidth; P.H = canvas.clientHeight || innerHeight; canvas.width = P.W * d; canvas.height = P.H * d; x.setTransform(d, 0, 0, d, 0, 0); halfW = H / 2 * P.W / P.H; quiet = 0; }
  new ResizeObserver(size).observe(canvas); size();
  const n = o.count || Math.round(clamp(halfW * 4.2, 15, 38));
  for (let i = 0; i < n; i++) {
    const s = shapes[i % shapes.length], rad = (.5 + ((i * 37) % 10) / 10 * .42) * (halfW < 4 ? .82 : 1), b = { i, s, r: rad, life: Life(), x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, a: 0, m: rad ** 3 }; list.push(b);
  }
  /* the vestie you made is in the box too */
  P.adopt = (pic) => { const b = list[0]; b.r = b.m = 1; b.pic = pic; quiet = 0; };
  P.drop = () => { quiet = 0; list.forEach((b, i) => { b.x = (((i * 61) % 100) / 100 * 2 - 1) * (halfW - 1); b.y = 11 + i * .55; b.z = ((i * 29) % 10 / 10 - .5) * 1.6; b.vx = b.vy = b.vz = 0; }); }; P.drop();
  if (calm.matches) list.forEach((b, i) => { b.y = 1 + (i % 3) * 1.6; });
  const ptr = { x: 0, y: 4, held: null }, aim = (e) => { const q = canvas.getBoundingClientRect(), u = P.H / H; ptr.x = (e.clientX - q.left - P.W / 2) / u; ptr.y = EYE - (e.clientY - q.top - P.H / 2) / u; };
  /* the pointer counts only while somebody is held */
  canvas.addEventListener('pointermove', (e) => { if (ptr.held) aim(e); }, { passive: true });
  canvas.addEventListener('pointerdown', (e) => { aim(e); const h = list.filter((b) => Math.hypot(b.x - ptr.x, b.y - ptr.y) < b.r * 1.05).sort((a, b) => b.z - a.z)[0]; if (h) { ptr.held = h; quiet = 0; h.life.poke(performance.now() / 1000); if (e.pointerType === 'mouse') canvas.setPointerCapture(e.pointerId); canvas.style.cursor = 'grabbing'; } });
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
    /* once everybody lies still nothing is worked out any more, only the eyes move */
    if (ptr.held) quiet = 0; if (quiet < 1) { acc += Math.min(dt, .05); while (acc > 1 / 90) { step(1 / 90); acc -= 1 / 90; } quiet = list.every((b) => Math.hypot(b.vx, b.vy) < .32) ? quiet + dt : 0; }
    if (!Face.ready(pics)) return; x.clearRect(0, 0, P.W, P.H); const u = P.H / H;
    for (const b of list.slice().sort((a, b) => a.z - b.z)) {
      const k = u * FAR / (FAR - b.z), px = P.W / 2 + b.x * k, low = P.H / 2 + (EYE + b.z * .07) * k, py = low - b.y * k, r = b.r * k, h = Math.max(0, b.y - b.r); b.a += (clamp(-b.vx * .09, -.6, .6) - b.a) * (1 - Math.exp(-5 * dt));
      if (h < 3) { x.globalAlpha = .8 * (1 - h / 3); x.drawImage(shade, px - r * 1.25, low - r * .22, r * 2.7, r * .5); } x.globalAlpha = 1; x.globalCompositeOperation = 'source-atop'; x.drawImage(shade, px - r * 1.1, py - r * 1.1, r * 2.7, r * 2.75); x.globalCompositeOperation = 'source-over';
      const l = b.life.step(t, dt, ptr.held && ptr.held !== b ? [clamp((ptr.x - b.x) * .18, -.9, .9), clamp((ptr.y - b.y) * .12, -.5, .5)] : null);
      x.save(); x.translate(px, py); x.rotate(-b.a); x.scale(r / .9, r / .9); if (b.pic) x.drawImage(b.pic, -1.633, -1.56, 3.266, 3.266); else { x.drawImage(pics, b.i % 8 * 256, (b.i / 8 | 0) * 256, 256, 256, -1.4, -1.4, 2.8, 2.8); face(x, b.s, l); } x.restore();
    }
  };
  return P;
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
/* The front page: where we are in the story, the sky, the words, the jobs, the maker. The pictures move in film.js (the planet), swarm.js (the crowd), pile.js (the toy box) and maker.js. */
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const { clamp, smooth } = Way, { calm } = Face;/* page.js is a classic script: these names live beside the scenes, which keep theirs inside functions */
const S = JSON.parse($('#strings').textContent), rtl = document.dir === 'rtl', here = document.currentScript.src.replace(/files\/[^/]*$/, ''), hour = document.documentElement.dataset.hour;
const keep = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* private window: it simply is not kept */ } } };
const OPT = { shape: ['ball', 'cloud', 'star', 'block', 'triangle', 'capsule', 'star6'], tex: ['matte', 'pearl', 'plush', 'voxel', 'lowpoly', 'flat'], wear: ['phones', 'cap', 'beanie', 'glasses', 'bow', ''], col: ['#63B0FD', '#FE799D', '#17C893', '#E39A01', '#BA92FE', '#FF7A45', '#E4E8EE', '#5E86D9'] };
const mine = { shape: 'ball', tex: 'plush', wear: 'phones', col: '#FE799D' }; let made = false, pileMade = false;
try { const m = JSON.parse(keep.get('vest.mine')); if (m && Object.keys(OPT).every((k) => OPT[k].includes(m[k]))) { Object.assign(mine, m); made = true; } } catch { /* an old or broken note: start fresh */ }
const noise = Sound(); let bed = null;
const look = () => ({ ...mine, wear: mine.wear || null });

/* ---- scenes, drawn only while they can be seen. The lower ones are made when you get near them ---- */
const live = new Set(), watch = new IntersectionObserver((es) => es.forEach((e) => { e.isIntersecting ? live.add(e.target.id) : live.delete(e.target.id); }), { rootMargin: '80px' });
const FILM = here + 'files/film/', ver = new URL(document.currentScript.src).searchParams.get('v') || '', later = (id, make) => { let v; return () => v || (v = make($('#' + id))); };
const planet = Film($('#planet'), { base: FILM, v: ver, hour, words: S.words.split('|'), flip: rtl });
let photo = null;/* a picture of the vestie you made */
const swarm = later('swarm', (c) => Swarm(c, { start: 'phone', ball: FILM + 'ball.webp?v=' + ver })), pile = later('pile', (c) => { const p = Pile(c, { toys: FILM + 'toys.webp?v=' + ver }); if (photo) p.adopt(photo); return p; });
/* 3D only for the maker, and only once you touch it: until then a picture stands there. A browser without 3D keeps the picture */
let model = null, asked3d = null; const script = (f) => new Promise((ok, no) => { const e = document.createElement('script'); e.src = here + 'files/' + f; e.onload = ok; e.onerror = no; document.head.append(e); });
const wake3d = () => asked3d || (asked3d = (async () => { await script('three.min.js'); await script('maker.js?v=' + ver); const c = $('#mine').cloneNode(); model = Maker(c, look()); model.frame(performance.now() / 1000, .1); $('#mine').replaceWith(c); })().catch(() => {}));
const stand = (() => { let pic, life; return (t, dt) => { const c = $('#mine'), x = c.getContext('2d'), n = Math.round(c.clientWidth * Math.min(devicePixelRatio || 1, 1.75)); if (!n) return; pic = pic || Face.picture(FILM + 'first.webp?v=' + ver); life = life || Face.Life(); const p = made ? photo : Face.ready(pic) && pic; if (c.width !== n) c.width = c.height = n; x.clearRect(0, 0, n, n); if (!p) return; x.save(); x.translate(n / 2, n / 2 - (calm.matches ? 0 : Math.sin(t * 1.1) * .004 * n)); x.drawImage(p, -n / 2, -n / 2, n, n); if (!made) { x.translate(0, n * .0245); x.scale(n / 3.266, n / 3.266); Face.face(x, 'ball', life.step(t, dt)); } x.restore(); }; })();
function moveIn() { photo = model.photo(); planet.adopt(photo); if (pileMade) pile().adopt(photo); keep.set('vest.photo', photo.toDataURL('image/webp', .85)); }
if (made) { const p = keep.get('vest.photo'); if (p) { const i = new Image(); i.onload = () => { photo = i; planet.adopt(i); }; i.src = p; } }
/* Tick in the yes-or-no part */
const asker = (() => { const c = $('#asker'), x = c.getContext('2d'), pic = Face.picture(FILM + 'asker.webp?v=' + ver), life = Face.Life({ spins: true }); return { life, frame(t, dt) { const n = Math.round(c.clientWidth * Math.min(devicePixelRatio || 1, 2)); if (!n) return; if (c.width !== n) c.width = c.height = n; x.clearRect(0, 0, n, n); if (Face.ready(pic)) Face.tick(x, pic, 0, n / 2, n * (.525 - (calm.matches ? 0 : Math.sin(t * 1.1) * .012)), n * .276, life.step(t, dt), t); } }; })();
['story', 'ask', 'yes', 'maker', 'end'].forEach((id) => watch.observe($('#' + id)));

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
const answer = (say, glad) => { q.textContent = say; clearTimeout(back); if (glad) asker.life.poke(performance.now() / 1000); glad ? noise.yes() : noise.tap(); back = setTimeout(() => { q.textContent = S.q; }, 4200); };
$('#ok').addEventListener('click', () => answer(S.okd, true)); $('#nope').addEventListener('click', () => answer(S.noped, false));

/* ---- the maker: what you make is kept in this browser and moves in on the planet ---- */
$$('.set').forEach((set) => { const key = set.dataset.key; OPT[key].forEach((v, i) => { const b = document.createElement('button'); if (key === 'col') { b.style.setProperty('--c', v); b.setAttribute('aria-label', S.mkcol + ' ' + (i + 1)); } else b.textContent = S[v || 'none']; b.setAttribute('aria-pressed', mine[key] === v); b.addEventListener('click', () => { mine[key] = v; made = true; $$('button', set).forEach((o) => o.setAttribute('aria-pressed', o === b)); keep.set('vest.mine', JSON.stringify(mine)); wake3d().then(() => { if (!model) return; model.set(look()); moveIn(); model.v.happyUntil = performance.now() / 1000 + 1.1; }); $('#moved').hidden = false; noise.tap(); }); set.append(b); }); });
for (const e of ['pointerenter', 'pointerdown', 'focusin']) $('.tools').addEventListener(e, wake3d, { once: true, passive: true });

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

let was = performance.now(), beat = was, solid = null, shown = null, askAt = 0; const where = () => { askAt = $('#ask').offsetTop; }; where(); new ResizeObserver(where).observe(document.body);
/* a page nobody touches costs less battery: every second picture, and with Reduce Motion none, because nothing moves then */
let touchedAt = was, skip = false; for (const e of ['scroll', 'resize', 'pointerdown', 'pointermove', 'keydown', 'focusin', 'pageshow']) addEventListener(e, () => { touchedAt = performance.now(); }, { passive: true });
/* a slow machine draws the 3D one less often, so the page itself never waits for it */
let cost = 0, next3d = 0; const turn3d = (t, dt, now) => { if (now < next3d) return; const a = performance.now(); model.frame(t, cost > 12 ? .1 : dt); cost += (performance.now() - a - cost) * .2; next3d = cost > 12 ? now + cost * 6 : 0; };
function frame(now) {
  requestAnimationFrame(frame); const last = beat; beat = now; if (now - touchedAt > 5000 && (calm.matches || (skip = !skip))) return;
  const dt = Math.min(.05, (now - was) / 1000), t = now / 1000, on = live.has('story'), under = scrollY > askAt - 40; was = now;
  if (opened) { planet.open = clamp((now - opened) / 1900, 0, 1); if (planet.open === 1) opened = 0; }
  if (on && !under) { story(); planet.frame(t, dt, now - last); if (talk) { if (now > talk.until) hush(); else { const [x, y] = planet.where(talk.v), w = bubble.offsetWidth; bubble.style.transform = `translate(${clamp(x - w / 2, 12, innerWidth - w - 12)}px,${Math.max(72, y - bubble.offsetHeight - 6)}px)`; } } }
  if (shown !== (on && !under)) { shown = on && !under; $('#planet').style.visibility = $('.skies').style.visibility = shown ? '' : 'hidden'; if (!shown) { hush(); $('#alljobs').classList.remove('on'); } }
  if (under !== solid) $('.bar').classList.toggle('solid', solid = under);
  if (live.has('ask')) { if (!touched && !calm.matches && now > nextAt) { if (!nextAt) choose(0); else if (pick < 2) choose(pick + 1); else { openTab((tab + 1) % 3); choose(0); } } swarm().frame(t, dt); }
  if (live.has('yes')) asker.frame(t, dt); if (live.has('maker')) { if (model) turn3d(t, dt, now); else stand(t, dt); } if (pileMade && live.has('end')) pile().frame(t, dt); hum(on && !under);
}
requestAnimationFrame(frame);
