/* Music. Every time of day has its own track; the car race, the duck hunt and Fabien have theirs. One track always fades into the next, also when it ends and starts again.
   The files are streamed when they are needed (nothing to wait for at the start) and played by plain audio elements, because those also work when the game is opened from a folder. */
const TRACKS = { // from: where the sound begins, to: where it ends (s), db: how loud the recording is (LUFS), fresh: starts again each time; the others go on where they were
  day: { f: 'day', from: .5, to: 196.5, db: -13.2 }, dusk: { f: 'sunset', from: .6, to: 147, db: -11.7 }, night: { f: 'night', from: .5, to: 179.5, db: -12.1 },
  race: { f: 'race', from: .5, to: 299, db: -11.4, fresh: 1 }, duck: { f: 'duck-hunt', from: 2, to: 273.5, db: -16.2, fresh: 1 }, fabien: { f: 'fabien-mode', from: 0, to: 181.7, db: -17.3, fresh: 1 } };
const MUS = { decks: [], now: null, ask: '', askT: 0, hunt: 0, vol: 2, duck: 1, last: 0, again: 0, bad: new Set() }, MUSVOL = [0, .3, .55, 1], MUSDB = -17, LOOPFADE = 5;
function musicWants() { // which track belongs to this moment
  if (!G.started || /load|title/.test(G.mode)) return ''; if (inGame('race')) return 'race'; if (inGame('duck') || G.mode === 'arcade' && AR?.k === 0) return 'duck'; if (inGame('boss') || MUS.hunt > 0) return 'fabien'; return G.tod;
}
function musicDeck(k) { // a player for this track that is free, or a new one
  const T = TRACKS[k]; let d = MUS.decks.find(d => d.k === k && d !== MUS.now && d.g === 0); if (!d) { const el = new Audio(); el.preload = 'auto'; el.src = 'assets/' + T.f + '.mp3'; el.onerror = () => { MUS.bad.add(k); }; d = { k, el, g: 0, to: 0, secs: 4, at: T.from }; MUS.decks.push(d); el.volume = .5; MUS.fixed = el.volume !== .5; /* iPhones keep the volume to themselves */ } return d;
}
function musicTo(k, secs, again) { // fade to this track; the old one goes on until the new one can play
  const old = MUS.now, T = TRACKS[k]; if (!k) { MUS.now = MUS.next = null; for (const d of MUS.decks) { d.to = 0; d.secs = secs; } return; }
  const back = !again && MUS.decks.find(d => d.k === k && d.g > 0), d = back || musicDeck(k); if (!back) { const at = again || T.fresh ? T.from : d.at; if (Math.abs(d.el.currentTime - at) > .05) try { d.el.currentTime = at; } catch { } } d.secs = secs; MUS.next = d; if (d === old) MUS.next = null;
}
function musicStep() {
  const t = performance.now(), dt = Math.min(.1, (t - MUS.last) / 1000); MUS.last = t; if (document.hidden) return;
  { const s = +$('eye').dataset.s || 0; if (!FB.off && !G.dead && !playing() && s === 3) MUS.hunt = 1.5; else MUS.hunt = Math.max(0, MUS.hunt - dt); } // only while he sees you; the moment more is for when you slip behind a tree and out again
  const on = MUS.vol > 0 && !G.mute; let k = on ? musicWants() : ''; if (MUS.bad.has(k)) k = MUS.bad.has(G.tod) ? '' : G.tod;
  if (k !== MUS.ask) { MUS.ask = k; MUS.askT = t; } const cur = MUS.next || MUS.now, special = q => !!q && !!TRACKS[q]?.fresh; // quick changes (T, T, T) count once
  if ((cur?.k || '') !== k && t - MUS.askT > (special(k) ? 0 : 450)) musicTo(k, !on ? .5 : !cur ? 3 : special(k) ? 1.2 : special(cur.k) ? 2 : 4.5);
  if (MUS.now && !MUS.next && MUS.now.el.currentTime > TRACKS[MUS.now.k].to - LOOPFADE) musicTo(MUS.now.k, LOOPFADE, true); // the end flows into the beginning
  const n = MUS.next; if (n) { if (n.el.paused && t > MUS.again) { MUS.again = t + 1000; n.el.volume = MUS.fixed ? 1 : 0; n.el.play().catch(() => { }); } if (!n.el.paused && n.el.readyState > 2) { for (const d of MUS.decks) if (d !== n) { d.to = 0; d.secs = n.secs; } n.to = 1; MUS.now = n; MUS.next = null; } }
  const soft = (G.mode === 'play' || G.mode === 'arcade' ? 1 : .5) * (SAY.now ? .5 : 1); MUS.duck += (soft - MUS.duck) * Math.min(1, dt * 4); // quieter behind a menu and while somebody speaks
  const level = MUSVOL[MUS.vol || 1] * MUS.duck; for (const d of MUS.decks) {
    if (d.g === 0 && d.to === 0) { if (d !== MUS.next && !d.el.paused) d.el.pause(); /* asked for, but no longer wanted when it was ready */ continue; } const s = dt / d.secs; d.g = d.g < d.to ? Math.min(d.to, d.g + s) : Math.max(d.to, d.g - s); if (MUS.fixed && !d.to) d.g = 0; d.el.volume = Math.min(1, Math.sin(d.g * Math.PI / 2) * level * 10 ** ((MUSDB - TRACKS[d.k].db) / 20)); // sine: halfway both are at 70%, so the sum stays as loud
    if (d.g === 0) { const T = TRACKS[d.k]; d.at = d.el.currentTime < T.to - LOOPFADE - 1 ? d.el.currentTime : T.from; d.el.pause(); } else if (d.el.paused && d.to && t > MUS.again) { MUS.again = t + 1000; d.el.play().catch(() => { }); } }
}
function musicInit() {
  try { const v = localStorage.getItem('gr3music'); if (/^[0-3]$/.test(v)) MUS.vol = +v; } catch { } const B = document.querySelectorAll('[data-music]'), show = () => B.forEach(b => b.setAttribute('aria-pressed', +b.dataset.music === MUS.vol)); show();
  B.forEach(b => b.onclick = () => { MUS.vol = +b.dataset.music; show(); try { localStorage.setItem('gr3music', MUS.vol); } catch { } });
  document.addEventListener('visibilitychange', () => { MUS.last = performance.now(); for (const d of MUS.decks) if (document.hidden) d.el.pause(); else if (d.g > 0) d.el.play().catch(() => { }); });
}
