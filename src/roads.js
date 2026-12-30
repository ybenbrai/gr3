/* Outside the gate: the public roads and the village from OpenStreetMap, the cars and the traffic. */

/* ---------- the car: detailed up close, light further away ---------- */
async function loadCars() {
  const L = new THREE.GLTFLoader(), get = async k => { const g = await L.parseAsync(Uint8Array.from(atob(CARS[k]), c => c.charCodeAt(0)).buffer, ''), out = []; g.scene.updateMatrixWorld(true); g.scene.traverse(m => { if (!m.isMesh) return; const q = m.geometry.clone().applyMatrix4(m.matrixWorld).translate(.46, 0, 0), n = m.material.name.slice(2); if (!MAT[n]) throw Error('car material ' + n); out.push({ mat: MAT[n], geo: q }); }); return out; };
  mat('paint', 'x', { color: '#fff', roughness: .24, metalness: .25 }).userData.tint = true; const X = (n, o) => mat(n, 'x', o);
  X('carglass', { color: '#0a0f12', roughness: .04, metalness: .1, transparent: true, opacity: .8 }); X('carlens', { color: '#dfe8ee', roughness: .05, transparent: true, opacity: .28 }); X('carlamp', { color: '#f4f7fa', roughness: .15, emissive: '#fff4de', emissiveIntensity: .25 }); X('cartail', { color: '#8a0d16', roughness: .14, emissive: '#ff1a1a', emissiveIntensity: .08 });
  X('carchrome', { color: '#c9ced2', roughness: .14, metalness: 1 }); X('carrim', { color: '#aab0b5', roughness: .3, metalness: .9 }); X('tyre', { color: '#16181a', roughness: .92 }); X('carseat', { color: '#17191c', roughness: .9 }); X('carplate', { color: '#f1f1ee', roughness: .5 });
  const hi = await get('hi'), lo = await get('lo');
  // white cars are company cars: the wordmark (three rings and a d) follows the curve of the doors
  const c = document.createElement('canvas'); c.width = 1024; c.height = 420; const g = c.getContext('2d'); g.strokeStyle = '#714B67'; g.lineWidth = 50; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(131 + i * 254, 285, 98, 0, 7); g.stroke(); } g.beginPath(); g.moveTo(131 + 254 + 98, 285); g.lineTo(131 + 254 + 98, 30); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; const dm = X('cardecal', { map: t, transparent: true, roughness: .35, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, depthWrite: false });
  const ray = new THREE.Raycaster(), W = .98, H = W * 420 / 1024;
  for (const k in SHAPES) {
    const v = SHAPES[k], A = hi.map(p => ({ mat: p.mat, geo: shapeCar(p, v) })), B = lo.map(p => ({ mat: p.mat, geo: shapeCar(p, v) })), ax = AXLE.map(x => warpCar(v, x, .5, 0)[0]), body = new THREE.Mesh(A.find(p => p.mat.name === 'paint').geo, new THREE.MeshBasicMaterial({ side: 2 })), bb = new THREE.Box3().setFromBufferAttribute(body.geometry.attributes.position), mx = (ax[0] + ax[1]) / 2, my = warpCar(v, 0, .58, 0)[1];
    const dg = [-1, 1].map(s => { const q = new THREE.PlaneGeometry(W, H, 14, 6).rotateY(s < 0 ? Math.PI : 0).translate(mx - .02, my, 0), a = q.attributes.position; for (let i = 0; i < a.count; i++) { ray.set(V3(a.getX(i), a.getY(i), s * 2), V3(0, 0, -s)); const h = ray.intersectObject(body)[0]; a.setZ(i, h ? h.point.z + s * .004 : s * .9); } q.computeVertexNormals(); return q; }), logo = { mat: dm, geo: THREE.BGU.mergeGeometries(dg) };
    const o = { coll: [Math.max(bb.max.x, -bb.min.x) - .04, bb.max.z - .03, bb.max.y], ax, wr: .345 * v.wheel }; KIND['car_' + k] = { parts: A, far: B, ...o }; KIND['carOdoo_' + k] = { parts: [...A, logo], far: [...B, logo], ...o };
  }
}
/* Six bodies from one model. mid, tail: metres added between the axles and behind them; back: how far the rear window base moves back;
   steep: how far the roof reaches back over it; roof, lift, tall: extra height; wheel: wheel size */
