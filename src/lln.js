/* The world round Odoo in Louvain-la-Neuve: sloping land, roads, car parks, motorway, neighbours and trees where OpenStreetMap has them, and the furniture that only LLN has. The buildings themselves are in llnplans.js. */
const LLR = { seg: [], box: [], ways: [] }, LLT = { sets: [], c: [] }, LLE = 160;
const llnP = (u, v) => [LFIT.a * u - LFIT.b * v + LFIT.x, LFIT.b * u + LFIT.a * v + LFIT.z]; // pixel of the plan of LLN 1 -> place in the game
const llnU = (x, z) => [(LFIT.a * (x - LFIT.x) + LFIT.b * (z - LFIT.z)) / (LFIT.a ** 2 + LFIT.b ** 2), llnV(x, z)];
function llnH(x, z, out) { // low and level on the motorway side, one storey higher on the street side; steep along the walls, gentle further away. `out`: as if the building was not dug in
  const [u, v] = llnU(x, z); if (!out && u > -28 && u < 1465 && v > 17 && v < 383 && inPoly(LDEEP, u, v)) return 2.2;
  const d = Math.hypot(Math.max(0, -30 - u, u - 1466), Math.max(0, 14 - v, v - 510)) * .0785, k = ss(1, 9, d), t = Math.min(1, Math.max(0, (v - 45 + 230 * k) / (160 + 610 * k))); return 2.2 + 3.5 * t * t * (3 - 2 * t);
}
{ // the roads are known before anything is built
  LLR.ways = roundWays(LLNMAP.r, LX); for (const r of LLR.ways) for (let i = 1; i < r.p.length; i++) LLR.seg.push([...r.p[i - 1], ...r.p[i], r.w]); LLR.box = LLNMAP.b = LLNMAP.b.filter(b => Math.hypot(b[0] - LX, b[1]) < 420 && ![[1022, 248], [-6, 787]].some(q => { const p = llnP(...q); return Math.hypot(p[0] - b[0], p[1] - b[1]) < 2; })); // two sheds that stand in front of doors
}
const LPAVED = { d: null };
function llnMask() { // red = pavers, green = asphalt, black = grass
  const N = 2048, E = LLE, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', { willReadFrequently: true }), T = p => [(p[0] - LX + E) / (2 * E) * N, (p[1] + E) / (2 * E) * N], poly = (f, q) => { g.fillStyle = f; g.beginPath(); q.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...T(p))); g.closePath(); g.fill(); }, pp = (f, q) => poly(f, q.map(p => llnP(...p)));
  g.fillStyle = '#000'; g.fillRect(0, 0, N, N); for (const k of LLNMAP.k) poly('#0f0', k);
  pp('#000', [[-5, -118], [470, -118], [470, 28], [-5, 28]]); pp('#000', [[830, -118], [1500, -118], [1500, 28], [830, 28]]); // a strip of green between the car park and the walls
  pp('#f00', [[735, -112], [812, -112], [812, 90], [735, 90]]); pp('#f00', [[-20, 2], [742, 2], [742, 34], [-20, 34]]); pp('#f00', [[738, 340], [806, 340], [806, 680], [738, 680]]); pp('#f00', [[700, 345], [738, 345], [738, 520], [700, 520]]); // to the two entrances of LLN 1
  pp('#f00', [[700, 695], [770, 695], [770, 1000], [190, 1000], [190, 1115], [100, 1115], [100, 1050], [140, 1050], [140, 940], [700, 940]]); // over the street and to the door of LLN 2
  LPAVED.d = g.getImageData(0, 0, N, N).data; const t = new THREE.CanvasTexture(c); t.flipY = false; t.anisotropy = 8; return t;
}
const llnPaved = (x, z) => { const N = 2048, i = Math.round((x - LX + LLE) / (2 * LLE) * N), j = Math.round((z + LLE) / (2 * LLE) * N), k = (j * N + i) * 4; return !!LPAVED.d && i >= 0 && j >= 0 && i < N && j < N && LPAVED.d[k] + LPAVED.d[k + 1] > 60; };
function llnLand() { // the grid runs along the walls of LLN 1, so the hole for its lower floor is exact
  const lines = (a, b, c, d, corners) => { const L = []; for (let v = a; v < b; v += 250) L.push(v); for (let v = b; v < c; v += 16) L.push(v); for (let v = c; v <= d; v += 250) L.push(v); const C = [...new Set(corners)]; return [...L.filter(v => !C.some(k => Math.abs(k - v) < 5)), ...C].sort((p, q) => p - q); };
  const us = lines(-8000, -760, 1840, 9000, LDEEP.map(a => a[0])), vs = lines(-8000, -400, 800, 8200, LDEEP.map(a => a[1])), n = us.length, p = [], uv = [], ix = [];
  for (const v of vs) for (const u of us) { const [x, z] = llnP(u, v); p.push(x, llnH(x, z, 1), z); uv.push(x, z); }
  for (let j = 0; j < vs.length - 1; j++) for (let i = 0; i < n - 1; i++) { if (inPoly(LDEEP, (us[i] + us[i + 1]) / 2, (vs[j] + vs[j + 1]) / 2)) continue; const a = j * n + i; ix.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); const m = new THREE.Mesh(g, groundMaterial(llnMask(), LLE, LX)); m.receiveShadow = true; scene.add(m);
}
function llnBays() { // parking places along the lanes of the car parks, about a third of them taken
  let s = 77; const R = () => (s = s * 16807 % 2147483647) / 2147483647, C = ['#f4f5f5', '#eceeee', '#8f959a', '#1d3a63', '#a3222b', '#24282b', '#7f868b', '#4a6f8f', '#2f5547', '#e9ebec'], taken = [], P7 = LLNMAP.k; let n = 0;
  for (const r of LLNMAP.r) if (r.a) for (let i = 1; i < r.p.length; i++) { const [ax, az] = r.p[i - 1], [bx, bz] = r.p[i], L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L; if (L < 12) continue;
    for (const e of [-1, 1]) for (let q = 1.6; q < L - 1.2; q += 2.5) { const at = (a, o) => [ax + ux * (q + a) - uz * o * e, az + uz * (q + a) + ux * o * e], [x, z] = at(0, 4.9), K = [at(-1.15, 2.6), at(1.15, 2.6), at(1.15, 7.2), at(-1.15, 7.2)]; if (!K.every(c => P7.some(k => inPoly(k, ...c)) && llnPaved(...c)) || nearRoad(x, z, 1.4) || nearRoad(...at(0, 6.8), .2) || taken.some(t => Math.hypot(t[0] - x, t[1] - z) < 2.35)) continue; taken.push([x, z]);
      for (const a of [-1.25, 1.25]) { const v = [at(a - .05, 2.5), at(a + .05, 2.5), at(a + .05, 7.3), at(a - .05, 7.3)].map(c => V3(c[0], groundH(...c) + .02, c[1])); quad('rpaint', ...(e > 0 ? v.reverse() : v)); }
      if (R() > (Math.hypot(x - LX, z) < 95 ? .42 : .2)) { R(); R(); continue; } const cc = C[R() * C.length | 0], odoo = /^#[ef]/.test(cc); n++; put((odoo ? 'carOdoo_' : 'car_') + carShapeOf(n + 40), x, groundH(x, z), z, Math.atan2(-ux * e, -uz * e) + (R() < .5 ? Math.PI : 0) , 1, cc); } }
}
function buildLLN() {
  const k0 = seed; seed = 1789; llnLand(); drawWays(LLR.ways, LX); houses(LLNMAP.b, LX); llnBays();
  // trees: woods, rows along the lanes, a few between the parked cars and the walls
  const tree = (x, z, s = 1, k) => { if (nearRoad(x, z, 1.6) || farmIn(x, z) || llnPaved(x, z)) return; put(k || (rnd() < .5 ? 'oakA' : 'oakB'), x, groundH(x, z) - .1, z, rnd() * 6, s * rr(.8, 1.2)); };
  for (const q of LLNMAP.h) resample(q, 8).forEach(p => tree(p[0] + rr(-1, 1), p[1] + rr(-1, 1), .85)); for (const [x, z] of LLNMAP.t) tree(x, z, .8);
  for (const w of LLNMAP.f) { const X = w.map(a => a[0]), Z = w.map(a => a[1]), x0 = Math.min(...X), x1 = Math.max(...X), z0 = Math.min(...Z), z1 = Math.max(...Z), n = Math.min(90, (x1 - x0) * (z1 - z0) / 90); for (let i = 0; i < n; i++) { const x = rr(x0, x1), z = rr(z0, z1); if (inPoly(w, x, z) && Math.hypot(x - LX, z) < 420) tree(x, z, 1.1); } }
  for (const [u, v, s] of [[60, -60, .7], [200, -62, .75], [350, -58, .7], [900, -60, .75], [1040, -56, .7], [1180, -62, .8], [1330, -58, .7], [-90, 120, .8], [-80, 300, .9], [60, 600, .8], [260, 590, .9], [420, 480, .85], [560, 600, .9], [900, 590, .85], [1090, 480, .95], [1220, 380, .9], [1360, 520, .9], [250, 1150, .7], [-60, 760, .7], [-220, 752, .75]]) tree(...llnP(u, v), s);
  for (let i = 0; i < 70; i++) { const a = rnd() * 6.283, r = rr(190, 380); tree(LX + Math.cos(a) * r, Math.sin(a) * r, 1.1); }
  // crash barriers beside the motorway, and the far line of trees that closes the horizon
  for (const r of LLR.ways) if (r.m) { const q = resample(r.p, 4); for (const s of [-1, 1]) for (let i = 1; i < q.length; i++) { const [ax, az] = q[i - 1], [bx, bz] = q[i], L = Math.hypot(bx - ax, bz - az), o = s * (r.w / 2 + 1), x = (ax + bx) / 2 - (bz - az) / L * o, z = (az + bz) / 2 + (bx - ax) / L * o; if (Math.hypot(x - LX, z) > 420) continue; const g = groundH(x, z); box('zinc', L + .02, .3, .05, x, g + .6, z, -Math.atan2(bz - az, bx - ax)); box('zinc', .1, .75, .08, x, g + .33, z, -Math.atan2(bz - az, bx - ax)); } }
  for (const [r, h] of [[600, 26], [645, 42]]) { const src = MAT[r < 620 ? 'belt640' : 'belt685'], e = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 80, 1, true), src); e.position.set(LX, 2 + h / 2, 0); e.geometry.attributes.normal.array.forEach((_, i, a) => { a[i] = i % 3 === 1 ? 1 : 0; }); scene.add(e); }
  seed = k0;
}
function llnGrounds(f) { // round the building: benches, bikes, charging points, and the locked door of the storage
  { const n = llnP(960, 194), q = llnP(970.3, 194), a = f.yaw - Math.PI / 2, X = q[0], Z = q[1], y = LB; box('dark', 1.02, 2.14, .05, X, y + 1.07, Z, a); box('grey', .92, 2.06, .07, X, y + 1.04, Z, a); const u = [(n[0] - X), (n[1] - Z)].map(v => v / Math.hypot(n[0] - X, n[1] - Z)); box('red', .05, .05, .1, X + u[0] * .05 + u[1] * .36, y + 1.02, Z + u[1] * .05 - u[0] * .36, a);
    const s = canvasMat('noaccess', 512, 256, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#c3222b'; g.fillRect(0, 0, w, 90); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 58px system-ui,sans-serif'; g.fillText('NO ACCESS', w / 2, 48); g.fillStyle = '#23272b'; g.font = '700 54px system-ui,sans-serif'; g.fillText('Storage, zone F', w / 2, 172); }); picture(s, .56, .28, X + u[0] * .045, y + 1.55, Z + u[1] * .045, a); }
  const at = llnP, turn = f.yaw; for (const [u, v] of [[870, 470], [980, 450], [1090, 330]]) { const [x, z] = at(u, v), y = groundH(x, z); put('picnic', x, y, z, turn); put('parasol', x + 1.2, y, z + .3, 0); }
  for (let i = 0; i < 8; i++) { const [x, z] = at(840 + i * 8, 5); put('bike', x, groundH(x, z), z, turn + Math.PI / 2); } for (const u of [500, 540, 580, 620, 660]) { const [x, z] = at(u, -20); put('charger', x, groundH(x, z), z, turn); }
}
function buildMotorway() { // cars that never stop, both ways
  const C = ['#8d8064', '#23272b', '#7f868b', '#8c1d24', '#1f3350', '#4a6f8f', '#4c545a', '#8f959a', '#2d3b2f', '#7d868e', '#5d1a20', '#b9612a'], K = ['hatch', 'suv', 'estate', 'coupe', 'city', 'estate'], M = LLR.ways.filter(r => r.m).map(r => r.p), joined = []; while (M.length) { const p = M.shift().slice(); for (let go = true; go;) { go = false; for (let i = 0; i < M.length; i++) { const q = M[i], near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1.5; if (near(q[0], p.at(-1))) p.push(...q.slice(1)); else if (near(q.at(-1), p[0])) p.unshift(...q.slice(0, -1)); else continue; M.splice(i, 1); go = true; break; } } joined.push(resample(p, 4)); }
  const J = joined.filter(p => p.length > 60).sort((a, b) => b.length - a.length).slice(0, 2); if (!J.length) return; LLT.park = { sets: [], pool: [], ids: [] }; LLT.sets = [...new Set(K)].map(k => carSet({ name: 'car_' + k, a: C.filter((_, i) => K[i % 6] === k).map(c => [LX, -50, 0, 0, 1, c]) }, LLT.park)); openPark(LLT.park);
  LLT.c = C.map((_, i) => ({ set: LLT.sets.find(s => s.e.name === 'car_' + K[i % 6]), k: C.slice(0, i).filter((_, j) => K[j % 6] === K[i % 6]).length, p: J[i % J.length], s: 0, v: 27 + i * 5 % 7, side: i % 4 < 2 ? 1.9 : -1.9 })); LLT.c.forEach((c, i) => { c.s = c.p.length * 4 * ((i * .381) % 1); });
}
function motorway(dt) {
  if (!LLT.c.length) return; if (!inLLN(cam.position.x)) { if (LLT.on !== false) { LLT.on = false; for (const { im } of LLT.park.pool) im.visible = false; } return; } LLT.on = true; const o = TR.o; for (const c of LLT.c) { const P = c.p, len = (P.length - 2) * 4; c.s = (c.s + c.v * dt) % len; const k = Math.min(P.length - 2, Math.floor(c.s / 4)), t = c.s / 4 - k, a = P[k], b = P[k + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, x = a[0] + (b[0] - a[0]) * t - uz * c.side, z = a[1] + (b[1] - a[1]) * t + ux * c.side; o.position.set(x, groundH(x, z) + .06, z); o.rotation.set(0, Math.atan2(-uz, ux), 0); o.updateMatrix(); c.set.m[c.k].copy(o.matrix); }
  carSwap(LLT.park, cam.position); carFar(LLT.park, cam.position, () => Infinity); fillCars(LLT.park);
}

/* ---------- furniture and pictures ---------- */
function llnKinds() {
  mat('gscreen', 'i', { color: '#2fae48', roughness: .95 }); mat('brickin', 'i', { color: '#d9a58c' }, 'brick', 2.4);
  kind('greenwall', [['gscreen', bx(3.4, 2.5, .03), 0, 1.27, 0], ['gscreen', bx(3.4, .012, 2.2), 0, .016, 1.1], ['steel', cy(.03, .03, 3.5), 0, 2.53, 0, 0, Math.PI / 2]]); kind('brickwall', [['brickin', bx(3.6, 2.6, .06), 0, 1.31, 0]]);
  kind('softbox', [['dark', cy(.015, .015, 1.75, 8), 0, .9, 0], ...[0, 2.09, 4.19].map(a => ['dark', bx(.5, .02, .02), Math.cos(a) * .22, .06, Math.sin(a) * .22, 0, -a]), ['dark', rb(.72, .5, .2, .03), 0, 1.85, -.05], ['lamp', bx(.66, .44, .01), 0, 1.85, .06]], [.2, .2, 2]);
  kind('camtri', [...[0, 2.09, 4.19].map(a => ['dark', cy(.012, .015, 1.3, 6), Math.cos(a) * .16, .64, Math.sin(a) * .16, Math.sin(a) * -.24, 0, Math.cos(a) * .24]), ['dark', rb(.16, .16, .32, .02), 0, 1.4, 0], ['dark', cy(.05, .05, .16, 14), 0, 1.4, .22, Math.PI / 2]], [.22, .22, 1.5]);
  kind('barstool', [['wood', cy(.17, .16, .05, 18), 0, .74, 0], ['steel', cy(.02, .02, .72, 8), 0, .37, 0], ['steel', cy(.18, .2, .02, 18), 0, .02, 0]], [.17, .17, .76]);
}
function llnArt() { for (const [k, [n, c]] of Object.entries(LAPPS)) canvasMat('art_app_' + k, 320, 180, (g, w, h) => { const q = g.createLinearGradient(0, 0, w, h); q.addColorStop(0, '#f7f5f9'); q.addColorStop(1, '#e4e0ea'); g.fillStyle = q; g.fillRect(0, 0, w, h); g.fillStyle = c; g.beginPath(); g.roundRect(w / 2 - 34, 26, 68, 68, 16); g.fill(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 34px system-ui,sans-serif'; g.fillText(n.split(' ').length > 1 ? n.split(' ').map(a => a[0]).join('') : n.slice(0, 2), w / 2, 62); g.fillStyle = '#3b3340'; g.font = '700 28px system-ui,sans-serif'; g.fillText(n, w / 2, 134, w - 24); }, { glow: .85 }); }
function llnRoom(r, f, p, y, A, { plant }) {
  const { W, D } = f, free = (a, b, k) => !blocked(...f.at(a, b), y, k), PI = Math.PI, H = PI / 2;
  switch (r.k) {
    case 'studioG': case 'studioB': { p(r.k === 'studioG' ? 'greenwall' : 'brickwall', W / 2, .1, 0); for (const [a, t] of [[.5, .7], [W - .5, -.7]]) if (free(a, D * .62, 1)) p('softbox', a, D * .62, PI + t); if (free(W / 2, D * .72, 1)) p('camtri', W / 2, D * .72, PI); if (r.k === 'studioB' && free(W / 2, 1.1, 1)) p('arm', W / 2, 1, 0); break; }
    case 'foyer': { if (free(.6, D * .5, 1.4)) p('sofa', .55, D * .5, H); if (free(W - .45, D * .7, 1)) plant(W - .45, D * .7, 1.7); if (free(.45, D * .25, 1)) plant(.45, D * .25, 1.5); break; }
    case 'showerF': { const n = Math.floor((D - .9) / 1.05); for (let i = 0; i < n; i++) { if (!free(.5, .6 + i * 1.05, 1.1)) continue; p('showerh', .05, .6 + i * 1.05, H); if (i) p('stall', .75, .07 + i * 1.05, H); } if (free(W - .35, D - .5, 1)) p('basin', W - .3, D - .5, -H); break; }
    case 'quietF': { const c = [[W / 2, .5, 0], [W / 2, D - .5, PI], [.5, D / 2, H], [W - .5, D / 2, -H]], n = W * D < 9 ? 1 : 3; let k = 0; for (const [a, b, t] of c) if (k < n && free(a, b, 1)) { p(n > 1 ? 'sofa' : 'arm', a, b, t); k++; } if (n > 1) p('ctable', W / 2, D / 2, 0); if (free(W - .4, D - .4, .8)) plant(W - .4, D - .4, 1.3); break; }
    case 'bar': { const n = Math.floor((D - 1.2) / 1.02); for (let i = 0; i < n; i++) { const b = .9 + i * 1.02; if (free(W * .62, b, .8)) p('counter', W * .62, b, -H); if (free(W * .62 - .75, b, .8)) p('barstool', W * .62 - .75, b, 0); } p('coffee', W * .62, 1, -H); if (free(W - .4, D / 2, 1)) p('fridge', W - .4, D / 2, -H); break; }
    case 'roofT': { const nx = Math.floor(W / 4.2), nz = Math.floor(D / 4); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const a = W * (i + .5) / nx, b = D * (j + .5) / nz; if ((i + j) % 2) { p('picnic', a, b, i % 3 ? 0 : H); p('parasol', a + (i % 3 ? 0 : 1.2), b + (i % 3 ? 1.2 : 0), 0); } } for (let i = 0; i < 4; i++) p('planter', 2 + i * (W - 4) / 3, .5, 0); break; }
  }
}
