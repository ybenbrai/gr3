/* The colleagues on foot: more of them strolling around every office, panic when somebody shoots, blood and bodies that stay. Everybody with a name (a real person) cannot be hit. */
const WALKERS = [], LOOSE = [], BODIES = [], SITES = new Set(), BLOOD = { on: true, drops: [], n: 0, kills: 0, cry: 0 };
try { BLOOD.on = localStorage.getItem('gr3blood') !== '0'; } catch { }
const SITEN = [14, 9, 9, 9, 9], MAXBODIES = 24, siteOf = () => { const f = farmBy(G); return f < 3 ? f : Math.hypot(...[0, 1].map(i => placeSpot(3)[i] - [G.x, G.z][i])) < Math.hypot(...[0, 1].map(i => placeSpot(4)[i] - [G.x, G.z][i])) ? 3 : 4; };
const victim = p => !p.boss && !p.net && !p.name && !p.quiet && !p.swim; // people with a name are left alone

/* the pool, and a hand's breadth round it: nobody strolls or flees into the water. Whoever is in it already may walk out */
const atPool = (x, z) => Math.abs(x) < 40 && Math.abs(z) < 40 && (inPoly(POOLM, x, z) || inPoly(POOLM, x + .35, z) || inPoly(POOLM, x - .35, z) || inPoly(POOLM, x, z + .35) || inPoly(POOLM, x, z - .35));
/* one step on foot with the game's own collisions. False: something is in the way */
function footStep(p, dx, dz) {
  const y0 = p.y, r = asBody(p.x, p.y, p.z, () => { stepMove(dx, dz); return [G.x, G.z, floorAt(G.x, G.z, p.y + .1)]; }); if (r[2] < y0 - .55 || r[2] === -Infinity || carInWay(r[0], r[1], y0) || atPool(r[0], r[1]) && !atPool(p.x, p.z)) return false;
  const ok = Math.hypot(r[0] - p.x - dx, r[1] - p.z - dz) < Math.hypot(dx, dz) * .6; p.x = r[0]; p.z = r[1]; p.y += (r[2] - p.y) * .35; return ok;
}
function room(p, a, l) { let d = 0; const wet = atPool(p.x, p.z); for (; d < l; d += .45) { const x = p.x + Math.sin(a) * (d + .45), z = p.z + Math.cos(a) * (d + .45), q = resolve(x, z, p.y), f = floorAt(x, z, p.y + .3); if (Math.hypot(q[0] - x, q[1] - z) > .06 || Math.abs(f - p.y) > .4 + d * .1 || carInWay(x, z, p.y) || !wet && atPool(x, z)) break; } return d; } // how far it is clear in direction a

