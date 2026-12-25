/* Player, doors, light, sound, map, tasks and the main loop. */
const $ = id => document.getElementById(id), HP = Math.PI / 2;
let renderer, composer, gtao, bloom, sun, skyBall, cam, pmrem, POOLL = [], duckMeshes = [], pin;
const G = { mode: 'load', x: 0, y: 0, z: 0, yaw: 0, pitch: 0, vy: 0, bob: 0, keys: {}, tod: 'day', quality: 2, room: null, seen: new Set(), ducks: new Set(), task: 0, t: 0, boost: 0, step: 0, swim: false, drag: false };
const EYE = 1.66, RAD = .27;

/* ---------- light and sky ---------- */
const TOD = {
  day: { sun: '#fff1da', si: 4.6, dir: [.42, .92, .85], hdr: .6, kx: 1.25, ki: .95, bg: 1.5, exp: 1.02, fog: '#b9cbdc', fd: .0016, lamp: 2.2, vel: 2.4, room: ['#fffaf0', 4.2, '#dfe9f5'] },
  dusk: { sun: '#ff8d42', si: 4.6, dir: [-.86, .33, .6], hdr: 1, kx: .42, ki: .85, bg: .95, exp: 1.05, fog: '#b9a3a8', fd: .0022, lamp: 4.5, vel: 1.1, room: ['#ffe9c8', 4, '#e4c9b8'] },
  night: { sun: '#8ea9dd', si: .3, dir: [.5, .8, .4], hdr: .5, kx: .1, ki: .72, bg: .16, exp: 1.12, fog: '#0b1019', fd: .004, lamp: 7, vel: .05, room: ['#ffdfb0', 4, '#8a7a68'] }
};
const envs = {};
async function buildEnv(k) {
  const t = TOD[k], bin = Uint8Array.from(atob(SKY[k].hdr), c => c.charCodeAt(0)).buffer, d = new THREE.RGBELoader().parse(bin), tex = new THREE.DataTexture(d.data, d.width, d.height, THREE.RGBAFormat, d.type); tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.wrapS = THREE.RepeatWrapping; tex.flipY = true; tex.needsUpdate = true;
  const jpg = await loadTex(SKY[k].jpg, true); jpg.wrapT = THREE.ClampToEdgeWrapping;
  // turn the sky so that its sun sits where our sun light is: find the brightest column
  let best = 0, bc = 0; const H = d.width / 2, f = v => d.type === THREE.HalfFloatType ? THREE.DataUtils.fromHalfFloat(v) : v; for (let y = 0; y < d.height * .55; y += 3) for (let x = 0; x < d.width; x += 3) { const v = f(d.data[(y * d.width + x) * 4]); if (v > best) { best = v; bc = x; } }
  const yaw = k === 'night' ? 0 : Math.atan2(t.dir[2], t.dir[0]);
  const s = new THREE.Scene(), b = new THREE.Mesh(new THREE.SphereGeometry(50, 64, 32), new THREE.MeshBasicMaterial({ map: tex, side: 1, toneMapped: false })); // sphere u runs from -x; seen from inside
  const rot = -(yaw) + (bc / d.width) * Math.PI * 2 - Math.PI; b.scale.x = -1; b.rotation.y = 0; b.material.side = 2;
  const holder = new THREE.Group(); holder.add(b); holder.rotation.y = skyRot(bc / d.width, yaw); s.add(holder);
  const clampM = b.material; clampM.onBeforeCompile = q => { q.fragmentShader = q.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb=min(diffuseColor.rgb,vec3(9.));'); };
  const ground = new THREE.Mesh(new THREE.CircleGeometry(49, 40), new THREE.MeshBasicMaterial({ color: k === 'night' ? '#0a0c0a' : k === 'dusk' ? '#4a4238' : '#6f7462' })); ground.rotation.x = -HP; ground.position.y = -1; s.add(ground);
  const ext = pmrem.fromScene(s, 0, .1, 100).texture;
  // indoor surroundings: warm ceiling panels, pale walls, oak floor, daylight windows
  const r = new THREE.Scene(), B = (w, h, z, x, y, q, c, i) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, z), new THREE.MeshBasicMaterial({ color: col(c).multiplyScalar(i), side: 2 })); m.position.set(x, y, q); r.add(m); };
  const amb = k === 'day' ? .95 : k === 'dusk' ? .72 : .5; B(12, 5, 12, 0, 0, 0, t.room[2], amb); B(11.9, .1, 11.9, 0, 2.4, 0, '#ffffff', amb * 1.05); B(11.9, .1, 11.9, 0, -2.4, 0, '#dccfbf', amb * .95);
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) B(1.6, .05, .5, i * 3.6, 2.3, j * 3.6, t.room[0], t.room[1]); if (k !== 'night') for (let i = -1; i <= 1; i++) B(1.3, 2, .05, i * 3.4, .5, -5.9, k === 'day' ? '#e6f1ff' : '#ffb27a', k === 'day' ? 5 : 2.4);
  const int = pmrem.fromScene(r, .02, .1, 60).texture; envs[k] = { ext, int, jpg, rot: skyRot(bc / d.width, yaw) }; tex.dispose();
}
/* a sphere with scale.x=-1 shows texture column u at angle: x=cos(2pi u), z=sin(2pi u) */
const skyRot = (u, yaw) => u * Math.PI * 2 - yaw;
function setTime(k) {
  G.tod = k; const t = TOD[k], e = envs[k]; applyEnv(e.ext, e.int, t.kx, t.ki); renderer.toneMappingExposure = t.exp;
  skyBall.material.map = e.jpg; skyBall.material.color.setScalar(t.bg); skyBall.material.needsUpdate = true; skyBall.rotation.y = e.rot; scene.fog.color.set(t.fog); scene.fog.density = t.fd;
  sun.color.set(t.sun); sun.intensity = t.si; sun.userData.dir = V3(...t.dir).normalize(); G.shadow = null;
  MAT.velux.emissiveIntensity = t.vel; MAT.velux.emissive.set(k === 'dusk' ? '#ffc59a' : '#dcecff'); MAT.slamp.emissiveIntensity = k === 'day' ? 0 : 7; MAT.hlit.emissiveIntensity = { day: 0, dusk: .5, night: 1.1 }[k]; MAT.carlamp.emissiveIntensity = k === 'day' ? .2 : 1.2; MAT.warm.emissiveIntensity = k === 'day' ? 1.6 : 6; MAT.lamp.emissiveIntensity = k === 'night' ? 2.2 : 2.6; bloom.strength = k === 'night' ? .28 : .1;
  document.body.dataset.tod = k; $('tod').textContent = { day: 'Midday', dusk: 'Sunset', night: 'Night' }[k]; setRain(!!G.rain);
}

