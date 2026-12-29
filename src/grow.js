/* Trees that grow: a trunk, main branches, side branches, and a small twig with leaves at every end. Each point knows which branch it is on, so the wind can move the branch from its foot.
   They have their own random numbers, because the layout of the farm depends on the others. */
const SPECIES = {
  oakA: { leaf: 'leafA', seed: 11, H: 9.6, R: 4.3, r0: .34, low: .24, n: 19, side: 7, twig: 6, size: 1.12, up: .5, crown: .42, wild: .16 }, // oak: wide and heavy
  oakB: { leaf: 'leafB', seed: 29, H: 9.8, R: 3.35, r0: .22, low: .25, n: 21, side: 6, twig: 6, size: 1.12, up: .85, crown: .36, wild: .08 }, // linden: an egg on a straight trunk
};
function growTree(o) {
  let s = o.seed; const R = () => (s = s * 16807 % 2147483647) / 2147483647, rr = (a, b) => a + (b - a) * R(), W = { p: [], n: [], u: [], w: [], i: [] }, L = { p: [], n: [], u: [], w: [], c: [], i: [] }, UP = V3(0, 1, 0); for (let i = 0; i < 9; i++) R();
  const tube = (pts, rad, sides, wOf) => { // pts: the middle line
    let base = W.p.length / 3, len = 0; const T = V3(), A = V3(), B = V3(), n = Math.max(1, Math.round(rad(0) * 6.28 / .5)); let ref = Math.abs(pts[1].y - pts[0].y) > .8 * pts[0].distanceTo(pts[1]) ? V3(1, 0, 0) : UP.clone();
    pts.forEach((p, j) => { T.copy(pts[Math.min(j + 1, pts.length - 1)]).sub(pts[Math.max(0, j - 1)]).normalize(); A.crossVectors(ref, T).normalize(); B.crossVectors(T, A); ref = A.clone().cross(T).negate(); if (j) len += p.distanceTo(pts[j - 1]); const t = j / (pts.length - 1), r = rad(t), w = wOf(t);
      for (let k = 0; k <= sides; k++) { const a = k / sides * 6.28319, c = Math.cos(a), d = Math.sin(a), f = r * (j ? 1 : 1 + .25 * Math.sin(a * 3 + 1) * (sides > 7)), x = A.x * c + B.x * d, y = A.y * c + B.y * d, z = A.z * c + B.z * d; W.p.push(p.x + x * f, p.y + y * f, p.z + z * f); W.n.push(x, y, z); W.u.push(k / sides * n, len / 1.1); W.w.push(...w); if (j && k) { const q = base + j * (sides + 1) + k; W.i.push(q - sides - 2, q - sides - 1, q, q - sides - 2, q, q - 1); } } });
  };
  const at = (pts, t) => { const f = Math.min(.9999, Math.max(0, t)) * (pts.length - 1), i = Math.floor(f); return pts[i].clone().lerp(pts[i + 1], f - i); };
  const mid = V3(0, o.H * (o.low + (1 - o.low) * .5), 0), ry = o.H * (1 - o.low) * .5;
  const leaf = (p, d, w, size) => { // a twig that starts at p and points along d; its flat side looks up and out
    const out = p.clone().sub(mid).multiply(V3(1 / o.R, 1 / ry, 1 / o.R)), far = Math.min(1.15, out.length()); out.normalize(); const N = out.clone().multiplyScalar(.8).add(V3(rr(-.8, .8), rr(.1, 1.1), rr(-.8, .8))), S = V3().crossVectors(d, N).normalize(); N.crossVectors(S, d).normalize(); if (N.dot(out) < 0) { N.negate(); }
    const flip = R() < .5, b = L.p.length / 3, shade = (.46 + .62 * Math.min(1, Math.max(0, (far - .3) / .62)) ** 1.3) * (.74 + .26 * Math.min(1, Math.max(0, out.y * .6 + .6))), hue = rr(-1, 1), val = rr(.86, 1.12) * shade, col3 = [val * (1 + .12 * hue), val * (1 + .02 * hue), val * (1 - .16 * hue)]; const n = out.clone().multiplyScalar(1).addScaledVector(N, .55).add(V3(0, .25, 0)).normalize();
    for (const [u, v] of [[0, 0], [1, 0], [0, .5], [1, .5], [0, 1], [1, 1]]) { const q = p.clone().addScaledVector(S, (u - .5) * size).addScaledVector(d, v * size).addScaledVector(N, (v === .5 ? .1 : v ? -.12 : 0) * size); L.p.push(q.x, q.y, q.z); L.n.push(n.x, n.y, n.z); L.u.push(flip ? 1 - u : u, v); L.w.push(w[0], w[1], .25 + v, w[3]); L.c.push(...col3); }
    for (const k of [0, 1, 3, 0, 3, 2, 2, 3, 5, 2, 5, 4]) L.i.push(b + k);
  };
  // the trunk
  const tr = [], bend = rr(0, 6.28); for (let j = 0; j <= 10; j++) { const t = j / 10; tr.push(V3(Math.cos(bend) * Math.sin(t * 3.1) * o.wild * 1.3 + rr(-.5, .5) * o.wild * .5 * t, t * o.H * .9 - .15, Math.sin(bend) * Math.sin(t * 2.6) * o.wild * 1.3 + rr(-.5, .5) * o.wild * .5 * t)); }
  tube(tr, t => o.r0 * (1.04 - t) ** .85 * (1 + .55 * Math.exp(-t * 22)), 10, t => [0, 0, 0, 0]);
  const env = h => Math.max(.12, h < o.crown ? Math.sin(Math.PI / 2 * (.35 + .65 * h / o.crown)) : Math.cos(Math.PI / 2 * ((h - o.crown) / (1.04 - o.crown)) ** 1.5)); // how wide the crown is, from its foot (0) to its top (1)
  let az = rr(0, 6);
  for (let i = 0; i < o.n; i++) {
    const h = i / (o.n - 1), t = o.low + (1 - o.low) * h * .97, p0 = at(tr, t), len = o.R * env(h) * rr(.86, 1.1); az += 2.4 + rr(-.3, .3); const ph = R(), up = o.up * (.35 + 1.5 * h) + rr(-.12, .12); // the higher, the steeper
    const d = V3(Math.cos(az), up, Math.sin(az)).normalize(), pts = [p0.clone()], K = 6; const dir = d.clone(); for (let k = 1; k <= K; k++) { dir.add(V3(rr(-1, 1) * o.wild, rr(-.5, 1) * o.wild + (h < .35 ? .05 : -.03), rr(-1, 1) * o.wild)).normalize(); pts.push(pts[k - 1].clone().addScaledVector(dir, len / K)); }
    const r1 = Math.max(.03, o.r0 * .42 * (1.05 - t) ** .6 * (.6 + .4 * len / o.R)); tube(pts, q => r1 * (1.03 - q) ** .8 + .006, 5, q => [ph, q * q, 0, 0]);
    let e = R() * 6;
    for (let j = 0; j < o.side; j++) {
      const q = .22 + .76 * (j + R() * .6) / o.side, a = at(pts, q), l2 = len * (.5 - .26 * q) * rr(.8, 1.2) + .25, T = at(pts, q + .05).sub(a).normalize(), S = V3().crossVectors(T, UP).normalize(), V = V3().crossVectors(S, T); e = (j % 2 ? 1 : -1) * rr(.75, 1.15); const d2 = T.clone().multiplyScalar(.75).addScaledVector(S, e).addScaledVector(V, rr(-.15, .75)).normalize(), p2 = [a.clone()]; for (let k = 1; k <= 3; k++) p2.push(p2[k - 1].clone().addScaledVector(d2.add(V3(rr(-.2, .2), rr(-.1, .2), rr(-.2, .2))).normalize(), l2 / 3));
      const w2 = k => [ph + j * .013, q * q + k * .3, 0, 0]; tube(p2, k => r1 * .42 * (1.05 - k) + .005, 3, w2);
      for (let k = 0; k < o.twig; k++) { const g = .2 + .8 * (k + 1) / o.twig, b = at(p2, g), D = d2.clone().multiplyScalar(k === o.twig - 1 ? 1.6 : .45).add(V3(rr(-1, 1), rr(-.35, .8), rr(-1, 1))).normalize(); leaf(b.addScaledVector(D, -.06), D, w2(g), o.size * rr(.72, 1.15)); }
    }
    for (let k = 0; k < 4; k++) { const D = dir.clone().add(V3(rr(-.8, .8), rr(-.2, .9), rr(-.8, .8))).normalize(); leaf(at(pts, 1 - k * .1), D, [ph, 1, 0, 0], o.size * rr(.8, 1.15)); }
  }
  for (let k = 0; k < 14; k++) { const D = V3(rr(-1, 1), rr(.5, 1.6), rr(-1, 1)).normalize(); leaf(at(tr, rr(.9, 1)), D, [k / 14, .5, 0, 0], o.size); }
  const G3 = (B, c) => { const g = new THREE.BufferGeometry(), F = (n, a, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); F('position', B.p, 3); F('normal', B.n, 3); F('uv', B.u, 2); F('aW', B.w, 4); if (c) F('color', B.c, 3); g.setIndex(B.i); return g; };
  return [G3(W), G3(L, true)];
}

