/* Things to do: drive the company cars, talk to colleagues, play Duck Attack. */

/* ---------- driving ---------- */
const FLEET = []; let engine;
function buildFleet() { // every parked Odoo car can be taken; it leaves its instanced mesh the first time you get in
  for (const v of INST.values()) if (/^carOdoo/.test(v.name)) v.a.forEach((a, i) => FLEET.push({ x: a[0], y: a[1], z: a[2], r: a[3], v: 0, steer: 0, set: v, i }));
}
const carAxis = c => [Math.cos(c.r), -Math.sin(c.r)];
function carHits(x, z, r, y) { // how many points of the outline touch something
  const c = Math.cos(r), s = -Math.sin(r); let n = 0; const L = G.car ? KIND[G.car.set.name].coll[0] / 2.24 : 1;
  for (const a of [-1.95 * L, -.95 * L, 0, .95 * L, 1.95 * L]) for (const b of [-.66, .66]) { const px = x + c * a - s * b, pz = z + s * a + c * b, f = floorAt(px, pz, y + .1, .35), [rx, rz] = resolve(px, pz, y); if (f < y - .55 || Math.hypot(rx - px, rz - pz) > .015 || Math.hypot(px, pz) > 590) n++; }
  for (const t of TR.c || []) { const dx = t.x - x, dz = t.z - z, u = dx * c + dz * s, w = -dx * s + dz * c; if (Math.abs(u) < 4.4 && Math.abs(w) < 1.9) n += 24.4 - Math.abs(u); } // counts more the deeper you are, so you can back out but not push through
  for (const p of CREW) if (!(p.outdoor && !p.way && G.rain) && Math.abs(p.y - y) < 1.2) { const dx = p.x - x, dz = p.z - z, u = dx * c + dz * s, w = -dx * s + dz * c; if (Math.abs(u) < 2.8 && Math.abs(w) < 1.35) n += 20; }
  return n;
}
/* a walker about to step into a car that has been moved */
const carInWay = (x, z, y) => FLEET.some(c => { if (!c.g || Math.abs(c.y - y) > 1.2) return false; const [ax, az] = carAxis(c), dx = x - c.x, dz = z - c.z; return Math.abs(dx * ax + dz * az) < 2.6 && Math.abs(-dx * az + dz * ax) < 1.4; });
function freeCollider(c) { const k = COL.find(k => Math.abs(k.cx - c.x) < .02 && Math.abs(k.cz - c.z) < .02 && k.hw > 2); if (k) { k.cx = k.cz = 1e4; k.y0 = k.y1 = -99; } }
function enterCar(c) {
  if (!c.g) { // swap the instance for a car of its own
    c.g = ownCar(c);
    const b = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 2.7).rotateX(-Math.PI / 2), BLOB.m); b.position.y = .03; b.userData.noAO = 1; c.g.add(b); c.g.rotation.order = 'YXZ'; scene.add(c.g);
    c.set.cars.gone.add(c.i); sortCars(cam.position, true);
  }
  freeCollider(c); c.g.traverse(m => m.castShadow = false); c.v = 0; c.steer = 0; c.out = 0; c.pitch ??= 0; G.car = c; document.body.classList.add('driving'); G.yaw = c.r - HP; G.pitch = -.12; G.amp = 0; G.shadow = null; sfx('door', .5);
  if (AC && !engine) { const o = AC.createOscillator(), o2 = AC.createOscillator(), f = AC.createBiquadFilter(), g = AC.createGain(); o.type = 'sine'; o2.type = 'triangle'; f.type = 'lowpass'; f.frequency.value = 900; g.gain.value = 0; o.connect(f); o2.connect(f); f.connect(g).connect(master); o.start(); o2.start(); engine = { o, o2, g }; }
  toast('Company car', TOUCH ? 'Left thumb drives, right thumb looks round.' : 'W A S D to drive, Space for the horn, E to get out.');
}
function leaveCar(force) {
  const c = G.car; if (!c) return true; if (!force && Math.abs(c.v) > 1.5) return false; const [ax, az] = carAxis(c); let spot = null;
  collider(c.x, c.z, -c.r, 2.1, .9, c.y, c.y + 1.4); for (const [a, b] of [[.2, -1.35], [.2, 1.35], [-2.6, 0], [2.6, 0], [-1.5, -1.5], [-1.5, 1.5]]) { const x = c.x + ax * a - az * b, z = c.z + az * a + ax * b, [rx, rz] = resolve(x, z, c.y), f = floorAt(x, z, c.y + .2); if (Math.hypot(rx - x, rz - z) < .05 && Math.abs(f - c.y) < .5) { spot = [x, z, f]; break; } }
  if (!spot && !force) { freeCollider(c); toast('No room to get out here', 'Move the car a little.'); return false; }
  c.v = 0; if (spot) Object.assign(G, { x: spot[0], z: spot[1], y: spot[2] }); Object.assign(G, { vy: 0, sx: 0, sz: 0, eye: G.y, car: null, shadow: null }); document.body.classList.remove('driving'); c.g.traverse(m => { if (m.isMesh) m.castShadow = m.material !== BLOB.m && !m.material.transparent; }); if (engine) engine.g.gain.value = 0; sfx('door', .5); return true;
}
const TOP = 50; // m/s: 180 km/h
function drive(dt) { const n = Math.max(1, Math.ceil(Math.abs(G.car.v) * dt / .25)); for (let i = 0; i < n; i++) driveStep(dt / n); $('speed').innerHTML = '<b>' + Math.round(Math.abs(G.car.v) * 3.6) + '</b> km/h'; } // small steps, so a fast car cannot jump through a wall
function driveStep(dt) {
  const c = G.car, k = G.keys; let go = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0), st = (k.KeyA || k.ArrowLeft ? 1 : 0) - (k.KeyD || k.ArrowRight ? 1 : 0); if (G.joy) { go = -G.joy[1]; st = -G.joy[0]; }
  const brake = go * c.v < 0; c.v += go * (brake ? 20 : go > 0 ? 9.5 * (1 - (c.v / TOP) ** 2) + .4 : 5) * dt; if (!go) c.v -= Math.sign(c.v) * Math.min(Math.abs(c.v), 2.2 * dt); const R = Math.hypot(c.x, c.z), [hx, hz] = carAxis(c), edge = (c.x * hx + c.z * hz) * c.v > 0 ? Math.sqrt(26 * Math.max(.5, 584 - R)) : TOP; c.v = Math.max(-Math.min(9, edge), Math.min(TOP, edge, c.v)); /* slows before the end of the map */ c.steer += (st - c.steer) * Math.min(1, dt * 6);
  const K = KIND[c.set.name], wb = K.ax[0] - K.ax[1], grip = Math.atan((15 + Math.abs(c.v) * .35) * wb / Math.max(1, c.v * c.v)), ang = c.steer * Math.min(.58, grip); /* the faster you go, the less the wheels turn */ const r = c.r + c.v * Math.tan(ang) / wb * dt, [ax, az] = [Math.cos(r), -Math.sin(r)], x = c.x + ax * c.v * dt, z = c.z + az * c.v * dt;
  if (c.v) { const now = carHits(c.x, c.z, c.r, c.y), nx = carHits(x, z, r, c.y); c.out = (c.out || 0) + Math.abs(c.v) * dt; if (nx > now && !(now && nx < 9 && c.out < 3)) { if (Math.abs(c.v) > 2.5) sfx('step', .9); c.v *= -.15; if (Math.abs(c.v) < .25) c.v = 0; } else { c.x = x; c.z = z; c.r = r; } }
  const [fx, fz] = carAxis(c), F = floorAt(c.x + fx * 1.3, c.z + fz * 1.3, c.y + .2), B = floorAt(c.x - fx * 1.3, c.z - fz * 1.3, c.y + .2); if (F > -9 && B > -9) { c.y += ((F + B) / 2 - c.y) * Math.min(1, dt * (10 + Math.abs(c.v))); c.pitch += (Math.atan((F - B) / 2.6) - c.pitch) * Math.min(1, dt * 8); }
  c.g.position.set(c.x, c.y, c.z); c.g.rotation.set(0, c.r, c.pitch, 'YXZ'); c.roll = (c.roll || 0) - 6 * Math.tanh(c.v / 6) * dt / K.wr; /* shown slower at speed, or the spokes seem to run backwards */ for (const w of c.wheels) { w.sp.rotation.z = c.roll; if (w.front) w.w.rotation.y = ang; } Object.assign(G, { x: c.x, z: c.z, y: c.y, eye: c.y, vy: 0, ground: true, swim: false });
  if (Math.abs(c.v) > .6) { let e = c.r - HP - G.yaw; e = Math.atan2(Math.sin(e), Math.cos(e)); G.yaw += e * Math.min(1, dt * 2.2); }
  if (k.Space && !c.horn && AC && !G.mute) { tone(415, 412, .35, .12, 'sawtooth'); tone(523, 520, .35, .1, 'sawtooth'); } c.horn = !!k.Space;
  if (engine) { const s = Math.abs(c.v); engine.g.gain.value = G.mute ? 0 : .012 + s * .004; engine.o.frequency.value = 95 + s * 34; engine.o2.frequency.value = 190 + s * 51; }
}
function carCam() {
  const c = G.car, sx = Math.sin(G.yaw), sz = Math.cos(G.yaw), h = 2.35 - G.pitch * 2.5; let d = 1; for (; d < 6.4; d += .35) { const x = c.x + sx * d, z = c.z + sz * d, [rx, rz] = resolve(x, z, c.y + .9); if (d > 2.4 && Math.hypot(rx - x, rz - z) > .01) break; }
  c.d = (c.d || 5) + (d - .35 - (c.d || 5)) * .12; cam.position.set(c.x + sx * c.d, c.y + Math.max(.7, Math.min(5, h)), c.z + sz * c.d); cam.lookAt(c.x - sx * 1.2, c.y + 1.15, c.z - sz * 1.2);
}
function headlights() { const c = G.car; if (!c || G.tod === 'day' && !G.rain) return; const [ax, az] = carAxis(c); [4.2, 8].forEach((d, i) => { POOLL[i].position.set(c.x + ax * d, c.y + 1.1, c.z + az * d); POOLL[i].intensity = i ? 16 : 11; }); }

