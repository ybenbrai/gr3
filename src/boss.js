/* Fabien: goes round the farm, and ten seconds after you start he comes looking for you. */
const FB = { x: 0, y: 0, z: 0, ry: 0, sp: 0, t: null, see: false, know: null, search: 0, shout: 0, off: false, path: null, i: 0, think: 0, lost: 9, say: 3, caught: 0 };
const GRACE = 10, SEEK = 2.1, CHASE = 2.9, STROLL = 1.3; // seconds, then metres per second: you walk at 3.3
const AI = 'AI AI AI AI AI AI', SHOUTS = ['Go back to work!', AI, 'Hey! Go back to work!', AI, 'I see you! Go back to work!', AI];

/* ---------- where a person can walk: spread out from the entrance with the game's own collisions, a little per frame ---------- */
const NAV = { X: [], Y: [], Z: [], E: [], cell: new Map(), i: 0, st: .25, done: false };
function asBody(x, y, z, fn) { const k = [G.x, G.y, G.z, G.vy, G.ground, G.low]; G.x = x; G.y = y; G.z = z; G.vy = 0; G.ground = true; G.low = 0; const r = fn(); [G.x, G.y, G.z, G.vy, G.ground, G.low] = k; return r; }
const cellKey = (i, k) => (i + 1000) * 4000 + k + 1000;
function navNode(i, k, y, make) { // a step and the floor under it are different places
  const q = cellKey(i, k), l = NAV.cell.get(q), tol = make ? .16 : .45; let b = -1, bd = tol; if (l) for (const n of l) { const d = Math.abs(NAV.Y[n] - y); if (d < bd) { bd = d; b = n; } } if (b >= 0 || !make) return b; const n = NAV.X.length; NAV.X.push(i * NAV.st); NAV.Z.push(k * NAV.st); NAV.Y.push(y); NAV.E.push(-1, -1, -1, -1); l ? l.push(n) : NAV.cell.set(q, [n]); return n; }
function navGrow(ms) {
  if (NAV.done) return; const end = performance.now() + ms, st = NAV.st; if (!NAV.X.length) { const [x, z] = P(396, 128); navNode(Math.round(x / st), Math.round(z / st), groundH(x, z), true); }
  while (NAV.i < NAV.X.length) {
    const n = NAV.i++, x = NAV.X[n], y = NAV.Y[n], z = NAV.Z[n], i = Math.round(x / st), k = Math.round(z / st);
    [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([a, b], d) => { if (Math.abs(i + a) * st > 58 || Math.abs(k + b) * st > 48) return; const f = asBody(x, y, z, () => { stepMove(a * st, b * st); return Math.hypot(G.x - x - a * st, G.z - z - b * st) > .12 ? null : floorAt(x + a * st, z + b * st, G.y, .15); }); if (f === null || f === -Infinity) return; NAV.E[n * 4 + d] = navNode(i + a, k + b, f, true); });
    if ((n & 15) === 0 && performance.now() > end) return;
  } NAV.done = true;
}
function navNear(x, y, z) { const i = Math.round(x / NAV.st), k = Math.round(z / NAV.st), L = []; for (let a = -4; a <= 4; a++) for (let c = -4; c <= 4; c++) { const n = navNode(i + a, k + c, y); if (n >= 0) L.push([Math.hypot(NAV.X[n] - x, NAV.Z[n] - z) + Math.abs(NAV.Y[n] - y), n]); } return L.sort((a, b) => a[0] - b[0]).map(q => q[1]); }
const navAt = (x, y, z) => navNear(x, y, z)[0] ?? -1;
function navPath(a, b) {
  const N = NAV.X.length; if (a < 0 || b < 0) return null; if (!NAV.from || NAV.from.length < N) { NAV.from = new Int32Array(N + 20000); NAV.mark = new Int32Array(N + 20000); NAV.q = new Int32Array(N + 20000); NAV.shut = new Int32Array(N + 20000); NAV.run = 0; }
  const F = NAV.from, M = NAV.mark, D = NAV.q, S = NAV.shut, r = ++NAV.run, bx = NAV.X[b], bz = NAV.Z[b], far = n => Math.abs(NAV.X[n] - bx) + Math.abs(NAV.Z[n] - bz); let now = [a], next = [], used = 0; M[a] = r; F[a] = -1; D[a] = 0;
  for (;;) { if (!now.length) { if (!next.length) { D.used = used; return null; } [now, next] = [next, now]; } const n = now.pop(); if (S[n] === r) continue; S[n] = r; used++; if (n === b) { const p = []; for (let q = b; q >= 0; q = F[q]) p.push(q); return p.reverse(); } for (let d = 0; d < 4; d++) { const m = NAV.E[n * 4 + d]; if (m >= 0 && S[m] !== r && (M[m] !== r || D[m] > D[n] + 1)) { M[m] = r; F[m] = n; D[m] = D[n] + 1; (far(m) < far(n) ? now : next).push(m); } } } // steps towards the goal first, the others wait: the way is as short as before, but only a small part of the building is searched
}
const straight = (x, y, z, n) => asBody(x, y, z, () => { const X = NAV.X[n], Z = NAV.Z[n], L = Math.ceil(Math.hypot(X - x, Z - z) / .12); for (let i = 0; i < L; i++) { stepMove((X - x) / L, (Z - z) / L); const f = floorAt(G.x, G.z, G.y, .15); if (f < G.y - .2) return false; G.y = f; } /* never over the edge of a stair or a landing */ return Math.hypot(G.x - X, G.z - Z) < .15 && Math.abs(G.y - NAV.Y[n]) < .2; });
/* is there a wall between two pairs of eyes? */
function clearView(a, b, head = 1.5) { if (Math.abs(a.y - b.y) > 2) return false; const L = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(L / .2); for (let i = 1; i < n; i++) { const t = i / n, x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t, y = a.y + 1.6 + (b.y + head - a.y - 1.6) * t; for (const c of GRID.get(gk(x, z)) || []) { if (c.y0 > y || c.y1 < y) continue; const dx = x - c.cx, dz = z - c.cz; if (Math.abs(dx * c.ux + dz * c.uz) < c.hw && Math.abs(-dx * c.uz + dz * c.ux) < c.hd) return false; } } return true; }