/* ---------- wind and pushes ---------- */
/* The same gusts cross the grass and the trees. The trunk bends, each branch swings in its own time, the twigs flutter. aS is what the tree got from a push: it springs back in treePush() */
const BREEZE = `
  float gust(vec2 p, float t) { return max(0., texture2D(wNoise, p * .011 - vec2(t * .021, t * .013)).r - .33) * 2.2; }
  vec3 swing(vec3 q, vec4 w, vec4 push, mat4 M, float t, float H) { // in metres of the world, then turned back into the tree
    vec3 foot = M[3].xyz; float sc = length(M[1].xyz), h = clamp(q.y / H, 0., 1.2), g = .22 + gust(foot.xz + q.xz * sc, t), ph = w.x * 6.28319 + foot.x + foot.z * 1.7;
    vec3 o = vec3(.83, 0., .55) * h * h * sc * (.20 * g + .10 * g * sin(t * (1.5 / sqrt(sc)) + foot.x)); o += vec3(push.x, 0., push.y) * h * (.3 + .7 * h);
    float b = w.y; vec2 out2 = normalize(q.xz + vec2(1e-3)); o += (vec3(-out2.y, 0., out2.x) * .75 + vec3(0., 1., 0.)) * b * sc * (.17 * g + .03) * sin(t * (2.1 + w.x) + ph * 2.); o += vec3(push.z, abs(push.z) * -.3, push.w) * b;
    o += vec3(sin(t * 6.1 + ph * 5. + q.x * 3.), .8 * sin(t * 7.3 + ph * 3. + q.z * 3.), cos(t * 5.3 + q.y * 4.)) * w.z * sc * .03 * (.3 + g);
    return transpose(mat3(M)) * o / (sc * sc); }`;