const AXLE = [1.334, -1.334], SHAPES = {
  coupe: { mid: 0, tail: 0, back: 0, steep: 0, roof: 0, lift: 0, tall: 1, wheel: 1 },
  rust: { mid: 0, tail: -.2, back: .2, steep: .46, roof: .015, lift: 0, tall: 1, wheel: 1 }, // the old Series 1: a short tail, no boot sticking out
  hatch: { mid: .02, tail: -.16, back: .2, steep: .62, roof: .07, lift: .01, tall: 1.02, wheel: .97 },
  estate: { mid: .16, tail: .16, back: .3, steep: .84, roof: .03, lift: 0, tall: 1, wheel: 1 },
  suv: { mid: .1, tail: -.02, back: .26, steep: .74, roof: .14, lift: .07, tall: 1.12, wheel: 1.1 },
  city: { mid: -.34, tail: -.26, back: .2, steep: .62, roof: .16, lift: .01, tall: 1.04, wheel: .93 },
};
const carShapeOf = n => { const r = Math.abs(Math.sin(n * 91.7 + 3.1) * 43758.5) % 1; return r < .2 ? 'coupe' : r < .45 ? 'hatch' : r < .66 ? 'estate' : r < .86 ? 'suv' : 'city'; };
function warpCar(v, x, y, z) {
  const sm = (a, b, t) => { t = Math.min(1, Math.max(0, (t - a) / (b - a))); return t * t * (3 - 2 * t); }, lin = (a, b, t) => Math.min(1, Math.max(0, (t - a) / (b - a)));
  const h = lin(1.04, 1.43, y), low = sm(.97, 1.06, y); let X = x;
  X -= v.back * low * (x > -1.8 ? sm(-.9, -1.8, x) : lin(-2.3, -1.8, x)); X -= v.steep * h * sm(.25, -1.2, x) * (1 - sm(-1.3, -1.85, x) * .55);
  X += v.mid * (lin(-.86, .86, x) - .5); X -= v.tail * lin(-1.76, -2.28, x);
  return [X, v.lift + y * v.tall + v.roof * lin(.95, 1.4, y), z];
}
function shapeCar(p, v) {
  const g = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone(), A = g.attributes.position, N = g.attributes.normal;
  if (/^(tyre|carrim)$/.test(p.mat.name)) { // the model's front wheels are frozen half-turned, so all four are made from the straight rear pair
    const P = [], M = []; for (const x of AXLE) { const X = warpCar(v, x, .5, 0)[0]; for (let i = 0; i < A.count; i += 3) { if (A.getX(i) + A.getX(i + 1) + A.getX(i + 2) > 0) continue; for (let j = i; j < i + 3; j++) { P.push((A.getX(j) - AXLE[1]) * v.wheel + X, A.getY(j) * v.wheel, A.getZ(j)); M.push(N.getX(j), N.getY(j), N.getZ(j)); } } }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(M, 3)); return q;
  }
  const a = V3(), b = V3(), n = V3(), e = .004; for (let i = 0; i < A.count; i++) { // move each point and turn its normal with the bent surface
    const x = A.getX(i), y = A.getY(i), z = A.getZ(i), q = warpCar(v, x, y, z), dx = warpCar(v, x + e, y, z), dy = warpCar(v, x, y + e, z); a.set((dx[0] - q[0]) / e, (dx[1] - q[1]) / e, 0); b.set((dy[0] - q[0]) / e, (dy[1] - q[1]) / e, 0);
    const D = Math.max(.15, a.x * b.y - a.y * b.x), nx = N.getX(i), ny = N.getY(i); n.set((b.y * nx - a.y * ny) / D, (a.x * ny - b.x * nx) / D, N.getZ(i)).normalize(); A.setXYZ(i, ...q); N.setXYZ(i, n.x, n.y, n.z); }
  return g;
}
function carGround(x, z, r, y) { // how the ground under the 4 wheels tilts a car: height in the middle, nose up, right side down
  const c = Math.cos(r), s = Math.sin(r), h = (a, b) => floorAt(x + c * a + s * b, z - s * a + c * b, y + .2), [A, B, C, D] = [h(1.3, -.75), h(1.3, .75), h(-1.3, -.75), h(-1.3, .75)]; if (Math.min(A, B, C, D) < -9) return null;
  return { y: (A + B + C + D) / 4, pitch: Math.atan((A + B - C - D) / 5.2), roll: Math.atan((A + C - B - D) / 3) };
}
/* All parked cars belong together, and all cars in the traffic: a body shape is drawn once, whatever its place or its colour. S = the cars of one kind and area (P.sets), P.pool = one list of instances for each shape */
const PARK = { sets: [], pool: [], ids: [], off: [] /* too far away to draw */, w: null }, _shape = new Map();
function carParts(parts) { // the paint, plates, tyres and seats are one shape
  const F = parts.filter(p => isFlat(p.mat)), k = F.map(p => p.geo.uuid).join(); if (F.length < 2) return parts; if (!_shape.has(k)) _shape.set(k, { mat: MAT.flat_x, geo: fuse(F, true), tint: F.some(p => p.mat.userData.tint) }); return [_shape.get(k), ...parts.filter(p => !F.includes(p))];
}
function carSet(e, park = PARK) {
  const o = new THREE.Object3D(), S = { e, park, n: e.a.length, wreck: /^carWreck/.test(e.name), gone: new Set(), m: [], c: [] }; e.cars = S; park.sets.push(S);
  e.a.forEach((v, i) => { o.position.set(v[0], v[1], v[2]); const t = park !== PARK ? null : carGround(v[0], v[2], v[3], v[1]); if (t) o.position.y = v[1] = t.y; o.rotation.set(t ? t.roll : 0, v[3], t ? t.pitch : 0, 'YXZ'); o.updateMatrix(); S.m[i] = o.matrix.clone(); S.c[i] = new THREE.Color(v[5] || '#fff'); park.ids.push([S, i]); });
  return S;
}
/* Beyond 55 m a car is less than 90 points wide: a tenth of the triangles, and nothing moves by more than 3 cm there. Role 8 in the pool; K.off says which car: 0 near, 1 not drawn, 2 this one */
const DOT = 55, _dot = new Map(), dotCar = L => L.filter(p => p.mat.name !== 'carlens').map(p => { if (p.mat.transparent || triCount(p.geo) < 60) return p; if (!_dot.has(p.geo)) _dot.set(p.geo, slim(p.geo, .03, .06, true)); return { ...p, geo: _dot.get(p.geo) }; });
function carFar(K, p, end) { // true: something has changed
  let ch = false; K.off ||= []; K.ids.forEach(([S, i], j) => { const e = S.m[i].elements, d = Math.hypot(e[12] - p.x, e[14] - p.z), was = K.off[j] || 0, off = d > end(S) * (was === 1 ? .97 : 1) ? 1 : d > DOT * (was ? .95 : 1) ? 2 : 0; if (off !== was) { K.off[j] = off; ch = true; } }); return ch;
}
function openPark(K) { // role: see listsOf()
  K.w = shares(K.ids.length); const by = new Map(); for (const [S] of K.ids) { const k = KIND[S.e.name]; [...LISTS.map(q => q % 2 ? k.far : k.parts), dotCar(k.far)].forEach((L, role) => { for (const p of carParts(L)) { const id = p.geo.uuid + p.mat.uuid + role, e = by.get(id) || by.set(id, { p, role, sets: new Set(), n: 0 }).get(id); e.sets.add(S); e.n++; } }); }
  for (const { p, role, sets, n } of by.values()) { const im = new THREE.InstancedMesh(p.geo, p.mat, n); if (p.tint || p.mat.userData.tint) im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); im.castShadow = !p.mat.transparent; im.receiveShadow = true; im.frustumCulled = false; if (p.mat.transparent) im.renderOrder = 3; im.matrixAutoUpdate = false; im.count = 0; im.visible = false; if (role < 8) listFade(im, role); K.pool.push({ im, role, sets }); scene.add(im); }
}
function sortCars(p, force) { // choose the detail of every parked car
  const ch = carSwap(PARK, p), far = carFar(PARK, p, S => S.wreck ? 170 : 900); if (ch || far || force) fillCars(PARK);
}
const carSwap = (K, p) => shareStep(K.w, i => { const [S, j] = K.ids[i], e = S.m[j].elements, r = [7, 11, 16][G.quality]; return share(Math.hypot(e[12] - p.x, e[13] - p.y, e[14] - p.z), r, r * .35); });
function fillCars(K) { for (const { im, role, sets } of K.pool) { let n = 0; K.ids.forEach(([S, i], j) => { if (!sets.has(S) || S.gone.has(i) || K.off?.[j] === 1 || !(K.off?.[j] === 2 && !K.w.cur[j] ? role === 8 : listsOf(K.w.cur[j]).includes(role))) return; im.setMatrixAt(n, S.m[i]); if (im.instanceColor) im.setColorAt(n, S.c[i]); n++; }); im.count = n; im.visible = n > 0; if (n) { im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; } } }
function ownCar(c) { // a car of its own, with wheels that roll and steer
  const K = KIND[c.set.name], g = new THREE.Group(), body = c.body = new THREE.Group(); g.add(body); /* the body leans on its springs, the wheels stay on the ground */ c.wheels = []; for (const s of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const w = new THREE.Group(); w.position.set(K.ax[s[0] > 0 ? 0 : 1], K.wr, s[1] * .78); w.rotation.order = 'YXZ'; const sp = new THREE.Group(); w.add(sp); g.add(w); c.wheels.push({ w, sp, front: s[0] > 0 }); }
  for (const p of K.parts) { const add = (geo, to) => { const pm = p.mat.name === 'paint' ? (c.paint ||= Object.assign(p.mat.clone(), { onBeforeCompile: p.mat.onBeforeCompile, customProgramCacheKey: p.mat.customProgramCacheKey })) : p.mat; const m = new THREE.Mesh(geo, pm); m.castShadow = !p.mat.transparent; if (m.castShadow) m.layers.enable(MOVE.layer); m.receiveShadow = true; if (p.mat.transparent) m.renderOrder = 3; to.add(m); };
    if (!/^(tyre|carrim|rustrim)$/.test(p.mat.name)) { add(p.geo, body); continue; } const q = p.geo.index ? p.geo.toNonIndexed() : p.geo, A = q.attributes.position, N = q.attributes.normal, B = [0, 1, 2, 3].map(() => [[], []]);
    for (let i = 0; i < A.count; i += 3) { const k = (A.getX(i) + A.getX(i + 1) > 0 ? 0 : 2) + (A.getZ(i) + A.getZ(i + 1) > 0 ? 0 : 1); for (let j = i; j < i + 3; j++) { const o = c.wheels[k].w.position; B[k][0].push(A.getX(j) - o.x, A.getY(j) - o.y, A.getZ(j) - o.z); B[k][1].push(N.getX(j), N.getY(j), N.getZ(j)); } }
    B.forEach((b, k) => { const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute(b[0], 3)); h.setAttribute('normal', new THREE.Float32BufferAttribute(b[1], 3)); add(h, c.wheels[k].sp); }); }
  if (c.paint) { c.paint.envMap = MAT.paint.envMap; const col = c.set.cars.c[c.i]; c.paint.color.copy(col); } return g;
}

