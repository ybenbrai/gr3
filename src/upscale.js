/* Steady speed. The scene is drawn with fewer pixels than the window has, and one filter enlarges it: Catmull-Rom, which keeps edges sharp, in five reads, then sharpening that depends on the contrast (after AMD's CAS). How many pixels: see pace(). */
function makeUpscale() {
  const oc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), sc = new THREE.Scene(), inS = { value: new THREE.Vector2(1, 1) }, m = new THREE.ShaderMaterial({ uniforms: { t: { value: null }, inS }, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: `varying vec2 u; uniform sampler2D t; uniform vec2 inS;
    void main() {
      vec2 p = u * inS, c = floor(p - .5) + .5, f = p - c, f2 = f * f, f3 = f2 * f, w0 = f2 - .5 * (f3 + f), w1 = 1.5 * f3 - 2.5 * f2 + 1., w3 = .5 * (f3 - f2), w2 = 1. - w0 - w1 - w3, w12 = w1 + w2, i = 1. / inS, a = (c - 1.) * i, b = (c + w2 / w12) * i, d = (c + 2.) * i;
      vec3 M = texture2D(t, b).rgb, T = texture2D(t, vec2(b.x, a.y)).rgb, L = texture2D(t, vec2(a.x, b.y)).rgb, R = texture2D(t, vec2(d.x, b.y)).rgb, B = texture2D(t, vec2(b.x, d.y)).rgb; float wt = w12.x * w0.y, wl = w0.x * w12.y, wm = w12.x * w12.y, wr = w3.x * w12.y, wb = w12.x * w3.y;
      vec3 e = (M * wm + T * wt + L * wl + R * wr + B * wb) / (wm + wt + wl + wr + wb), lo = min(M, min(min(T, B), min(L, R))), hi = max(M, max(max(T, B), max(L, R)));
      vec3 s = sqrt(clamp(min(lo, 1. - hi) / max(hi, 1e-3), 0., 1.)) * -.13; e = (e + (T + L + R + B) * s) / (1. + 4. * s); gl_FragColor = vec4(clamp(e, lo, hi), 1.); }` });
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false; sc.add(q);
  return { enabled: true, needsSwap: false, clear: false, renderToScreen: true, dispose() { }, setSize(w, h) { inS.value.set(w, h); }, render(r, _w, read) { m.uniforms.t.value = read.texture; r.setRenderTarget(null); r.render(sc, oc); } };
}