/* ---------- doors ---------- */
let doorSets = [];
function buildDoors() {
  const by = {}; DOORS.forEach((d, i) => { const k = (d.glass ? 'g' : 'w') + d.w.toFixed(2) + '_' + d.h.toFixed(2); (by[k] ||= []).push(d); });
  for (const [k, a] of Object.entries(by)) {
    const { w, h, glass } = a[0], parts = {}; const add = (m, g, x, y, z, rx = 0) => { (parts[m] ||= []).push(g.toNonIndexed().applyMatrix4(M4(x, y, z, 0, rx))); };
    if (glass) { const f = .09; add('frame', bx(f, h, .05), f / 2, h / 2, 0); add('frame', bx(f, h, .05), w - f / 2, h / 2, 0); add('frame', bx(w, f, .05), w / 2, h - f / 2, 0); add('frame', bx(w, .22, .05), w / 2, .11, 0); add('frame', bx(w, .05, .045), w / 2, 1.0, 0); add('glass', bx(w - .16, h - .3, .012), w / 2, h / 2 + .06, 0); }
    else { add('wood', bx(w, h, .042), w / 2, h / 2, 0); }
    for (const s of [-1, 1]) { add('steel', cy(.011, .011, .13, 10), w - .1, 1.03, s * .055, 0); add('steel', cy(.02, .02, .03, 12), w - .1, 1.03, s * .035, HP); if (glass) add('steel', cy(.012, .012, .7, 10), w - .1, 1.15, s * .06); }
    for (const [m, gs] of Object.entries(parts)) { const im = new THREE.InstancedMesh(THREE.BGU.mergeGeometries(gs), MAT[m], a.length); im.castShadow = !MAT[m].transparent; im.receiveShadow = true; im.frustumCulled = false; if (MAT[m].transparent) im.renderOrder = 6; scene.add(im); doorSets.push({ im, a }); }
  }
  updateDoors(1, true);
}
const _o = new THREE.Object3D();
function updateDoors(dt, force) {
  const who = [G]; if (FB.p) who.push(FB); for (const o of NET.others.values()) if (o.x !== undefined) who.push(o);
  let moved = false; for (const d of DOORS) { const w = who.find(w => Math.abs(d.y - w.y) < 1.3 && Math.hypot(d.cx - w.x, d.cz - w.z) < 1.75), near = !!w; if (near && !d.want) { d.side = ((w.x - d.cx) * Math.sin(d.ang) + (w.z - d.cz) * Math.cos(d.ang)) > 0 ? 1 : -1; const e = w === G ? 0 : Math.hypot(w.x - G.x, w.z - G.z); if (G.mode === 'play' && e < 14) sfx('door', .35 * (1 - e / 14)); } d.want = near; const t = near ? 1 : 0; if (Math.abs(d.open - t) > .002) { d.open += (t - d.open) * Math.min(1, dt * 6); moved = true; } }
  if (moved || force) { for (const { im, a } of doorSets) { a.forEach((d, i) => { _o.position.set(d.x, d.y + .015, d.z); _o.rotation.set(0, d.ang + d.open * 1.62 * (d.side || 1), 0); _o.updateMatrix(); im.setMatrixAt(i, _o.matrix); }); im.instanceMatrix.needsUpdate = true; } if (G.frame % 4 === 0) G.shadow = null; }
}

/* ---------- movement ---------- */
function resolve(x, z, y) { // push a round body out of walls and furniture
  for (let it = 0; it < 3; it++) { const L = GRID.get(gk(x, z)); if (!L) break; let hit = false; for (const c of L) { if (c.y0 > y + 1.55 || c.y1 < y + .42) continue; const dx = x - c.cx, dz = z - c.cz, u = dx * c.ux + dz * c.uz, v = -dx * c.uz + dz * c.ux, qu = Math.max(-c.hw, Math.min(c.hw, u)), qv = Math.max(-c.hd, Math.min(c.hd, v)); let ex = u - qu, ev = v - qv, d = Math.hypot(ex, ev); if (d >= RAD) continue; hit = true;
      if (d < 1e-5) { const pu = c.hw - Math.abs(u), pv = c.hd - Math.abs(v); if (pu < pv) { ex = Math.sign(u) || 1; ev = 0; d = -pu; } else { ev = Math.sign(v) || 1; ex = 0; d = -pv; } } else { ex /= d; ev /= d; }
      const k = RAD - d + .0005; x += (ex * c.ux - ev * c.uz) * k; z += (ex * c.uz + ev * c.ux) * k; } if (!hit) break; }
  return [x, z];
}
const spiralR = (x, z, y) => { const r = Math.hypot(x - SP.x, z - SP.z); return y > .5 && y < 3 && r > SPIRAL.r1 - .22 && r < SPIRAL.r1 + .3; };
function stepMove(dx, dz) {
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / .12)); for (let i = 0; i < n; i++) for (const [ax, az] of [[dx / n, 0], [0, dz / n]]) {
    let [x, z] = resolve(G.x + ax, G.z + az, G.y); const f = floorAt(x, z, G.y, G.vy > 0 ? .3 : .5); if (f === -Infinity || (spiralR(x, z, G.y) && Math.hypot(x - SP.x, z - SP.z) > Math.hypot(G.x - SP.x, G.z - SP.z))) continue; G.x = x; G.z = z; if (G.ground && f > G.y - .5) G.y = f; }
}
function movePlayer(dt) {
  if (G.car) return drive(dt);
  const k = G.keys; let fx = 0, fz = 0; if (k.KeyW || k.ArrowUp) fz -= 1; if (k.KeyS || k.ArrowDown) fz += 1; if (k.KeyA || k.ArrowLeft) fx -= 1; if (k.KeyD || k.ArrowRight) fx += 1;
  if (G.joy) { fx = G.joy[0]; fz = G.joy[1]; }
  const l = Math.hypot(fx, fz), inPool = G.y < -.75 && G.y > -1.45 && inPoly(PM(POOL), G.x, G.z); G.swim = inPool; let sp = (k.ShiftLeft || k.ShiftRight ? 6 : 3.3) * (G.boost > 0 ? 1.35 : 1) * (inPool ? .5 : 1); { const w = (k.KeyC || G.duck) && !inPool ? 1 : 0; G.low = (G.low || 0) + (w - (G.low || 0)) * Math.min(1, dt * 10); if (w) sp = 1.5; }
  const s = Math.sin(G.yaw), c = Math.cos(G.yaw), tx = l ? (fx * c + fz * s) / Math.max(1, l) * sp : 0, tz = l ? (-fx * s + fz * c) / Math.max(1, l) * sp : 0; G.sx = (G.sx || 0) + (tx - (G.sx || 0)) * Math.min(1, dt * 12); G.sz = (G.sz || 0) + (tz - (G.sz || 0)) * Math.min(1, dt * 12);
  stepMove(G.sx * dt, G.sz * dt); const f = floorAt(G.x, G.z, G.y); G.vy -= 11 * dt; if (inPool) G.vy = Math.max(G.vy, -1.5); let ny = G.y + G.vy * dt; G.ground = false; if (ny <= f + .001) { if (G.vy < -4.5) sfx('step', .8); ny = f; G.vy = 0; G.ground = true; } G.y = Math.max(ny, f); if (G.y < -9) spawn();
  if (k.Space && G.ground) { G.vy = inPool ? 4.4 : 3.9; G.ground = false; }
  const v = Math.hypot(G.sx, G.sz); if (G.ground && v > .5) { G.bob += v * dt; if (G.bob - G.step > 1.45) { G.step = G.bob; sfx(inPool ? 'splash' : 'step', G.room && !G.room.out ? .3 : .42); } } G.amp = (G.amp || 0) + ((G.ground && v > .5 ? 1 : 0) - (G.amp || 0)) * Math.min(1, dt * 8); G.eye = G.eye === undefined ? G.y : G.eye + (G.y - G.eye) * Math.min(1, dt * 14); G.boost = Math.max(0, G.boost - dt);
}
function spawn() { const [x, z] = P(396, 128); Object.assign(G, { x, z, y: groundH(x, z), yaw: Math.PI, pitch: .05, vy: 0, eye: undefined }); }

