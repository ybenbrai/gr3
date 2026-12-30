/* Measures the game in fixed places with a fixed clock, so that two versions can be compared.
     node tools/bench.mjs                      all places, prints a table, writes work/bench/<label>.json and pictures
     --label <name>      name of the run (default: run)
     --dir <folder>      the copy of the game to measure (default: this one)
     --compare <label>   shows the change since an earlier run
     --only <a,b>        only these places    --size 1920x1080    --quality 0|1|2    --cpu 4  (slower processor)
     --profile           also a processor profile for each place: which functions cost the most
     --eval <file.js>    runs this in the game instead, and prints what it returns (__B.places, __B.step ...)
     --no-route          without the walk that looks for hitches
   Close the game first. Needs Google Chrome and: npm i --no-save playwright-core
   Every pass is timed on the graphics chip (EXT_disjoint_timer_query_webgl2), the processor with performance.now(). */
import { chromium } from 'playwright-core';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const HERE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1]?.startsWith('--') || process.argv[i + 1] === undefined ? true : process.argv[i + 1]; };
const DIR = path.resolve(arg('dir', HERE)), LABEL = arg('label', 'run'), [W, H] = arg('size', '1920x1080').split('x').map(Number), Q = +arg('quality', 2), OUT = path.join(HERE, 'work', 'bench'), ONLY = arg('only', '') ? arg('only').split(',') : null;
fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/json' };
const srv = http.createServer((q, r) => { const f = path.join(DIR, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); if (!f.startsWith(DIR) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
await new Promise(r => srv.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--disable-gpu-vsync', '--disable-frame-rate-limit', '--mute-audio', '--enable-precise-memory-info', '--js-flags=--expose-gc'] });
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: +arg('dpr', 1) }); const errors = []; let started = false; page.on('pageerror', e => { errors.push(String(e)); if (!started) { console.log('The game did not start:', String(e.stack || e).slice(0, 800)); process.exit(1); } }); page.on('console', m => { if (m.type() === 'error' && !/404|WebSocket/.test(m.text())) errors.push(m.text()); });
await page.addInitScript(() => { // the same chance every time, and the frames are asked for by hand once the game is ready
  let s = 1; window.__seed = n => { s = n; }; Math.random = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const raf = window.requestAnimationFrame.bind(window); window.__raf = raf; window.requestAnimationFrame = cb => { if (window.READY && cb.name === 'loop') { window.__loop = cb; return 0; } return raf(cb); };
  localStorage.setItem('gr3q', '2'); localStorage.setItem('gr3body', 'm');
});
const cdp = await page.context().newCDPSession(page); if (arg('load')) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 1000 }); await cdp.send('Profiler.start'); }
const t0 = Date.now(); await page.goto(`http://127.0.0.1:${srv.address().port}/`); await page.waitForFunction(() => window.READY && window.__loop, null, { timeout: 90000 }).catch(e => { console.log('The game did not start.', errors.slice(0, 5)); process.exit(1); }); started = true; const loadS = (Date.now() - t0) / 1000;
const tally = (p, frames, N1, N2) => { const self = new Map(), tot = new Map(), by = new Map(p.nodes.map(q => [q.id, q])), par = new Map(), nm = q => q.callFrame.functionName + ' ' + q.callFrame.url.split('/').pop() + ':' + (q.callFrame.lineNumber + 1), all = p.samples.length; for (const q of p.nodes) for (const c of q.children || []) par.set(c, q.id);
  for (const s of p.samples) { const q = by.get(s); self.set(nm(q), (self.get(nm(q)) || 0) + 1); const seen = new Set(); for (let i = s; i; i = par.get(i)) { const k = nm(by.get(i)); if (!seen.has(k)) { seen.add(k); tot.set(k, (tot.get(k) || 0) + 1); } } }
  const ms = (p.endTime - p.startTime) / 1000 / frames, top = (M, k) => [...M].sort((a, b) => b[1] - a[1]).slice(0, k).map(([a, b]) => (b / all * ms).toFixed(3) + ' ' + a); return { frame: ms, self: top(self, N1), total: top(tot, N2) }; };
