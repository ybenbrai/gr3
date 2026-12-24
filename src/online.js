/* Other players: everyone who opens the site walks round the same farm. Without a server the game simply runs alone. */
const NET = { id: 0, ws: null, others: new Map(), t: 0, seen: '', tries: 0, name: '', open: false };
const cleanName = s => String(s || '').replace(/[^\p{L}\p{N} ._'-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 16);
function netStart() {
  const url = window.GR3_SERVER || (/^https?:$/.test(location.protocol) ? location.origin.replace(/^http/, 'ws') + '/ws' : ''); if (!url || NET.ws) return netLabel();
  let w; try { w = new WebSocket(url); } catch { return netLabel(); } NET.ws = w;
  w.onopen = () => { NET.tries = 0; NET.open = true; NET.seen = ''; w.send(JSON.stringify({ t: 'j', n: NET.name })); };
  w.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch { return; } netGot(m); };
  w.onclose = () => { NET.ws = null; NET.open = false; NET.id = 0; for (const id of [...NET.others.keys()]) netGone(id); netLabel(); if (++NET.tries < 6) setTimeout(netStart, 1500 * 2 ** NET.tries); };
}
function netGot(m) {
  if (m.t === 'w') { NET.id = m.id; for (const p of m.p) netJoin(p.id, p.n); netLabel(); }
  else if (m.t === '+') { netJoin(m.id, m.n); toast(cleanName(m.n) + ' is here', 'Go and meet them.'); netLabel(); }
  else if (m.t === '-') { netGone(m.id); netLabel(); }
  else if (m.t === 'h') { const o = NET.others.get(m.id); if (o) toast(o.name, 'says hello to you!'); }
  else if (m.t === 's') { const o = NET.others.get(m.id); if (!o || !Array.isArray(m.s)) return; if (m.s[5] === 3 && o.s && o.s[5] !== 3) toast(o.name + ' is fired!', 'Fabien caught them.'); o.s = m.s; o.last = performance.now(); if (m.f) o.f = m.f; }
}
function netJoin(id, n) { if (id === NET.id || NET.others.has(id)) return; NET.others.set(id, { id, name: cleanName(n) || 'Guest', s: null, f: null, last: 0, car: null }); }
function netGone(id) { const o = NET.others.get(id); if (!o) return; if (o.p) { scene.remove(o.p.g); CREW.splice(CREW.indexOf(o.p), 1); } if (o.car) parkCar(o.car); NET.others.delete(id); }
function netLabel() { const e = $('online'), n = [...NET.others.values()].map(o => o.name); e.textContent = !NET.open ? '' : n.length ? 'Online with ' + n.slice(0, 4).join(', ') + (n.length > 4 ? ' and ' + (n.length - 4) + ' more' : '') : 'Online. Nobody else is here yet.'; }
const r2 = v => Math.round(v * 100) / 100;
function netSend(now) { // eight times a second while something changes, otherwise a sign of life
  if (!NET.id || NET.ws?.readyState !== 1 || now - NET.t < 125) return; const c = G.car, host = bossHost() === NET.id && G.mode === 'play', md = G.mode === 'fired' || G.dead ? 3 : G.mode !== 'play' ? 0 : FB.off || G.grace > 0 ? 2 : G.low > .5 && !c ? 4 : 1;
  const s = [r2(G.x), r2(G.y), r2(G.z), r2(G.yaw + Math.PI), r2(Math.hypot(G.sx || 0, G.sz || 0)), md, c ? FLEET.indexOf(c) : -1, ...(c ? [r2(c.r), r2(c.v), r2(c.steer)] : [0, 0, 0])], f = host ? [r2(FB.x), r2(FB.y), r2(FB.z), r2(FB.ry), r2(FB.sp), FB.t ?? -1, FB.see ? 1 : FB.know ? 2 : 0, FB.shout] : undefined;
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
    const k = car ? 9 : 8; o.x = ease(o.x, s[0], k); o.y = ease(o.y, s[1], k); o.z = ease(o.z, s[2], k); o.ry = turn(o.ry, s[3], 10); o.v = car ? s[8] : s[4];
    if (car) { const c = car; Object.assign(c, { x: o.x, y: o.y, z: o.z, r: turn(c.r, s[7], 9), v: s[8], steer: s[9] }); c.g.position.set(c.x, c.y, c.z); c.g.rotation.set(0, c.r, 0); c.roll = (c.roll || 0) - 6 * Math.tanh(c.v / 6) * dt / .345; for (const w of c.wheels) { w.sp.rotation.z = c.roll; if (w.front) w.w.rotation.y = c.steer * .4 / (1 + Math.abs(c.v) * .06); } }
    if (!o.p) { const K = Object.keys(PEEPS).filter(k => !SPECIAL.test(k)); o.p = person(K[o.id % K.length], 'walk', o.x, o.y, o.z, o.ry, true, { net: o }); o.p.g.add(o.tag = nameTag(o.name, '#0f6f64')); }
    o.p.hide = !!car || s[5] === 3; puppet(o.p, dt, o.x, o.y, o.z, o.ry, o.v); tagSize(o.tag, o.p);
  }
}