/* ---------- labels over heads ---------- */
function sign(text, bg, fg = '#fff', px = 54) { const c = document.createElement('canvas'), g = c.getContext('2d'), f = `700 ${px}px system-ui,sans-serif`; g.font = f; const w = Math.ceil(g.measureText(text).width) + 56, h = px + 40; c.width = w; c.height = h; g.font = f; g.fillStyle = bg; g.beginPath(); g.roundRect(2, 2, w - 4, h - 4, 26); g.fill(); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 3); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false, toneMapped: false })); s.userData = { noAO: 1, ar: w / h }; s.renderOrder = 6; return s; }
const nameTag = (n, bg) => { const s = sign(n, bg); s.position.y = 2.02; return s; };
function tagSize(s, p, big = 1) { const d = Math.hypot(p.x - cam.position.x, p.z - cam.position.z), h = .17 * big * Math.max(1, d / 7); s.scale.set(h * s.userData.ar, h, 1); }

/* ---------- a figure moved from outside: Fabien and the other players ---------- */
const striding = p => { const c = PEEPS.clips[PEEPS[p.kind].sex + '_run']; p.acts.run = p.mx.clipAction(c); p.acts.run.play(); p.acts.run.setEffectiveWeight(0); p.w = [1, 0, 0]; };
function stride(p, dt, sp) { // stand, walk or run, as fast as the ground goes by
  sp = Math.abs(sp); const k = sp < .15 ? 0 : sp < 2.4 ? 1 : 2, C = PEEPS.clips, s = PEEPS[p.kind].sex, A = [p.acts.idle, p.acts.walk, p.acts.run]; p.w = p.w.map((w, i) => w + ((i === k ? 1 : 0) - w) * Math.min(1, dt * 8)); A.forEach((a, i) => a.setEffectiveWeight(p.w[i])); A[1].timeScale = Math.max(.6, sp / (C[s + '_walk'].speed || 1.35)); A[2].timeScale = Math.max(.6, sp / (C[s + '_run'].speed || 3.3)); p.mx.update(dt);
}
function puppet(p, dt, x, y, z, ry, sp) {
  if (!p.parts) { const M = PEEPS[p.kind].mats; p.parts = []; p.g.traverse(m => { if (m.isMesh) for (const q of ['body', 'head', 'opacity']) if (m.material === M[q + 'x'] || m.material === M[q + 'i']) p.parts.push([m, M[q + 'i'], M[q + 'x']]); }); striding(p); p.inside = null; }
  Object.assign(p, { x, y, z, ry }); p.g.position.set(x, y, z); p.g.rotation.y = ry; const inn = inPoly(OUTM, x, z) && !inPoly(PM(COURT), x, z) || !!p.loose && farmIn(x, z); if (inn !== p.inside) { p.inside = inn; for (const [m, a, b] of p.parts) m.material = inn ? a : b; }
  const c = cam.position, dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz), vis = !p.hide && d < 130 && (d < 3 || -dx * Math.sin(G.yaw) - dz * Math.cos(G.yaw) > .3 * d || !!inCar() || !!G.dead); if (vis !== !!p.g.parent) vis ? scene.add(p.g) : scene.remove(p.g); if (vis) stride(p, dt, sp);
}