/* ---------- sound, all synthesised ---------- */
let AC, noise, master;
function audioInit() { if (AC) return; try { AC = new (window.AudioContext || webkitAudioContext)(); master = AC.createGain(); master.gain.value = .55; master.connect(AC.destination); noise = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const w = AC.createBufferSource(); w.buffer = noise; w.loop = true; const f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420; G.wind = AC.createGain(); G.wind.gain.value = .03; w.connect(f).connect(G.wind).connect(master); w.start(); loadSounds(); } catch { AC = null; } }
function burst(freq, q, dur, vol, type = 'bandpass') { const s = AC.createBufferSource(); s.buffer = noise; const f = AC.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; const g = AC.createGain(), t = AC.currentTime; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0005, t + dur); s.connect(f).connect(g).connect(master); s.start(t, Math.random()); s.stop(t + dur); }
function tone(a, b, dur, vol, type = 'sine', at = 0) { const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime + at; o.type = type; o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(b, t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0005, t + dur); o.connect(g).connect(master); o.start(t); o.stop(t + dur + .02); }
function sfx(n, v = .5) { if (!AC || G.mute) return; if (n === 'step' && stepSound(v)) return; if (n === 'door' && play('door' + (Math.random() * 2 | 0), v)) return; if (n === 'splash' && play('splash', v * .8)) return; if (n === 'step') { burst(240 + Math.random() * 120, .8, .09, v * .7); burst(1900, .7, .04, v * .1); } if (n === 'door') { burst(500, 2, .12, v * .25); tone(140, 90, .1, v * .1); } if (n === 'splash') burst(900, .6, .35, v * .8); if (n === 'quack') { for (const at of [0, .17]) { tone(620, 330, .13, v * .25, 'sawtooth', at); tone(930, 500, .11, v * .1, 'square', at); } } if (n === 'good') [523, 659, 784, 1047].forEach((f, i) => tone(f, f, .28, v * .2, 'triangle', i * .09)); if (n === 'coffee') { burst(2600, .5, 1.4, v * .16); burst(300, 1, 1.2, v * .2); } if (n === 'bird') { const f = 2600 + Math.random() * 1500; for (let i = 0; i < 2 + Math.random() * 4; i++) tone(f * (1 + Math.random() * .25), f * (.8 + Math.random() * .4), .09, v * .05, 'sine', i * .13); } }

