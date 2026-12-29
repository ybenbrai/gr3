/* Other players: everyone who opens the site walks round the same farm. Without a server the game simply runs alone. */
const NET = { id: 0, ws: null, others: new Map(), t: 0, seen: '', tries: 0, name: '', open: false, sex: '' };
const cleanName = s => String(s || '').replace(/[^\p{L}\p{N} ._'-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 16);
function netStart() {
  const url = window.GR3_SERVER || (/^https?:$/.test(location.protocol) ? location.origin.replace(/^http/, 'ws') + '/ws' : ''); if (!url || NET.ws) return netLabel();
  let w; try { w = new WebSocket(url); } catch { return netLabel(); } NET.ws = w;
  w.onopen = () => { NET.tries = 0; NET.open = true; NET.seen = ''; w.send(JSON.stringify({ t: 'j', n: NET.name, x: NET.sex, ...(GM.on && NET.was ? { was: NET.was, no: GM.g.no } : {}) })); };
  w.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch { return; } netGot(m); };
  w.onclose = () => { NET.ws = null; NET.open = false; if (NET.id) NET.was = NET.id; NET.id = 0; for (const id of [...NET.others.keys()]) netGone(id); netLabel(); if (++NET.tries < 6) setTimeout(netStart, 1500 * 2 ** NET.tries); };
}
function netGot(m) {
  if (m.t === 'w') { if (GM.on && !LOCAL.g) { if (m.g?.no === GM.g.no && m.g.p.some(p => p[0] === m.id)) GM.g = { ...GM.g, own: GM.g.own.map(o => o === NET.was ? m.id : o), boss: GM.g.boss === NET.was ? m.id : GM.g.boss }; else gameEnd({ why: 'gone', k: GM.g.k, p: [], win: [] }); } NET.id = m.id; for (const p of m.p) netJoin(p.id, p.n, p.v, p.x); netLabel(); if (LOCAL.g) { LOCAL.g = null; clearGame(); GM.g = null; GM.mine = false; } if (m.g) gameGot({ t: 'g', g: m.g }); }
  else if (m.t === '+') { netJoin(m.id, m.n, null, m.x); say('', cleanName(m.n) + ' is here.'); netLabel(); }
  else if (m.t === 'g' || m.t === 'e') gameGot(m);
  else if (m.t === 'i') { const o = NET.others.get(m.id); if (o && Array.isArray(m.v)) o.sc = m.v; }
  else if (m.t === '-') { const o = NET.others.get(m.id); if (o) say('', o.name + ' left.'); netGone(m.id); netLabel(); }
  else if (m.t === 'h') { const o = NET.others.get(m.id); if (o) toast(o.name, 'says hello to you!'); }
  else if (m.t === 'c') chatGot(m);
  else if (m.t === 'p') whisperGot(m);
  else if (m.t === 'b' || m.t === 'k') gunGot(m);
  else if (m.t === 's') { const o = NET.others.get(m.id); if (!o || !Array.isArray(m.s)) return; if (m.s[5] === 3 && o.s && o.s[5] !== 3 && !(performance.now() - o.shotAt < 6000)) say('', o.name + ' is fired!'); o.s = m.s; o.last = performance.now(); if (m.f) o.f = m.f; }
}
function netJoin(id, n, v, x) { if (id === NET.id || NET.others.has(id)) return; NET.others.set(id, { id, name: cleanName(n) || 'Guest', sex: x === 'f' || x === 'm' ? x : '', s: null, f: null, last: 0, car: null, sc: Array.isArray(v) ? v : null }); }
function netGone(id) { const o = NET.others.get(id); if (!o) return; dropBody(o); popBubble(o); if (o.car) parkCar(o.car); NET.others.delete(id); }
function netLabel() { const e = $('online'), n = [...NET.others.values()].map(o => o.name); e.textContent = !NET.open ? '' : n.length ? 'Online with ' + n.slice(0, 4).join(', ') + (n.length > 4 ? ' and ' + (n.length - 4) + ' more' : '') : 'Online. Nobody else is here yet.'; }
function dropBody(o) { if (o.p?.stick) scene.remove(o.p.stick); if (o.p) { scene.remove(o.p.g); CREW.splice(CREW.indexOf(o.p), 1); } gunGone(o); if (o.carTag) scene.remove(o.carTag); o.p = o.gun = o.carTag = null; }
const r2 = v => Math.round(v * 100) / 100;
function netSend(now) { // eight times a second while something changes, otherwise a sign of life
  if (!NET.id || NET.ws?.readyState !== 1 || now - NET.t < 125) return; const c = G.car, host = bossHost() === NET.id && G.mode === 'play', md = G.mode === 'fired' || G.dead || G.shuttle ? 3 : G.mode !== 'play' ? 0 : FB.off || G.grace > 0 || playing() ? G.low > .5 && !c ? 5 : 2 : G.low > .5 && !c ? 4 : 1;
  const s = [r2(G.x), r2(G.y), r2(G.z), r2(G.yaw + Math.PI), r2(Math.hypot(G.sx || 0, G.sz || 0)), md, c ? FLEET.indexOf(c) : G.ride ? -2 - FLEET.indexOf(G.ride.car) : -1, ...(c ? [r2(c.r), r2(c.v), r2(c.steer)] : [0, 0, 0]), GUN.on ? r2(G.pitch) : 9], f = host ? [r2(FB.x), r2(FB.y), r2(FB.z), r2(FB.ry), r2(FB.sp), FB.t ?? -1, FB.see ? 1 : FB.know ? 2 : 0, FB.shout] : undefined;
  const k = JSON.stringify([s, f]); if (k === NET.seen && now - NET.t < 1500) return; NET.seen = k; NET.t = now; NET.ws.send(JSON.stringify({ t: 's', s, f }));
}
/* a car somebody else is driving */
function parkCar(c) { if (!c.by) return; c.by = 0; collider(c.x, c.z, -c.r, 2.1, .9, c.y, c.y + 1.4); G.shadow = null; }
function others(dt) {
  for (const o of NET.others.values()) {
    const s = o.s; if (!s) continue; const car = FLEET[s[6]], ease = (a, b, k) => a + (b - a) * Math.min(1, dt * k), turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * Math.min(1, dt * k);
    if (o.car && o.car !== car) { parkCar(o.car); o.car = null; }
    if (car && !o.car) { if (G.car === car) { if (o.id > NET.id) continue; leaveCar(true); toast('Taken', o.name + ' was in that car first.'); } ownBody(car); freeCollider(car); car.by = o.id; o.car = car; }
    if (o.x === undefined || Math.hypot(s[0] - o.x, s[2] - o.z) > 9) [o.x, o.y, o.z, o.ry] = s;
    const ride = s[6] <= -2 ? FLEET[-2 - s[6]] : null; if (ride !== (o.ride || null)) { if (ride && ride === G.car) toast(o.name + ' got in', 'You have a passenger.'); o.ride = ride; }
    const k = car ? 9 : 8, ahead = car ? Math.min(.35, (performance.now() - o.last) / 1000) * s[8] : 0; /* between two messages the car keeps rolling */ o.x = ease(o.x, s[0] + Math.cos(s[7]) * ahead, k); o.y = ease(o.y, s[1], k); o.z = ease(o.z, s[2] - Math.sin(s[7]) * ahead, k); o.ry = turn(o.ry, s[3], 10); o.v = car ? s[8] : s[4];
    if (car) { const c = car; Object.assign(c, { x: o.x, y: o.y, z: o.z, r: turn(c.r, s[7], 9), v: s[8], steer: s[9] }); c.g.position.set(c.x, c.y, c.z); { const g = carGround(c.x, c.z, c.r, c.y), k = Math.min(1, dt * 8); c.pitch = (c.pitch || 0) + ((g?.pitch || 0) - (c.pitch || 0)) * k; c.tip = (c.tip || 0) + ((g?.roll || 0) - (c.tip || 0)) * k; c.g.rotation.set(c.tip, c.r, c.pitch, 'YXZ'); } sway(c, dt, c.v * c.v * Math.tan(c.steer * .4 / (1 + Math.abs(c.v) * .06)) / 2.6); c.roll = (c.roll || 0) - 6 * Math.tanh(c.v / 6) * dt / .345; for (const w of c.wheels) { w.sp.rotation.z = c.roll; if (w.front) w.w.rotation.y = c.steer * .4 / (1 + Math.abs(c.v) * .06); } }
    if (o.p && o.boss !== isBoss(o.id)) dropBody(o); // whoever plays Fabien looks like him
    if (!o.p) { o.boss = isBoss(o.id); const K = Object.keys(PEEPS).filter(k => !SPECIAL.test(k) && (!o.sex || PEEPS[k].sex === o.sex)); const R = roleOf(o.name); o.p = person(o.boss ? 'Fabien' : R ? R.kind : K[o.id % K.length], 'walk', o.x, o.y, o.z, o.ry, true, { net: o, time: 0, ...(R && !o.boss ? { smoke: R.smoke, cyc: R.cyc } : {}) }); if (o.p.smoke) smokeStick(o.p); if (o.boss) o.p.g.children[0].scale.multiply(V3(1.15, 1.06, 1.15)); o.p.g.add(o.tag = nameTag(o.boss ? 'Fabien (' + o.name + ')' : o.name, o.boss ? '#b3261e' : '#0f6f64')); }
    const fell = s[5] === 3 && performance.now() - o.shotAt < 2600 ? Math.min(1, (performance.now() - o.shotAt) / 500) : 0; o.p.hide = !!car || !!ride || s[5] === 3 && !fell || !G.car && !G.ride && Math.hypot(o.x - cam.position.x, o.z - cam.position.z) < .45 && Math.abs(o.y - G.y) < 1.2; /* you never look out from inside a head */ puppet(o.p, dt, o.x, o.y, o.z, o.ry, o.v); if ((s[5] === 4 || s[5] === 5) && o.p.g.parent) crouch(o.p); tagSize(o.tag, o.p); o.tag.visible = !(inGame('boss') && !o.boss); /* no names over hiding places */ o.p.g.rotation.order = 'YXZ'; o.p.g.rotation.x = -1.5 * fell * fell; o.p.g.position.y += .12 * fell;
    if (o.p.stick) { const on = !!o.p.g.parent && !fell && !(s[5] >= 4) && !(Math.abs(s[10]) < 2) && !inGame('boss'); o.p.stick.visible = on; if (on) { o.p.time += dt; smoking(o.p, dt); } } armed(o, dt);
    // people in a car are not drawn, so their names float above it
    const inn = car || ride; if (inn && !o.carTag) { o.carTag = o.tag.clone(); scene.add(o.carTag); } if (o.carTag) { o.carTag.visible = !!inn && s[5] !== 3 && inn !== G.car; if (inn) { const n = car ? 0 : 1 + riders(inn).indexOf(o); tagSize(o.carTag, inn); o.carTag.position.set(inn.x, inn.y + 1.75 + (n + .5) * o.carTag.scale.y * 1.15, inn.z); } }
  }
  const R = G.ride; if (R && G.mode !== 'title') { const o = NET.others.get(R.id); if (!o || o.car !== R.car) { leaveRide(true); toast('End of the ride', (o ? o.name : 'The driver') + ' got out.'); } }
}
/* ---------- riding along in somebody else's car ---------- */
const riders = c => [...NET.others.values()].filter(o => o.ride === c), inCar = () => G.car || G.ride?.car || null;
function rideUse() {
  if (playing()) return null; // E next to a car that somebody is driving
  let best = null, bd = 3.6; for (const o of NET.others.values()) if (o.car && Math.abs(o.v) < 9 && Math.abs(o.car.y - G.y) < 1.2) { const d = Math.hypot(o.car.x - G.x, o.car.z - G.z); if (d < bd) { bd = d; best = o; } }
  if (!best) return null; const n = riders(best.car).length; return n > 2 ? ['The car is full', () => toast('Full', 'There are four seats.')] : ['Ride with ' + best.name, () => enterRide(best, n)];
}
function enterRide(o, seat = 0) {
  const c = o.car; G.ride = { id: o.id, car: c, seat, r: c.r }; Object.assign(G, { yaw: c.r - HP, pitch: -.12, sx: 0, sz: 0, vy: 0, amp: 0, low: 0, swim: false, shadow: null }); document.body.classList.add('riding'); sfx('door', .5);
  toast('Riding with ' + o.name, TOUCH ? 'Draw your gun to lean out of the window. The white button gets you out.' : 'Press G to lean out of the window with your gun, E to get out.');
}
function leaveRide(force) {
  if (force && G.shuttle) shuttleOff();
  const R = G.ride; if (!R) return true; const c = R.car, at = besideCar(c); if (!at && !force) { toast('No room to get out here', 'Wait for a better spot.'); return false; }
  const [x, z] = at || resolve(c.x, c.z, c.y), y = at ? at[2] : Math.max(c.y, floorAt(x, z, c.y + .2)); Object.assign(G, { x, z, y, eye: y, vy: 0, sx: 0, sz: 0, ride: null, shadow: null }); document.body.classList.remove('riding'); sfx('door', .5); return true;
}
function riding() {
  const { car: c, r } = G.ride; let d = c.r - r; d = Math.atan2(Math.sin(d), Math.cos(d)); G.ride.r = c.r; G.yaw += d; if (!GUN.on && Math.abs(c.v) > .6) { let e = c.r - HP - G.yaw; e = Math.atan2(Math.sin(e), Math.cos(e)); G.yaw += e * .02; }
  Object.assign(G, { x: c.x, y: c.y, z: c.z, eye: c.y, vy: 0, ground: true, swim: false }); $('speed').innerHTML = '<b>' + Math.round(Math.abs(c.v) * 3.6) + '</b> km/h';
}
function windowCam() { const { car: c, seat } = G.ride, [ax, az] = carAxis(c), side = seat === 1 ? -1.02 : 1.02, a = seat ? -.75 : .15; cam.position.set(c.x + ax * a - az * side, c.y + 1.42, c.z + az * a + ax * side); }