/* ---------- Fabien ---------- */
function bossInit() {
  const [x, z] = P(402, 420); Object.assign(FB, { x, z, y: floorAt(x, z, 1) }); FB.p = person('Fabien', 'walk', x, FB.y, z, 0, true, { boss: 1 }); FB.p.g.children[0].scale.multiply(V3(1.15, 1.06, 1.15)); FB.p.g.add(FB.tag = nameTag('Fabien', '#714B67')); FB.tag.position.y = 2.14; FB.words = [...SHOUTS, 'You are fired!'].map(t => { const s = t === AI ? sign(t, '#b3261e') : sign(t, '#fffdf8', '#1d2429'); s.position.y = 2.5; s.visible = false; FB.p.g.add(s); return s; });
}
const bossHost = () => { let id = NET.id && G.mode === 'play' ? NET.id : Infinity; const now = performance.now(); for (const o of NET.others.values()) if (o.s?.[5] && o.s[5] !== 3 && now - o.last < 4000) id = Math.min(id, o.id); return id === Infinity ? NET.id : id; }; // the player who joined first moves him for everybody
function prey() { const a = []; if (G.mode === 'play' && !G.dead && G.grace <= 0 && !FB.off && !playing()) a.push({ id: NET.id, x: G.x, y: G.y, z: G.z, low: G.low > .5 && !inCar(), loud: performance.now() - GUN.last < 1500 || (G.ride ? false : G.car ? !!G.car.horn : Math.hypot(G.sx || 0, G.sz || 0) > 4.5) }); for (const o of NET.others.values()) if ((o.s?.[5] === 1 || o.s?.[5] === 4) && performance.now() - o.last < 4000) a.push({ id: o.id, x: o.s[0], y: o.s[1], z: o.s[2], low: o.s[5] === 4, loud: o.s[6] < 0 && o.s[4] > 4.5 || performance.now() - o.gunAt < 1500 }); return a; }
/* what he can really see: in front of him, not too far, and nothing in between */
function spots(t) { const d = Math.hypot(t.x - FB.x, t.z - FB.z); if (Math.abs(t.y - FB.y) > 2 || d > (G.tod === 'night' ? 20 : 38)) return false; const front = Math.cos(Math.atan2(t.x - FB.x, t.z - FB.z) - FB.ry); return (d < (t.low ? 1.1 : 2) || front > (FB.see && FB.t === t.id ? -.2 : .3)) && clearView(FB, t, t.low ? .6 : 1.5); }
function bossGo(...goal) { // some spots at the edge of a step lead nowhere: then the next one is tried, at both ends
  FB.i = 0; FB.path = null; const from = navNear(FB.x, FB.y, FB.z).slice(0, 6), to = goal.length > 1 ? navNear(...goal).slice(0, 5) : goal; let k = 0;
  for (const b of to) { for (const a of from) { if (FB.path = navPath(a, b)) return true; if (NAV.q.used > 3000) break; } if (++k > 4) break; } return false;
}
const dist = t => Math.hypot(t.x - FB.x, t.z - FB.z) + Math.abs(t.y - FB.y) * 3, SEARCH = 14;
const spiral = () => Math.hypot(FB.x - SP.x, FB.z - SP.z) < SPIRAL.r1 + .5; // steep: there he follows the steps one by one
function bossThink(dt) { // FB.know: the last place he saw or heard somebody. He never knows more than that
  const T = prey(); FB.met ??= new Set(); for (const id of FB.met) if (!T.some(t => t.id === id)) FB.met.delete(id);
  for (const t of T) if (!FB.met.has(t.id)) { FB.met.add(t.id); if (!FB.see) { FB.t = t.id; FB.know = { x: t.x, y: t.y, z: t.z }; FB.search = SEARCH; } } // the hunt begins where you were standing
  FB.look = (FB.look || 0) - dt; FB.think -= dt; let t = T.find(q => q.id === FB.t);
  if (FB.look <= 0) {
    FB.look = .15; const b = T.filter(spots).sort((a, c) => dist(a) - (a.id === FB.t ? 6 : 0) - dist(c) + (c.id === FB.t ? 6 : 0))[0], was = FB.see;
    FB.notice = Math.max(0, Math.min(1, (FB.notice || 0) + (b ? .15 * (dist(b) < 7 ? 8 : dist(b) < 18 ? 2.5 : 1.2) : -.12))); // far away it takes him a moment
    FB.see = !!b && (FB.notice >= .9 || was); if (FB.see) { t = b; FB.t = b.id; FB.lost = 0; if (!was) { FB.think = 0; FB.say = Math.min(FB.say, .2); } }
    else { const n = T.filter(q => q.loud && dist(q) < (q.id === NET.id && G.car ? 30 : 9)).sort((a, c) => dist(a) - dist(c))[0]; if (n) { FB.t = n.id; FB.know = { x: n.x, y: n.y, z: n.z }; FB.search = SEARCH; } } // running and hooting can be heard
  }
  if (!T.length) { FB.see = false; FB.know = null; } if (!FB.see) FB.lost += dt;
  if (t && (FB.see || FB.lost < .7) && FB.met.has(t.id) && FB.know !== undefined && (FB.see || FB.know)) { FB.know = { x: t.x, y: t.y, z: t.z }; FB.search = SEARCH; }
  const near = FB.see && dist(t) < .9; let direct = false, want = STROLL;
  if (FB.know && FB.search === SEARCH) { // after you, or to where he last saw you
    want = FB.see ? CHASE : SEEK; let lost = false; if (FB.think <= 0 || !FB.path && !FB.see) { FB.think = .45; if (near) FB.path = null; else lost = !bossGo(FB.know.x, FB.know.y, FB.know.z); } direct = FB.see && !FB.path && Math.abs(t.y - FB.y) < 1.4;
    if (!FB.see && (dist(FB.know) < .9 || lost || FB.path?.length < 3)) { FB.search -= .01; FB.path = null; }
  } else if (FB.know) { // you are not there: he looks round the area, then gives up
    want = 1.7; FB.search -= dt; if (FB.search <= 0) { FB.know = null; FB.path = null; if (FB.t === NET.id && T.length) toast('Fabien gave up', 'Stay out of his sight.'); }
    else if (!FB.path) { const a = Math.random() * 6.28, r = 3 + Math.random() * 6, n = navAt(FB.know.x + Math.sin(a) * r, FB.know.y, FB.know.z + Math.cos(a) * r); if (n >= 0) { bossGo(n); if (FB.path?.length > 70) FB.path = null; } FB.ry += dt * 1.6; }
  } else if (!FB.path && FB.think <= 0 && NAV.X.length > 4000) { // his round, often somewhere in your part of the farm
    FB.think = .45; const q = T.length && Math.random() < .6 ? T[Math.random() * T.length | 0] : null, a = Math.random() * 6.28, L = ROOMS.filter(r => !r.farm), r = L[Math.random() * L.length | 0], f = PM(r.q), n = q ? navAt(q.x + Math.sin(a) * 14, q.y, q.z + Math.cos(a) * 14) : navAt((f[0][0] + f[2][0]) / 2, r.y, (f[0][1] + f[2][1]) / 2); if (n >= 0) bossGo(n);
  }
  let gx, gz; if (FB.path) { while (FB.i < FB.path.length - 1 && Math.hypot(NAV.X[FB.path[FB.i]] - FB.x, NAV.Z[FB.path[FB.i]] - FB.z) < .16) FB.i++; // cut corners where the way is clear
    if (FB.aim !== FB.path) { FB.aim = FB.path; FB.cut = 16; } /* one try in each frame, half as far when it fails */ const j = Math.min(FB.path.length - 1, FB.i + (spiral() ? 0 : FB.cut)); /* no short cuts on the spiral stairs */ if (j > FB.i) { if (straight(FB.x, FB.y, FB.z, FB.path[j])) { FB.i = j; FB.cut = 16; } else FB.cut = FB.cut > 1 ? FB.cut >> 1 : 16; } const n = FB.path[FB.i]; gx = NAV.X[n]; gz = NAV.Z[n]; if (FB.i >= FB.path.length - 1 && Math.hypot(gx - FB.x, gz - FB.z) < .16) FB.path = null; }
  else if (direct) { gx = t.x; gz = t.z; }
  let v = 0; if (gx !== undefined) { const dx = gx - FB.x, dz = gz - FB.z, d = Math.hypot(dx, dz); if (d > .02) { v = want; const m = Math.min(d, FB.sp * dt); if (direct) asBody(FB.x, FB.y, FB.z, () => { stepMove(dx / d * m, dz / d * m); FB.x = G.x; FB.z = G.z; }); else { FB.x += dx / d * m; FB.z += dz / d * m; if (spiral()) FB.y += (NAV.Y[FB.path?.[FB.i]] - FB.y) * m / d || 0; } const a = Math.atan2(dx, dz); FB.ry += Math.atan2(Math.sin(a - FB.ry), Math.cos(a - FB.ry)) * Math.min(1, dt * 7); } }
  FB.sp += (v - FB.sp) * Math.min(1, dt * 4); const f = floorAt(FB.x, FB.z, FB.y + .1); if (f > -9 && !(FB.path && spiral()) && !(f < FB.y - .35 && FB.path && NAV.Y[FB.path[FB.i]] > FB.y - .35)) /* a gap between two flights is not a way down */ FB.y += (f - FB.y) * Math.min(1, dt * 12); if (Math.hypot(FB.x, FB.z) > 110 && !FB.see) bossHome();
  FB.say -= dt; if (FB.see && FB.say < 0) { FB.shout++; FB.say = SHOUTS[FB.shout % SHOUTS.length] === AI ? 6 : 2.8; }
}
function bossHome() { const [x, z] = P(402, 420); Object.assign(FB, { x, z, y: floorAt(x, z, 1), path: null, see: false, know: null, notice: 0, search: 0, lost: 9, sp: 0, say: 1 }); }
const SAY = { q: [], now: null, mao: false, wait: 0 }; if (window.speechSynthesis) speechSynthesis.getVoices(); // the first call only starts loading them
const CLIPS = {}; // recorded lines, English with a French accent: assets/voices.js, made by tools/voices.py
function sayClip(text, vol, mad) { // true when there is a recording of it
  const k = window.VOICES?.[text] ? text : mad && window.VOICES?.['*won'] ? '*won' : null; if (!k || !AC) return false; if (SAY.mao && (SAY.now || SAY.q.length) && !mad && SHOUTS.includes(text)) return true; // Fabien does not shout MAO down
  SAY.mao = !!mad; SAY.q = [{ clip: k, text, vol: Math.min(1, vol) }]; sayNext(); return true;
}
function playClip(u, done) {
  const go = b => { if (SAY.now !== u) return; const s = AC.createBufferSource(), g = AC.createGain(); s.buffer = b; g.gain.value = u.vol * 1.5; s.connect(g).connect(master); s.onended = done; s.start(); };
  if (CLIPS[u.clip]) return go(CLIPS[u.clip]); AC.decodeAudioData(Uint8Array.from(atob(VOICES[u.clip]), c => c.charCodeAt(0)).buffer).then(b => go(CLIPS[u.clip] = b), done);
}
function speak(text, vol, lang = 'en', her, mad, again = 0) { // a recording; without one, only voices that live on this computer
  if (!G.mute && vol >= .05 && sayClip(text, vol, mad)) return;
  if (G.mute || vol < .05) return; const S = window.speechSynthesis, V = S ? S.getVoices().filter(v => v.localService && v.lang.toLowerCase().startsWith(lang)) : [];
  if (SAY.mao && (SAY.now || SAY.q.length) && !mad && SHOUTS.includes(text)) return; // Fabien does not shout MAO down
  if (S && !S.getVoices().length && again < 8) { clearTimeout(SAY.wait); SAY.wait = setTimeout(() => speak(text, vol, lang, her, mad, again + 1), 250); return; }
  const pick = re => V.find(v => re.test(v.name)), v = (mad ? pick(/^Grandpa/i) || pick(/Ralph|Fred|Albert/i) : null) || pick(her ? /Samantha|Karen|Moira|Tessa|Zira|Hazel/i : /Daniel|Alex|Fred|David|Thomas|Jacques|\bMale/i) || V[0]; if (!v) { if (mad) laugh(); return; }
  const ai = text === AI, lines = ai ? Array(6).fill('A.I.') : mad ? ['Heh heh heh heh heh!', text.replace(/^He he he\W*/, '')] : [text]; // each A.I. is said on its own, as two letters: in one breath it turns into "yayaya"
  SAY.mao = !!mad; SAY.q = lines.map((t, i) => { const u = new SpeechSynthesisUtterance(t); u.voice = v; u.lang = v.lang; u.pitch = ai ? .45 - i * .07 : mad ? i ? .75 : 1.35 : .8; u.rate = ai ? .85 : mad ? i ? .95 : 1.25 : 1.05; u.volume = Math.min(1, vol); return u; }); sayNext();
}
function sayNext() { // one at a time: stopping a voice that is just starting can silence the browser for good, so the word being said is finished and the rest is dropped
  if (SAY.now || !SAY.q.length) return; const u = SAY.now = SAY.q.shift(), done = () => { if (SAY.now !== u) return; clearTimeout(t); SAY.now = null; sayNext(); }, t = setTimeout(() => { if (SAY.now !== u) return; window.speechSynthesis?.cancel(); setTimeout(done, 400); }, 9000 + u.text.length * 100);
  if (u.clip) return playClip(u, done); u.onend = u.onerror = done; speechSynthesis.speak(u);
}
function laugh() { // without any voice on the device MAO at least laughs
  if (!AC) return; for (let i = 0; i < 6; i++) { const t = AC.currentTime + i * .19, o = AC.createOscillator(), g = AC.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(210 - i * 13, t); o.frequency.exponentialRampToValueAtTime(140 - i * 9, t + .13); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.5, t + .025); g.gain.exponentialRampToValueAtTime(.001, t + .15); for (const [f, q] of [[560, 6], [1750, 9]]) { const b = AC.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; o.connect(b).connect(g); } g.connect(master); o.start(t); o.stop(t + .17); }
}
function boss(dt) {
  if (!FB.p) return; navGrow(G.mode === 'title' ? 4 : .6); const mine = bossHost() === NET.id;
  if (G.mode === 'play' && !G.dead && !FB.off && G.grace > 0) { G.grace -= dt; if (G.grace <= 0) toast('Fabien is looking for you', TOUCH ? 'Get out of his sight and hide. The down arrow makes you crouch.' : 'Get out of his sight and hide. Hold C to crouch.'); }
  if (FB.beat) beating(dt); else if (mine) { if (G.mode === 'play' && !G.dead) bossThink(dt); else FB.sp = 0; }
  else { const f = NET.others.get(bossHost())?.f; if (f) { const k = Math.min(1, dt * 8); if (Math.hypot(f[0] - FB.x, f[2] - FB.z) > 6) [FB.x, FB.y, FB.z] = f; FB.x += (f[0] - FB.x) * k; FB.y += (f[1] - FB.y) * k; FB.z += (f[2] - FB.z) * k; FB.ry += Math.atan2(Math.sin(f[3] - FB.ry), Math.cos(f[3] - FB.ry)) * k; FB.sp = f[4]; FB.t = f[5]; FB.see = f[6] === 1; FB.know = f[6] ? {} : null; if (f[7] > FB.shout || f[7] < FB.shout - 50) FB.shout = f[7]; FB.path = null; } }
  const d = Math.hypot(FB.x - G.x, FB.z - G.z);
  if (FB.heard !== FB.shout) { if (FB.heard !== undefined) { FB.words.forEach(s => s.visible = false); FB.words[FB.shout % SHOUTS.length].visible = true; FB.off2 = SHOUTS[FB.shout % SHOUTS.length] === AI ? 5 : 2.4; if (d < 40 && Math.abs(FB.y - G.y) < 4) speak(SHOUTS[FB.shout % SHOUTS.length], 1.1 - d / 40); } FB.heard = FB.shout; }
  if (FB.off2 > 0 && (FB.off2 -= dt) <= 0) FB.words.forEach(s => s.visible = false);
  puppet(FB.p, dt, FB.x, FB.y, FB.z, FB.ry, FB.sp); tagSize(FB.tag, FB.p, 1.25); FB.words.forEach(s => s.visible && tagSize(s, FB.p, 1.35)); { const k = Math.max(1, Math.hypot(FB.x - cam.position.x, FB.z - cam.position.z) / 7); FB.words.forEach(s => s.position.y = 2.14 + .3 * k); }
  if (G.mode === 'play' && !G.dead && G.grace <= 0 && !FB.off && !playing() && !held() && Math.abs(FB.y - G.y) < 1.1 && (FB.see && FB.t === NET.id || d < .6) && (inCar() ? d < 2.5 && Math.hypot(inCar().v, inCar().u || 0) < 2 : d < .95)) die();
  if (FB.beat && !G.dead) punch();
  { const e = $('eye'), s = FB.off || G.dead || playing() ? 0 : G.grace > 0 ? 0 : FB.see && FB.t === NET.id ? 3 : FB.know && FB.t === NET.id ? 2 : 1; if (e.dataset.s !== '' + s) { e.dataset.s = s; e.textContent = ['', 'Fabien does not see you', 'Fabien is searching for you', 'Fabien sees you!'][s]; } }
  if (G.dead) { G.dead += dt; if (G.dead > 2 && G.mode === 'play') { const s = G.shotBy; if (!s) FB.caught++; $('fh').textContent = s?.ko ? 'Knocked out!' : s ? 'You are out!' : 'You are fired!'; $('again2').textContent = s?.ko ? 'Wake up' : s ? 'Get back up' : 'Apply for the job again'; $('fcount').textContent = s?.ko ? 'Wajih does not like to be stared at.' : s ? s.name + ' got you.' : FB.beat ? 'Nobody touches his BMW.' : FB.caught > 1 ? 'That is ' + FB.caught + ' times today.' : 'Fabien caught you away from your desk.'; setMode('fired'); $('again2').focus(); } }
}
/* ---------- his own BMW: whoever tries the door gets him, his fists and the sack ---------- */
function bossOff(off) { // switched off in the menu: he and his car are gone
  FB.off = off; FB.p.hide = off; for (const c of FLEET) if (c.set.name === 'carRust') { c.by = off ? -1 : 0; const g = c.set.cars.gone; carShade(c.set, c.i, !off); if (off) { g.add(c.i); freeCollider(c); } else if (g.delete(c.i)) collider(c.x, c.z, -c.r, 2.1, .9, c.y, c.y + 1.4); } sortCars(cam.position, true); G.shadow = null;
}
const HITS = [1.15, 1.5, 1.85, 2.2], POW = [];
function pows() { if (!POW.length) for (const t of ['POW!', 'BAM!', 'BONK!']) { const s = sign(t, '#ffc928', '#b3261e', 70); s.visible = false; scene.add(s); POW.push(s); } }
function bossCar() {
  if (held() || G.dead || !FB.p) return; if (inGame()) return toast('Not now', 'You are in the middle of a game.'); let at = null; for (const r of [1, 1.15]) for (const a of [1.3, -1.3, .7, -.7, 2.2, -2.2, 3.1, 0]) { const b = G.yaw + a, x = G.x - Math.sin(b) * r, z = G.z - Math.cos(b) * r, [u, w] = resolve(x, z, G.y); if (!at && Math.hypot(u - x, w - z) < .05 && Math.abs(floorAt(x, z, G.y + .3) - G.y) < .3) at = [x, z]; }
  const [x, z] = at || [G.x + Math.sin(G.yaw) * .85, G.z + Math.cos(G.yaw) * .85]; Object.assign(FB, { x, z, y: floorAt(x, z, G.y + .3), beat: .001, hits: 0, path: null, sp: 0, ry: Math.atan2(G.x - x, G.z - z) }); if (FB.y < -9) FB.y = G.y; G.keys = {}; G.joy = null; G.sx = G.sz = 0; useFn = null; $('use').classList.remove('on'); pows();
  FB.words.forEach(s => s.visible = false); FB.heard = FB.shout; toast('Fabien', 'That is MY BMW! Hands off!'); speak('That is my BMW! Hands off!', 1); sfx('step', 1);
}
function beating(dt) {
  if (G.mode !== 'play' || G.dead) return; FB.beat += dt; G.hit = Math.max(0, (G.hit || 0) - dt * 4); const a = Math.atan2(-(FB.x - G.x), -(FB.z - G.z)); G.yaw += Math.atan2(Math.sin(a - G.yaw), Math.cos(a - G.yaw)) * Math.min(1, dt * 7); G.pitch += (.02 - G.pitch) * Math.min(1, dt * 7);
  if (FB.hits < HITS.length && FB.beat > HITS[FB.hits]) { if (!FB.hits++) $('toast').classList.remove('on'); G.hit = 1; sfx('step', 1); if (AC && !G.mute) tone(170, 45, .16, .35, 'sine'); const s = POW[FB.hits % POW.length], side = FB.hits % 2 ? -.2 : .2, f = [-Math.sin(G.yaw), -Math.cos(G.yaw)]; POW.forEach(q => q.visible = false); s.visible = true; s.position.set(G.x + f[0] * .6 - f[1] * side, G.y + 1.75, G.z + f[1] * .6 + f[0] * side); s.scale.set(.07 * s.userData.ar, .07, 1); }
  if (G.hit < .2) POW.forEach(q => q.visible = false); if (FB.beat > HITS.at(-1) + .3) { POW.forEach(q => q.visible = false); G.hit = 0; die(); }
}
function punch() { // both arms up, one after the other to your nose
  const p = FB.p, F = V3(Math.sin(FB.ry), 0, Math.cos(FB.ry)), R = V3(-F.z, 0, F.x), t = FB.beat, up = Math.min(1, Math.max(0, (t - .35) / .4)); p.g.updateMatrixWorld(true); const N = bones(p).Neck.getWorldPosition(new THREE.Vector3());
  for (const [s, d] of [['R', 1], ['L', -1]]) { let k = 0; HITS.forEach((h, i) => { if ((i % 2 ? 'L' : 'R') === s) k = Math.max(k, 1 - Math.abs(t - h) / .15); }); k = k * k * (3 - 2 * k); reach(p, s, N.clone().addScaledVector(F, .24).addScaledVector(R, .15 * d).add(V3(0, -.03, 0)).lerp(N.clone().addScaledVector(F, .56).addScaledVector(R, .05 * d).add(V3(0, .05, 0)), k), up); }
}
function beatCam() { const h = G.hit || 0, s = FB.hits % 2 ? 1 : -1; cam.rotation.set(G.pitch + .14 * h, G.yaw + .12 * h * s, .2 * h * s, 'YXZ'); cam.position.y -= .06 * h; }
function die() { leaveRide(true); if (G.car) leaveCar(true); G.shotBy = null; G.dead = .001; G.keys = {}; G.joy = null; useFn = null; $('use').classList.remove('on'); FB.words.forEach(s => s.visible = false); FB.words.at(-1).visible = true; FB.off2 = 5; FB.ry = Math.atan2(G.x - FB.x, G.z - FB.z); G.fall = G.yaw; speak('You are fired!', 1); if (AC && !G.mute) { tone(300, 70, .7, .2, 'sawtooth'); setTimeout(() => sfx('step', 1), 450); } }
function deathCam() { const w = G.shotBy?.x === undefined ? FB : G.shotBy, t = Math.min(1, G.dead / .8), e = t * t, a = Math.atan2(-(w.x - G.x), -(w.z - G.z)); G.yaw = G.fall + Math.atan2(Math.sin(a - G.fall), Math.cos(a - G.fall)) * Math.min(1, G.dead * 2.5); cam.position.y = G.y + 1.65 - 1.35 * e; cam.rotation.set(.75 * e, G.yaw, .55 * e, 'YXZ'); }
function rehire() { const shot = G.shotBy; if (shot?.ko) { wajihHome(); Object.assign(G, { pitch: 0, vy: 0, eye: undefined, grace: Math.max(G.grace, 5) }); Object.assign(G, { dead: 0, shotBy: null, sx: 0, sz: 0, low: 0 }); setMode('play'); toast('You wake up', 'Maybe look somewhere else this time.'); return; } spawn(); Object.assign(GUN, { hp: GUN.max, safe: 4 }); hearts(); Object.assign(G, { dead: 0, shotBy: null, grace: GRACE, sx: 0, sz: 0 }); FB.beat = 0; if (!shot && (bossHost() === NET.id || !NET.others.size)) bossHome(); setMode('play'); }