/* ---------- strolling ---------- */
const ARRIVE = []; // sites whose people are being placed: a little in each frame, or the game stands still for a moment when you arrive
function arriveStep(ms) { const end = performance.now() + ms; while (ARRIVE.length) { if (ARRIVE[0].next().done) ARRIVE.shift(); if (performance.now() >= end) return; } }
function* populate(site) {
  const [sx, sz, sy] = placeSpot(site), K = Object.keys(PEEPS).filter(k => k !== 'clips' && !SPECIAL.test(k)), n = TOUCH ? Math.ceil(SITEN[site] * .6) : SITEN[site];
  const at = [], gap = q => Math.min(1.5 * Math.hypot(q.x - sx, q.z - sz) - 12, ...at.map(o => Math.hypot(q.x - o.x, q.z - o.z) + 4 * Math.abs(q.y - o.y))); // how far from the others, and further still from the place where you arrive
  const walk = function* (i) { const q = { x: sx, y: sy, z: sz }, far = 10 + 26 * (i + 1) / n; for (let k = 0, a = Math.random() * 6.28; k < 18; k++) { const l = room(q, a, 9); for (let d = 0; d < l - .5; d += .4) footStep(q, Math.sin(a) * .4, Math.cos(a) * .4); if (Math.hypot(q.x - sx, q.z - sz) > far) break; a += 1 + Math.random() * 4; yield; } return q; };
  const spot = () => { const j = Math.random() * NAV.X.length | 0; return { x: NAV.X[j], y: NAV.Y[j], z: NAV.Z[j] }; }; // Farm 3: anywhere you can walk to
  for (let i = 0; i < n; i++) { let q = null, bs = -Infinity; const nav = !site && NAV.X.length > 4000; for (let k = 0; k < (nav ? 40 : 5); k++) { yield; const c = nav ? spot() : yield* walk(i); if (atPool(c.x, c.z) || nearRoad(c.x, c.z, 1) || carInWay(c.x, c.z, c.y) || nav && room(c, Math.random() * 6.28, 3) < 1.5) continue; const s = Math.min(16, gap(c)); if (s > bs) { bs = s; q = c; if (s >= 16) break; } } q ||= yield* walk(i); at.push(q); yield;
    const p = person(K[(i * 3 + site * 5) % K.length], 'walk', q.x, q.y, q.z, Math.random() * 6.28, true, { walker: 1, home: [q.x, q.z], site }); p.y = q.y; loosen(p); WALKERS.push(p); }
}
function loosen(p) { // from now on this person is moved here instead of in crew()
  if (p.loose) return; p.loose = 1; p.hp ??= 2; p.think = 0; p.sp = p.sp || 0; p.back ??= [p.x, p.y, p.z, p.ry]; const s = PEEPS[p.kind].sex; for (const a of ['idle', 'walk']) if (!p.acts[a]) { p.acts[a] = p.mx.clipAction(PEEPS.clips[s + '_' + a]); p.acts[a].play(); p.acts[a].setEffectiveWeight(0); }
  for (const a in p.acts) if (!/^(idle|walk|run)$/.test(a)) p.acts[a].setEffectiveWeight(0); p.g.visible = true; p.g.rotation.order = 'YXZ'; if (p.act === 'sit') { p.y += .03; [p.x, p.z] = resolve(p.x, p.z, p.y); p.g.children.at(-1).scale.setScalar(1); } LOOSE.push(p);
}
function settle(p) { // back to the desk, once nobody is looking
  [p.x, p.y, p.z, p.ry] = p.back; p.loose = 0; p.flee = 0; p.down = 0; p.hp = 2; LOOSE.splice(LOOSE.indexOf(p), 1); for (const a in p.acts) p.acts[a].setEffectiveWeight(a === p.act ? 1 : 0); p.w = [1, 0, 0]; p.g.position.set(p.x, p.y, p.z); p.g.rotation.set(0, p.ry, 0); if (p.act === 'sit') p.g.children.at(-1).scale.setScalar(0);
}
const unseen = p => { const dx = p.x - G.x, dz = p.z - G.z, d = Math.hypot(dx, dz); return d > 60 || d > 14 && !(-dx * Math.sin(G.yaw) - dz * Math.cos(G.yaw) > .3 * d); };

/* ---------- panic ---------- */
function panic(x, z, y, r = 48) { for (const p of CREW) { if (!victim(p) || p.down) continue; const d = Math.hypot(p.x - x, p.z - z); if (d > r || Math.abs(p.y - y) > 7) continue; loosen(p); if (!(p.flee > 0)) { p.wait = Math.random() * .35 + d * .008; p.turn = 0; } p.flee = 11 + Math.random() * 8; p.from = [x, z]; } }
const YELL = [], YELLS = ['AAAAAH!', 'HELP!', 'RUN!', 'NOOO!', 'He has a gun!'];
function yell(p) { // the scream, and the word over the head for who plays without sound
  const d = Math.hypot(p.x - cam.position.x, p.z - cam.position.z); if (!YELL.length) for (const t of YELLS) { const s = sign(t, '#fffdf8', '#b3261e'); s.visible = false; scene.add(s); YELL.push({ s, p: null, t: 0 }); }
  if (d < 26) { const f = YELL.filter(q => !q.p); if (f.length) { const q = f[Math.random() * f.length | 0]; q.p = p; q.t = 1.5; } } scream(PEEPS[p.kind].sex === 'f', 1 / (1 + (d / 7) ** 1.4));
}
function scream(her, v) {
  if (!AC || G.mute || v < .03) return; const t = AC.currentTime, len = .7 + Math.random() * .7, f = (her ? 620 : 370) * (.88 + Math.random() * .3), o = AC.createOscillator(), vib = AC.createOscillator(), vg = AC.createGain(), n = AC.createBufferSource(), ng = AC.createGain(), g = AC.createGain(), k = 1 + Math.random() * .25;
  o.type = 'sawtooth'; o.frequency.setValueAtTime(f * .72, t); o.frequency.linearRampToValueAtTime(f * k, t + .12); o.frequency.linearRampToValueAtTime(f * k * .96, t + len * .7); o.frequency.exponentialRampToValueAtTime(f * .6, t + len); vib.frequency.value = 6 + Math.random() * 3; vg.gain.value = f * .035; vib.connect(vg).connect(o.frequency); n.buffer = noise; n.loop = true; ng.gain.value = .12;
  g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.5 * v, t + .06); g.gain.setValueAtTime(.5 * v, t + len * .65); g.gain.exponentialRampToValueAtTime(.0001, t + len); for (const [q, w, a] of her ? [[950, 5, 1], [1500, 7, .7], [3100, 6, .4]] : [[780, 5, 1], [1250, 7, .7], [2600, 6, .35]]) { const b = AC.createBiquadFilter(), bg = AC.createGain(); b.type = 'bandpass'; b.frequency.value = q; b.Q.value = w; bg.gain.value = a; o.connect(b); n.connect(ng).connect(b); b.connect(bg).connect(g); } g.connect(master); for (const s of [o, vib, n]) { s.start(t); s.stop(t + len + .05); }
}