function swayMat(m, H) { // adds the movement to a material that may have its own changes
  const f = Object.hasOwn(m, 'onBeforeCompile') ? m.onBeforeCompile : null; m.onBeforeCompile = function (q, r) { f?.call(this, q, r); q.uniforms.wNoise = RF.wNoise; q.uniforms.tWind = WIND; q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aW, aS; uniform sampler2D wNoise; uniform float tWind;' + BREEZE).replace('#include <begin_vertex>', `#include <begin_vertex>\n transformed += swing(position, aW, aS, instanceMatrix, tWind, ${H.toFixed(2)});`); }; m.customProgramCacheKey = () => m.name + 'sway' + H;
}
const PUSH = { on: new Set() };
function treeKick(x, z, vx, vz, R = 1) { // something hit the trunk at x, z
  for (const s of Object.values(WOOD.sets)) if (s.push) s.a.forEach((t, i) => { if (Math.hypot(t[0] - x, t[2] - z) > R + .35 * t[4]) return; const k = 1 / Math.sqrt(t[4]), q = i * 8; s.push[q + 2] += vx * k; s.push[q + 3] += vz * k; s.push[q + 6] += vx * 1.6 * k; s.push[q + 7] += vz * 1.6 * k; PUSH.on.add(s.a[i]); t.set0 = s; t.id0 = i; const v = Math.hypot(vx, vz); if (v > .5) dropLeaves(t, Math.min(40, Math.round(v * 14))); });
}
function treePush(dt) {
  dt = Math.min(dt, .033); for (const t of PUSH.on) { const s = t.set0, q = t.id0 * 8, P = s.push, sc = t[4]; let e = 0; for (const [o, w, c] of [[0, 5.2 / Math.sqrt(sc), 1.5], [4, 9.5 / Math.sqrt(sc), 2.1]]) for (const a of [0, 1]) { const p = q + o + a, v = p + 2; P[v] += (-w * w * P[p] - c * P[v]) * dt; P[p] = Math.max(-.6, Math.min(.6, P[p] + P[v] * dt)); e += Math.abs(P[p]) + Math.abs(P[v]) * .1; } if (e < .004) { P.fill(0, q, q + 8); PUSH.on.delete(t); } s.write(t.id0); }
}
/* leaves that come loose: they glide from side to side, and lie on the ground for a while */
const FALL = { n: 90, a: [], k: 0 };
function fallInit() {
  const g = new THREE.PlaneGeometry(.075, .06), m = new THREE.MeshLambertMaterial({ side: 2, color: '#ffffff' }); m.name = 'fall'; const im = FALL.im = new THREE.InstancedMesh(g, m, FALL.n); im.frustumCulled = false; im.userData.noAO = 1; const c = new THREE.Color(); for (let i = 0; i < FALL.n; i++) { FALL.a.push({ t: 1e9 }); im.setColorAt(i, c.set(['#6f8a2c', '#8d9a35', '#a8872f', '#5d7a26'][i % 4])); im.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0)); } scene.add(im);
}
function dropLeaves(t, n) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * 3 * t[4], p = FALL.a[FALL.k++ % FALL.n]; Object.assign(p, { x: t[0] + Math.cos(a) * r, y: t[1] + (3 + Math.random() * 4) * t[4], z: t[2] + Math.sin(a) * r, t: 0, s: Math.random() * 6, v: .7 + Math.random() * .6, g: null }); p.g = floorAt(p.x, p.z, t[1] + 1); if (p.g < -9) p.g = groundH(p.x, p.z); } }
function fallStep(dt) {
  if (!FALL.im) return; if (G.mode === 'play' && Math.random() < dt * .5) { const L = Object.values(WOOD.sets).flatMap(s => s.push ? s.a.filter((t, i) => s.w.cur[i]) : []); if (L.length) dropLeaves(L[Math.floor(Math.random() * L.length)], 1); }
  let ch = false; FALL.a.forEach((p, i) => { if (p.t > 14) return; ch = true; p.t += dt; const air = p.y > p.g + .025; if (air) { const w = p.t * 2.6 + p.s; p.y = Math.max(p.g + .02, p.y - p.v * dt * (.6 + .5 * Math.sin(w * 2) ** 2)); p.x += (Math.cos(w) * .75 + .5) * dt; p.z += (Math.sin(w * .8) * .6 + .3) * dt; _o.rotation.set(-1.57 + Math.sin(w) * .9, p.s + p.t * .8, Math.cos(w) * .8); } else _o.rotation.set(-1.52, 0, p.s); _o.position.set(p.x, p.y, p.z); _o.scale.setScalar(p.t > 14 ? 0 : Math.min(1, (14 - p.t) / 2)); _o.updateMatrix(); FALL.im.setMatrixAt(i, _o.matrix); }); _o.scale.setScalar(1); _o.rotation.set(0, 0, 0); FALL.im.visible = ch; if (ch) FALL.im.instanceMatrix.needsUpdate = true;
}

