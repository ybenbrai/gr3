/* Chat, whispers, the scoreboard, and the "What's new" screen. */
const CHAT = { on: false, lines: [], off: false, bub: null };
const NEWS = '2026-12-29e';
try { CHAT.off = localStorage.getItem('gr3chat') === 'off'; } catch { }
const tidy = s => String(s ?? '').replace(/\p{C}/gu, '').replace(/\s+/g, ' ').trim().slice(0, 140);
function say(name, text, cls = '') { // name empty: a line from the game itself
  if (CHAT.off && name && cls !== 'sys') return; const e = document.createElement('p'), t = document.createElement('span'); if (name) { const b = document.createElement('b'); b.textContent = name; e.append(b, ' '); } t.textContent = text; e.append(t); e.className = cls || (name ? '' : 'sys'); const L = $('clog'); L.append(e); while (L.children.length > 40) L.firstChild.remove(); L.scrollTop = 1e6; setTimeout(() => e.classList.add('old'), 14000);
}
function chatOpen(on, text = '') {
  if (on && (G.mode !== 'play' || G.dead)) return; CHAT.on = on; document.body.classList.toggle('chatting', on); const i = $('cin'); if (on) { G.keys = {}; G.joy = null; i.value = text; i.focus(); suggest(); $('clog').scrollTop = 1e6; } else { i.blur(); if (G.mode === 'play') $('view').focus(); }
}
function chatSend() {
  const m = tidy($('cin').value); chatOpen(false); if (!m) return; if (CHAT.off) chatOff(false); if (m[0] === '/') return command(m); if (!NET.id) return say('', 'Nobody else is here, so nobody can read that.');
  if (tooFast()) return; NET.ws.send(JSON.stringify({ t: 'c', m })); say(NET.name, m, 'me');
}
function tooFast() { const now = performance.now(); CHAT.t = (CHAT.t || []).filter(t => now - t < 10000); if (CHAT.t.length >= 5) { say('', 'Slow down a little.'); return true; } CHAT.t.push(now); return false; }