/* ---------- blood ---------- */
function bloodInit() {
  const tex = seed => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); let s = seed; const R = () => (s = s * 16807 % 2147483647) / 2147483647, blob = (x, y, r) => { g.beginPath(); for (let i = 0; i <= 26; i++) { const a = i / 26 * 6.283, q = r * (.86 + .14 * Math.sin(a * 3 + x) + .1 * Math.sin(a * 5 + y)); g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.fill(); }; g.fillStyle = '#fff'; blob(128, 128, 62); for (let i = 0; i < 9; i++) { const a = R() * 6.283, d = 40 + R() * 30; blob(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 14 + R() * 20); } for (let i = 0; i < 26; i++) { const a = R() * 6.283, d = 74 + R() * 44; blob(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 1.5 + R() * 5); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const N = BLOOD.max = 120, set = seed => { const m = new THREE.MeshStandardMaterial({ map: tex(seed), color: '#5e0508', roughness: .22, transparent: true, opacity: .93, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -7, polygonOffsetUnits: -14 }), im = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-HP), m, N); im.count = 0; im.frustumCulled = false; im.renderOrder = 1; im.receiveShadow = true; im.userData.noAO = 1; scene.add(im); return im; };
  BLOOD.pools = [set(7), set(91)].map(im => ({ im, l: [], i: 0 })); const d = BLOOD.dm = new THREE.InstancedMesh(new THREE.SphereGeometry(.016, 6, 5), new THREE.MeshStandardMaterial({ color: '#7a070b', roughness: .3 }), 150); d.count = 0; d.frustumCulled = false; d.userData.noAO = 1; scene.add(d);
}
const _bn = new THREE.Vector3(), _bo = new THREE.Object3D(), UPV = new THREE.Vector3(0, 1, 0);
function stain(x, z, y, size, grow = 0) { // a stain on the floor, lying along the slope; grow: seconds until it is full size
  const f = floorAt(x, z, y + .3); if (f < -9 || !BLOOD.on) return; const e = .3, h = (a, b) => { const v = floorAt(a, b, f + .2); return Math.abs(v - f) > .2 ? f : v; }, n = _bn.set(h(x - e, z) - h(x + e, z), 2 * e, h(x, z - e) - h(x, z + e)).normalize(), P0 = BLOOD.pools[BLOOD.n++ % 2], road = nearRoad(x, z, 0) ? .06 : 0;
  P0.l[P0.i++ % BLOOD.max] = { q: new THREE.Quaternion().setFromUnitVectors(UPV, n).multiply(new THREE.Quaternion().setFromAxisAngle(UPV, Math.random() * 6.28)), x, y: f + .012 + road + (BLOOD.n % 9) * .0007, z, size, grow, t: 0 }; P0.new = 1;
}
function splash(x, y, z, dx, dz, n = 16) { // drops fly on in the direction of the bullet
  if (!BLOOD.on) return; for (let i = 0; i < n && BLOOD.drops.length < 150; i++) { const s = .6 + Math.random() * 2.6; BLOOD.drops.push({ x, y, z, vx: dx * s + (Math.random() - .5) * 1.8, vy: .4 + Math.random() * 1.9, vz: dz * s + (Math.random() - .5) * 1.8, k: .6 + Math.random() * 1.3, t: 0, f: i % 3 === 0 }); }
  for (let i = 0; i < 3; i++) { puff(x, y, z, dx * 1.2 + (Math.random() - .5), dz * 1.2 + (Math.random() - .5), .22, .45, true); PUFFS.find(p => p.a === 0 && p.s.position.x === x && !p.red)?.s.material.color.set('#8c0a10'); }
}
function bloodStep(dt) {
  const D = BLOOD.drops; for (const q of D) { q.t += dt; q.vy -= 9.8 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; if (q.vy < 0) { const f = floorAt(q.x, q.z, q.y + .15); if (q.y < f || q.t > 2) { q.t = 9; if (q.f && f > -9) stain(q.x, q.z, f, .09 + Math.random() * .2); } } }
  if (D.length || BLOOD.dm.count) { BLOOD.drops = D.filter(q => q.t < 3); BLOOD.drops.forEach((q, i) => { _bo.position.set(q.x, q.y, q.z); _bo.rotation.set(0, 0, 0); _bo.scale.setScalar(q.k); _bo.updateMatrix(); BLOOD.dm.setMatrixAt(i, _bo.matrix); }); BLOOD.dm.count = BLOOD.drops.length; BLOOD.dm.instanceMatrix.needsUpdate = true; }
  for (const S of BLOOD.pools) { let ch = S.new; for (const q of S.l) if (q.t < q.grow) { q.t += dt; ch = 1; } S.im.visible = BLOOD.on; if (!ch) continue; S.new = 0; S.l.forEach((q, i) => { const k = q.grow ? .15 + .85 * (1 - (1 - Math.min(1, q.t / q.grow)) ** 2) : 1; _bo.position.set(q.x, q.y, q.z); _bo.quaternion.copy(q.q); _bo.scale.set(q.size * k, 1, q.size * k); _bo.updateMatrix(); S.im.setMatrixAt(i, _bo.matrix); }); S.im.count = S.l.length; S.im.instanceMatrix.needsUpdate = true; }
}