/* walls, floors and roofs first, without colour: what they hide is then never painted */
function depthFirst(pass) {
  const pre = new THREE.Scene(), dm = new THREE.MeshBasicMaterial({ colorWrite: false, fog: false }), P = [], I = [], V = new Map(), R = pass.render.bind(pass), E = new THREE.Matrix4(), solid = m => { const q = m.material; return m.isMesh && !m.isInstancedMesh && !Array.isArray(q) && q.isMeshStandardMaterial && !q.transparent && !q.alphaTest && !q.polygonOffset && q.side === 0 && !m.userData.proxy && !(m.userData.room >= 0); };
  const own = m => { const c = new THREE.Mesh(m.geometry, dm); c.matrixAutoUpdate = false; c.matrix.copy(m.matrixWorld); c.matrixWorld.copy(m.matrixWorld); c.frustumCulled = m.frustumCulled; pre.add(c); return c; }; pre.matrixWorldAutoUpdate = false; statics.updateMatrixWorld(true);
  const part = new Set(FARMPARTS.map(q => q.me)), twins = []; statics.traverse(m => { if (!solid(m)) return; if (part.has(m)) return twins.push([m, own(m)]); /* comes and goes with the distance */ if (!m.matrixWorld.equals(E)) return own(m); // the points of all the others go into one shape, equal ones once: one draw call in place of 160
    const a = m.geometry.attributes.position, x = m.geometry.index, id = new Uint32Array(a.count); for (let i = 0; i < a.count; i++) { const k = a.getX(i) + ',' + a.getY(i) + ',' + a.getZ(i); let v = V.get(k); if (v === undefined) { V.set(k, v = P.length / 3); P.push(a.getX(i), a.getY(i), a.getZ(i)); } id[i] = v; } for (let i = 0, n = x ? x.count : a.count; i < n; i++) I.push(id[x ? x.getX(i) : i]); });
  scene.traverse(m => { if (m.material?.name === 'terrain') own(m); });
  // leaves lie many cards deep. First only their shape, then the light, and only for the leaf that is in front
  const cards = new Map(); statics.traverse(m => { const q = m.material; if (!m.isInstancedMesh || !q.isMeshLambertMaterial || !q.alphaToCoverage) return; if (!cards.has(q)) { const t = q.clone(); t.colorWrite = false; t.name = q.name + '_depth'; t.fog = false; cards.set(q, t); const f = q.onBeforeCompile, key = q.customProgramCacheKey?.() ?? ''; t.onBeforeCompile = function (s, r) { f.call(this, s, r); s.fragmentShader = s.fragmentShader.replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\n gl_FragColor = vec4(0., 0., 0., diffuseColor.a); return;'); }; t.customProgramCacheKey = () => t.name + key; }
    const c = new THREE.InstancedMesh(m.geometry, cards.get(q), 1); c.instanceMatrix = m.instanceMatrix; c.instanceColor = m.instanceColor; c.matrixAutoUpdate = false; c.frustumCulled = m.frustumCulled; c.boundingSphere = m.boundingSphere; c.onBeforeRender = m.onBeforeRender; c.onAfterRender = m.onAfterRender; pre.add(c); twins.push([m, c]); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); const all = new THREE.Mesh(g, dm); all.frustumCulled = false; all.renderOrder = -1; pre.add(all); pass.clear = false;
  pass.render = (r, w, read, dt, k) => { const ac = r.autoClear; r.autoClear = false; r.setRenderTarget(read); r.clear(); for (const [m, c] of twins) { c.visible = m.visible; c.count = m.count; } r.render(pre, cam); r.autoClear = ac; for (const q of cards.keys()) { q.depthFunc = THREE.EqualDepth; q.depthWrite = false; } R(r, w, read, dt, k); for (const q of cards.keys()) { q.depthFunc = THREE.LessEqualDepth; q.depthWrite = true; } };
}

/* the driver translates all shaders at the same time, on its own threads: much faster than one after the other at first sight */
async function compileAll(bar) {
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }), gl = renderer.getContext(), ext = gl.getExtension('KHR_parallel_shader_compile'); renderer.setRenderTarget(rt); renderer.compile(scene, cam); renderer.setRenderTarget(null); rt.dispose(); if (!ext) return;
  const L = renderer.info.programs.map(p => p.program), t0 = performance.now(); for (;;) { const n = L.filter(p => gl.getProgramParameter(p, ext.COMPLETION_STATUS_KHR)).length; bar(n / L.length); if (n === L.length || performance.now() - t0 > 20000) return; await new Promise(r => setTimeout(r, 40)); }
}

/* everything goes to the graphics chip once while the game loads: every shader, picture and shape. Otherwise the game would stop for a moment each time you see something for the first time */
async function warmUp(bar) {
  const was = [], rt = new THREE.WebGLRenderTarget(32, 32, { type: THREE.HalfFloatType, samples: 4 }), counts = []; scene.traverse(o => { if (o.isLight) return; was.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; if (o.isInstancedMesh && o.count === 0) { counts.push(o); o.count = 1; } });
  const by = new Map(); for (const [o] of was) if (o.material) for (const m of [].concat(o.material)) { const k = m.id + (o.isSkinnedMesh ? 's' : '') + (o.isInstancedMesh ? 'i' : ''); if (!by.has(k)) by.set(k, o); } const all = [...new Set(by.values())]; // one object for each material, a few at a time, so that the bar moves
  for (const [o] of was) o.visible = false; const up = o => { for (let p = o; p; p = p.parent) p.visible = true; }; renderer.setRenderTarget(rt); for (let i = 0; i < all.length; i += 6) { const L = all.slice(i, i + 6); L.forEach(up); renderer.render(scene, cam); for (const [o] of was) o.visible = false; if (i % 24 === 0) { renderer.setRenderTarget(null); await bar(i / all.length); renderer.setRenderTarget(rt); } } for (const [o] of was) o.visible = true;
  renderer.shadowMap.needsUpdate = true; for (const c of CAS) c.l.shadow.needsUpdate = true; renderer.setRenderTarget(rt); renderer.render(scene, cam); renderer.setRenderTarget(null); for (const [o, v, f] of was) { o.visible = v; o.frustumCulled = f; } for (const o of counts) o.count = 0; for (const c of CAS) c.key = ''; rt.dispose(); const md = G.mode, qu = G.quality; G.mode = 'play'; G.quality = 1; PR.light = ''; probes(.016, true); G.mode = md; G.quality = qu;
}

/* How many pixels? Judged by frames that really came late, twice a second. The chip's own clock is no use for this: it slows down when it has little to do, and then every frame looks heavy.
   On time for a while: one step sharper. Late: a step back, and that sharpness is not tried again for 40 seconds. Only when the picture is at its coarsest does the level of detail go down too. Detail never goes up by itself, so it cannot swing to and fro */
const PACE = { f: [], t: 0, wait: 1, good: 0, bad: 0, cap: 1, capT: 0 }, LATE = 21.5;
function pace(ms, P = PACE, g = G, L = QL[g.quality]) {
  if (P.mode !== (g.mode === 'title')) { if (P.mode) { g.scale = P.first; P.cap = 1; } P.mode = g.mode === 'title'; if (P.mode) P.first = g.scale; P.f = []; P.t = 0; P.wait = .6; P.last = null; } // the menu says nothing about the game
  if (ms > 250) { P.f = []; P.t = 0; P.wait = .5; return 0; } P.capT -= ms / 1000; if (P.wait > 0) { P.wait -= ms / 1000; return 0; } P.f.push(ms); P.t += ms; if (P.t < 500) return 0;
  const n = P.f.length, avg = P.t / n, late = P.f.filter(m => m > LATE).length / n, mid = P.f.sort((x, y) => x - y)[n >> 1], was = g.scale, q = g.quality; P.f = []; P.t = 0; if (P.capT <= 0) P.cap = 1;
  if (late > .06 && P.last && g.scale <= L.min + .01 && avg > P.last.avg * .88) { g.scale = P.last.scale; P.last = null; P.wait = 12; P.cap = g.scale; P.capT = 12; return 1; } // even the fewest pixels did not help: then it is not the pixels, and the picture stays sharp
  if (late > .06) { P.good = 0; const to = Math.max(L.min, Math.round((mid > LATE ? g.scale * Math.max(.7, Math.sqrt(16 / mid)) : g.scale - .05) * 20) / 20); if (to < g.scale) { P.cap = Math.max(L.min, g.scale - .05); P.capT = 40; P.last ||= { scale: g.scale, avg }; g.scale = to; P.bad = 0; } else if (g.mode === 'play' && ++P.bad > 6 && g.auto && g.quality > 0) { g.quality--; P.bad = 0; } }
  else { P.bad = 0; if (late > 0) P.good = 0; else if (P.last = null, ++P.good >= 2 && g.scale < Math.min(P.cap, L.max || 1) - .01) { g.scale = Math.round((g.scale + .05) * 20) / 20; P.good = 0; } }
  if (g.scale === was && g.quality === q) return 0; P.wait = .25; return 1;
}