/* ---------- whoever walks through grass or flowers bends them ---------- */
/* A small map round the player: which way each spot is pressed, and how much. It moves with you and wraps round; what is pressed stands up again in a few seconds */
const TRAMP = { N: 96, c: .16, tex: { value: null }, v: null, ox: 1e9, oz: 1e9, live: 0 };
const TRAMP_GL = `uniform sampler2D tTramp; vec3 tramp(vec2 p, vec2 me) { if (max(abs(p.x - me.x), abs(p.y - me.y)) > ${(TRAMP.N * TRAMP.c * .5 - .6).toFixed(2)}) return vec3(0.); vec4 t = texture2D(tTramp, p / ${(TRAMP.N * TRAMP.c).toFixed(2)}); return vec3(t.rg * 2. - 1.0039, t.b); }`;
function trampInit() { const { N } = TRAMP; TRAMP.v = new Float32Array(N * N * 3); const d = new Uint8Array(N * N * 4); for (let i = 0; i < d.length; i += 4) { d[i] = d[i + 1] = 128; d[i + 3] = 255; } const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; TRAMP.tex.value = t; }
function trampStep(dt) {
  const { N, c, v } = TRAMP, p = cam.position; if (!v || Math.max(Math.abs(p.x), Math.abs(p.z)) > 900) return; const ox = Math.floor(p.x / c), oz = Math.floor(p.z / c), M = a => ((a % N) + N) % N, H = N / 2;
  const clr = (i, col) => { for (let k = 0; k < N; k++) { const q = (col ? k * N + i : i * N + k) * 3; v[q] = v[q + 1] = v[q + 2] = 0; } }; if (Math.abs(ox - TRAMP.ox) > N / 2 || Math.abs(oz - TRAMP.oz) > N / 2) v.fill(0); else { for (let x = TRAMP.ox; x !== ox; x += Math.sign(ox - x)) clr(M(x + H), true); for (let z = TRAMP.oz; z !== oz; z += Math.sign(oz - z)) clr(M(z + H), false); } TRAMP.ox = ox; TRAMP.oz = oz;
  const press = (x, z, r, k) => { if (Math.abs(x - p.x) > N * c / 2 - r || Math.abs(z - p.z) > N * c / 2 - r) return; const n = Math.ceil(r / c), X = Math.floor(x / c), Z = Math.floor(z / c); for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const dx = (X + i + .5) * c - x, dz = (Z + j + .5) * c - z, d = Math.hypot(dx, dz); if (d >= r) continue; const f = Math.min(1, (1 - d / r) * 1.8) * k, q = (M(Z + j) * N + M(X + i)) * 3; if (f < v[q + 2]) continue; const e = Math.max(.05, d); v[q] = dx / e * f; v[q + 1] = dz / e * f; v[q + 2] = f; TRAMP.live = 1; } };
  if (G.mode === 'play' && !G.car && !G.swim && G.ground !== false) press(G.x, G.z, .5, .9); for (const q of CREW) if (q.g.parent) press(q.g.position.x, q.g.position.z, .45, .85);
  for (const f of FLEET) { const X = f.x ?? f.g?.position.x, Z = f.z ?? f.g?.position.z; if (X === undefined || Math.hypot(X - p.x, Z - p.z) > 9) continue; const C = Math.cos(f.r || 0), S = -Math.sin(f.r || 0); for (const a of [-1.7, -.9, 0, .9, 1.7]) press(X + C * a, Z + S * a, 1.15, 1); }
  if (!TRAMP.live) return; const D = TRAMP.tex.value.image.data, k = Math.exp(-dt / 1.6); let top = 0; for (let i = 0, j = 0; i < v.length; i += 3, j += 4) { const a = v[i + 2]; if (a < .004) { if (a) v[i] = v[i + 1] = v[i + 2] = 0; D[j] = D[j + 1] = 128; D[j + 2] = 0; continue; } v[i] *= k; v[i + 1] *= k; v[i + 2] *= k; D[j] = 128 + v[i] * 127; D[j + 1] = 128 + v[i + 1] * 127; D[j + 2] = v[i + 2] * 255; if (a > top) top = a; } TRAMP.live = top > .004 ? 1 : 0; TRAMP.tex.value.needsUpdate = true;
}