/* ---------- commands: a line that starts with / is never sent to everybody ---------- */
const COMMANDS = { '/whisper': 'a message only one person can read', '/r': 'answer the last whisper' }, SHORT = { '/w': '/whisper', '/msg': '/whisper', '/tell': '/whisper', '/reply': '/r' };
const SUG = { list: [], at: 0 };
function people() { const L = [...NET.others.values()], n = L.map(o => o.name.toLowerCase()); return L.map((o, i) => ({ o, tag: n.indexOf(n[i]) === n.lastIndexOf(n[i]) ? o.name : o.name + '#' + o.id })); } // two people with the same name get a number
function command(m) {
  const [, c, rest] = /^(\/\S*)\s*(.*)$/.exec(m), k = SHORT[c.toLowerCase()] || c.toLowerCase();
  if (k === '/r') { const o = NET.others.get(CHAT.from); if (!CHAT.from) return say('', 'Nobody has whispered to you yet.'); if (!o) return say('', 'That person has left.'); return rest ? whisper(o, rest) : say('', 'Write it like this: /r your message'); }
  if (k !== '/whisper') return say('', 'There is no ' + c + '. Try /whisper or /r.');
  const low = rest.toLowerCase(), p = people().filter(({ tag }) => low === tag.toLowerCase() || low.startsWith(tag.toLowerCase() + ' ')).sort((a, b) => b.tag.length - a.tag.length)[0]; if (!p) return say('', rest ? 'Nobody here has that name.' : 'Write it like this: /whisper name your message');
  const x = rest.slice(p.tag.length).trim(); x ? whisper(p.o, x) : say('', 'Write your message after the name.');
}
function whisper(o, x) { if (!NET.id || NET.ws?.readyState !== 1) return say('', 'You are not online.'); if (tooFast()) return; NET.ws.send(JSON.stringify({ t: 'p', to: o.id, m: x })); CHAT.from ??= o.id; say('To ' + o.name + ':', x, 'wh'); }
function whisperGot(m) { if (m.gone) return say('', 'That person has left.'); const o = NET.others.get(m.id), t = tidy(m.m); if (!o || !t || CHAT.off) return; const first = !CHAT.told; CHAT.told = 1; CHAT.from = o.id; say(o.name + ' whispers:', t, 'wh'); if (first) say('', TOUCH ? 'Write /r and your message to answer.' : 'Press / and write r and your message to answer.'); if (AC && !G.mute) { tone(1175, 1175, .06, .05, 'triangle'); tone(1568, 1568, .08, .05, 'triangle', .08); } }
function suggest() { // what can come next, for the text up to now
  const v = $('cin').value, low = v.toLowerCase(), w = /^(\/\S+)\s+(.*)$/.exec(v); let L = [];
  if (/^\/\S*$/.test(v)) L = Object.keys(COMMANDS).filter(c => c.startsWith(low) || (SHORT[low] === c)).map(c => ({ text: c, info: COMMANDS[c], put: c + ' ' }));
  else if (w && (SHORT[w[1].toLowerCase()] || w[1].toLowerCase()) === '/whisper') { const q = w[2].toLowerCase(); L = people().filter(p => p.tag.toLowerCase().startsWith(q)).map(p => ({ text: p.tag, info: '', put: w[1] + ' ' + p.tag + ' ' })); if (!q && !L.length) L = [{ text: 'Nobody else is here', info: '', put: null }]; }
  else if (w && (SHORT[w[1].toLowerCase()] || w[1].toLowerCase()) === '/r' && !w[2]) { const o = NET.others.get(CHAT.from); L = [{ text: o ? 'To ' + o.name : 'Nobody to answer yet', info: '', put: null }]; }
  SUG.list = L.slice(0, 8); SUG.at = 0; showSuggest();
}
function showSuggest() {
  const u = $('csug'), i = $('cin'); u.textContent = ''; u.hidden = !SUG.list.length; i.setAttribute('aria-expanded', !u.hidden);
  SUG.list.forEach((s, n) => { const li = document.createElement('li'), b = document.createElement('b'); li.id = 'csug' + n; li.setAttribute('role', 'option'); li.setAttribute('aria-selected', n === SUG.at && !!s.put); b.textContent = s.text; li.append(b); if (s.info) li.append(' ' + s.info); li.onpointerdown = e => { e.preventDefault(); takeSuggest(n); }; u.append(li); });
  SUG.list[SUG.at]?.put ? i.setAttribute('aria-activedescendant', 'csug' + SUG.at) : i.removeAttribute('aria-activedescendant');
}
function takeSuggest(n = SUG.at) { const s = SUG.list[n]; if (!s?.put) return false; const i = $('cin'); i.value = s.put; i.setSelectionRange(s.put.length, s.put.length); suggest(); return true; }
function chatOff(off) { CHAT.off = off; try { localStorage.setItem('gr3chat', off ? 'off' : 'on'); } catch { } $('pchat').setAttribute('aria-pressed', !off); if (off) $('clog').textContent = ''; }
function chatGot(m) { const o = NET.others.get(m.id), t = tidy(m.m); if (!o || !t || CHAT.off) return; say(o.name, t); bubble(o, t); if (AC && !G.mute) tone(880, 1175, .07, .05, 'triangle'); }
/* what somebody says also floats above their head */
function bubble(o, text) {
  popBubble(o); const c = document.createElement('canvas'), g = c.getContext('2d'), f = '600 40px system-ui,sans-serif', lines = []; g.font = f; let cur = ''; for (const w of text.split(' ')) { const n = cur ? cur + ' ' + w : w; if (g.measureText(n).width > 560 && cur) { lines.push(cur); cur = w; } else cur = n; } lines.push(cur); if (lines.length > 4) { lines.length = 4; lines[3] += '…'; } lines.forEach((l, i) => { while (g.measureText(lines[i]).width > 620) lines[i] = lines[i].slice(0, -4) + '…'; });
  const w = Math.ceil(Math.max(...lines.map(l => g.measureText(l).width))) + 56, h = lines.length * 50 + 34; c.width = w; c.height = h + 22; g.font = f; g.fillStyle = '#fffdf8'; g.beginPath(); g.roundRect(2, 2, w - 4, h - 4, 24); g.moveTo(w / 2 - 18, h - 6); g.lineTo(w / 2, h + 20); g.lineTo(w / 2 + 18, h - 6); g.fill(); g.fillStyle = '#1d2429'; g.textAlign = 'center'; g.textBaseline = 'middle'; lines.forEach((l, i) => g.fillText(l, w / 2, 44 + i * 50));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false, toneMapped: false })); s.center.set(.5, 0); s.renderOrder = 7; s.userData = { noAO: 1, w, h: h + 22 }; o.bub = s; o.bubT = Math.min(9, 4 + text.length * .05); scene.add(s);
}
function popBubble(o) { if (o.bub) { scene.remove(o.bub); o.bub.material.map.dispose(); o.bub.material.dispose(); o.bub = null; } }
function bubbles(dt) {
  for (const o of NET.others.values()) if (o.bub) { if ((o.bubT -= dt) <= 0) { popBubble(o); continue; } const at = o.car || o.ride || o, d = Math.hypot(at.x - cam.position.x, at.z - cam.position.z), k = .0028 * Math.max(1, d / 7), tag = o.car || o.ride ? .55 : .2; o.bub.visible = d < 60 && o.s?.[5] !== 3 && !(at === o && !o.p?.g.parent); o.bub.scale.set(o.bub.userData.w * k, o.bub.userData.h * k, 1); o.bub.position.set(at.x, at.y + 2.02 + tag * Math.max(1, d / 7), at.z); }
}