/* ---------- ducks and tasks ---------- */
const TASKS = [
  { t: 'Check in at Reception', at: [452, 232, 0], r: 1.7, use: 'Check in', done: 'Badge printed. Welcome to Farm 3!' },
  { t: 'Get a coffee in the Wing A hall', at: [518, 203, 0], r: 1.8, use: 'Make a coffee', done: 'Caffeinated: you walk faster for a minute.', fn() { G.boost = 60; sfx('coffee', .7); } },
  { t: 'Join the stand-up in Eye of Sauron', at: [865, 510, 0], room: 'Eye of Sauron', done: 'You are seen. Stand-up attended.' },
  { t: 'Climb to the barn loft', at: [850, 545, 6.4], room: 'Barn loft', done: 'What a roof. 1736 was a good year.' },
  { t: 'Find lunch in Wing D', at: [215, 440, 1.2], room: 'Lunch room', done: 'Lunch found.' },
  { t: 'End the day in the pool', at: [620, 400, -1.4], swim: 1, done: 'Splash. Day complete.' }
];
function buildDucks() {
  statics.updateMatrixWorld(true); const rc = new THREE.Raycaster(); rc.far = 3; const src = KIND.duck.parts; DUCKS.forEach((d, i) => { const [x, z] = P(d[0], d[1]), g = new THREE.Group(); for (const p of src) { const m = new THREE.Mesh(p.geo, p.mat); m.castShadow = true; g.add(m); } let y = d[2]; if (i !== 0) { const base = floorAt(x, z, y + .3); rc.set(V3(x, y + .55, z), V3(0, -1, 0)); const h = rc.intersectObject(statics, true).filter(q => !q.object.material.transparent)[0]; y = h ? Math.max(h.point.y, base) : base; } g.position.set(x, y, z); g.scale.setScalar(.8); g.rotation.y = i * 1.7; g.userData.y = y; scene.add(g); duckMeshes.push(g); });
}
function toast(a, b) { const e = $('toast'); e.innerHTML = ''; const s = document.createElement('b'), p = document.createElement('span'); s.textContent = a; p.textContent = b || ''; e.append(s, p); e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 4200); }
function taskDone() { const t = TASKS[G.task]; t.fn?.(); sfx('good'); toast(t.t, t.done); G.task++; hud(); finish(); }
const fmt = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
function finish() { if (G.task < TASKS.length || G.ducks.size < DUCKS.length || G.won) return; G.won = true; let b = Infinity; try { b = +localStorage.getItem('farm3best') || Infinity; if (G.t < b) localStorage.setItem('farm3best', G.t); } catch { } setTimeout(() => { toast('Everything found in ' + fmt(G.t), G.t < b ? 'New best time. The whole farm is yours.' : 'Best time: ' + fmt(b)); sfx('good', .8); }, 4300); }
function hud() {
  $('tasks').innerHTML = TASKS.map((t, i) => `<li class="${i < G.task ? 'ok' : i === G.task ? 'now' : ''}">${t.t}</li>`).join(''); $('dn').textContent = `${G.ducks.size} of ${DUCKS.length} ducks`; $('ducks').innerHTML = DUCKS.map((_, i) => `<i class="${G.ducks.has(i) ? 'ok' : ''}"></i>`).join('');
  const named = new Set(ROOMS.map(r => r.n)).size; $('rn').textContent = `${G.seen.size} of ${named} rooms visited`; $('hint').textContent = (i => i < 0 ? 'All ducks found.' : 'Duck hint: ' + DUCKS[i][3])(DUCKS.findIndex((_, i) => !G.ducks.has(i)));
}
let useFn = null;
function interact() {
  let label = ''; useFn = null; if (G.car) { useFn = () => leaveCar(); $('use').classList.add('on'); $('usel').textContent = 'Get out'; return; } const t = TASKS[G.task]; duckMeshes.forEach((m, i) => { if (G.ducks.has(i)) return; const d = Math.hypot(m.position.x - G.x, m.position.z - G.z), dy = Math.abs(m.position.y - G.y - .6); if (d < 2 && dy < 1.9) { label = 'Pick up the duck'; useFn = () => { G.ducks.add(i); scene.remove(m); sfx('quack', .9); hud(); toast('Duck found', `${G.ducks.size} of ${DUCKS.length}`); duckTalk(G.ducks.size); G.shadow = null; finish(); }; } else if (d < 9 && dy < 2 && Math.random() < .004) sfx('quack', .35 * (1 - d / 9)); });
  if (t) { const [x, z] = P(t.at[0], t.at[1]); if (!useFn && t.use && Math.hypot(x - G.x, z - G.z) < t.r && Math.abs(t.at[2] - G.y) < 1) { label = t.use; useFn = taskDone; } if (t.room && G.room?.n === t.room) taskDone(); if (t.swim && G.swim) taskDone(); }
  if (!useFn && G.room?.n === 'Lunch room' && G.boost <= 0) { const [x, z] = P(172, 368); if (Math.hypot(x - G.x, z - G.z) < 1.8) { label = 'Make a coffee'; useFn = () => { G.boost = 60; sfx('coffee', .7); toast('Coffee', 'You walk faster for a minute.'); }; } }
  if (!useFn) { const l = liftUse(); if (l) [label, useFn] = l; }
  if (!useFn) { const l = extraUse(); if (l) [label, useFn] = l; }
  $('use').classList.toggle('on', !!useFn); $('usel').textContent = label;
}