/* ---------- talking ---------- */
const LINES = ['The migration is 99% done. It was 99% done yesterday too.', 'It works on my machine. My machine is in Wing C.', 'I only came for the coffee. That was four hours ago.', 'Quick five-minute call, they said. Bring a snack.', 'Have you tried the barn loft? Best light on the farm.', 'I named the branch "final". This is final-3.', 'The duck on my desk found the bug. I just typed.', 'One more unit test and I am going to the pool.', 'If you see the Eye of Sauron free, book it. It is never free.', 'I parked by the porch. Which white car is mine, though?', 'Somebody keeps riding the terrace lift for fun.', 'This farm is from 1736. So is the ticket I am working on.', 'My stand-up is so short that we do it sitting down.', 'I am not stuck. I am thinking next to the keyboard.'];
let lineN = Math.random() * LINES.length | 0;
function talkTo(p) {
  if (p.act !== 'sit') { const a = Math.atan2(G.x - p.x, G.z - p.z); p.ry = a; p.g.rotation.y = a; if (p.way) p.pause = 4; } p.said = (p.said || 0) + 1;
  const left = DUCKS.findIndex((_, i) => !G.ducks.has(i)), where = p.chef ? 'Chef' : 'Colleague'; const hint = left >= 0 && (p.said + lineN) % 3 === 0;
  toast(where, p.chef ? ['Soup is ready. It is always soup.', 'Out of my kitchen, unless you brought tomatoes.', 'Lunch is next door. Take a plate.'][p.said % 3] : hint ? 'Looking for ducks? I heard about one: ' + DUCKS[left][3].charAt(0).toLowerCase() + DUCKS[left][3].slice(1) : LINES[lineN++ % LINES.length]); if (AC && !G.mute) for (let i = 0; i < 4; i++) { const f = (/Female/.test(p.kind) ? 210 : 125) * (1 + Math.random() * .25); tone(f, f * .9, .09, .05, 'triangle', i * .12); }
}
function extraUse() { // called when nothing more important is in reach
  if (G.y < 2 && G.y > -1) { const c = FLEET.map(c => [Math.hypot(c.x - G.x, c.z - G.z), c]).sort((a, b) => a[0] - b[0])[0]; if (c && c[0] < 2.6 && Math.abs(c[1].y - G.y) < 1) return ['Drive the car', () => enterCar(c[1])]; }
  if (G.room?.n === 'Game room') for (const v of INST.values()) if (v.name === 'arcade') for (const a of v.a) if (Math.hypot(a[0] - G.x, a[2] - G.z) < 1.35) return ['Play Duck Attack', openArcade];
  let b = null, bd = 1.7; for (const p of CREW) { if (!p.g.parent || Math.abs(p.y - G.y) > .6) continue; const dx = p.x - G.x, dz = p.z - G.z, d = Math.hypot(dx, dz); if (d < bd && (-dx * Math.sin(G.yaw) - dz * Math.cos(G.yaw)) / d > .6) { bd = d; b = p; } } return b && ['Say hello', () => talkTo(b)];
}