/* ---------- being shot ---------- */
function colleagueHit(o, d, max) { // the nearest colleague on the line of fire
  let best = null, bs = max; const h = Math.hypot(d[0], d[2]) || 1e-6; for (const p of CREW) { if (!victim(p) || p.down || !p.g.parent) continue; const s = ((p.x - o[0]) * d[0] + (p.z - o[2]) * d[2]) / (h * h); if (s < 0 || s > bs + .3) continue; const off = Math.hypot(o[0] + d[0] * s - p.x, o[2] + d[2] * s - p.z), y = o[1] + d[1] * s - p.y, R = TOUCH ? .42 : .3, H = p.act === 'sit' && !p.loose ? 1.38 : 1.82; if (off > R || y < 0 || y > H) continue; const e = Math.max(0, s - .16 / h); if (e < bs) { bs = e; best = p; best.high = y > H - .3; } } return [best, bs];
}
function wound(p, at, d) {
  const h = Math.hypot(d[0], d[2]) || 1, dx = d[0] / h, dz = d[2] / h; loosen(p); p.hp -= p.high ? 2 : 1; splash(at[0], at[1], at[2], dx, dz, p.high ? 26 : 16); stain(p.x + dx * .5, p.z + dz * .5, p.y, .35 + Math.random() * .3); if (p.hp > 0) { p.flee = 14; p.from = [G.x, G.z]; p.wait = 0; p.turn = 0; p.bleed = .3; yell(p); return; }
  // down: on the back, in a direction where there is room
  p.down = .001; p.flee = 0; BLOOD.kills++; let best = Math.atan2(-dx, -dz), far = -1; for (let k = 0; k < 12; k++) { const a = Math.atan2(-dx, -dz) + (k + 1 >> 1) * (k % 2 ? 1 : -1) * Math.PI / 6, r = room(p, a + Math.PI, 2); if (r > far + .3) { far = r; best = a; } } p.ry = best; p.limp = [Math.random(), Math.random(), Math.random() - .5]; BODIES.push(p); if (Math.random() < .5) yell(p);
  stain(p.x - Math.sin(best) * 1.15, p.z - Math.cos(best) * 1.15, p.y, 1.5 + Math.random() * .7, 9);
}
function lieDown(p, dt) { // falls over, then never moves again
  if (p.down > 1) return; const was = p.down; p.down += dt; const k = Math.min(1, p.down / .55), e = k * k; p.g.rotation.set(-1.52 * e, p.ry, p.limp[2] * .25 * e); p.g.position.set(p.x, p.y + .13 * e, p.z); if (was < .02) p.g.children.at(-1).visible = false; if (p.down <= 1) return;
  p.g.updateMatrixWorld(true); const B = bones(p), F = V3(-Math.sin(p.ry), 0, -Math.cos(p.ry)), R = V3(-F.z, 0, F.x); for (const [s, q, w] of [['R', -1, p.limp[0]], ['L', 1, p.limp[1]]]) { const S = B[s + '_UpperArm'].getWorldPosition(new THREE.Vector3()); reach(p, s, S.addScaledVector(R, q * (.32 + .16 * w)).addScaledVector(F, .42 - .85 * w).setY(floorAt(p.x + F.x, p.z + F.z, p.y + .3) + .07)); } p.g.updateMatrixWorld(true); sfx('step', .5);
}
function buryOne() { // too many bodies for the graphics card: the oldest goes, but only while nobody sees it
  const i = BODIES.findIndex(unseen); if (i < 0) return; const p = BODIES.splice(i, 1)[0]; p.g.children.at(-1).visible = true; if (p.walker) { p.down = 0; p.hp = 2; p.flee = 0; p.g.rotation.set(0, p.ry, 0); [p.x, p.z] = p.home; p.y = p.back[1]; } else settle(p);
}