/* ---------- map ---------- */
const levelOf = y => y < -.4 ? -1 : y < 2.6 ? 0 : y < 5.6 ? 1 : 2; const LNAME = { '-1': 'Basement', 0: 'Ground floor', 1: 'First floor', 2: 'Second floor' };
function drawPlan(g, l, s, ox, oy, labels) { // s = px per metre
  const X = v => ox + v * s, path = p => { g.beginPath(); p.forEach((a, i) => g[i ? 'lineTo' : 'moveTo'](X(a[0]), oy + a[1] * s)); g.closePath(); };
  g.fillStyle = '#fff'; path(OUTM); g.fillStyle = 'rgba(255,255,255,.96)'; g.fill(); path(PM(COURT)); g.fillStyle = l ? '#eef1ee' : '#e9ece6'; g.fill();
  if (l < 1) { path(PM(POOL)); g.fillStyle = '#8fdcf5'; g.fill(); } g.fillStyle = '#a9c39a'; for (const [x, y, r] of TREES) { const [a, b] = P(x, y); g.beginPath(); g.arc(X(a), oy + b * s, r * S * s, 0, 7); g.fill(); }
  for (const r of ROOMS) if (r.l === l) { path(PM(r.q)); g.fillStyle = r.c; g.fill(); }
  g.strokeStyle = '#3f4a51'; g.lineCap = 'butt'; for (const w of MAPW) if (w.l === l) { const d = [(w.b[0] - w.a[0]) / w.len, (w.b[1] - w.a[1]) / w.len]; let u = 0; g.lineWidth = Math.max(1.2, w.t * s); const seg = (p, q) => { g.beginPath(); g.moveTo(X(w.a[0] + d[0] * p), oy + (w.a[1] + d[1] * p) * s); g.lineTo(X(w.a[0] + d[0] * q), oy + (w.a[1] + d[1] * q) * s); g.stroke(); }; for (const o of [...w.ops].sort((a, b) => a[1] - b[1])) { seg(u, o[1]); if (o[0] === 'w' || o[0] === 'g') { const k = g.lineWidth; g.lineWidth = Math.max(1, k * .35); seg(o[1], o[2]); g.lineWidth = k; } u = o[2]; } seg(u, w.len); }
  if (labels) { g.textAlign = 'center'; g.fillStyle = '#1d2429'; const area = r => { const f = PM(r.q); return Math.hypot(f[1][0] - f[0][0], f[1][1] - f[0][1]) * Math.hypot(f[2][0] - f[1][0], f[2][1] - f[1][1]); }, used = []; /* small maps: big rooms get their name first, names that would overlap are left out */ for (const r of s < 11 ? [...ROOMS].sort((a, b) => area(b) - area(a)) : ROOMS) if (r.l === l && r.n !== 'Toilets') { const f = PM(r.q), cx = (f[0][0] + f[2][0]) / 2, cz = (f[0][1] + f[2][1]) / 2, w = Math.hypot(f[1][0] - f[0][0], f[1][1] - f[0][1]) * s; const words = (r.code && /^[A-D]\./.test(r.code) ? r.n : r.n.replace('Open space ', '')).split(' '), lines = []; g.font = `600 ${Math.max(12, Math.min(19, s * 1.35))}px Caveat, cursive`; let cur = ''; for (const q of words) { if (g.measureText(cur + ' ' + q).width > w && cur) { lines.push(cur); cur = q; } else cur = cur ? cur + ' ' + q : q; } lines.push(cur); const lh = Math.max(11, s * 1.15); if (s < 11) { const hw = Math.max(...lines.map(t => g.measureText(t).width)) / 2 + 1, hh = lines.length * lh / 2, x = X(cx), y = oy + cz * s; if (used.some(u => Math.abs(u[0] - x) < u[2] + hw && Math.abs(u[1] - y) < u[3] + hh)) continue; used.push([x, y, hw, hh]); } lines.forEach((t, i) => g.fillText(t, X(cx), oy + cz * s + (i - (lines.length - 1) / 2) * lh + 5)); } }
}
const POOLM = PM(POOL), levelAt = o => o.y < -.4 && inPoly(POOLM, o.x, o.z) ? 0 : levelOf(o.y); // the pool is as deep as the basement but belongs to the ground floor
// Other players on both maps: green dot and name, faded with an arrow when they are on another floor
function mapPeople(l) { return [...NET.others.values()].filter(o => o.x !== undefined && o.s?.[5] !== 3).map(o => ({ o, d: levelAt(o) - l })).sort((a, b) => !!a.d - !!b.d); }
function mapName(g, text, x, y, r, px, W, H, used, round) { // skipped when it would cover a name that is already there
  g.font = `600 ${px}px system-ui, sans-serif`; const w = g.measureText(text).width, h = px * 1.15; let u = x - w / 2, v = y - r - h; if (v < (round ? H * .1 : 2)) v = y + r + 2; if (v + h > H) return;
  let e = W / 2; if (round) e = Math.sqrt(Math.max(0, e * e - Math.max(Math.abs(v - e), Math.abs(v + h - e)) ** 2)); u = Math.max(W / 2 - e + 4, Math.min(W / 2 + e - w - 4, u));
  if (used.some(q => u < q[0] + q[2] && u + w > q[0] && v < q[1] + q[3] && v + h > q[1])) return; used.push([u, v, w, h]);
  g.textAlign = 'left'; g.textBaseline = 'top'; g.lineJoin = 'round'; g.lineWidth = px * .3; g.strokeStyle = '#fff'; g.strokeText(text, u, v); g.fillStyle = '#0b5a50'; g.fillText(text, u, v);
}
const mini = {}; function miniMap() {
  const l = levelAt(G), c = $('mini'), g = c.getContext('2d'), D = Math.min(2, devicePixelRatio), W = 190 * D; if (c.width !== W) c.width = c.height = W; if (!mini[l]) { const m = mini[l] = document.createElement('canvas'); m.width = m.height = 1400; drawPlan(m.getContext('2d'), l, 14, 700, 700); }
  g.clearRect(0, 0, W, W); g.save(); const z = 6.4 * D / 14; g.translate(W / 2, W / 2); g.scale(z, z); g.drawImage(mini[l], -700 - G.x * 14, -700 - G.z * 14); g.restore(); const mk = (x, z0, co) => { let dx = (x - G.x) * 6.4 * D, dy = (z0 - G.z) * 6.4 * D, r = Math.hypot(dx, dy), m = W / 2 - 12 * D; if (r > m) { dx *= m / r; dy *= m / r; } g.fillStyle = co; g.beginPath(); g.arc(W / 2 + dx, W / 2 + dy, 5 * D, 0, 7); g.fill(); g.lineWidth = 2 * D; g.strokeStyle = '#fff'; g.stroke(); return [W / 2 + dx, W / 2 + dy]; };
  const t = TASKS[G.task]; if (t) mk(...P(t.at[0], t.at[1]), '#e6452f'); const names = []; for (const { o, d } of mapPeople(l)) { g.globalAlpha = d ? .55 : 1; const [x, y] = mk(o.x, o.z, '#12b5a2'), n = o.name.length > 10 ? o.name.slice(0, 9) + '…' : o.name; mapName(g, (d > 0 ? '↑ ' : d < 0 ? '↓ ' : '') + n, x, y, 7 * D, 11 * D, W, W, names, true); } g.globalAlpha = 1; if (FB.p && !FB.off && (FB.t !== null && FB.t >= 0)) mk(FB.x, FB.z, '#111'); g.translate(W / 2, W / 2); g.rotate(-G.yaw); g.fillStyle = '#714b67'; g.strokeStyle = '#fff'; g.lineWidth = 2 * D; g.beginPath(); g.moveTo(0, -9 * D); g.lineTo(6.5 * D, 7 * D); g.lineTo(0, 3.5 * D); g.lineTo(-6.5 * D, 7 * D); g.closePath(); g.fill(); g.stroke(); g.setTransform(1, 0, 0, 1, 0, 0);
}
const mapB = document.createElement('canvas'); let mapL = 0, mapS = 1, mapO = [0, 0];
function drawMap() { const c = $('map'), b = c.getBoundingClientRect(), D = Math.min(2, devicePixelRatio); mapB.width = c.width = b.width * D; mapB.height = c.height = b.height * D; const g = mapB.getContext('2d'); g.scale(D, D); mapS = Math.min(b.width / 73, b.height / 53); mapO = [b.width / 2 + 1.0 * mapS, b.height / 2 + .5 * mapS]; drawPlan(g, mapL, mapS, ...mapO, true); mapDots(); document.querySelectorAll('#floors button').forEach(q => q.setAttribute('aria-pressed', +q.dataset.l === mapL)); }
function mapDots() { // the plan is drawn once, the people on it several times a second
  const c = $('map'), g = c.getContext('2d'), D = Math.min(2, devicePixelRatio), W = c.width / D, H = c.height / D, names = []; if (!c.width || !mapB.width) return; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); g.drawImage(mapB, 0, 0); g.scale(D, D);
  for (const { o, d } of mapPeople(mapL)) { const x = Math.max(9, Math.min(W - 9, mapO[0] + o.x * mapS)), y = Math.max(9, Math.min(H - 9, mapO[1] + o.z * mapS)); g.globalAlpha = d ? .55 : 1; g.fillStyle = '#12b5a2'; g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 3; g.stroke(); mapName(g, o.name + (d ? ' (' + LNAME[levelAt(o)].toLowerCase() + ')' : ''), x, y, 9, 14, W, H, names); } g.globalAlpha = 1;
  if (levelAt(G) === mapL) { g.fillStyle = '#714b67'; g.beginPath(); g.arc(mapO[0] + G.x * mapS, mapO[1] + G.z * mapS, 7, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 3; g.stroke(); }
}
function openMap(on) { if (on && FB.beat) return; if (on) { mapL = levelAt(G); setMode('map'); requestAnimationFrame(drawMap); } else setMode('play'); }
function teleport(l, x, z) { const r = ROOMS.find(r => r.l === l && inPoly(PM(r.q), x, z)); const y = r ? r.y : l === 0 ? 0 : null; if (y === null) return false; [x, z] = resolve(x, z, y); const f = floorAt(x, z, y + .2); if (f === -Infinity || Math.abs(f - y) > 1.5) return false; if (G.car) leaveCar(true); Object.assign(G, { x, z, y: f, vy: 0, eye: f }); G.shadow = null; return true; }