/* ---------- roads ---------- */
const RD = { seg: [], box: [] };
const nearRoad = (x, z, m) => (inLLN(x) ? LLR : RD).seg.some(([ax, az, bx, bz, w]) => { const ux = bx - ax, uz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz))); return Math.hypot(x - ax - ux * t, z - az - uz * t) < w / 2 + m; }) || (inLLN(x) ? LLR : RD).box.some(([X, Z, w, d, yw]) => { const c = Math.cos(yw), s = Math.sin(yw), dx = x - X, dz = z - Z; return Math.abs(dx * c - dz * s) < w / 2 + m && Math.abs(dx * s + dz * c) < d / 2 + m; });
function roundWays(R, cx) { // clipped to what can be seen from cx, bends rounded
  const hyp = q => Math.hypot(q[0] - cx, q[1]);
  const FAR = 640; return R.map(r => { let p = r.p.filter((q, i) => hyp(q) < FAR || hyp(r.p[i - 1] || [1e9, 0]) < FAR || hyp(r.p[i + 1] || [1e9, 0]) < FAR); if (p.length < 2) return null; const D = []; for (let i = 0; i < p.length - 1; i++) { const g = [p[i - 1] || p[i], p[i], p[i + 1], p[i + 2] || p[i + 1]], L = Math.hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]), n = Math.max(1, Math.round(L / 4)); for (let k = 0; k < n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t, soft = L < 60 ? .5 : .5 * 60 / L, pull = (u, v) => Math.min(soft, L / (Math.hypot(v[0] - u[0], v[1] - u[1]) || 1)), s1 = pull(g[0], g[2]), s2 = pull(g[1], g[3]); /* a short piece between two long ones must not swing past its end, or the road folds back over itself */ D.push([0, 1].map(a => { const m1 = (g[2][a] - g[0][a]) * s1, m2 = (g[3][a] - g[1][a]) * s2; return (2 * t3 - 3 * t2 + 1) * g[1][a] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * g[2][a] + (t3 - t2) * m2; })); } } D.push(p.at(-1)); return { ...r, p: D.filter(q => hyp(q) < FAR) }; }).filter(r => r && r.p.length > 1);
}
function roadData() { // clipped to what can be seen, bends rounded
  RD.ways = roundWays(ROADS.r, 0);
  for (const r of RD.ways) for (let i = 1; i < r.p.length; i++) RD.seg.push([...r.p[i - 1], ...r.p[i], r.w]); RD.box = ROADS.b = ROADS.b.filter((b, i, A) => !A.some((c, j) => j < i && Math.hypot(b[0] - c[0], b[1] - c[1]) < Math.min(b[2], b[3], c[2], c[3]) / 2)); /* the survey has one house twice */
  // the map gives houses as plain boxes, and a few would stand on the road: move those back
  for (const b of ROADS.b) { const was = [b[0], b[1]]; let clear = false; for (let k = 0; k < 24 && !clear; k++) { const c = Math.cos(b[4]), s = Math.sin(b[4]), W = b[2] / 2, D = b[3] / 2; let worst = 0, pu = 0, pv = 0; for (const [ax, az, , , w] of RD.seg) { if (w < 4 || Math.abs(ax - b[0]) > 45 || Math.abs(az - b[1]) > 45) continue; const dx = ax - b[0], dz = az - b[1], u = dx * c - dz * s, v = dx * s + dz * c, eu = Math.abs(u) - W, ev = Math.abs(v) - D, need = w / 2 + .9, side = eu > ev, over = need - Math.max(eu, ev, Math.hypot(Math.max(0, eu), Math.max(0, ev))); if (over > worst) { worst = over; pu = side ? -Math.sign(u) : 0; pv = side ? 0 : -Math.sign(v); } } if (worst <= .01) { clear = true; break; } const m = Math.min(1, worst + .05); b[0] += (pu * c + pv * s) * m; b[1] += (-pu * s + pv * c) * m; } if (!clear) { [b[0], b[1]] = was; b[2] *= .58; b[3] *= .58; } }
}
function ribbon(m, p, a, b, y, skip) { // a strip between two sideways distances from the centre line
  const N = p.map((q, i) => { const u = p[Math.max(0, i - 1)], v = p[Math.min(p.length - 1, i + 1)], L = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1; return [-(v[1] - u[1]) / L, (v[0] - u[0]) / L]; }), at = (i, o) => { const x = p[i][0] + N[i][0] * o, z = p[i][1] + N[i][1] * o; return V3(x, groundH(x, z) + y, z); };
  for (let i = 0; i < p.length - 1; i++) if (!skip || !skip(i)) { // near the farm the ground curves, so the strip is cut fine enough to follow it
    const L = Math.hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]), close = Math.hypot(p[i][0] - (inLLN(p[i][0]) ? LX : 0), p[i][1]) < 140, n = close ? Math.ceil(L / 1.2) : 1, k = close ? Math.ceil((b - a) / 1.1) : 1; if (n * k === 1) { quad(m, at(i, b), at(i + 1, b), at(i + 1, a), at(i, a)); continue; }
    const on = (t, o) => { const u = at(i, o), v = at(i + 1, o), x = u.x + (v.x - u.x) * t, z = u.z + (v.z - u.z) * t; return V3(x, groundH(x, z) + y, z); }; for (let s = 0; s < n; s++) for (let q = 0; q < k; q++) { const o0 = a + (b - a) * q / k, o1 = a + (b - a) * (q + 1) / k; quad(m, on(s / n, o1), on((s + 1) / n, o1), on((s + 1) / n, o0), on(s / n, o0)); } }
}
function resample(p, d) { const o = [p[0]]; let need = d; for (let i = 1; i < p.length; i++) { let [ax, az] = p[i - 1], [bx, bz] = p[i], L = Math.hypot(bx - ax, bz - az), s = 0; while (L - s >= need) { s += need; need = d; o.push([ax + (bx - ax) * s / L, az + (bz - az) * s / L]); } need -= L - s; } return o; }
function drawWays(W, cx) {
  for (const r of W) { const w = r.w / 2 + (r.c ? 1.4 : 0), con = r.s === 'concrete', soft = /track|footway/.test(r.k) || r.s === 'dirt' || r.s === 'gravel', y = { primary: .06, secondary: .055, unclassified: .05, residential: .045 }[r.k] || .04;
    if (soft) { ribbon('verge', r.p, -w, w, .035); continue; } ribbon('verge', r.p, -w - .55, w + .55, .025); ribbon(con ? 'roadC' : 'roadA', r.p, -w, w, y);
    if (r.k === 'primary' || r.k === 'secondary') { const q = resample(r.p, 3); if (!r.o) ribbon('rpaint', q, -.07, .07, y + .012, i => i % 4 !== 0); for (const s of [-1, 1]) ribbon('rpaint', q, s * (r.w / 2 - .12) - .06, s * (r.w / 2 - .12) + .06, y + .012, r.c ? i => i % 2 : null); }
    if (con) { const q = resample(r.p, 5); ribbon('joint', q, -.012, .012, y + .01); for (let i = 1; i < q.length - 1; i++) { if (Math.hypot(q[i][0] - cx, q[i][1]) > 260) continue; const L = Math.hypot(q[i + 1][0] - q[i][0], q[i + 1][1] - q[i][1]), dx = (q[i + 1][0] - q[i][0]) / L, dz = (q[i + 1][1] - q[i][1]) / L; ribbon('joint', [[q[i][0] - dx * .014, q[i][1] - dz * .014], [q[i][0] + dx * .014, q[i][1] + dz * .014]], -w, w, y + .01); } }
  }
}
function houses(L, cx) {
  // the village: every building stands where the map has it; heights and windows are estimates
  L.forEach(([x, z, w, d, yaw], n) => { if (Math.hypot(x - cx, z) > 600) return; const A = w * d, hs = Math.abs(Math.sin(x * 12.99 + z * 78.23) * 43758.5) % 1, shed = A < 45, big = A > 320, h = shed ? 2.5 : big ? 5.4 : 3.2 + (hs > .35 ? 2.4 : 0), wm = big ? (hs < .5 ? 'xbrick' : 'zinc') : hs < .55 ? 'xbrick' : 'e', rm = big || hs < .55 ? 'slate' : 'clay', y = groundH(x, z) - .3, c = Math.cos(yaw), s = Math.sin(yaw), r = Math.min(big ? 3.2 : 4.6, d * (shed ? .3 : big ? .17 : .42));
    box(wm === 'zinc' ? 'xbrick' : wm, w, h + .3, d, x, y + h / 2 + .15, z, yaw); const o = shed ? .12 : .3, gable = new THREE.ExtrudeGeometry(new THREE.Shape([[-d / 2, 0], [d / 2, 0], [0, r]].map(p => new THREE.Vector2(...p))), { depth: w, bevelEnabled: false }).translate(0, 0, -w / 2); addGeo(wm === 'zinc' ? 'xbrick' : wm, gable, M4(x, y + h + .3, z, yaw + Math.PI / 2));
    const a = Math.atan2(r, d / 2), sl = Math.hypot(d / 2, r) + o; for (const e of [-1, 1]) { const m = d / 4 + o * .25 * Math.cos(a), q = e * m; box(rm, w + o * 2, .14, sl, x + s * q, y + h + .3 + r * (1 - m / (d / 2)) + .1, z + c * q, yaw, e * a); }
    if (!shed && !big && hs > .2) { const u = w * (hs - .5) * .5; box('xbrick', .7, 1.5, .55, x + c * u, y + h + r + .7, z - s * u, yaw); }
    collider(x, z, -yaw, w / 2, d / 2, y, y + h + 1); if (shed || Math.hypot(x - cx, z) > 420) return;
    const cols = Math.max(1, Math.floor(w / (big ? 5.5 : 2.9))), rows = !big && h > 4 ? 2 : 1; for (const e of [-1, 1]) for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { const u = (i + .5) / cols * w - w / 2, door = !j && e > 0 && i === (cols >> 1) && !big, H = big ? .9 : door ? 2.1 : 1.35, W = door ? .95 : big ? 2 : 1.1, cy = y + .3 + (big ? 3.4 : door ? 1.05 : 1.55 + j * 2.6), q = e * (d / 2 + .015), g = (k, W, H, D, t, cy2 = cy) => box(k, W, H, D, x + c * u + s * (q + e * t), cy2, z - s * u + c * (q + e * t), yaw); g('xwhite', W + .12, H + .1, .05, 0); if (door) g('xwood', W, H, .06, .01); else IW.list.push([x + c * u + s * (q + e * .034), cy, z - s * u + c * (q + e * .034), yaw, e, W, H, Math.abs(Math.sin(n * 3.7 + i * 5.1 + j * 2.9 + e) * 43.7) % 1, (Math.abs(Math.sin(n * 7.1 + i * 3.3 + j * 5.7 + e)) * 91.7) % 1 < .34 ? 1 : 0]); if (!door && !big) { g('xwhite', .05, H, .07, .012); g('blue', W + .3, .09, .16, .04, cy - H / 2 - .09); } } });
}
function buildRoads() {
  const po = k => ({ polygonOffset: true, polygonOffsetFactor: -k, polygonOffsetUnits: -k * 3 }); mat('roadA', 'x', { color: '#c4c6c8', ...po(2) }, 'asphalt', 3); mat('roadC', 'x', { color: '#c9c4b8', ...po(2) }, 'concrete', 4); mat('verge', 'x', { color: '#a59c86', ...po(1) }, 'gravel', 2.2); mat('rpaint', 'x', { color: '#dcdcd4', roughness: .7, ...po(4) }); mat('hwin', 'x', { color: '#10161b', roughness: .08, metalness: .2 }); mat('hlit', 'x', { color: '#12181c', roughness: .1, emissive: '#ffbd70', emissiveIntensity: 0 }); mat('joint', 'x', { color: '#3c3a36', roughness: .9, ...po(4) }); for (const k of ['roadA', 'roadC', 'verge']) MAT[k].defines = { GRIME: 4 };
  drawWays(RD.ways, 0); houses(ROADS.b, 0);
  // bus stops and street name plates
  const plate = (txt, x, z, ry, y = 2.1) => { const m = canvasMat('st_' + txt + x, 512, 128, (g, w, h) => { g.fillStyle = '#17428c'; g.fillRect(0, 0, w, h); g.strokeStyle = '#fff'; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '600 50px system-ui,sans-serif'; g.fillText(txt, w / 2, h / 2 + 3, w - 50); }, { space: 'x' }), g = groundH(x, z); cyl('zinc', .03, .03, y + .25, x, g + (y + .25) / 2, z, 10); picture(m, .92, .23, x + Math.sin(ry) * .035, g + y, z + Math.cos(ry) * .035, ry); picture(m, .92, .23, x - Math.sin(ry) * .035, g + y, z - Math.cos(ry) * .035, ry + Math.PI); };
  const beside = (name, x, z, off) => { let b = null; for (const r of RD.ways) if (r.n === name) for (let i = 1; i < r.p.length; i++) { const d = Math.hypot(r.p[i][0] - x, r.p[i][1] - z); if (!b || d < b[0]) { const L = Math.hypot(r.p[i][0] - r.p[i - 1][0], r.p[i][1] - r.p[i - 1][1]), u = [(r.p[i][0] - r.p[i - 1][0]) / L, (r.p[i][1] - r.p[i - 1][1]) / L], w = r.w / 2 + (r.c ? 1.4 : 0) + off; b = [d, r.p[i][0] - u[1] * w * Math.sign(off), r.p[i][1] + u[0] * w * Math.sign(off), Math.atan2(-u[1], u[0])]; } } return b; };
  for (const [n, x, z] of [['Rue de Ramillies', -20, -48], ['Rue de Ramillies', -160, -68], ['Chaussée de Namur', -172, -40], ['Rue de Perwez', -215, -58], ["Rue d'Albroux", -249, -30]]) { const b = beside(n, x, z, 1.1); if (b) plate(n, b[1], b[2], b[3]); }
  for (const [x, z, sh] of ROADS.s) { const g = groundH(x, z); cyl('zinc', .035, .035, 2.7, x, g + 1.35, z, 10); const m = canvasMat('bus' + x, 128, 160, (c, w, h) => { c.fillStyle = '#ffd400'; c.fillRect(0, 0, w, h); c.fillStyle = '#1a1a1a'; c.font = '700 52px system-ui,sans-serif'; c.textAlign = 'center'; c.fillText('TEC', w / 2, 66); c.font = '600 24px system-ui,sans-serif'; c.fillText('148 · 543', w / 2, 118); }, { space: 'x' }); for (const a of [0, Math.PI]) picture(m, .42, .52, x, g + 2.4, z + (a ? -.04 : .04), a); if (sh) { const X = x + 2.4; box('frame', 3.2, .08, 1.5, X, g + 2.35, z); for (const e of [-1.55, 1.55]) for (const f of [-.7, .7]) box('frame', .06, 2.35, .06, X + e, g + 1.17, z + f); quad('glass', V3(X - 1.55, g + .2, z - .7), V3(X + 1.55, g + .2, z - .7), V3(X + 1.55, g + 2.3, z - .7), V3(X - 1.55, g + 2.3, z - .7)); box('xwood', 2.4, .06, .38, X, g + .48, z - .42); } }
  // street lamps along the main road
  mat('slamp', 'x', { color: '#000', emissive: '#ffd9a0', emissiveIntensity: 0 }); for (const r of RD.ways) if (r.k === 'primary') resample(r.p, 38).forEach((q, i, a) => { const e = a[i + 1] || a[i - 1]; if (!e || Math.hypot(...q) > 480) return; const L = Math.hypot(e[0] - q[0], e[1] - q[1]), k = (a[i + 1] ? 1 : -1) * (r.w / 2 + 2.1), nx = -(e[1] - q[1]) / L * k, nz = (e[0] - q[0]) / L * k, x = q[0] + nx, z = q[1] + nz, g = groundH(x, z), yw = Math.atan2(nz, -nx); if (nearRoad(x, z, .2)) return; cyl('zinc', .05, .09, 8, x, g + 4, z, 10); const ux = -nx / Math.abs(k), uz = -nz / Math.abs(k); box('zinc', 1.7, .06, .06, x + ux * .8, g + 8, z + uz * .8, yw); box('zinc', .7, .1, .28, x + ux * 1.7, g + 8.02, z + uz * 1.7, yw); box('slamp', .55, .02, .2, x + ux * 1.7, g + 7.96, z + uz * 1.7, yw); LAMPS.push([x + ux * 1.9, g + 5.2, z + uz * 1.9, 3]); });
}