/* ---------- the scoreboard: hold Tab ---------- */
const TALLY = { wins: 0, eggs: 0, sent: '', t: 0 };
const myTally = () => [0, /* a free place: the server passes on exactly four numbers */ G.ducks.size + TALLY.eggs, FB.caught, TALLY.wins];
function tally(now) { if (!NET.id || now - TALLY.t < 1000) return; TALLY.t = now; const v = myTally(), k = NET.id + ':' + v; if (k !== TALLY.sent && NET.ws?.readyState === 1) { TALLY.sent = k; NET.ws.send(JSON.stringify({ t: 'i', v })); } if (TALLY.open) scores(true); }
function scores(on) {
  TALLY.open = on; document.body.classList.toggle('scoring', on); if (!on) return; const rows = [{ n: NET.name || 'You', v: myTally(), me: 1 }, ...[...NET.others.values()].map(o => ({ n: o.name, v: o.sc || [0, 0, 0, 0] }))].sort((a, b) => b.v[3] - a.v[3] || b.v[1] - a.v[1]), T = $('sbody'); T.textContent = '';
  for (const r of rows) { const tr = document.createElement('tr'); if (r.me) tr.className = 'me'; for (const c of [r.n, r.v[3], r.v[1], r.v[2]]) { const d = document.createElement('td'); d.textContent = c; tr.append(d); } T.append(tr); }
}

/* ---------- shown once to everybody after an update ---------- */
function newsDue() { try { return localStorage.getItem('gr3news') !== NEWS; } catch { return false; } }
function newsRead() { try { localStorage.setItem('gr3news', NEWS); } catch { } audioInit(); setMode('play'); if (GM.g?.ph === 'play' && GM.mine) gameStart(); }
function chatInit() {
  const i = $('cin'); i.addEventListener('keydown', e => { e.stopPropagation(); if (e.isComposing) return; if (e.key === 'Tab') { e.preventDefault(); takeSuggest(); } if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && SUG.list.length) { e.preventDefault(); SUG.at = (SUG.at + (e.key === 'ArrowDown' ? 1 : -1) + SUG.list.length) % SUG.list.length; showSuggest(); }
    if (e.key === 'Enter') { e.preventDefault(); const t = i.value.trim(); if (!(SUG.list[SUG.at]?.put && !SUG.list.some(s => s.put?.trim() === t) && takeSuggest())) chatSend(); } if (e.key === 'Escape') chatOpen(false); }); $('cform').addEventListener('submit', e => { e.preventDefault(); chatSend(); }); i.addEventListener('blur', () => { if (CHAT.on) chatOpen(false); });
  i.addEventListener('input', suggest); $('csend').addEventListener('pointerdown', e => e.preventDefault()); $('csend').onclick = chatSend; $('pchat').onclick = () => chatOff(!CHAT.off); $('pchat').setAttribute('aria-pressed', !CHAT.off); $('pscore').onclick = () => scores(true); $('scores').onclick = () => scores(false); $('newsx').onclick = newsRead;
  const b = $('tchat'); b.addEventListener('touchend', e => { e.preventDefault(); chatOpen(!CHAT.on); }); b.onclick = () => chatOpen(!CHAT.on); // a phone only shows its keyboard when the finger is lifted
  addEventListener('keyup', e => { if (e.code === 'Tab') scores(false); }); addEventListener('blur', () => { if (!TOUCH) scores(false); });
}