/* ---------- modes and input ---------- */
function setMode(m) { G.mode = m; if (m !== 'play') carQuiet(); if (m !== 'play') G.joy = null; $('rain').setAttribute('aria-pressed', !!G.rain); document.body.dataset.mode = m; G.keys = {}; if (m === 'play') { lock(); $('view').focus(); } else if (document.pointerLockElement) document.exitPointerLock(); }
function lock() { if (TOUCH) return; try { const p = $('view').requestPointerLock?.(); p?.catch?.(() => { }); } catch { } }
function bind() {
  const v = $('view'), look = (dx, dy) => { G.yaw -= dx * .0021; G.pitch = Math.max(-1.45, Math.min(1.45, G.pitch - dy * .0021)); };
  document.addEventListener('mousemove', e => { if (G.mode === 'play' && (document.pointerLockElement === v || G.drag)) look(Math.max(-150, Math.min(150, e.movementX)), Math.max(-150, Math.min(150, e.movementY))); });
  v.addEventListener('mousedown', () => { if (G.mode !== 'play') return; if (document.pointerLockElement !== v) { G.drag = true; lock(); } }); addEventListener('mouseup', () => G.drag = false);
  document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && G.mode === 'play' && G.wasLocked) setMode('pause'); G.wasLocked = !!document.pointerLockElement; });
  addEventListener('keydown', e => { if (e.repeat || e.metaKey || e.ctrlKey) return; const k = e.code; if (G.mode === 'arcade') return arcKey(e); if (/^(Space|Arrow|Tab)/.test(k) && G.mode === 'play') e.preventDefault(); if (k === 'KeyM' || k === 'Tab') { if (G.mode === 'play') return openMap(true); if (G.mode === 'map' && k === 'KeyM') return openMap(false); } if (k === 'Escape' && G.mode === 'map') return setMode('pause'); if (G.mode !== 'play') return; G.keys[k] = true; if (k === 'KeyE') useFn?.(); if (k === 'KeyT') nextTime(); if (k === 'KeyR') setRain(!G.rain); if (k === 'KeyH') document.body.classList.toggle('nohud'); });
  addEventListener('keyup', e => G.keys[e.code] = false); addEventListener('blur', () => G.keys = {}); addEventListener('resize', size); window.visualViewport?.addEventListener('resize', size);
  $('play').onclick = () => { audioInit(); bigScreen(); G.started = true; NET.name = cleanName($('name').value) || 'Guest ' + (Math.random() * 900 + 100 | 0); try { localStorage.setItem('gr3name', cleanName($('name').value)); } catch { } G.grace = GRACE; spawn(); setMode('play'); hud(); netStart(); }; $('name').onkeydown = e => { if (e.key === 'Enter' && !$('play').disabled) $('play').click(); }; try { $('name').value = localStorage.getItem('gr3name') || ''; } catch { } $('again2').onclick = rehire; $('boss').onclick = () => { bossOff(!FB.off); if (!FB.off) G.grace = GRACE; $('boss').setAttribute('aria-pressed', !FB.off); }; $('resume').onclick = () => { audioInit(); bigScreen(); setMode('play'); }; $('pmap').onclick = () => openMap(true); $('mapx').onclick = () => openMap(false);
  $('again').onclick = () => location.reload(); document.querySelectorAll('[data-time]').forEach(b => b.onclick = () => setTime(b.dataset.time)); document.querySelectorAll('[data-q]').forEach(b => b.onclick = () => { G.quality = +b.dataset.q; size(); marks(); }); $('mute').onclick = () => { G.mute = !G.mute; if (master) master.gain.value = G.mute ? 0 : .55; $('mute').setAttribute('aria-pressed', G.mute); };
  $('map').onclick = e => { const b = e.currentTarget.getBoundingClientRect(); if (teleport(mapL, (e.clientX - b.left - mapO[0]) / mapS, (e.clientY - b.top - mapO[1]) / mapS)) setMode('play'); }; document.querySelectorAll('#floors button').forEach(b => b.onclick = () => { mapL = +b.dataset.l; drawMap(); });
  $('rain').onclick = () => { setRain(!G.rain); $('rain').setAttribute('aria-pressed', G.rain); }; $('tmap').onclick = () => openMap(true); $('tmenu').onclick = () => setMode('pause');
  { const j = $('tjump'); j.addEventListener('pointerdown', e => { e.preventDefault(); G.keys.Space = true; }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) j.addEventListener(n, () => { G.keys.Space = false; }); } $('tduck').onclick = () => { if (G.car) return; G.duck = !G.duck; $('tduck').setAttribute('aria-pressed', G.duck); }; if (TOUCH) { G.quality = 1; document.addEventListener('contextmenu', e => e.preventDefault()); addEventListener('orientationchange', () => setTimeout(size, 250)); }
  // touch: left half walks, right half looks
  const T = {}; v.addEventListener('touchstart', e => { e.preventDefault(); for (const t of e.changedTouches) { const left = t.clientX < innerWidth * .45 && !Object.values(T).some(s => s[2]); T[t.identifier] = [t.clientX, t.clientY, left]; if (left) { const s = $('stick').style; s.left = t.clientX + 'px'; s.top = t.clientY + 'px'; s.bottom = 'auto'; $('stick').classList.add('on'); } } }, { passive: false }); v.addEventListener('touchmove', e => { e.preventDefault(); for (const t of e.changedTouches) { const s = T[t.identifier]; if (!s) continue; const dx = t.clientX - s[0], dy = t.clientY - s[1]; if (s[2]) { const l = Math.hypot(dx, dy), m = Math.min(1, l / 55) / (l || 1); G.joy = [dx * m, dy * m]; G.keys.ShiftLeft = l > 85 && !G.car; const k = Math.min(55, l) / (l || 1); $('knob').style.transform = `translate(${dx * k}px,${dy * k}px)`; $('stick').classList.toggle('run', l > 85); } else { look(dx * 3, dy * 2.6); s[0] = t.clientX; s[1] = t.clientY; } } }, { passive: false }); const end = e => { for (const t of e.changedTouches) { if (T[t.identifier]?.[2]) { G.joy = null; G.keys.ShiftLeft = false; $('stick').removeAttribute('style'); $('stick').className = 'hud'; $('knob').style.transform = ''; } delete T[t.identifier]; } }; v.addEventListener('touchend', end); v.addEventListener('touchcancel', end); $('use').onclick = () => useFn?.(); mobile(); $('arcx').onclick = () => setMode('play'); const av = $('arcv'); av.addEventListener('pointermove', e => { if (AR && (e.buttons || e.pointerType === 'mouse')) AR.x = Math.max(16, Math.min(304, e.offsetX / av.clientWidth * 320)); }); av.addEventListener('pointerdown', () => { if (AR.over) openArcade(); else G.keys.Space = true; }); addEventListener('pointerup', () => { G.keys.Space = false; });
}
const marks = () => { document.querySelectorAll('[data-q]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.q === G.quality)); };
function nextTime() { const k = ['day', 'dusk', 'night']; setTime(k[(k.indexOf(G.tod) + 1) % 3]); }
function size() { const w = innerWidth, h = innerHeight, d = Math.min(devicePixelRatio, (TOUCH ? [1, 1.35, 1.8] : [.8, 1.1, 1.6])[G.quality]); renderer.setPixelRatio(d); renderer.setSize(w, h); composer.setPixelRatio(d); composer.setSize(w, h); gtao.enabled = G.quality > (TOUCH ? 1 : 0); bloom.enabled = G.quality > 0; cam.aspect = w / h; cam.updateProjectionMatrix(); if (G.mode === 'map') drawMap(); }

/* ---------- phones ---------- */
function bigScreen() { // full screen, screen stays on, and voices allowed: phones only grant these from a tap
  if (!TOUCH) return; const d = document.documentElement; if (!document.fullscreenElement) try { d.requestFullscreen?.({ navigationUI: 'hide' })?.catch?.(() => { }); } catch { }
  try { navigator.wakeLock?.request('screen').catch(() => { }); } catch { }
  if (!G.voiceOk && window.speechSynthesis) { G.voiceOk = true; const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); }
}
function mobile() {
  if (!TOUCH) return;
  // a tap made while the other thumb is on the stick never becomes a click, so these buttons listen to the finger itself
  for (const id of ['use', 'tduck', 'tmap', 'tmenu']) $(id).addEventListener('touchstart', e => { e.preventDefault(); if (id === 'tduck' && G.car) G.keys.KeyF = true; else $(id).onclick(e); }, { passive: false });
  for (const n of ['touchend', 'touchcancel']) $('tduck').addEventListener(n, () => { G.keys.KeyF = false; });
  document.addEventListener('gesturestart', e => e.preventDefault()); // no pinch zoom on iPhone
  const wake = () => { if (AC && AC.state !== 'running') AC.resume().catch(() => { }); }; document.addEventListener('touchend', wake); // a phone call or another app stops the sound
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (G.mode === 'play' && !G.dead && !FB.beat) setMode('pause'); AC?.suspend().catch(() => { }); } else wake(); });
  $('view').addEventListener('webglcontextlost', e => { e.preventDefault(); $('lost').hidden = false; }); $('reload').onclick = () => location.reload();
}
function lighten() { // the packed files are unpacked by now: give their memory back
  if (TOUCH) for (const k of ['TEX', 'LEAVES', 'SKY', 'MODELS', 'PEOPLE', 'CARS', 'LIGHT']) window[k] = null;
}