/* ---------- traffic on the Chaussée de Namur ---------- */
const TR = { path: [], len: 0 };
function buildTraffic() {
  const W = RD.ways.filter(r => r.n === 'Chaussée de Namur').map(r => r.p); let P = W.splice(W.findIndex(p => p.length === Math.max(...W.map(q => q.length))), 1)[0].slice(); const near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1.5; for (let go = true; go;) { go = false; for (let i = 0; i < W.length; i++) { const q = W[i]; if (near(q[0], P.at(-1))) P.push(...q.slice(1)); else if (near(q.at(-1), P.at(-1))) P.push(...q.slice(0, -1).reverse()); else if (near(q.at(-1), P[0])) P.unshift(...q.slice(0, -1)); else if (near(q[0], P[0])) P.unshift(...q.slice(1).reverse()); else continue; W.splice(i, 1); go = true; break; } }
  P = resample(P, 4); TR.path = P; TR.len = (P.length - 1) * 4; const C = ['#8d8064', '#23272b', '#7f868b', '#8c1d24', '#1f3350', '#4a6f8f', '#4c545a', '#8f959a'] /* never white: white cars are ours */; const KS = ['hatch', 'suv', 'estate', 'coupe', 'city', 'estate', 'suv', 'hatch']; TR.park = { sets: [], pool: [], ids: [] }; TR.sets = [...new Set(KS)].map(k => carSet({ name: 'car_' + k, a: C.filter((_, i) => KS[i] === k).map(c => [0, -50, 0, 0, 1, c]) }, TR.park)); openPark(TR.park); TR.c = C.map((_, i) => ({ set: TR.sets.find(s => s.e.name === 'car_' + KS[i]), k: KS.slice(0, i).filter(k => k === KS[i]).length, d: i % 2 ? 1 : -1, s: TR.len * ((i + .37 * (i % 3)) / C.length), v: 15.5 + (i * 7 % 5) })); TR.o = new THREE.Object3D(); TR.o.rotation.order = 'YXZ';
}
function onLane(c) { // where a traffic car is, from the distance along the road and its side
  const P = TR.path, k = Math.min(P.length - 2, Math.floor(c.s / 4)), t = c.s / 4 - k, a = P[k], b = P[k + 1], a2 = P[Math.max(0, k - 1)], b2 = P[Math.min(P.length - 1, k + 2)], L = Math.hypot(b2[0] - a2[0], b2[1] - a2[1]) || 1; c.ux = (b2[0] - a2[0]) / L * c.d; c.uz = (b2[1] - a2[1]) / L * c.d; c.x = a[0] + (b[0] - a[0]) * t - c.uz * c.side; c.z = a[1] + (b[1] - a[1]) * t + c.ux * c.side;
}
function traffic(dt) {
  if (!TR.sets) return; TR.c.forEach((c, i) => { let gap = 99; for (const q of TR.c) if (q !== c && q.d === c.d) { const g = ((q.s - c.s) * c.d + TR.len) % TR.len; gap = Math.min(gap, g); } const stop = d => Math.sqrt(12 * Math.max(0, d)); let v = Math.min(c.v, stop(gap - 8)), side = 1.75; const near = [], s0 = c.s, side0 = c.side, deep = () => near.reduce((m, o) => Math.max(m, carsDeep(c.x, c.z, Math.atan2(-c.uz, c.ux), halfCar(c), o.x, o.z, o.r, halfCar(o))), 0);
    if (c.x !== undefined && G.mode === 'play') for (const o of [G, ...FLEET.filter(f => f.g && f !== G.car), ...(SH.ph && !G.shuttle ? [SH] : [])]) { // you, and any car you left on the road
      const dx = o.x - c.x, dz = o.z - c.z, f = dx * c.ux + dz * c.uz, w = -dx * c.uz + dz * c.ux; if (f < -7 || f > 60 || Math.abs(w) > 8) continue;
      const e = o === G ? G.car : o, q = e ? Math.abs(Math.sin(e.r) * c.ux + Math.cos(e.r) * c.uz) : 0, p = Math.sqrt(Math.max(0, 1 - q * q)); /* q: how far the other car stands across the road */ if (e && Math.abs(f) < 7) near.push(e);
      if (o === G && G.car && Math.cos(G.car.r) * c.ux - Math.sin(G.car.r) * c.uz < 0 && w + c.side > -2) side = Math.min(2.7, Math.max(1.75, w + c.side + 2.3)); // you are coming the other way: move over
      if (f > 0 && Math.abs(w) < 1.15 + .9 * p + 2.1 * q) v = Math.min(v, stop(f - 5.9 - 2.1 * p - .9 * q)); }
    c.side = (c.side ?? 1.75) + Math.max(-1.2 * dt, Math.min(1.2 * dt, side - (c.side ?? 1.75))); c.now = (c.now ?? v) + Math.max(-10 * dt, Math.min(3 * dt, v - (c.now ?? v))); const was = deep(); c.s = ((c.s + c.d * c.now * dt) % TR.len + TR.len) % TR.len; onLane(c);
    if (near.length && deep() > was) { c.s = s0; c.side = side0; c.now = 0; onLane(c); } // it never drives into a car
    const { ux, uz } = c; TR.o.position.set(c.x, groundH(c.x, c.z) + .06, c.z); const up = (groundH(c.x + ux * 1.3, c.z + uz * 1.3) - groundH(c.x - ux * 1.3, c.z - uz * 1.3)) / 2.6, tip = (groundH(c.x + uz * .75, c.z - ux * .75) - groundH(c.x - uz * .75, c.z + ux * .75)) / 1.5; TR.o.rotation.set(Math.atan(tip), Math.atan2(-uz, ux), Math.atan(up)); TR.o.updateMatrix(); c.set.m[c.k].copy(TR.o.matrix); });
  carSwap(TR.park, cam.position); carFar(TR.park, cam.position, () => Infinity); fillCars(TR.park);
}