/* A bush or a clipped ball: twigs that start inside and point out, darker towards the middle */
function growBush(n, r, h, size, seed, tidy = 0) {
  let s = seed; const R = () => (s = s * 16807 % 2147483647) / 2147483647, rr = (a, b) => a + (b - a) * R(), B = { p: [], n: [], u: [], c: [], i: [] }; for (let i = 0; i < 9; i++) R();
  for (let i = 0; i < n; i++) {
    const y = 1 - 2 * (i + .5) / n, a = i * 2.39996 + rr(-.3, .3), q = Math.sqrt(1 - y * y), out = V3(Math.cos(a) * q, y, Math.sin(a) * q), k = tidy ? rr(.62, .7) : rr(.3, .8), p = V3(out.x * r * k, out.y * h * k, out.z * r * k), d = out.clone().multiplyScalar(1.1).add(V3(rr(-.7, .7), rr(-.2, .9), rr(-.7, .7))).normalize(), N = V3(rr(-1, 1), rr(-.2, 1), rr(-1, 1)).add(out).normalize(), S = V3().crossVectors(d, N).normalize(), z = size * rr(.8, 1.2), b = B.p.length / 3, m = out.clone().add(V3(0, .3, 0)).normalize(), t = rr(.86, 1.12) * (.8 + .2 * y), hue = rr(-1, 1); N.crossVectors(S, d);
    for (const [u, v] of [[0, 0], [1, 0], [0, .5], [1, .5], [0, 1], [1, 1]]) { const e = p.clone().addScaledVector(S, (u - .5) * z).addScaledVector(d, v * z).addScaledVector(N, (v === .5 ? .1 : v ? -.1 : 0) * z), f = Math.min(1, Math.hypot(e.x / r, e.y / h, e.z / r)), c = t * (.28 + .74 * f * f); B.p.push(e.x, e.y, e.z); B.n.push(m.x, m.y, m.z); B.u.push(i % 2 ? u : 1 - u, v); B.c.push(c * (1 + .1 * hue), c, c * (1 - .12 * hue)); }
    for (const e of [0, 1, 3, 0, 3, 2, 2, 3, 5, 2, 5, 4]) B.i.push(b + e);
  }
  const g = new THREE.BufferGeometry(); for (const [k, a, w] of [['position', B.p, 3], ['normal', B.n, 3], ['uv', B.u, 2], ['color', B.c, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, w)); g.setIndex(B.i); return g;
}
