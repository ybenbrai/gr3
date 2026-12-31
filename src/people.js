/* The colleagues on foot: people strolling around every office, and Wajih with his coffee. */
const WALKERS = [], SITES = new Set();
const SITEN = [14, 9, 9, 9, 9], siteOf = () => { const f = farmBy(G); return f < 3 ? f : Math.hypot(...[0, 1].map(i => placeSpot(3)[i] - [G.x, G.z][i])) < Math.hypot(...[0, 1].map(i => placeSpot(4)[i] - [G.x, G.z][i])) ? 3 : 4; };

/* the pool, and a hand's breadth round it: nobody strolls into the water. Whoever is in it already may walk out */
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
  p.loose = 1; p.think = 0; p.sp = p.sp || 0; const s = PEEPS[p.kind].sex; for (const a of ['idle', 'walk']) if (!p.acts[a]) { p.acts[a] = p.mx.clipAction(PEEPS.clips[s + '_' + a]); p.acts[a].play(); p.acts[a].setEffectiveWeight(0); }
  for (const a in p.acts) if (!/^(idle|walk|run)$/.test(a)) p.acts[a].setEffectiveWeight(0); p.g.visible = true;
}

/* ---------- every frame ---------- */
function peopleStep(dt) {
  if (G.mode === 'title' || !G.started) return; const site = siteOf(); if (!SITES.has(site) && !G.car && !G.shuttle) { SITES.add(site); ARRIVE.push(populate(site)); } arriveStep(1); const freeze = inGame('boss'), car = inCar();
  for (const [i, p] of WALKERS.entries()) {
    const d = Math.hypot(p.x - cam.position.x, p.z - cam.position.z); if (d > 90) { if (p.g.parent) scene.remove(p.g); continue; }
    p.fade = Math.max(.05, Math.min(1, (90 - d) / 9)); // crew() does not do this for them
    let sp = 0; if (car && Math.abs(car.v) > 3 && Math.hypot(car.x - p.x, car.z - p.z) < 9) { if (!(p.aside > 0)) p.turn = 0; p.aside = 1.5; }
    if (p.aside > 0) { // a car is coming: step out of its way, to where there is room
      p.aside -= dt; p.turn -= dt; sp = 2.2; p.go = 0; if (car && (p.turn <= 0 || p.stuck > .25)) { const away = Math.atan2(p.x - car.x, p.z - car.z); let bs = -9; const old = p.stuck > .25 ? p.dir : undefined; for (let k = 0; k < 10; k++) { const a = away + k / 10 * 6.283, s = room(p, a, 5.5) / 5.5 + .55 * Math.cos(a - away) - (old !== undefined && Math.cos(a - old) > .7 ? .8 : 0); if (s > bs) { bs = s; p.dir = a; } } p.turn = 1; p.stuck = 0; }
    } else if (!freeze) { // a stroll: a few steps somewhere, a pause, and on
      p.think -= dt; if (p.go > 0) { p.go -= dt; sp = 1.25; if (p.stuck > .3 || Math.hypot(p.x - G.x, p.z - G.z) < .9 && !car) { p.go = 0; p.think = .8 + Math.random() * 2; } } else if (p.think <= 0) { p.think = 1 + Math.random() * 4; const back = Math.atan2(p.home[0] - p.x, p.home[1] - p.z), far = Math.hypot(p.home[0] - p.x, p.home[1] - p.z); let best = null, bs = 1.6; for (let k = 0; k < 5; k++) { const a = far > 13 ? back + (Math.random() - .5) * 1.4 : Math.random() * 6.283, l = room(p, a, 9), e = Math.max(0, l - .8); if (l > bs && !nearRoad(p.x + Math.sin(a) * e, p.z + Math.cos(a) * e, 1)) { bs = l; best = a; } } if (best !== null) { p.dir = best; p.go = (bs - .8) / 1.25; p.stuck = 0; } }
    }
    p.now = (p.now || 0) + (sp - (p.now || 0)) * Math.min(1, dt * 7); if (p.dir !== undefined && p.now > .05) { p.ry += angle(p.dir - p.ry) * Math.min(1, dt * 5); p.acc2 = (p.acc2 || 0) + dt; if (d < 16 || G.frame % 3 === i % 3) { const s = p.now * Math.min(.12, p.acc2); p.stuck = footStep(p, Math.sin(p.ry) * s, Math.cos(p.ry) * s) ? 0 : (p.stuck || 0) + p.acc2; p.acc2 = 0; } }
    p.hide = d > 42 || G.rain && d > 25; puppet(p, dt, p.x, p.y, p.z, p.ry, p.now);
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
  if (WJ.stare > STARE) { WJ.t = .001; WJ.stare = 0; WJ.hit = 0; G.keys = {}; G.joy = null; G.sx = G.sz = 0; useFn = null; $('use').classList.remove('on'); toast('Wajih', 'Ach biike a zabi?!'); wajihSays(); }
}
function wajihHits(dt, d) {
  const p = WJ.p, t = WJ.t += dt, a = Math.atan2(G.x - p.x, G.z - p.z); p.ry += angle(a - p.ry) * Math.min(1, dt * 9); G.yaw += angle(Math.atan2(G.x - p.x, G.z - p.z) - G.yaw) * Math.min(1, dt * 7); G.pitch += (.02 - G.pitch) * Math.min(1, dt * 7); G.hit = Math.max(0, (G.hit || 0) - dt * 4);
  let v = 0; if (t > .7 && d > .82) { v = 1.5; const s = Math.min(d - .8, v * dt); p.x += (G.x - p.x) / d * s; p.z += (G.z - p.z) / d * s; } p.v2 = (p.v2 || 0) + (v - (p.v2 || 0)) * Math.min(1, dt * 8); puppet(p, dt, p.x, p.y, p.z, p.ry, p.v2);
  if (t > HITAT && !WJ.hit) { WJ.hit = 1; G.hit = 1; sfx('step', 1); if (AC && !G.mute) { tone(170, 40, .22, .5, 'sine'); burst(900, .8, .08, .4); } pows(); const s = POW[0], f = [-Math.sin(G.yaw), -Math.cos(G.yaw)]; s.visible = true; s.position.set(G.x + f[0] * .6 + f[1] * .16, G.y + 1.78, G.z + f[1] * .6 - f[0] * .16); s.scale.set(.09 * s.userData.ar, .09, 1); const e = $('ouch'); e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); }
  if (t > HITAT + .28) { POW.forEach(q => q.visible = false); $('toast').classList.remove('on'); G.hit = 0; WJ.t = 0; WJ.down = 1; Object.assign(G, { dead: .001, koBy: { x: p.x, z: p.z }, keys: {}, joy: null, fall: G.yaw }); if (NET.id) NET.ws?.readyState === 1 && NET.ws.send(JSON.stringify({ t: 'k', by: NET.id })); setTimeout(() => sfx('step', 1), 450); }
}
function wajihHand() { // the right fist, over whatever the smoking hand was doing
  const p = WJ.p, F = V3(Math.sin(p.ry), 0, Math.cos(p.ry)), R = V3(-F.z, 0, F.x), t = WJ.t, up = Math.min(1, Math.max(0, (t - 1) / .4)); p.g.updateMatrixWorld(true); const N = bones(p).Neck.getWorldPosition(new THREE.Vector3()), k0 = t < HITAT ? Math.max(0, 1 - (HITAT - t) / .16) : Math.max(0, 1 - (t - HITAT) / .3), k = k0 * k0 * (3 - 2 * k0), back = N.clone().addScaledVector(F, .1).addScaledVector(R, .32).add(V3(0, -.06, 0)); reach(p, 'R', back.lerp(N.clone().addScaledVector(F, .56).addScaledVector(R, .03).add(V3(0, .07, 0)), k), up);
}
function wajihHome() { const p = WJ.p; WJ.t = 0; WJ.down = 0; WJ.stare = -4; G.hit = 0; POW.forEach(q => q.visible = false); [p.x, p.y, p.z, p.ry] = WJ.home; p.g.position.set(p.x, p.y, p.z); p.g.rotation.y = p.ry; for (const a in p.acts) p.acts[a].setEffectiveWeight(a === 'idle' ? 1 : 0); p.w = [1, 0, 0]; p.v2 = 0; }
function koCam() { const h = G.hit || 0; cam.rotation.set(G.pitch + .2 * h, G.yaw + .22 * h, .3 * h, 'YXZ'); cam.position.y -= .06 * h; }
function koGot(m) { const o = NET.others.get(m.id); if (!o || m.by !== m.id) return; o.koAt = performance.now(); say('', o.name + ' got knocked out by Wajih.'); } // somebody else stared at him