/* ---------- every frame ---------- */
function peopleStep(dt) {
  if (G.mode === 'title' || !G.started || !BLOOD.pools) return; const site = siteOf(); if (!SITES.has(site) && !G.car && !G.shuttle) { SITES.add(site); ARRIVE.push(populate(site)); } arriveStep(1); bloodStep(dt); if (BODIES.length > MAXBODIES) buryOne(); BLOOD.cry -= dt; const freeze = inGame('boss'), car = inCar();
  for (const q of YELL) { if (!q.p) continue; q.t -= dt; if (q.t <= 0 || q.p.down || !q.p.g.parent) { q.p = null; q.s.visible = false; continue; } q.s.visible = true; q.s.position.set(q.p.x, q.p.y + 2.05 + (1.5 - q.t) * .15, q.p.z); tagSize(q.s, q.p, 1.35); }
  for (const p of [...LOOSE]) {
    const dx = p.x - cam.position.x, dz = p.z - cam.position.z, d = Math.hypot(dx, dz); if (d > 90 && !(p.flee > 0) && !p.down) { if (p.g.parent) scene.remove(p.g); if (!p.walker) settle(p); continue; }
    p.fade = Math.max(.05, Math.min(1, ((p.down ? 60 : 90) - d) / 9)); // crew() does not do this for them
    if (p.down) { const vis = d < 60 && (d < 4 || -dx * Math.sin(G.yaw) - dz * Math.cos(G.yaw) > .25 * d || !!car || !!G.dead); if (vis !== !!p.g.parent) vis ? scene.add(p.g) : scene.remove(p.g); lieDown(p, dt); continue; }
    let v = 0, sp = 0; if (car && Math.abs(car.v) > 3 && Math.hypot(car.x - p.x, car.z - p.z) < 9 && !(p.flee > 1.5)) { p.flee = 1.5; p.from = [car.x, car.z]; p.turn = 0; p.wait = 0; }
    if (p.flee > 0) {
      p.flee -= dt; if (p.wait > 0) { p.wait -= dt; if (p.wait <= 0 && p.flee > 3 && BLOOD.cry <= 0) { BLOOD.cry = .13; yell(p); } } else { sp = 3.7 + (p.home ? p.home[0] % 1 : .4) * .9; if (p.hp < 2) sp *= .72; p.turn -= dt; if (p.turn <= 0 || p.stuck > .25) { // a new way: away from the shots, where there is room
        const away = Math.atan2(p.x - p.from[0], p.z - p.from[1]); let best = p.dir ?? away, bs = -9; for (let k = 0; k < 10; k++) { const a = away + (k / 10) * 6.283 + (Math.random() - .5) * .5, s = room(p, a, 5.5) / 5.5 + .55 * Math.cos(a - away) + Math.random() * .45 - (p.stuck > .25 && Math.cos(a - (p.dir ?? 9)) > .7 ? .8 : 0); if (s > bs) { bs = s; best = a; } } p.dir = best; p.turn = .9 + Math.random() * 1.3; p.stuck = 0; if (p.flee > 3 && Math.random() < .3 && BLOOD.cry <= 0) { BLOOD.cry = .3; yell(p); } } v = 1; }
      if (p.bleed !== undefined && (p.bleed -= dt) < 0) { p.bleed = .5 + Math.random() * .5; stain(p.x, p.z, p.y, .08 + Math.random() * .12); }
    } else if (p.walker && !freeze) { // a stroll: a few steps somewhere, a pause, and on
      p.think -= dt; if (p.go > 0) { p.go -= dt; sp = 1.25; v = 1; if (p.stuck > .3 || Math.hypot(p.x - G.x, p.z - G.z) < .9 && !car) { p.go = 0; p.think = .8 + Math.random() * 2; } } else if (p.think <= 0) { p.think = 1 + Math.random() * 4; const back = Math.atan2(p.home[0] - p.x, p.home[1] - p.z), far = Math.hypot(p.home[0] - p.x, p.home[1] - p.z); let best = null, bs = 1.6; for (let k = 0; k < 5; k++) { const a = far > 13 ? back + (Math.random() - .5) * 1.4 : Math.random() * 6.283, l = room(p, a, 9), e = Math.max(0, l - .8); if (l > bs && !nearRoad(p.x + Math.sin(a) * e, p.z + Math.cos(a) * e, 1)) { bs = l; best = a; } } if (best !== null) { p.dir = best; p.go = (bs - .8) / 1.25; p.stuck = 0; } }
    } else if (!p.walker && p.calm === undefined) p.calm = 12;
    if (p.flee > 0) p.calm = 12; else if (!p.walker && (p.calm -= dt) < 0 && unseen(p) && Math.hypot(p.back[0] - G.x, p.back[2] - G.z) > 9) { settle(p); continue; }
    p.now = (p.now || 0) + (sp * v - (p.now || 0)) * Math.min(1, dt * 7); if (p.dir !== undefined && p.now > .05) { p.ry += angle(p.dir - p.ry) * Math.min(1, dt * (p.flee > 0 ? 9 : 5)); p.acc2 = (p.acc2 || 0) + dt; if (d < 16 || G.frame % 3 === LOOSE.indexOf(p) % 3) { const s = p.now * Math.min(.12, p.acc2); p.stuck = footStep(p, Math.sin(p.ry) * s, Math.cos(p.ry) * s) ? 0 : (p.stuck || 0) + p.acc2; p.acc2 = 0; } }
    p.hide = d > (p.flee > 0 ? 55 : 42) || G.rain && p.walker && !(p.flee > 0) && d > 25; puppet(p, dt, p.x, p.y, p.z, p.ry, p.now);
  }
}

