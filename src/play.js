/* Things to do: drive the company cars, talk to colleagues, play Duck Attack. */

/* ---------- driving ---------- */
const FLEET = []; let engine;
function buildFleet() { // every parked Odoo car can be taken; it leaves its instanced mesh the first time you get in
  for (const v of INST.values()) if (/^car(Odoo|Rust|Wreck)/.test(v.name)) v.a.forEach((a, i) => FLEET.push({ x: a[0], y: a[1], z: a[2], r: a[3], v: 0, steer: 0, set: v, i }));
  FLEET.sort((a, b) => isWreck(a) - isWreck(b)); // the wrecks last
  plugFleet();
}
const isWreck = c => c.set.name.startsWith('carWreck'), topSpeed = c => isWreck(c) ? 25 : TOP;
const fromMid = (x, z) => Math.hypot(inLLN(x) ? x - LX : x, z); // the map ends 590 m from its middle, and Louvain-la-Neuve has its own
const carAxis = c => [Math.cos(c.r), -Math.sin(c.r)];
function carInside(x, z, r, y, L) { // how deep the car is in walls and trunks: two turned boxes overlap when they do so along all four of their axes
  const c = Math.cos(r), s = -Math.sin(r), hl = 1.95 * L + .2, hb = .88, seen = new Set(); let sum = 0;
  for (let i = Math.floor((x - 2.6) / 3); i <= Math.floor((x + 2.6) / 3); i++) for (let k = Math.floor((z - 2.6) / 3); k <= Math.floor((z + 2.6) / 3); k++) for (const b of GRID.get(i + ',' + k) || []) {
    if (seen.has(b) || b.y0 > y + 1.4 || b.y1 < y + .42) continue; seen.add(b); const dx = b.cx - x, dz = b.cz - z, p = Math.abs(c * b.ux + s * b.uz), q = Math.abs(-c * b.uz + s * b.ux); // p, q: how the axes of the boxes lie to each other
    const d = Math.min(hl + b.hw * p + b.hd * q - Math.abs(dx * c + dz * s), hb + b.hw * q + b.hd * p - Math.abs(-dx * s + dz * c), b.hw + hl * p + hb * q - Math.abs(dx * b.ux + dz * b.uz), b.hd + hl * q + hb * p - Math.abs(-dx * b.uz + dz * b.ux)); if (d > .01) sum += 1 + d * 20; }
  return sum;
}
const halfCar = c => c === SH ? 3.8 : 1.95 * KIND[(c.set.e || c.set).name].coll[0] / 2.24 + .1;
function carsDeep(x, z, r, h, X, Z, R, H, w = .9) { // how deep 2 cars are in each other; less than 0: the room between them
  const c = Math.cos(r), s = -Math.sin(r), C = Math.cos(R), S = -Math.sin(R), p = Math.abs(c * C + s * S), q = Math.abs(c * S - s * C), dx = X - x, dz = Z - z;
  return Math.min(h + H * p + w * q - Math.abs(dx * c + dz * s), w + H * q + w * p - Math.abs(dz * c - dx * s), H + h * p + w * q - Math.abs(dx * C + dz * S), w + h * q + w * p - Math.abs(dz * C - dx * S));
}
function carHits(x, z, r, y) { // more than 0: the car touches something. It counts more the deeper the car is, so that you can always back out
  const c = Math.cos(r), s = -Math.sin(r); const L = G.car ? KIND[G.car.set.name].coll[0] / 2.24 : 1; let n = carInside(x, z, r, y, L);
  for (const a of [-1.95 * L, -.95 * L, 0, .95 * L, 1.95 * L]) for (const b of [-.66, .66]) { const px = x + c * a - s * b, pz = z + s * a + c * b, f = floorAt(px, pz, y + .1, .35); if (f < y - .55 && inPoly(OUTM, px, pz) || fromMid(px, pz) > 590) n++; }
  for (const t of TR.c || []) if (Math.abs(t.x - x) < 6 && Math.abs(t.z - z) < 6) { const d = carsDeep(x, z, r, 1.95 * L + .1, t.x, t.z, Math.atan2(-t.uz, t.ux), halfCar(t)); if (d > 0) n += 20 + d * 4; } // counts more the deeper you are, so you can back out but not push through
  for (const p of CREW) if (!p.down && !(p.boss && FB.off) && !p.net?.ride && !(p.outdoor && !p.way && G.rain) && Math.abs(p.y - y) < 1.2) { const dx = p.x - x, dz = p.z - z, u = dx * c + dz * s, w = -dx * s + dz * c; if (Math.abs(u) < 2.8 && Math.abs(w) < 1.35) n += 20; }
  return n;
}
/* a walker about to step into a car that has been moved */
const carInWay = (x, z, y) => FLEET.some(c => { if (!c.g || Math.abs(c.y - y) > 1.2) return false; const [ax, az] = carAxis(c), dx = x - c.x, dz = z - c.z; return Math.abs(dx * ax + dz * az) < 2.6 && Math.abs(-dx * az + dz * ax) < 1.4; });
function freeCollider(c) { const k = COL.find(k => Math.abs(k.cx - c.x) < .02 && Math.abs(k.cz - c.z) < .02 && k.hw > 1.5); if (k) { k.cx = k.cz = 1e4; k.y0 = k.y1 = -99; } }
function ownBody(c) {
  unplug(c);
  if (!c.g) { // swap the instance for a car of its own
    c.g = ownCar(c);
    const b = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 2.7).rotateX(-Math.PI / 2), BLOB.m); b.position.y = .03; b.userData.noAO = 1; c.g.add(b); c.g.rotation.order = 'YXZ'; scene.add(c.g);
    carShade(c.set, c.i, false); c.set.cars.gone.add(c.i); sortCars(cam.position, true);
  }
}
function enterCar(c) {
  if (c.set.name === 'carRust') return bossCar(); // nobody drives Fabien's BMW
  ownBody(c);
  freeCollider(c); c.g.traverse(m => m.castShadow = false); c.v = 0; c.u = 0; c.steer = 0; c.out = 0; c.marks = null; if (c.pitch === undefined) { const g = carGround(c.x, c.z, c.r, c.y); c.pitch = g?.pitch || 0; c.tip = g?.roll || 0; } c.gear = 1; c.rpm = 0; c.d = 0; c.camYaw = undefined; G.car = c; document.body.classList.add('driving'); G.yaw = c.r - HP; G.pitch = -.12; G.amp = 0; G.shadow = null; sfx('door', .5);
  if (AC && !engine) { const o = AC.createOscillator(), o2 = AC.createOscillator(), f = AC.createBiquadFilter(), g = AC.createGain(); o.type = 'sawtooth'; o2.type = 'triangle'; f.type = 'lowpass'; f.frequency.value = 900; g.gain.value = 0; o.connect(f); o2.connect(f); f.connect(g).connect(master); o.start(); o2.start(); engine = { o, o2, g, f }; }
  if (isWreck(c)) toast('Wrecked car', 'It still runs, more or less. ' + (TOUCH ? 'Left thumb drives.' : 'W A S D to drive, E to get out.')); else toast('Company car', TOUCH ? 'Left thumb drives. (P) is the handbrake, next to it is the horn.' : 'W A S D to drive, Space for the handbrake, H for the horn, E to get out.');
}
function besideCar(c) { // a free spot next to the car
  const [ax, az] = carAxis(c); for (const [a, b] of [[.2, -1.35], [.2, 1.35], [-2.6, 0], [2.6, 0], [-1.5, -1.5], [-1.5, 1.5], [1.5, -1.5], [1.5, 1.5], [-3.2, 0], [3.2, 0], [0, -2.4], [0, 2.4], [-2.5, -2.2], [2.5, 2.2]]) { const x = c.x + ax * a - az * b, z = c.z + az * a + ax * b, [rx, rz] = resolve(x, z, c.y), f = floorAt(x, z, c.y + .2); if (Math.hypot(rx - x, rz - z) < .05 && Math.abs(f - c.y) < .5) return [x, z, f]; } return null;
}
function leaveCar(force) {
  const c = G.car; if (!c) return true; if (!force && Math.abs(c.v) > 1.5) return false; 
  collider(c.x, c.z, -c.r, 2.1, .9, c.y, c.y + 1.4); const spot = besideCar(c);
  if (!spot && !force) { freeCollider(c); toast('No room to get out here', 'Move the car a little.'); return false; }
  c.v = c.u = 0; c.body.rotation.set(0, 0, 0); c.lean = c.dive = 0; setFov(68); carQuiet(); if (spot) Object.assign(G, { x: spot[0], z: spot[1], y: spot[2] }); Object.assign(G, { vy: 0, sx: 0, sz: 0, eye: G.y, car: null, shadow: null }); document.body.classList.remove('driving'); c.g.traverse(m => { if (m.isMesh) m.castShadow = m.material !== BLOB.m && !m.material.transparent; }); sfx('door', .5); return true;
}
const TOP = 50; // m/s: 180 km/h
const angle = a => Math.atan2(Math.sin(a), Math.cos(a));
function drive(dt) { const c = G.car, v0 = c.v, r0 = c.r; c.soft = !(G.paved?.(c.x, c.z) || nearRoad(c.x, c.z, .4) || farmPaved(c.x, c.z) || inPoly(OUTM, c.x, c.z)); c.jolt = Math.max(0, (c.jolt || 0) - dt * 3); const n = Math.max(1, Math.ceil(Math.hypot(G.car.v, G.car.u || 0) * dt / .25)); for (let i = 0; i < n; i++) driveStep(dt / n); if (dt > 0) sway(c, dt, c.v * angle(c.r - r0) / dt, (c.v - v0) / dt); chase(c, dt, angle(c.r - r0)); motor(c, dt); skid(G.car, dt); if (isWreck(c)) steam(c, dt); $('speed').innerHTML = '<b>' + Math.round(Math.hypot(G.car.v, G.car.u) * 3.6) + '</b> km/h'; } // small steps, so a fast car cannot jump through a wall
function driveStep(dt) {
  const c = G.car, k = G.keys; let go = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0), st = (k.KeyA || k.ArrowLeft ? 1 : 0) - (k.KeyD || k.ArrowRight ? 1 : 0); if (G.joy) { go = -G.joy[1]; st = -G.joy[0]; }
  const hb = !!k.Space, brake = go * c.v < 0; if (hb) { go *= .75; c.v -= Math.sign(c.v) * Math.min(Math.abs(c.v), (Math.abs(c.u) > 2 ? 2 : 9) * dt); } /* the handbrake locks the rear wheels */ c.v += go * (brake ? c.soft ? 11 : 20 : go > 0 ? (c.soft ? 6 : 9.5) * (1 - (c.v / topSpeed(c)) ** 2) + .4 : 5) * dt; if (c.soft) c.v -= c.v * Math.abs(c.v) * .0075 * dt; /* grass and mud hold the car back */ if (!go) c.v -= Math.sign(c.v) * Math.min(Math.abs(c.v), 2.2 * dt); const R = fromMid(c.x, c.z), [hx, hz] = carAxis(c), edge = ((inLLN(c.x) ? c.x - LX : c.x) * hx + c.z * hz) * c.v > 0 ? Math.sqrt(26 * Math.max(.5, 584 - R)) : TOP; c.v = Math.max(-Math.min(9, edge), Math.min(topSpeed(c), edge, c.v)); /* slows before the end of the map */ { const rate = (st * c.steer < 0 ? 9 : st ? 3.6 : 6) / (1 + Math.abs(c.v) * .012); c.steer += Math.max(-rate * dt, Math.min(rate * dt, st - c.steer)); } /* the wheel turns in slowly and comes back faster */
  const K = KIND[c.set.name], wb = K.ax[0] - K.ax[1], grip = Math.atan((15 + Math.abs(c.v) * .35) * wb / Math.max(1, c.v * c.v)), ang = c.steer * Math.min(.58, grip); /* the faster you go, the less the wheels turn */ const dr = c.v * Math.tan(ang) / wb * dt * (hb && c.v > 4 ? 1.35 : 1), [ax, az] = [Math.cos(c.r + dr), -Math.sin(c.r + dr)]; let r = c.r + dr;
  // the car turns, but its movement lags behind: what is left over is sideways slide (u, to the right), which the tyres rub off
  { const v = c.v, s = Math.abs(c.u); c.v = v * Math.cos(dr) - c.u * Math.sin(dr); c.u = v * Math.sin(dr) + c.u * Math.cos(dr); const hold = (hb ? .9 : 6.5 + 20 / (1 + Math.abs(v))) * (c.soft ? .5 : 1) + (s > Math.abs(v) ? 6 : 0), was = Math.abs(c.u); c.u *= Math.exp(-hold * dt); if (go > 0 && c.v > 0) c.v += (was - Math.abs(c.u)) * .7 * Math.min(1, was / Math.max(1, c.v)); /* with your foot down, the tyres turn half the slide back into speed */ if (Math.abs(c.u) < .02) c.u = 0; c.hb = hb; }
  const x = c.x + (ax * c.v - az * c.u) * dt, z = c.z + (az * c.v + ax * c.u) * dt;
  if (c.v || c.u) { const now = carHits(c.x, c.z, c.r, c.y); let nx = carHits(x, z, r, c.y); if (nx > now && now) { const s = carHits(x, z, c.r, c.y); if (s <= now) { nx = s; r = c.r; } } /* no room to turn: then straight */ c.out = (c.out || 0) + Math.abs(c.v) * dt; if (nx > now && !(now && nx < 9 && c.out < 3)) scrape(c, x, z, dt, ax, az, now); else { c.x = x; c.z = z; c.r = r; } }
  { const g = carGround(c.x, c.z, c.r, c.y); if (g) { c.y += (g.y - c.y) * Math.min(1, dt * (10 + Math.abs(c.v))); c.pitch += (g.pitch - c.pitch) * Math.min(1, dt * 8); c.tip += (g.roll - c.tip) * Math.min(1, dt * 8); } }
  c.lift = (c.lift || 0) + ((nearRoad(c.x, c.z, -.3) ? .05 : 0) - (c.lift || 0)) * Math.min(1, dt * 12); c.g.position.set(c.x, c.y + c.lift, c.z); c.g.rotation.set(c.tip, c.r, c.pitch, 'YXZ'); c.roll = (c.roll || 0) - 6 * Math.tanh(c.v / 6) * dt / K.wr; /* shown slower at speed, or the spokes seem to run backwards */ if (!hb) c.rear = (c.rear || 0) - 6 * Math.tanh(c.v / 6) * dt / K.wr; for (const w of c.wheels) { w.sp.rotation.z = w.front ? c.roll : c.rear || 0; if (w.front) w.w.rotation.y = ang; } Object.assign(G, { x: c.x, z: c.z, y: c.y, eye: c.y, vy: 0, ground: true, swim: false });
  const honk = !!(k.KeyH || k.KeyF); if (honk && !c.horn && AC && !G.mute) { tone(415, 412, .35, .12, 'sawtooth'); tone(523, 520, .35, .1, 'sawtooth'); } c.horn = honk;
}
function scrape(c, x, z, dt, ax, az, now) { // against a wall the car keeps the speed along it and loses only the speed into it
  const e = .06, H = (X, Z) => carHits(X, Z, c.r, c.y); let nx = H(x - e, z) - H(x + e, z), nz = H(x, z - e) - H(x, z + e); const l = Math.hypot(nx, nz); let vx = ax * c.v - az * c.u, vz = az * c.v + ax * c.u; const V = Math.hypot(vx, vz); let into = V;
  if (l > 1e-6) { nx /= l; nz /= l; into = Math.max(0, -(vx * nx + vz * nz)); const rub = Math.max(0, 1 - .35 * into / Math.max(.1, V) - 1.2 * dt); vx = (vx + nx * into * 1.12) * rub; vz = (vz + nz * into * 1.12) * rub; }
  if (into > 2.5) sfx('step', Math.min(1, .4 + into * .04)); if (into > 1.2) { { const k = l > 1e-6 ? into * .2 : 0; treeKick(c.x, c.z, k ? -nx * k : vx * .2, k ? -nz * k : vz * .2, 3); } cecile(); c.jolt = Math.min(1, into / 14); }
  if (l > 1e-6) {
    const X = c.x + vx * dt + nx * .004, Z = c.z + vz * dt + nz * .004, t = Math.sign(c.v) * angle(Math.atan2(-vz, vx) - (c.v < 0 ? c.r + Math.PI : c.r)), turn = Math.abs(t) < 1.1 && V > 1 ? c.r + Math.sign(c.v) * t * Math.min(1, dt * 5) : c.r; // the wall turns the nose along itself
    const r = H(X, Z) <= now && carHits(X, Z, turn, c.y) <= now ? turn : c.r;
    if (carHits(X, Z, r, c.y) <= now) { c.x = X; c.z = Z; c.r = r; const [hx, hz] = carAxis(c); c.v = vx * hx + vz * hz; c.u = -vx * hz + vz * hx; if (Math.abs(c.v) < .1) c.v = 0; return; }
  }
  c.v *= Math.abs(c.v) > 2 ? -.15 : 0; c.u *= -.15; // a corner, or a wall on both sides
}
function sway(c, dt, side, on = 0) { // the body leans out of a bend, squats when you accelerate and dives when you brake
  if (!c.body) return; const k = Math.min(1, dt * 5), lim = (v, m) => Math.max(-m, Math.min(m, v)); c.lean = (c.lean || 0) + (lim(side * .0034, .05) - (c.lean || 0)) * k; c.dive = (c.dive || 0) + (lim(on * .0024, .028) - (c.dive || 0)) * k;
  c.body.rotation.set(c.lean, 0, c.dive);
}
function chase(c, dt, turned) { // the view follows the car, unless you just looked around
  if (c.camYaw !== undefined && Math.abs(angle(G.yaw - c.camYaw)) > .002) c.look = 1.4; c.look = Math.max(0, (c.look || 0) - dt); if (c.look) G.yaw += turned;
  else if (Math.abs(c.v) > .6) { const slide = Math.atan2(c.u, Math.abs(c.v)) * Math.sign(c.v); /* look partly where the car is sliding */ G.yaw += angle(c.r - .55 * slide - HP - G.yaw) * (1 - Math.exp(-dt * (2.4 + Math.min(2, Math.abs(c.v) * .08)))); }
  c.camYaw = G.yaw;
}
const GEARS = [0, 9, 17, 27, 39, 54]; // top speed of each gear, m/s
function motor(c, dt) {
  const s = Math.abs(c.v), g = c.gear || 1, k = G.keys, gas = G.joy ? Math.abs(G.joy[1]) : k.KeyW || k.ArrowUp || k.KeyS || k.ArrowDown ? 1 : 0; c.shift = Math.max(0, (c.shift || 0) - dt);
  if (!c.shift) { if (g < 5 && s > GEARS[g] * .94) { c.gear = g + 1; c.shift = .22; } else if (g > 1 && s < GEARS[g - 1] * .7) { c.gear = g - 1; c.shift = .16; } }
  const want = Math.min(1, .16 + .84 * s / GEARS[c.gear || 1] + (s < 2 ? gas * .15 : 0)); c.rpm = (c.rpm || .16) + (want - (c.rpm || .16)) * Math.min(1, dt * 9); if (!engine) return;
  const t = AC.currentTime, hz = 28 + c.rpm * 105; engine.o.frequency.setTargetAtTime(hz, t, .02); engine.o2.frequency.setTargetAtTime(hz * 2.01, t, .02); engine.f.frequency.setTargetAtTime(220 + c.rpm * 700 + gas * 350, t, .04); engine.g.gain.setTargetAtTime(G.mute ? 0 : (.03 + c.rpm * .035 + gas * .025) * (c.shift ? .45 : 1), t, .03);
}
function setFov(f) { if (Math.abs(cam.fov - f) > .04) { cam.fov = f; cam.updateProjectionMatrix(); } }
/* tyre marks, smoke and noise when the tyres slide */
const SKID = { n: 700, i: 0, puffs: [], t: 0 };
function skidInit() {
  const g = SKID.g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SKID.n * 18), 3)); const m = SKID.m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#0b0b0c', transparent: true, opacity: .42, depthWrite: false, side: 2, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -12 })); m.frustumCulled = false; m.renderOrder = 1; m.userData.noAO = 1; scene.add(m);
  const c = document.createElement('canvas'); c.width = c.height = 64; const q = c.getContext('2d'), r = q.createRadialGradient(32, 32, 2, 32, 32, 31); r.addColorStop(0, 'rgba(255,255,255,.6)'); r.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = r; q.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c);
  for (let i = 0; i < 26; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, color: '#c9ccd0', transparent: true, depthWrite: false, opacity: 0 })); s.visible = false; s.userData.noAO = 1; s.renderOrder = 4; scene.add(s); SKID.puffs.push({ s, a: 9 }); }
}
function skid(c, dt) {
  if (!SKID.g) skidInit(); const slide = Math.abs(c.u), V = Math.hypot(c.v, c.u), k = Math.min(1, Math.max(0, slide - 2.2) / 4 + (c.hb && V > 2 ? .45 : 0)), K = KIND[c.set.name], [ax, az] = carAxis(c); SKID.k = k;
  if (k > .08) {
    const now = [-1, 1].map(s => [-1, 1].map(e => { const o = s * .78 + e * .1, x = c.x + ax * K.ax[1] - az * o, z = c.z + az * K.ax[1] + ax * o; return [x, c.y + c.lift + .025, z]; }));
    if (c.marks && Math.hypot(now[0][0][0] - c.marks[0][0][0], now[0][0][2] - c.marks[0][0][2]) < 3) { if (Math.hypot(now[0][0][0] - c.marks[0][0][0], now[0][0][2] - c.marks[0][0][2]) > .22) { now.forEach((b, i) => { const a = c.marks[i], A = SKID.g.attributes.position; A.array.set([...a[0], ...a[1], ...b[1], ...a[0], ...b[1], ...b[0]], SKID.i * 18); A.needsUpdate = true; SKID.i = (SKID.i + 1) % SKID.n; }); c.marks = now; } } else c.marks = now;
    SKID.t -= dt; if (k > .3 && SKID.t < 0) { SKID.t = .05; const p = SKID.puffs.reduce((a, b) => a.a > b.a ? a : b), w = now[Math.random() * 2 | 0][0]; p.a = 0; p.k = k; p.s.position.set(w[0], w[1] + .2, w[2]); }
  } else c.marks = null;
  if (AC && !SKID.snd) { const s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = noise; s.loop = true; f.type = 'bandpass'; f.frequency.value = 950; f.Q.value = 5; g.gain.value = 0; s.connect(f).connect(g).connect(master); s.start(); SKID.snd = { f, g }; }
  if (SKID.snd) { SKID.snd.g.gain.value = G.mute ? 0 : k * .42; SKID.snd.f.frequency.value = 780 + Math.min(30, V) * 14; }
}
function steam(c, dt) { // a wreck smokes from under the bonnet
  c.steam = (c.steam || 0) - dt; if (c.steam > 0) return; c.steam = .14; const p = SKID.puffs.reduce((a, b) => a.a > b.a ? a : b), [ax, az] = carAxis(c); p.a = 0; p.k = .8; p.s.position.set(c.x + ax * 1.35, c.y + 1, c.z + az * 1.35);
}
function smoke(dt) { for (const p of SKID.puffs) { if (p.a > 1.3) { p.s.visible = false; continue; } p.a += dt; p.s.visible = true; p.s.position.y += dt * .5; p.s.scale.setScalar(.6 + p.a * 2); p.s.material.opacity = Math.max(0, .34 * p.k * (1 - p.a / 1.3)) * (G.tod === 'night' ? .25 : 1); } }
function carQuiet() { if (engine) { engine.g.gain.cancelScheduledValues(0); engine.g.gain.value = 0; } if (SKID.snd) SKID.snd.g.gain.value = 0; }
function carCam() {
  const c = inCar(), dt = Math.min(.05, G.dt || .016), sx = Math.sin(G.yaw), sz = Math.cos(G.yaw), h = 2.35 - G.pitch * 2.5, fast = Math.min(1, Math.abs(c.v) / 45), far = 5.6 + fast * 1.6; let d = 1; for (; d < far + .35; d += .35) { const x = c.x + sx * d, z = c.z + sz * d, [rx, rz] = resolve(x, z, c.y + .9); if (d > 2.4 && Math.hypot(rx - x, rz - z) > .01) break; }
  const want = Math.min(far, d - .35); c.d = c.d ? c.d + (want - c.d) * (1 - Math.exp(-dt * (want < c.d ? 14 : 3))) : want; const j = (c.jolt || 0) ** 2 * .12, t = performance.now(); // comes in at once for a wall, goes out slowly
  cam.position.set(c.x + sx * c.d, c.y + Math.max(.7, Math.min(5, h)) + Math.sin(t * .07) * j, c.z + sz * c.d); cam.lookAt(c.x - sx * 1.2, c.y + 1.15 + Math.sin(t * .09) * j, c.z - sz * 1.2); if (c === G.car) setFov(68 + 13 * fast * fast ** .3);
}
function headlights() { const c = inCar(); if (!c || G.tod === 'day' && !G.rain) return; const [ax, az] = carAxis(c); [4.2, 8].forEach((d, i) => { POOLL[i].position.set(c.x + ax * d, c.y + 1.1, c.z + az * d); POOLL[i].intensity = i ? 16 : 11; }); }