/* ---------- Duck Attack ---------- */
let AR;
function openArcade() {
  let best = 0; try { best = +localStorage.getItem('duckattack') || 0; } catch { } AR = { x: 160, shots: [], eggs: [], ducks: [], dir: 1, lvl: 0, score: 0, lives: 3, best, cool: 0, over: false, t: 0, last: performance.now(), safe: 1 }; wave(); setMode('arcade'); $('arcv').focus(); requestAnimationFrame(arcLoop);
}
function wave() { AR.lvl++; AR.eggs = []; AR.shots = []; AR.dir = 1; AR.ducks = []; for (let r = 0; r < 4; r++) for (let c = 0; c < 8; c++) AR.ducks.push({ x: 34 + c * 32, y: 50 + r * 28 + Math.min(4, AR.lvl) * 6, r }); }
function arcStep(dt) {
  const A = AR, k = G.keys; A.t += dt; if (A.over) return; A.safe -= dt; A.x = Math.max(16, Math.min(304, A.x + ((k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0)) * 190 * dt)); A.cool -= dt; if (k.Space && A.cool < 0) { A.shots.push({ x: A.x, y: 368 }); A.cool = .34; if (AC && !G.mute) tone(880, 300, .09, .05, 'square'); }
  const sp = (16 + A.lvl * 7) * (1 + (32 - A.ducks.length) * .06); let turn = false; for (const d of A.ducks) { d.x += A.dir * sp * dt; if (d.x > 306 || d.x < 14) turn = true; } if (turn) { A.dir *= -1; for (const d of A.ducks) { d.x = Math.max(14, Math.min(306, d.x)); d.y += 9; } }
  if (A.ducks.length && Math.random() < dt * (.7 + A.lvl * .25)) { const d = A.ducks[Math.random() * A.ducks.length | 0]; A.eggs.push({ x: d.x, y: d.y + 8 }); }
  for (const s of A.shots) { s.y -= 330 * dt; const i = A.ducks.findIndex(d => Math.abs(d.x - s.x) < 12 && Math.abs(d.y - s.y) < 11); if (i >= 0) { A.score += (4 - A.ducks[i].r) * 10; A.ducks.splice(i, 1); s.y = -99; if (AC && !G.mute) tone(620, 330, .1, .07, 'sawtooth'); } } A.shots = A.shots.filter(s => s.y > 0);
  for (const e of A.eggs) { e.y += (95 + A.lvl * 12) * dt; if (A.safe < 0 && Math.abs(e.x - A.x) < 13 && Math.abs(e.y - 378) < 9) { e.y = 999; A.lives--; A.safe = 1.4; if (AC && !G.mute) burst(300, 1, .3, .3); } } A.eggs = A.eggs.filter(e => e.y < 400);
  if (A.lives <= 0 || A.ducks.some(d => d.y > 356)) { A.over = true; A.wait = A.t; if (A.score > A.best) { A.best = A.score; try { localStorage.setItem('duckattack', A.best); } catch { } } } else if (!A.ducks.length) wave();
}
function arcDraw() {
  const g = $('arcv').getContext('2d'), A = AR; g.fillStyle = '#10121a'; g.fillRect(0, 0, 320, 400); g.font = '700 14px ui-monospace,Menlo,monospace'; g.fillStyle = '#fff'; g.textAlign = 'left'; g.fillText('SCORE ' + A.score, 10, 20); g.textAlign = 'right'; g.fillText('BEST ' + A.best, 310, 20); g.textAlign = 'left'; g.fillText('LIVES ' + Math.max(0, A.lives), 10, 38); g.textAlign = 'right'; g.fillText('WAVE ' + A.lvl, 310, 38);
  for (const d of A.ducks) { g.fillStyle = ['#ff7d9c', '#ffb43a', '#ffd93a', '#5fe3a1'][d.r]; const f = Math.sin(A.t * 7 + d.x * .1) * 2, m = A.dir; g.beginPath(); g.ellipse(d.x, d.y + 3, 10, 6.5, 0, 0, 7); g.arc(d.x + m * 6, d.y - 5, 5, 0, 7); g.fill(); g.fillStyle = '#ff7a1a'; g.fillRect(d.x + m * 10 - 2, d.y - 5, 5, 3); g.fillStyle = '#0008'; g.fillRect(d.x - 5, d.y + f, 7, 3); g.fillStyle = '#111'; g.fillRect(d.x + m * 7 - 1, d.y - 7, 2, 2); }
  g.fillStyle = '#fff'; for (const s of A.shots) g.fillRect(s.x - 1.5, s.y - 6, 3, 9); for (const e of A.eggs) { g.beginPath(); g.ellipse(e.x, e.y, 3.5, 5, 0, 0, 7); g.fill(); } if (A.safe < 0 || Math.sin(A.t * 30) > 0) { g.fillStyle = '#c58ab6'; g.fillRect(A.x - 13, 374, 26, 10); g.fillRect(A.x - 3, 366, 6, 9); } g.fillStyle = '#714b67'; g.fillRect(0, 390, 320, 2);
  if (A.over) { g.fillStyle = '#000b'; g.fillRect(0, 150, 320, 100); g.textAlign = 'center'; g.fillStyle = '#ffd93a'; g.font = '700 26px ui-monospace,Menlo,monospace'; g.fillText('THE DUCKS WIN', 160, 192); g.fillStyle = '#fff'; g.font = '14px ui-monospace,Menlo,monospace'; g.fillText('Space to play again', 160, 222); }
}
function arcLoop(now) { if (G.mode !== 'arcade') return; requestAnimationFrame(arcLoop); arcStep(Math.min(.05, (now - AR.last) / 1000)); AR.last = now; arcDraw(); }
function arcKey(e) { if (e.code === 'Escape' || e.code === 'KeyE') { setMode('play'); return; } if (/^(Space|Arrow)/.test(e.code)) e.preventDefault(); if (e.code === 'Space' && AR.over && AR.t - AR.wait >= 0) return openArcade(); G.keys[e.code] = true; }