/* ---------- Wajih: a cigarette in one hand, a coffee in the other, and no patience for people who stare ---------- */
const WJ = { p: null, stare: 0, t: 0, said: 0 }, STARE = 4, HITAT = 2.05, held = () => !!FB.beat || !!WJ.t; // held: somebody is beating you, so you cannot move
function coffeeCup() { const g = new THREE.Group(), add = (geo, m, y) => { const q = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ emissive: m.color, emissiveIntensity: .38, ...m })); q.position.y = y; q.castShadow = true; g.add(q); }; add(new THREE.CylinderGeometry(.04, .029, .1, 20, 1, true), { color: '#f3efe6', roughness: .7, side: 2 }, 0); add(new THREE.CylinderGeometry(.0385, .034, .045, 20, 1, true), { color: '#714b67', roughness: .85 }, .004); add(new THREE.CylinderGeometry(.0292, .0292, .003, 20), { color: '#f3efe6', roughness: .7 }, -.049); add(new THREE.TorusGeometry(.04, .0022, 6, 24).rotateX(HP), { color: '#fbf8f0', roughness: .6 }, .05); add(new THREE.CylinderGeometry(.0365, .0365, .002, 20), { color: '#2d160a', roughness: .15 }, .036); return g; }
function wajihInit() { const p = WJ.p = FOLK.find(p => p.kind === 'Wajih'); p.cup = coffeeCup(); scene.add(p.cup); WJ.home = [p.x, p.y, p.z, p.ry]; for (const a of ['walk']) { p.acts[a] = p.mx.clipAction(PEEPS.clips.m_walk); p.acts[a].play(); p.acts[a].setEffectiveWeight(0); } }
function holdCup(p, dt) { // left hand: in front of the chest, and a sip between two drags
  const t = (p.time + p.cyc) % 10, w = Math.max(0, Math.min(1, (t - 5.6) / .9)) * Math.max(0, Math.min(1, (8.6 - t) / .9)), e = WJ.t ? 0 : w * w * (3 - 2 * w), B = bones(p), F = V3(Math.sin(p.ry), 0, Math.cos(p.ry)), Lf = V3(Math.cos(p.ry), 0, -Math.sin(p.ry)); p.g.updateMatrixWorld(true); const H = B.Head.getWorldPosition(new THREE.Vector3());
  const rest = H.clone().addScaledVector(F, .3).addScaledVector(Lf, .19).add(V3(0, -.4, 0)), sip = H.clone().addScaledVector(F, .2).addScaledVector(Lf, .08).add(V3(0, -.15, 0)); reach(p, 'L', rest.lerp(sip, e)); const a = B.L_Finger1.getWorldPosition(new THREE.Vector3()), b = B.L_Finger0.getWorldPosition(new THREE.Vector3()); p.cup.position.copy(a.lerp(b, .5)).addScaledVector(F, .025).addScaledVector(Lf, -.03).add(V3(0, .02, 0)); p.cup.quaternion.setFromAxisAngle(Lf, -.75 * e); if (!e && (p.steam = (p.steam || 0) - dt) < 0) { p.steam = .5; puff(p.cup.position.x, p.cup.position.y + .07, p.cup.position.z, 0, 0, .05, 1.2); }
}
function wajihSays() { // Darija has its own voice on some computers; otherwise a French one comes closest
  const V = window.speechSynthesis?.getVoices().filter(v => v.localService) || [], has = l => V.some(v => v.lang.toLowerCase().startsWith(l)); has('ar') ? speak('آش بيك آ زابي', 1, 'ar') : speak('Ach biike a zabi !', 1, has('fr') ? 'fr' : 'en');
}
function wajih(dt) {
  const p = WJ.p; if (!p) return; const dx = p.x - G.x, dz = p.z - G.z, d = Math.hypot(dx, dz), free = G.mode === 'play' && !G.dead && !FB.beat && !inCar() && !G.shuttle && !inGame() && Math.abs(p.y - G.y) < 1;
  if (WJ.t) { if (G.mode === 'over' || G.dead || inGame() || d > 4 || inCar()) { wajihHome(); return; } if (G.mode === 'play') wajihHits(dt, d); return; }
  if (G.mode !== 'play') return; if (p.said !== WJ.said) { WJ.said = p.said; WJ.stare = -2.5; } // talking to him buys you some time
  const looking = free && d < 2.4 && d > .01 && (-dx * Math.sin(G.yaw) - dz * Math.cos(G.yaw)) / d > .93 && Math.abs(G.pitch) < .6; WJ.stare = looking ? WJ.stare + dt : Math.max(Math.min(0, WJ.stare), WJ.stare - dt * 1.5);
  const a = free && d < 3 && WJ.stare > 1.3 ? Math.atan2(-dx, -dz) : WJ.home[3]; p.ry += angle(a - p.ry) * Math.min(1, dt * 4); p.g.rotation.y = p.ry; // first he looks back
  if (WJ.stare > STARE) { WJ.t = .001; WJ.stare = 0; WJ.hit = 0; G.keys = {}; G.joy = null; G.sx = G.sz = 0; useFn = null; $('use').classList.remove('on'); GUN.trigger = false; toast('Wajih', 'Ach biike a zabi?!'); wajihSays(); }
}
function wajihHits(dt, d) {
  const p = WJ.p, t = WJ.t += dt, a = Math.atan2(G.x - p.x, G.z - p.z); p.ry += angle(a - p.ry) * Math.min(1, dt * 9); G.yaw += angle(Math.atan2(G.x - p.x, G.z - p.z) - G.yaw) * Math.min(1, dt * 7); G.pitch += (.02 - G.pitch) * Math.min(1, dt * 7); G.hit = Math.max(0, (G.hit || 0) - dt * 4);
  let v = 0; if (t > .7 && d > .82) { v = 1.5; const s = Math.min(d - .8, v * dt); p.x += (G.x - p.x) / d * s; p.z += (G.z - p.z) / d * s; } p.v2 = (p.v2 || 0) + (v - (p.v2 || 0)) * Math.min(1, dt * 8); puppet(p, dt, p.x, p.y, p.z, p.ry, p.v2);
  if (t > HITAT && !WJ.hit) { WJ.hit = 1; G.hit = 1; sfx('step', 1); if (AC && !G.mute) { tone(170, 40, .22, .5, 'sine'); burst(900, .8, .08, .4); } pows(); const s = POW[0], f = [-Math.sin(G.yaw), -Math.cos(G.yaw)]; s.visible = true; s.position.set(G.x + f[0] * .6 + f[1] * .16, G.y + 1.78, G.z + f[1] * .6 - f[0] * .16); s.scale.set(.09 * s.userData.ar, .09, 1); const e = $('ouch'); e.style.setProperty('--a', '0rad'); e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); }
  if (t > HITAT + .28) { POW.forEach(q => q.visible = false); $('toast').classList.remove('on'); G.hit = 0; WJ.t = 0; WJ.down = 1; Object.assign(G, { dead: .001, shotBy: { name: 'Wajih', ko: 1, x: p.x, z: p.z }, keys: {}, joy: null, fall: G.yaw }); draw(false); if (NET.id) NET.ws?.readyState === 1 && NET.ws.send(JSON.stringify({ t: 'k', by: NET.id })); setTimeout(() => sfx('step', 1), 450); }
}
function wajihHand() { // the right fist, over whatever the smoking hand was doing
  const p = WJ.p, F = V3(Math.sin(p.ry), 0, Math.cos(p.ry)), R = V3(-F.z, 0, F.x), t = WJ.t, up = Math.min(1, Math.max(0, (t - 1) / .4)); p.g.updateMatrixWorld(true); const N = bones(p).Neck.getWorldPosition(new THREE.Vector3()), k0 = t < HITAT ? Math.max(0, 1 - (HITAT - t) / .16) : Math.max(0, 1 - (t - HITAT) / .3), k = k0 * k0 * (3 - 2 * k0), back = N.clone().addScaledVector(F, .1).addScaledVector(R, .32).add(V3(0, -.06, 0)); reach(p, 'R', back.lerp(N.clone().addScaledVector(F, .56).addScaledVector(R, .03).add(V3(0, .07, 0)), k), up);
}
function wajihHome() { const p = WJ.p; WJ.t = 0; WJ.down = 0; WJ.stare = -4; G.hit = 0; POW.forEach(q => q.visible = false); [p.x, p.y, p.z, p.ry] = WJ.home; p.g.position.set(p.x, p.y, p.z); p.g.rotation.y = p.ry; for (const a in p.acts) p.acts[a].setEffectiveWeight(a === 'idle' ? 1 : 0); p.w = [1, 0, 0]; p.v2 = 0; }
function koCam() { const h = G.hit || 0; cam.rotation.set(G.pitch + .2 * h, G.yaw + .22 * h, .3 * h, 'YXZ'); cam.position.y -= .06 * h; }
function peopleInit() { bloodInit(); wajihInit(); const b = $('blood'), show = () => b.setAttribute('aria-pressed', BLOOD.on); show(); b.onclick = () => { BLOOD.on = !BLOOD.on; show(); try { localStorage.setItem('gr3blood', BLOOD.on ? '1' : '0'); } catch { } }; }
