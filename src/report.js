/* Ctrl + H: a report about something that is wrong. The game stops, you see the picture as it was, click on the faults and write a line. One PNG goes to the download folder: the picture with your marks, the text, and (hidden in the file, see tools/report.py) the exact place, the view and what each mark points at. Nothing is sent anywhere. */
const REPORT = { marks: [], back: 'play' };
const crc32 = b => { let c = -1; for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = c >>> 1 ^ (c & 1 ? 0xEDB88320 : 0); } return ~c >>> 0; };
function pngText(png, key, text) { // a tEXt chunk just before the end of the file
  const d = new TextEncoder().encode('tEXt' + key + '\0' + text.replace(/[^\x20-\x7e]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'))), n = new Uint8Array(d.length + 8), v = new DataView(n.buffer); v.setUint32(0, d.length - 4); n.set(d, 4); v.setUint32(d.length + 4, crc32(d)); return new Blob([png.subarray(0, png.length - 12), n, png.subarray(png.length - 12)], { type: 'image/png' });
}
function reportOpen() {
  const R = REPORT, dlg = $('report'); if (dlg.open || !/^(play|pause|title|map)$/.test(G.mode)) return; const play = G.mode === 'play'; R.back = G.mode === 'title' ? 'title' : 'pause';
  composer.render(0); const v = $('view'), s = document.createElement('canvas'), k = Math.min(1, 1920 / v.width); s.width = Math.round(v.width * k); s.height = Math.round(v.height * k); s.getContext('2d').drawImage(v, 0, 0, s.width, s.height); // the drawing is only there until the browser shows it
  if (play) R.back = 'play'; const px = (x, z) => [x / S + OX, z / S + OY].map(a => +a.toFixed(1)), p = cam.position, ms = PACE.f.length ? PACE.f.reduce((a, b) => a + b, 0) / PACE.f.length : 0;
  R.shot = s; R.marks = []; R.cam = cam.clone(); R.cam.updateMatrixWorld(true);
  R.info = { when: new Date().toISOString(), room: G.room?.n || (G.mode === 'title' ? 'Main menu' : inPoly(OUTM, p.x, p.z) ? 'Corridor' : 'Outside'), floor: +G.y.toFixed(2), pos: [p.x, p.y, p.z].map(a => +a.toFixed(2)), plan: px(p.x, p.z), yaw: +(G.yaw || 0).toFixed(3), pitch: +(G.pitch || 0).toFixed(3), mode: G.mode, time: G.tod, rain: !!G.rain, quality: G.quality, scale: G.scale, fps: ms ? Math.round(1000 / ms) : null, window: [innerWidth, innerHeight, devicePixelRatio], gpu: (() => { const g = renderer.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : ''; })() };
  $('rtext').value = ''; $('rsave').disabled = false; setMode('report'); reportDraw(); dlg.showModal(); $('rtext').focus();
}
function reportDraw() {
  const { shot, marks } = REPORT, c = $('rpic'), g = c.getContext('2d'); c.width = shot.width; c.height = shot.height; g.drawImage(shot, 0, 0); const r = Math.max(14, shot.width / 70); g.font = `700 ${r}px system-ui,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  marks.forEach((m, i) => { const x = m.at[0] * c.width, y = m.at[1] * c.height; for (const [w, k] of [[6, '#fff'], [3, '#d21f3c']]) { g.lineWidth = w; g.strokeStyle = k; g.beginPath(); g.arc(x, y, r * 1.6, 0, 7); g.stroke(); } const bx = Math.min(c.width - r, x + r * 1.6), by = Math.max(r, y - r * 1.6); g.fillStyle = '#d21f3c'; g.beginPath(); g.arc(bx, by, r * .85, 0, 7); g.fill(); g.fillStyle = '#fff'; g.fillText(i + 1, bx, by); });
  $('rundo').disabled = !marks.length;
}
function reportHit(u, v) { // what is under the mark
  const rc = new THREE.Raycaster(); rc.setFromCamera(new THREE.Vector2(u * 2 - 1, 1 - v * 2), REPORT.cam); const L = []; scene.traverseVisible(o => { if (o.isMesh) L.push(o); }); let h; try { h = rc.intersectObjects(L, false)[0]; } catch { } if (!h) return { at: [u, v], hit: 'sky' };
  const m = [].concat(h.object.material)[h.face?.materialIndex || 0] || {}, part = h.object.geometry.userData.names?.findLast(q => q[0] <= h.faceIndex)?.[1]; return { at: [u, v].map(a => +a.toFixed(4)), hit: part || m.name || h.object.name || h.object.type, object: h.object.name || undefined, instance: h.instanceId, distance: +h.distance.toFixed(2), pos: h.point.toArray().map(a => +a.toFixed(2)), plan: [h.point.x / S + OX, h.point.z / S + OY].map(a => +a.toFixed(1)) };
}
async function reportSave() {
  if ($('rsave').disabled) return; $('rsave').disabled = true; /* one report, however often you click */
  const R = REPORT, pic = $('rpic'), text = $('rtext').value.trim(), i = R.info, f = Math.max(16, Math.round(pic.width / 80)), c = document.createElement('canvas'), g = c.getContext('2d'), font = `500 ${f}px system-ui,sans-serif`, lines = []; g.font = font;
  for (const para of (text || 'No text').split('\n')) { let l = ''; for (const w of para.split(' ')) { if (l && g.measureText(l + ' ' + w).width > pic.width - f * 2) { lines.push(l); l = w; } else l = l ? l + ' ' + w : w; } lines.push(l); }
  lines.push(`${i.room} · floor ${i.floor} m · plan ${i.plan.join(', ')} · ${i.time}${i.rain ? ', rain' : ''} · quality ${i.quality}, scale ${i.scale}${i.fps ? ', ' + i.fps + ' fps' : ''}`);
  c.width = pic.width; c.height = pic.height + Math.round(f * 1.5 * lines.length + f * 1.2); g.fillStyle = '#1d2429'; g.fillRect(0, 0, c.width, c.height); g.drawImage(pic, 0, 0); g.font = font; g.textBaseline = 'top'; lines.forEach((l, n) => { g.fillStyle = n === lines.length - 1 ? '#8ee6da' : '#fff'; g.fillText(l, f, pic.height + f * .8 + n * f * 1.5); });
  const b = Uint8Array.from(atob(c.toDataURL('image/png').split(',')[1]), q => q.charCodeAt(0)) /* at once: toBlob waits for a quiet moment, which a running game does not have */, out = pngText(b, 'gr3', JSON.stringify({ text, ...i, marks: R.marks })), a = document.createElement('a'), d = new Date(), two = n => String(n).padStart(2, '0');
  a.href = URL.createObjectURL(out); a.download = `gr3-report-${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}${two(d.getSeconds())}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); $('report').close(); toast('Report saved', a.download + ' is in your download folder.');
}
function reportInit() {
  const D = document.createElement('dialog'); D.id = 'report'; D.setAttribute('aria-labelledby', 'rhead'); D.innerHTML = '<h2 id="rhead">Report a fault</h2><p>Click on the picture to mark what is wrong.</p><canvas id="rpic"></canvas><label for="rtext">What is wrong?</label><textarea id="rtext" rows="3" maxlength="2000" placeholder="1: the door is behind the stairs"></textarea><div><button id="rsave">Save report</button><button id="rundo">Remove last mark</button><button id="rno">Cancel</button></div>'; document.body.append(D);
  $('rpic').onclick = e => { const b = $('rpic').getBoundingClientRect(); REPORT.marks.push(reportHit((e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height)); reportDraw(); $('rtext').focus(); }; $('rundo').onclick = () => { REPORT.marks.pop(); reportDraw(); }; $('rsave').onclick = reportSave; $('rno').onclick = () => D.close();
  D.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter' && e.ctrlKey) reportSave(); }; D.onkeyup = e => e.stopPropagation(); D.onclose = () => setMode(REPORT.back);
  addEventListener('keydown', e => { if (e.ctrlKey && !e.altKey && !e.shiftKey && (e.code === 'KeyH' || e.key.toLowerCase() === 'h')) { e.preventDefault(); e.stopPropagation(); if (!e.repeat) reportOpen(); } }, true);
}