if (arg('load')) { const { profile } = await cdp.send('Profiler.stop'), r = tally(profile, 1, 25, 70); console.log('LOAD ms ' + r.frame.toFixed(0) + '\nSELF\n' + r.self.join('\n') + '\nTOTAL\n' + r.total.join('\n')); }
const info = await page.evaluate(q => {
  const gl = renderer.getContext(), e = gl.getExtension('WEBGL_debug_renderer_info'), T = gl.getExtension('EXT_disjoint_timer_query_webgl2'); gl.disable(gl.DITHER);
  const B = window.__B = { on: false, open: [], cur: null, frame: null, frames: [], T };
  B.mark = n => { if (!B.on || !T) return; if (B.cur) gl.endQuery(T.TIME_ELAPSED_EXT); B.cur = null; if (n) { const k = gl.createQuery(); gl.beginQuery(T.TIME_ELAPSED_EXT, k); B.cur = n; B.frame.q.push([n, k]); } };
  const wrap = (o, k, n) => { const f = o[k]; o[k] = function (...a) { B.mark(typeof n === 'function' ? n(...a) : n); return f.apply(this, a); }; };
  const names = ['scene', 'gtao', 'bloom', 'rays', 'output', 'upscale']; composer.passes.forEach((p, i) => wrap(p, 'render', names[i]));
  const R = renderer.render; renderer.render = function (s, c) { const was = B.cur; if (was === 'scene' || was === 'depth') B.mark(s === scene ? 'scene' : 'depth'); const r = R.call(this, s, c); B.calls += renderer.info.render.calls; B.tris += renderer.info.render.triangles; return r; };
  const sm = renderer.shadowMap, S = sm.render; sm.render = function (l, ...a) { const was = B.cur; if (!B.on || !B.frame || !sm.needsUpdate && !MOVE.due) return S.call(this, l, ...a); B.mark('shadow'); const t = performance.now(); const r = S.call(this, l, ...a); B.frame.shadowCpu += performance.now() - t; B.mark(was); return r; };
  G.fixedQ = true; G.quality = q; G.auto = false; G.scale = 1; size(); FB.off = true; G.started = true;
  B.step = async (n, before) => { const out = []; for (let i = 0; i < n; i++) { await new Promise(r => __raf(r)); before?.(i); B.now = (B.now || 0) + 1000 / 60; B.frame = { q: [], shadowCpu: 0 }; B.calls = B.tris = 0; const a = performance.now(); if (B.on) B.mark('tick'); __loop(B.now); if (B.on) B.mark(null); const b = performance.now(); if (B.on) { B.frame.cpu = b - a; B.frame.calls = B.calls; B.frame.tris = B.tris; B.frame.i = i; out.push(B.frame); } } return out; };
  B.read = async F => { const need = F.flatMap(f => f.q); for (let i = 0; i < 400 && need.length && !gl.getQueryParameter(need.at(-1)[1], gl.QUERY_RESULT_AVAILABLE); i++) await new Promise(r => setTimeout(r, 5)); for (const f of F) { f.gpu = {}; for (const [n, k] of f.q) { f.gpu[n] = (f.gpu[n] || 0) + gl.getQueryParameter(k, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(k); } delete f.q; f.gpuAll = Object.values(f.gpu).reduce((a, b) => a + b, 0); } return F; };
  B.big = (farm, re) => ROOMS.filter(r => (r.farm || 0) === farm && !r.out && re.test(r.n)).map(r => { const p = PM(r.q); return [Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]) * Math.hypot(p[2][0] - p[1][0], p[2][1] - p[1][1]), r, p]; }).sort((a, b) => b[0] - a[0])[0];
  B.at = (x, z, y, yaw, pitch = 0) => Object.assign(G, { x, z, y: floorAt(x, z, y + .3), eye: undefined, yaw, pitch, vy: 0, sx: 0, sz: 0, room: null, shadow: null });
  B.look = (x, z, tx, tz) => Math.atan2(x - tx, z - tz);
  const room = (f, re) => () => { const [, r, p] = B.big(f, re), c = r.ctr, a = p[0], x = c[0] + (a[0] - c[0]) * .75, z = c[1] + (a[1] - c[1]) * .75; B.at(x, z, r.y, B.look(x, z, ...c)); };
  const out = (f, k, yw = 0) => () => { const F = FARMS[f], x = F.mid[0] + F.half * k, z = F.mid[1] + F.half * k; B.at(x, z, groundH(x, z), B.look(x, z, ...F.mid) + yw); };
  B.places = { gate: () => { const [x, z] = P(396, 128); B.at(x, z, groundH(x, z), Math.PI, .05); }, court: () => { const [x, z] = P(543, 640); B.at(x, z, 0, 0, .05); }, office: room(0, /open space/i), field: () => { const x = -70, z = -60; B.at(x, z, groundH(x, z), B.look(x, z, 0, 0)); }, overview: () => { const x = 60, z = 70; B.at(x, z, groundH(x, z), B.look(x, z, 0, 0)); }, away: () => { const x = -45, z = -40; B.at(x, z, groundH(x, z), B.look(0, 0, x, z)); }, farm1: out(0, .9), farm1in: room(1, /./), farm2: out(1, .9), lln: out(2, .8), llnin: room(3, /./) };
  B.route = async () => { const L = [P(396, 60), P(396, 128), P(430, 240), P(543, 300), P(543, 640), P(700, 500), P(865, 510)]; const seg = L.slice(1).map((b, i) => Math.hypot(b[0] - L[i][0], b[1] - L[i][1])), all = seg.reduce((a, b) => a + b, 0); setTime('day'); B.on = false; document.body.dataset.mode = 'play'; G.mode = 'play'; __seed(7); B.at(...L[0], groundH(...L[0]), Math.PI); await B.step(60); B.on = true; const n = Math.ceil(all / .1); const F = await B.step(n, i => { let d = i * .1, k = 0; while (k < seg.length - 1 && d > seg[k]) d -= seg[k++]; const a = L[k], b = L[k + 1], t = Math.min(1, d / seg[k]), x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, want = B.look(x, z, b[0], b[1]); let y = floorAt(x, z, G.y + .4); if (!Number.isFinite(y)) y = groundH(x, z); let dy = want - G.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); Object.assign(G, { x, z, y, vy: 0, yaw: G.yaw + dy * .08 }); }); B.on = false; return F; };
  return { gpu: gl.getParameter(e.UNMASKED_RENDERER_WEBGL), timer: !!T, places: Object.keys(B.places), programs: renderer.info.programs.length, geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures, buffer: [composer.renderTarget2.width, composer.renderTarget2.height], farms: FARMS.map(f => [f.id, f.mid, f.half]) };
}, Q);
console.log(LABEL, info.gpu, 'load', loadS.toFixed(1) + 's', 'buffer', info.buffer.join('x'), 'programs', info.programs, 'geo', info.geometries, 'tex', info.textures); if (!info.timer) console.log('no gpu timer');
if (arg('cpu')) await cdp.send('Emulation.setCPUThrottlingRate', { rate: +arg('cpu') });
const med = a => [...a].sort((x, y) => x - y)[a.length >> 1], pct = (a, p) => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))], sum = F => { const k = [...new Set(F.flatMap(f => Object.keys(f.gpu)))]; return { cpu: med(F.map(f => f.cpu)), cpu99: pct(F.map(f => f.cpu), .99), gpu: med(F.map(f => f.gpuAll)), pass: Object.fromEntries(k.map(n => [n, med(F.map(f => f.gpu[n] || 0))])), calls: med(F.map(f => f.calls)), tris: med(F.map(f => f.tris)) }; };
if (arg('eval')) { console.log(JSON.stringify(await page.evaluate(fs.readFileSync(arg('eval'), 'utf8')), null, 1)); if (errors.length) console.log('errors', errors.slice(0, 5)); await browser.close(); srv.close(); process.exit(0); }
const res = { info, loadS, size: [W, H], quality: Q, places: {} };
for (const n of ['title', ...info.places]) {
  if (ONLY && !ONLY.includes(n)) continue;
  await page.evaluate(async n => { __seed(7); setTime(n === 'court' ? 'dusk' : 'day'); if (n === 'title') setMode('title'); else { document.body.dataset.mode = 'play'; G.mode = 'play'; __B.places[n](); } __B.on = false; await __B.step(90); }, n);
  if (arg('profile')) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 }); await cdp.send('Profiler.start'); await page.evaluate(() => __B.step(200)); const { profile: p } = await cdp.send('Profiler.stop'); (res.prof ||= {})[n] = tally(p, 200, 28, 60); }
  const F = await page.evaluate(async () => { __B.on = true; const F = await __B.step(150); __B.on = false; return __B.read(F); }); res.places[n] = sum(F);
  await page.evaluate(() => { document.body.classList.add('nohud'); }); await page.screenshot({ path: path.join(OUT, `${LABEL}-${n}.png`) });
}
if (!arg('no-route')) { // a run through all kinds of places at 6 m/s: which frames are late?
  const F = await page.evaluate(async () => { return __B.read(await __B.route()); });
  const s = sum(F); res.route = { ...s, frames: F.length, gpu99: pct(F.map(f => f.gpuAll), .99), gpuMax: Math.max(...F.map(f => f.gpuAll)), cpuMax: Math.max(...F.map(f => f.cpu)), cpuMean: F.reduce((a, f) => a + f.cpu, 0) / F.length, worst: [...F].sort((a, b) => b.cpu + b.gpuAll - a.cpu - a.gpuAll).slice(0, 12).map(f => ({ i: f.i, cpu: +f.cpu.toFixed(1), shadowCpu: +f.shadowCpu.toFixed(1), gpu: +f.gpuAll.toFixed(2), calls: f.calls, tris: f.tris, top: Object.entries(f.gpu).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => k + ' ' + v.toFixed(1)).join(', ') })) };
}
res.errors = errors; res.heapMB = await page.evaluate(() => performance.memory.usedJSHeapSize / 1e6); fs.writeFileSync(path.join(OUT, LABEL + '.json'), JSON.stringify(res, null, 1));
const old = arg('compare') ? JSON.parse(fs.readFileSync(path.join(OUT, arg('compare') + '.json'))) : null, f = (a, b, d = 2) => a.toFixed(d).padStart(7) + (b !== undefined ? ((a / b - 1) * 100).toFixed(0).padStart(5) + '%' : '');
const passes = ['tick', 'depth', 'shadow', 'scene', 'gtao', 'bloom', 'rays', 'output', 'upscale']; console.log('place'.padEnd(10), 'cpu ms', ' cpu99', '  gpu ms', '  calls', '  ktris', passes.join(' '));
for (const [n, p] of [...Object.entries(res.places), ...(res.route ? [['route', res.route]] : [])]) { const o = old && (n === 'route' ? old.route : old.places[n]); console.log(n.padEnd(10), f(p.cpu, o?.cpu), f(p.cpu99, o?.cpu99), f(p.gpu, o?.gpu), f(p.calls, o?.calls, 0), f(p.tris / 1000, o ? o.tris / 1000 : undefined, 0), passes.map(k => (p.pass[k] || 0).toFixed(2)).join(' ')); }
if (res.route) { console.log('route worst:', JSON.stringify(res.route.worst, null, 0).replaceAll('},{', '},\n{')); console.log('cpuMax', res.route.cpuMax, 'gpu99', res.route.gpu99, 'gpuMax', res.route.gpuMax); }
if (res.prof) for (const [n, p] of Object.entries(res.prof)) console.log('\n== ' + n + ' ' + p.frame.toFixed(2) + ' ms/frame\nSELF\n' + p.self.join('\n') + '\nTOTAL\n' + p.total.join('\n'));
if (errors.length) console.log('errors', errors.slice(0, 5)); await browser.close(); srv.close();