/* ---------- talking ---------- */
const LINES = ['The migration is 99% done. It was 99% done yesterday too.', 'It works on my machine. My machine is in Wing C.', 'I only came for the coffee. That was four hours ago.', 'Quick five-minute call, they said. Bring a snack.', 'Have you tried the barn loft? Best light on the farm.', 'I named the branch "final". This is final-3.', 'The duck on my desk found the bug. I just typed.', 'One more unit test and I am going to the pool.', 'If you see the Eye of Sauron free, book it. It is never free.', 'I parked by the porch. Which white car is mine, though?', 'Somebody keeps riding the terrace lift for fun.', 'This farm is from 1736. So is the ticket I am working on.', 'My stand-up is so short that we do it sitting down.', 'I am not stuck. I am thinking next to the keyboard.'];
let lineN = Math.random() * LINES.length | 0;
function talkTo(p) {
  if (p.lines) { p.said = (p.said || 0) + 1; if (p.way) { p.ry = Math.atan2(G.x - p.x, G.z - p.z); p.pause = 5; } toast(p.quiet ? 'In the kitchen' : p.name, p.lines[p.said % p.lines.length]); speak(p.lines[p.said % p.lines.length], 1, p.greet ? 'fr' : 'en'); return; }
  if (p.act !== 'sit') { const a = Math.atan2(G.x - p.x, G.z - p.z); p.ry = a; p.g.rotation.y = a; if (p.way) p.pause = 4; } p.said = (p.said || 0) + 1;
  const left = DUCKS.findIndex((_, i) => !G.ducks.has(i)), where = p.chef ? 'Chef' : 'Colleague'; const hint = left >= 0 && (p.said + lineN) % 3 === 0;
  toast(where, p.chef ? ['Soup is ready. It is always soup.', 'Out of my kitchen, unless you brought tomatoes.', 'Lunch is next door. Take a plate.'][p.said % 3] : hint ? 'Looking for ducks? I heard about one: ' + DUCKS[left][3].charAt(0).toLowerCase() + DUCKS[left][3].slice(1) : LINES[lineN++ % LINES.length]); if (AC && !G.mute) for (let i = 0; i < 4; i++) { const f = (/Female/.test(p.kind) ? 210 : 125) * (1 + Math.random() * .25); tone(f, f * .9, .09, .05, 'triangle', i * .12); }
}
function extraUse() { // called when nothing more important is in reach
  { const r = rideUse(); if (r) return r; }
  if (!playing('boss')) { const c = FLEET.filter(c => !c.by && Math.abs(c.y - G.y) < 1.1 && Math.hypot(c.x - G.x, c.z - G.z) < 5).map(c => { const [ax, az] = carAxis(c), dx = G.x - c.x, dz = G.z - c.z; return [Math.hypot(Math.max(0, Math.abs(dx * ax + dz * az) - 2.1), Math.max(0, Math.abs(-dx * az + dz * ax) - .9)), c]; }).sort((a, b) => a[0] - b[0])[0]; /* how far you are from the bodywork, not from the middle of the car */ if (c && c[0] < 1.35) return c[1].plug ? ['Unplug the car', () => unplug(c[1], true)] : [c[1].set.name === 'carRust' ? 'Drive the old BMW' : isWreck(c[1]) ? 'Drive the wreck' : 'Drive the car', () => enterCar(c[1])]; }
  { const a = arcUse() || lunchUse(); if (a) return a; }
  let b = null, bd = 1.7; for (const p of CREW) { if (p.boss || p.down || p.flee > 0 || !p.g.parent || Math.abs(p.y - G.y) > .6) continue; const dx = p.x - G.x, dz = p.z - G.z, d = Math.hypot(dx, dz); if (d < bd && (-dx * Math.sin(G.yaw) - dz * Math.cos(G.yaw)) / d > .6) { bd = d; b = p; } } return b && (b.net ? ['Say hello to ' + b.net.name, () => { NET.ws?.send(JSON.stringify({ t: 'h', to: b.net.id })); toast('You', 'say hello to ' + b.net.name + '.'); }] : ['Say hello', () => talkTo(b)]);
}

/* ---------- Duck Attack ---------- */
let AR;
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
  if (A.over) { g.fillStyle = '#000b'; g.fillRect(0, 150, 320, 100); g.textAlign = 'center'; g.fillStyle = '#ffd93a'; g.font = '700 26px ui-monospace,Menlo,monospace'; g.fillText('THE DUCKS WIN', 160, 192); g.fillStyle = '#fff'; g.font = '14px ui-monospace,Menlo,monospace'; g.fillText(TOUCH ? 'Tap to play again' : 'Space to play again', 160, 222); }
}