/* ---------- main loop ---------- */
function placeSun() { const p = cam.position, k = G.mode === 'title' ? 70 : 34; const key = Math.round(p.x / 4) + ',' + Math.round(p.z / 4) + k; if (G.shadow === key) return; G.shadow = key; const c = sun.shadow.camera; if (c.right !== k) { c.left = c.bottom = -k; c.right = c.top = k; c.updateProjectionMatrix(); } const t = G.mode === 'title' ? V3(0, 0, 0) : V3(Math.round(p.x / 4) * 4, 0, Math.round(p.z / 4) * 4); sun.target.position.copy(t); sun.position.copy(t).addScaledVector(sun.userData.dir, 120); sun.target.updateMatrixWorld(); renderer.shadowMap.needsUpdate = true; }
function lamps() { const p = cam.position, l = G.y; const near = LAMPS.map(a => [Math.hypot(a[0] - p.x, (a[1] - p.y) * 2.2, a[2] - p.z), a]).sort((a, b) => a[0] - b[0]); const t = TOD[G.tod]; POOLL.forEach((L, i) => { const [d, a] = near[i]; L.position.set(a[0], a[1] - .1, a[2]); L.intensity = (a[3] ? (G.tod === 'day' ? 0 : a[3] > 1 ? 34 : 7) : t.lamp * .5) * Math.max(0, 1 - d / 13); }); }
let last = 0, ft = 16, slow = 0;
function loop(now) {
  requestAnimationFrame(loop); const dt = Math.min(.05, (now - last) / 1000 || .016); ft += (now - last - ft) * .05; last = now; G.frame = (G.frame || 0) + 1; tick(dt, now / 1000); composer.render(dt); cecileDraw(dt);
  if (G.mode === 'play' && G.quality && !G.fixedQ) { slow = ft > 34 ? slow + 1 : 0; if (slow > 150) { G.quality--; slow = 0; ft = 16; size(); marks(); } }
}
function tick(dt, t) {
  if (G.mode === 'title' || G.mode === 'load') { const a = t * .045 + 2.35, r = 58; cam.position.set(Math.cos(a) * r, 27 + Math.sin(t * .1) * 3, Math.sin(a) * r); cam.lookAt(0, 1, 0); }
  else { if (G.mode === 'play') { G.t += dt; if (!G.dead && !FB.beat) movePlayer(dt); smoke(dt); } const b = Math.sin(G.bob * 4.3) * .022 * G.amp || 0, e = (G.eye ?? G.y) + EYE + b - (G.swim ? .15 : 0) - .8 * (G.low || 0); cam.position.set(G.x, e, G.z); cam.rotation.set(G.pitch, G.yaw, Math.sin(G.bob * 2.15) * .0025 * (G.amp || 0), 'YXZ'); if (G.car) carCam(); if (G.dead) deathCam(); else if (FB.beat) beatCam();
    if (G.frame % 6 === 0) { const l = levelAt(G), r = ROOMS.find(r => r.l === l && Math.abs(r.y - G.y) < 1 && inPoly(PM(r.q), G.x, G.z)); if (r !== G.room) { G.room = r; if (r && !G.seen.has(r.n)) { G.seen.add(r.n); hud(); } $('room').textContent = r ? r.n : inPoly(OUTM, G.x, G.z) ? (l === 0 && inPoly(PM(COURT), G.x, G.z) ? 'Courtyard' : 'Corridor') : 'Outside'; const w = r && WING[r.w]; $('wing').textContent = (w ? w[0] + ', ' + w[1] + ' · ' : '') + (r || inPoly(OUTM, G.x, G.z) ? LNAME[l] : 'Grand-Rosière'); $('loc').style.setProperty('--w', w ? w[2] : '#714b67'); } if (G.mode === 'play' && !G.dead && !FB.beat) interact(); $('time').textContent = fmt(G.t); ambience(); if (G.wind) G.wind.gain.value = LOOP.wind ? 0 : r && !r.out ? .012 : .035; if (AC && !LOOP.birds && G.tod !== 'night' && Math.random() < .03) sfx('bird', r && !r.out ? .25 : 1); }
    if (G.mode === 'map') { if (G.frame % 6 === 0) mapDots(); } else if (G.frame % 2 === 0) miniMap(); }
  updateDoors(dt); placeSun(); lamps(); headlights(); crew(dt); folk(dt); others(dt); boss(dt); netSend(performance.now()); moveLift(dt); if (rainM.visible) rainM.material.uniforms.cp.value.copy(cam.position); skyBall.position.copy(cam.position); waterN.offset.set(t * .018, t * .011); WIND.value = t; duckMeshes[0] && (duckMeshes[0].position.y = duckMeshes[0].userData.y - .03 + Math.sin(t * 1.7) * .02, duckMeshes[0].rotation.y = t * .22); $('view').classList.toggle('under', cam.position.y < -.1 && G.swim);
  const T = TASKS[G.task]; pin.visible = G.mode === 'play' && !!T; if (T) { const [x, z] = P(T.at[0], T.at[1]), d = Math.hypot(x - cam.position.x, z - cam.position.z); pin.position.set(x, T.at[2] + 2.15 + Math.sin(t * 2) * .06, z); pin.scale.setScalar(Math.max(.3, d * .032)); }
  cullRooms(cam.position); sortCars(cam.position); traffic(dt); scene.updateMatrixWorld(); probes(dt); // once per frame, not once per render pass
}
async function boot() {
  const bar = (a, t) => { $('bar').style.width = Math.round(a * 100) + '%'; $('msg').textContent = t; }, rest = () => new Promise(r => setTimeout(r, 20));
  try { renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: false, powerPreference: 'high-performance' }); } catch { $('msg').textContent = 'This browser cannot start 3D graphics (WebGL 2). Turn on hardware acceleration, or try Chrome.'; return; }
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false; renderer.toneMapping = THREE.AgXToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
  cam = new THREE.PerspectiveCamera(68, 1, .06, 900); cam.rotation.order = 'YXZ'; pmrem = new THREE.PMREMGenerator(renderer); scene.fog = new THREE.FogExp2('#b9cbdc', .0016);
  OUTM = PM(OUTLINE); await document.fonts?.load('700 40px Caveat').catch(() => { });
  await loadTextures(a => bar(a * .3, 'Laying slate, brick and oak')); makeMaterials(); makeKinds(); makeArt(); makePlantKinds(); await loadCars(); rustCar(); roadData(); await loadModels(a => bar(.3 + a * .12, 'Carrying in the furniture')); await loadPeople(a => bar(.42 + a * .06, 'Colleagues are arriving'));
  bar(.5, 'Raising the roofs'); await rest(); buildRoofs(); buildSpecialRoofs(); buildWalls(); buildFloors(); buildStairs(); bar(.62, 'Planting the garden'); await rest(); buildGarden(); buildTerrain(); bar(.72, 'Setting up the desks'); await rest(); furnish(); buildLift(); flushBuckets(); placeFolkThings(); flushInstances(); contactShadows(); buildFleet(); buildTraffic(); buildDoors(); buildDucks(); shapes(); placePeople(); buildRain(); dressMaterials(); await loadLight(); loadVis();
  skyBall = new THREE.Mesh(new THREE.SphereGeometry(700, 48, 32), new THREE.MeshBasicMaterial({ side: 2, fog: false, depthWrite: false })); skyBall.scale.x = -1; skyBall.renderOrder = -10; skyBall.frustumCulled = false; skyBall.userData.noAO = 1; scene.add(skyBall);
  let k = 0; for (const n of Object.keys(TOD)) { await buildEnv(n); bar(.8 + .05 * ++k, 'Hanging the sky'); await rest(); }
  sun = new THREE.DirectionalLight('#fff', 4); sun.castShadow = true; sun.shadow.mapSize.setScalar(TOUCH ? 2048 : 4096); sun.shadow.camera.near = 20; sun.shadow.camera.far = 260; sun.shadow.bias = -.00025; sun.shadow.normalBias = .035; sun.shadow.radius = 2.2; scene.add(sun, sun.target);
  for (let i = 0; i < 8; i++) { const l = new THREE.PointLight('#ffdcae', 0, 8.5, 1.7); POOLL.push(l); scene.add(l); }
  { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#e6452f'; g.beginPath(); g.arc(64, 48, 34, .5, Math.PI - .5, true); g.lineTo(64, 118); g.closePath(); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(64, 48, 14, 0, 7); g.fill(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; pin = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, depthWrite: false, fog: false, opacity: .92 })); pin.center.set(.5, .08); pin.renderOrder = 50; pin.userData.noAO = 1; scene.add(pin); }
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }); composer = new THREE.EffectComposer(renderer, rt); composer.addPass(new THREE.RenderPass(scene, cam)); gtao = new THREE.GTAOPass(scene, cam, 4, 4); gtao.updateGtaoMaterial({ radius: .55, distanceExponent: 1.4, thickness: 1, scale: 1.15, samples: 12, screenSpaceRadius: false }); gtao.blendIntensity = .95; composer.addPass(gtao);
  const ov = gtao.overrideVisibility; gtao.overrideVisibility = function () { ov.call(this); scene.traverse(o => { if (o.isSprite || o.userData.noAO || (o.isMesh && (o.material.transparent || o.material.alphaTest > 0 || o.material.name === 'blade'))) { if (!this._visibilityCache.has(o)) this._visibilityCache.set(o, o.visible); o.visible = false; } }); };
  bloom = new THREE.UnrealBloomPass(new THREE.Vector2(256, 256), .12, .5, 1.6); composer.addPass(bloom); composer.addPass(new THREE.OutputPass()); probeInit(); fastAO();
  bossInit(); folkInit(); cecileInit(); bind(); size(); marks(); hud(); setTime('day'); spawn(); statics.traverse(o => { o.matrixAutoUpdate = false; }); statics.updateMatrixWorld(true); bar(.97, 'Opening the gate'); await rest(); G.mode = 'title'; tick(.016, 0); composer.render(.016); bar(1, ''); setMode('title'); scene.matrixWorldAutoUpdate = false; $('play').disabled = false; window.READY = true; lighten(); requestAnimationFrame(loop);
}
boot();
