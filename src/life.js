/* Baked indoor light, colleagues, weather and recorded sound. */

/* ---------- baked light: a 3D grid of [sky, midday sun, evening sun, lamps] ---------- */
const GI = { giVol: { value: null }, giN: { value: .62 }, giO: { value: new THREE.Vector3() }, giS: { value: new THREE.Vector3() }, giT: { value: new THREE.Vector3(1, 1, 1) }, giMax: { value: new THREE.Vector4() }, giW: { value: new THREE.Vector4(9, 4, 0, 1.9) } };
const GIW = { day: [9, 4, 0, 1.75], dusk: [3.6, 0, 2.6, 2.2], night: [.12, 0, 0, 2.9] };
async function loadLight() {
  const L = LIGHT, bin = Uint8Array.from(atob(L.d), c => c.charCodeAt(0)), d = new Uint8Array(await new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
  if (L.dl) for (let i = 4; i < d.length; i++) d[i] += d[i - 4];
  { // the coffee corner by the stairs of wing B was a closed cupboard when the light was calculated: it gets the light of the hall next to it
    const [a, b] = L.n, id = (v, i) => Math.round((v - L.o[i]) / L.c), [x0, z0] = P(912, 597), [x1, z1] = P(930, 625), from = id(P(906, 0)[0], 0); for (let k = id(z0, 2); k <= id(z1, 2); k++) for (let j = id(-.2, 1); j <= id(3.1, 1); j++) for (let i = id(x0, 0); i <= id(x1, 0); i++) for (let c = 0; c < 4; c++) d[((k * b + j) * a + i) * 4 + c] = d[((k * b + j) * a + from) * 4 + c]; }
  { // the end of the barn's east wall stood in this corner of the toilets: it gets the light of the room beside it
    const [a, b] = L.n, id = (v, i) => Math.round((v - L.o[i]) / L.c), [x0, z0] = P(925.5, 623), [x1, z1] = P(933.5, 635), from = id(P(922, 0)[0], 0); for (let k = id(z0, 2); k <= id(z1, 2); k++) for (let j = id(-.2, 1); j <= id(5.8, 1); j++) for (let i = id(x0, 0); i <= id(x1, 0); i++) for (let c = 0; c < 4; c++) d[((k * b + j) * a + i) * 4 + c] = d[((k * b + j) * a + from) * 4 + c]; }
  lampsOn(d, L); const t = new THREE.Data3DTexture(d, ...L.n); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true;
  GI.giVol.value = t; GI.giO.value.set(...L.o).addScalar(-L.c / 2); GI.giS.value.set(...L.n).multiplyScalar(L.c); GI.giMax.value.set(...L.max); GI.giN.value = L.c * 1.25;
  for (const m of new Set(Object.values(MAT))) if (m.isMeshStandardMaterial && m.userData.space === 'i' && m.name !== 'iglass') lightMat(m);
}
/* a few rooms were baked without lamps, and the south end of the attic with a roof through it: give them the lamp light of the others */
function lampsOn(d, L) {
  const [a, b, c] = L.n, id = (v, i) => Math.round((v - L.o[i]) / L.c), spots = ROOMS.filter(r => !r.out && !r.farm && r.l >= 0).map(r => [r.q, r.y, 0]); spots.push([f1([[325, 598], [351, 598], [351, 722], [325, 722]]), 4.1, 1], [f1([[293, 668], [329, 668], [329, 722], [295, 722]]), 4.1, 1]);
  for (const [q0, y, force] of spots) {
    const mx = q0.reduce((s, p) => s + p[0], 0) / 4, mz = q0.reduce((s, p) => s + p[1], 0) / 4, q = PM(q0.map(([x, z]) => [x + Math.sign(x - mx) * 2.5, z + Math.sign(z - mz) * 2.5])), xs = q.map(p => p[0]), zs = q.map(p => p[1]), cells = []; for (let k = Math.max(0, id(Math.min(...zs), 2)); k <= Math.min(c - 1, id(Math.max(...zs), 2)); k++) for (let i = Math.max(0, id(Math.min(...xs), 0)); i <= Math.min(a - 1, id(Math.max(...xs), 0)); i++) if (inPoly(q, L.o[0] + i * L.c, L.o[2] + k * L.c)) cells.push([i, k]);
    const at = (i, j, k) => (k * b * a + j * a + i) * 4 + 3, h = id(y + 1.4, 1); let sum = 0; for (const [i, k] of cells) sum += d[at(i, h, k)]; if (!force && sum / cells.length > 100) continue;
    for (let j = Math.max(0, id(y, 1)); j <= Math.min(b - 1, id(y + 2.9, 1)); j++) { const v = 138 + 9 * (j - id(y, 1)) * L.c; for (const [i, k] of cells) { const n = at(i, j, k); if (d[n] < v) d[n] = v; } }
  }
}
function lightMat(m) {
  const old = m.onBeforeCompile; m.onBeforeCompile = function (q, r) {
    old?.call(this, q, r); Object.assign(q.uniforms, GI, RF, SS); delete q.uniforms.has;
    q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGiP;').replace('#include <project_vertex>', '#include <project_vertex>\n{ vec4 gq = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\n gq = instanceMatrix * gq;\n#endif\n vGiP = (modelMatrix * gq).xyz; }');
    q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\n' + RF_PARS + SS_PARS + ' uniform float giN; uniform sampler3D giVol; uniform vec3 giO, giS; uniform vec4 giMax, giW; uniform vec3 giT;')
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
      { vec3 gn = inverseTransformDirection(geometryNormal, viewMatrix); vec4 gv = texture(giVol, (vGiP + gn * mix(giN, .68, step(.12, abs(gn.y)) * step(abs(gn.y), .96)) - giO) / giS); vec3 gq2 = (vGiP - giO) / giS; if (gq2.x < 0. || gq2.z < 0. || gq2.x > 1. || gq2.z > 1.) gv = vec4(.2, .13, 0., .74); /* Farm 1 and 2 were never baked: the light of an ordinary room */ gv *= gv * giMax; float g = dot(gv, giW); g = max(.06, 1.3 * g / (1. + .3 * g));
        iblIrradiance *= g * giT; radiance *= mix(g, 1., .15) * giT;
        if (rOn > 0. && material.roughness < .85) { float k = rOn * inBox(vGiP, rLo, rHi, .12); if (k > 0.) { vec3 rr = wDir(reflect(-geometryViewDir, geometryNormal)); radiance = mix(radiance, boxCube(rT, vGiP, rr, rLo, rHi, rC, rLod(material.roughness)), k * smoothstep(.85, .6, material.roughness)); } } }
        ` + SS_MIX); relief(q);
  }; m.customProgramCacheKey = () => 'gi'; // one shared program m.needsUpdate = true;
}

/* ---------- colleagues: Microsoft Rocketbox avatars with recorded movement ---------- */
const CREW = [], PEEPS = {};
async function loadPeople(progress) {
  const L = new THREE.GLTFLoader(), un = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer, clips = {};
  await Promise.all(Object.entries(PEOPLE.a).map(async ([k, v]) => {
    const c = (await L.parseAsync(un(v), '')).animations[0], root = c.tracks.find(t => /Pelvis\.position$/.test(t.name) || /^Bip01\.position$/.test(t.name)), keep = [];
    for (const t of c.tracks) { const node = t.name.split('.')[0]; if (t.name.endsWith('.scale') || /Footsteps|Helper|Nub$/.test(node)) continue; if (t.name.endsWith('.position') && !/^(Bip01|Bip01_Pelvis)$/.test(node)) continue; keep.push(t); }
    // the recorded walk travels forward: keep the body sway, take the travel out, and walk at exactly that speed
    for (const t of keep) if (t.name.endsWith('.position') && /(walk|run)$/.test(k)) { const v = t.values, n = t.times.length, T = t.times[n - 1], D = [0, 1, 2].map(a => v[(n - 1) * 3 + a] - v[a]); for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) v[i * 3 + a] -= D[a] * t.times[i] / T; const d = Math.hypot(...D); if (d > .3) c.speed = d / T; }
    c.tracks = keep; clips[k] = c;
  }));
  let n = 0; const all = Object.entries(PEOPLE.p);
  await Promise.all(all.map(async ([k, v]) => {
    const g = await L.parseAsync(un(v.g), ''), T = {}; for (const q in v.t) { T[q] = await loadTex(v.t[q], true); T[q].flipY = false; T[q].needsUpdate = true; }
    const mats = {}; for (const sp of ['i', 'x']) for (const q in v.t) { const m = mat(`p_${k}_${q}_${sp}`, sp, { map: T[q], roughness: q === 'head' ? .62 : .85 }); if (q === 'opacity') { m.alphaTest = .45; m.side = 2; } mats[q + sp] = m; }
    PEEPS[k] = { scene: g.scene, mats, sex: /Female/.test(k) ? 'f' : 'm' }; progress(++n / all.length);
  }));
  PEEPS.clips = clips;
}
/* Body, head and hair hang on the same bones: they share one skeleton, and it goes to the graphics chip once in each frame, not once for each picture that is made */
function oneSkeleton(o) {
  const S = []; o.traverse(m => { if (!m.isSkinnedMesh) return; const k = m.skeleton, same = S.find(q => q.bones.length === k.bones.length && q.bones.every((b, i) => b === k.bones[i]) && q.boneInverses.every((a, i) => a.equals(k.boneInverses[i]))); if (same) return m.bind(same, m.bindMatrix); S.push(k); let at; const up = k.update; k.update = function () { if (G.mode !== 'load' && window.READY && at === G.frame) return; at = G.frame; up.call(this); }; });
}
function person(kind, act, x, y, z, ry, out, extra = {}) {
  const src = PEEPS[kind], o = THREE.SkeletonUtils.clone(src.scene); o.traverse(m => { m.matrixAutoUpdate = true; if (!m.isMesh) return; const q = /wear_/.test(m.material.name) ? m.material.name.slice(5) : /glasses/.test(m.material.name) ? 'glasses' : /opacity/.test(m.material.name) ? 'opacity' : /head/.test(m.material.name) ? 'head' : 'body'; m.material = src.mats[q + (out ? 'x' : 'i')]; if (q !== 'opacity') m.layers.enable(MOVE.layer); /* see movers() */ m.frustumCulled = false; m.receiveShadow = true; }); oneSkeleton(o);
  if (act !== 'sit') y = Math.max(y, floorAt(x, z, y + .5)); const g = new THREE.Group(); g.add(o); g.position.set(x, y, z); g.rotation.y = ry;
  const blob = new THREE.Mesh(BLOB.g, BLOB.m); blob.position.y = .025; blob.renderOrder = 2; blob.userData.noAO = 1; blob.scale.setScalar(act === 'sit' ? 0 : 1); g.add(blob);
  const mx = new THREE.AnimationMixer(o), acts = {}; for (const a of new Set([act, act === 'walk' ? 'idle' : act])) { acts[a] = mx.clipAction(PEEPS.clips[src.sex + '_' + a]); if (a !== 'walk') acts[a].setLoop(THREE.LoopPingPong, Infinity); acts[a].play(); acts[a].setEffectiveWeight(a === act ? 1 : 0); } mx.setTime(rnd() * 12);
  const p = { g, mx, acts, act, x, y, z, ry, acc: 1, outdoor: out, kind, chef: /Chef/.test(kind), ...extra }; CREW.push(p); g.traverse(m => { if (m.isMesh) fadeOn(m, () => p.fade ?? 1); }); return p;
}
const BLOB = {};
function placePeople() {
  { const c = document.createElement('canvas'); c.width = c.height = 64; const q = c.getContext('2d'), r = q.createRadialGradient(32, 32, 2, 32, 32, 31); r.addColorStop(0, 'rgba(0,0,0,.85)'); r.addColorStop(.35, 'rgba(0,0,0,.5)'); r.addColorStop(1, 'rgba(0,0,0,0)'); q.fillStyle = r; q.fillRect(0, 0, 64, 64); BLOB.g = new THREE.PlaneGeometry(.95, .95).rotateX(-Math.PI / 2); BLOB.m = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }); }
  const K = Object.keys(PEEPS).filter(k => !SPECIAL.test(k)); let n = 0; const next = () => K[n++ * 5 % K.length];
  // people at their desks: a spread of the task chairs, always one at reception and two in the stand-up room
  const seats = [...INST.values()].filter(v => /^chair[ABT]$/.test(v.name)).flatMap(v => v.a).map(c => ({ c, r: ROOMS.find(r => !r.out && Math.abs(r.y - c[1]) < .3 && inPoly(PM(r.q), c[0], c[2])) })).filter(s => s.r), by = new Map(); for (const s of seats) (by.get(s.r) || by.set(s.r, []).get(s.r)).push(s.c);
  for (const [r, a] of by) { const want = r.k === 'reception' ? 1 : /Sauron/.test(r.n) ? 2 : /^(meet|meetL)$/.test(r.k) ? 0 : r.k === 'office' ? 1 : a.length > 5 ? 2 : a.length > 1 ? 1 : 0; for (let i = 0; i < want; i++) { const c = a[Math.floor((i + .35) * a.length / want)]; person(next(), 'sit', c[0], c[1] - .03, c[2], c[3] + Math.PI, false); } }
  const at = (kind, act, px, py, y, deg, out) => { const [x, z] = P(px, py); return person(kind, act, x, y, z, deg * Math.PI / 180, out); };
  at('Female_Adult_08', 'talk', 575, 300, 0, 80, true); at('Male_Adult_11', 'idle', 587, 299, 0, -95, true); at('Male_Adult_08', 'talk', 847, 580, 0, 0, false); at('Female_Adult_01', 'idle', 848, 592, 0, 180, false);
  at('Male_Adult_16', 'talk', 236, 452, 1.2, 100, false); at('Female_Adult_09', 'idle', 249, 455, 1.2, -80, false); at('Chef_Female_01', 'idle', 236, 734, 1.2, 0, false);
  // walkers go back and forth along these plan points
  for (const [k, pts, out] of WALKS) { const w = pts.map(([a, b]) => P(a, b)); person(k, 'walk', w[0][0], 0, w[0][1], 0, out, { way: w, i: 1, d: 1, pause: 0, sp: PEEPS.clips[PEEPS[k].sex + '_walk'].speed || 1.3 }); }
  { const s = seed; for (const [k, act, x, z, y, ry] of FARMCREW) person(k, act, x, y, z, ry, false); seed = s; }
}
const WALKS = [['Male_Adult_02', [[398, 292], [404, 480], [410, 680]], true], ['Female_Adult_05', [[475, 282], [560, 284], [672, 286]], true], ['Male_Adult_08', [[812, 700], [700, 705], [545, 712]], false], ['Female_Adult_08', [[781, 480], [779, 400], [777, 312]], false], ['Male_Adult_16', [[470, 678], [600, 668], [760, 660]], true]];
function crew(dt) {
  const cx = cam.position.x, cy = cam.position.y, cz = cam.position.z, fx = -Math.sin(G.yaw), fz = -Math.cos(G.yaw);
  for (const p of CREW) {
    if (p.boss || p.net || p.self || p.loose) continue; // these are moved in boss.js, online.js and folk.js
    if (p.way) {
      const near = Math.hypot(G.x - p.x, G.z - p.z) < 1.15 && Math.abs(G.y - p.y) < 1.5; const w = p.way[p.i], dx = w[0] - p.x, dz = w[1] - p.z, d = Math.hypot(dx, dz); let v = 0;
      const stop = d > .1 && carInWay(p.x + dx / d * .7, p.z + dz / d * .7, p.y);
      if (p.pause > 0) p.pause -= dt; else if (stop) { const n = p.i - p.d; p.pause = 1.2; if (n >= 0 && n < p.way.length) { p.d *= -1; p.i = n; } } else if (!near) { v = 1; if (d < .12 && p.loop) { p.i = (p.i + p.d + p.way.length) % p.way.length; if (Math.random() < .25) p.pause = 2 + Math.random() * 4; } else if (d < .12) { if (p.i + p.d < 0 || p.i + p.d >= p.way.length) { p.d *= -1; p.pause = 3 + Math.random() * 5; } p.i += p.d; } else { const mv = Math.min(d, p.sp * dt * (p.v || 0)); p.x += dx / d * mv; p.z += dz / d * mv; const a = Math.atan2(dx, dz); let e = a - p.ry; e = Math.atan2(Math.sin(e), Math.cos(e)); p.ry += e * Math.min(1, dt * 5); } }
      p.v = (p.v || 0) + (v - (p.v || 0)) * Math.min(1, dt * 7); p.acts.walk.setEffectiveWeight(p.v); p.acts.idle.setEffectiveWeight(1 - p.v); const fy = floorAt(p.x, p.z, p.y + .1); if (fy > -9) p.y += (fy - p.y) * Math.min(1, dt * 10); p.g.position.set(p.x, p.y, p.z); p.g.rotation.y = p.ry;
    }
    const dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz, (p.y + 1 - cy) * 2.5), lim = p.outdoor ? 42 : 17, vis = d < lim && (d < 3 || dx * fx + dz * fz > .42 * Math.hypot(dx, dz)) && (!p.outdoor || p.way || !G.rain);
    p.fade = Math.min(1, (lim - d) / (lim * .16)); // they come out of the distance bit by bit
    // hidden people leave the scene, so their bones cost nothing
    if (vis !== !!p.g.parent) vis ? scene.add(p.g) : scene.remove(p.g); p.g.visible = vis && (p.roomId === undefined || p.roomId < 0 || !VS.seen || VS.seen[p.roomId]);
    if (!vis) { p.acc += dt; continue; } p.acc += dt; if (p.acc > (d > 16 ? .1 : d > 9 ? .045 : 0)) { p.mx.update(Math.min(p.acc, .2)); p.acc = 0; }
    // you cannot walk through a standing colleague; walkers stop and let you squeeze past
    if (!p.way && p.act !== 'sit' && G.mode === 'play' && Math.abs(G.y - p.y) < 1) { const ex = G.x - p.x, ez = G.z - p.z, e = Math.hypot(ex, ez); if (e < .5 && e > .01) { const [x, z] = resolve(p.x + ex / e * .5, p.z + ez / e * .5, G.y), f = floorAt(x, z, G.y); if (Math.abs(f - G.y) < .5) { G.x = x; G.z = z; } } }
  }
}

/* ---------- rain ---------- */
let rainM; const dryR = [], RAINM = []; // one mask for each place
function rainStep() { const u = rainM.material.uniforms, m = RAINM[farmBy(cam.position)]; u.cp.value.copy(cam.position); if (u.mk.value !== m.t) { u.mk.value = m.t; u.mo.value.set(...m.mid); u.me.value = m.E; } }
function buildRain() {
  const n = 2600, p = new Float32Array(n * 6), e = new Float32Array(n * 2), sd = new Float32Array(n * 6); for (let i = 0; i < n; i++) { const a = [Math.random() * 26, Math.random() * 13, Math.random() * 26]; for (const k of [0, 1]) { sd.set(a, (i * 2 + k) * 3); e[i * 2 + k] = k; } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('sd', new THREE.BufferAttribute(sd, 3)); g.setAttribute('en', new THREE.BufferAttribute(e, 1));
  // a small mask of the roofs keeps the rain out of the building
  const N = 512, mask = (mid, l, E = 100) => { const c = document.createElement('canvas'); c.width = c.height = N; const q = c.getContext('2d'); q.fillStyle = '#000'; q.fillRect(0, 0, N, N); for (const [a, f] of l) { q.fillStyle = f; q.beginPath(); a.forEach(([x, z], i) => q[i ? 'lineTo' : 'moveTo']((x - mid[0] + E / 2) / E * N, (z - mid[1] + E / 2) / E * N)); q.closePath(); q.fill(); } const t = new THREE.CanvasTexture(c); t.flipY = false; return { mid, t, E }; };
  RAINM.push(mask([0, 0], [[OUTM, '#fff'], [PM(COURT), '#000'], [PM([[262, 321], [331, 321], [340, 549], [320, 571], [331, 693], [276, 694]]), '#000'], [PM([[368, 181], [424, 181], [424, 262], [368, 262]]), '#fff'], [PM([[700, 323], [767, 322], [773, 567], [707, 567]]), '#fff']]), ...FARMS.slice(0, 2).map(f => mask(f.mid, f.feetM.map(p => [p, '#fff']))), mask([LX - 20, 0], FARMS.slice(2).flatMap(f => f.feetM.map(p => [p, '#fff'])), 200)); const mk = RAINM[0].t;
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: WIND, mk: { value: mk }, mo: { value: new THREE.Vector2() }, cp: { value: new THREE.Vector3() }, me: { value: 100 }, o: { value: .3 } }, vertexShader: 'attribute vec3 sd; attribute float en; uniform float t; uniform vec3 cp; uniform sampler2D mk; uniform vec2 mo; uniform float me; varying float a; void main(){ vec3 q=sd; q.y-=t*8.5; q.x+=t*.7; q=mod(q-cp+vec3(13.,4.,13.),vec3(26.,13.,26.))-vec3(13.,4.,13.)+cp; float r=texture2D(mk,(q.xz-mo+me*.5)/me).r; a=(1.-r)*(.35+.65*en)*smoothstep(13.,6.,length(q.xz-cp.xz)); q.y+=en*.28; q.x-=en*.023; gl_Position=projectionMatrix*viewMatrix*vec4(q,1.); if(r>.5||q.y<-.1) gl_Position=vec4(2.,2.,2.,1.); }', fragmentShader: 'uniform float o; varying float a; void main(){ gl_FragColor=vec4(vec3(.78,.84,.9),a*o); }' });
  rainM = new THREE.LineSegments(g, m); rainM.frustumCulled = false; rainM.visible = false; rainM.renderOrder = 8; rainM.userData.noAO = 1; scene.add(rainM);
}
function setRain(on) {
  G.rain = on; if (!rainM) return; rainM.visible = on; rainM.material.uniforms.o.value = G.tod === 'night' ? .16 : .3; const t = TOD[G.tod], f = on ? 1 : 0;
  sun.intensity = t.si * (on ? .06 : 1); LOOK.lookS.value = on ? 1 : t.look[1]; skyBall.material.map = envs[on && G.tod !== 'night' ? 'rain' : G.tod].jpg; skyBall.material.color.setScalar(t.bg * (on ? .8 : 1)); if (on) skyBall.material.color.multiply(col('#c3d2cf')); scene.fog.density = t.fd * (on ? 3.2 : 1); if (on) scene.fog.color.set(G.tod === 'night' ? '#0a0d13' : G.tod === 'dusk' ? '#6d6a72' : '#8f9aa5'); else scene.fog.color.set(t.fog);
  for (const n of ['cobble', 'xstone', 'deck', 'slate', 'clay', 'gravel']) { const m = MAT[n]; if (!m) continue; m.userData.dry ??= [m.roughness, m.color.getHex()]; m.roughness = m.userData.dry[0] * (on ? .38 : 1); m.color.setHex(m.userData.dry[1]); if (on) m.color.multiplyScalar(.66); }
  for (const m of Object.values(MAT)) if (m.isMeshStandardMaterial && m.userData.space === 'x') { m.userData.envDry ??= {}; m.envMapIntensity = (m.userData.envBase ?? m.envMapIntensity) * (on ? .62 : 1); }
  GI.giW.value.set(...GIW[G.tod]); if (on) { GI.giW.value.x *= .45; GI.giW.value.y *= .1; GI.giW.value.z *= .1; }
}

/* ---------- recorded sound ---------- */
const BUF = {}, LOOP = {};
async function loadSounds() { for (const k in SOUNDS) try { BUF[k] = await AC.decodeAudioData(Uint8Array.from(atob(SOUNDS[k]), c => c.charCodeAt(0)).buffer); } catch { } for (const k of ['birds', 'wind', 'rain']) if (BUF[k]) { const s = AC.createBufferSource(), g = AC.createGain(), f = AC.createBiquadFilter(); s.buffer = BUF[k]; s.loop = true; g.gain.value = 0; f.type = 'lowpass'; f.frequency.value = 16000; s.connect(f).connect(g).connect(master); s.start(); LOOP[k] = { g, f }; } }
function play(k, v, rate = 1) { if (!BUF[k]) return false; const s = AC.createBufferSource(), g = AC.createGain(); s.buffer = BUF[k]; s.playbackRate.value = rate * (.94 + Math.random() * .12); g.gain.value = v; s.connect(g).connect(master); s.start(); return true; }
function ambience() { // muffled indoors
  if (!AC || !LOOP.wind) return; const inn = G.room && !G.room.out, t = AC.currentTime, set = (k, v, f) => { LOOP[k]?.g.gain.setTargetAtTime(v, t, .5); LOOP[k]?.f.frequency.setTargetAtTime(f, t, .3); };
  set('birds', G.tod === 'night' || G.rain ? 0 : inn ? .05 : .5, inn ? 900 : 16000); set('wind', inn ? .04 : .22, inn ? 400 : 9000); set('rain', G.rain ? inn ? .22 : .7 : 0, inn ? 700 : 16000);
}
let stepN = 0;
function stepSound(v) { const r = G.room, s = r && !r.out ? /carpet|oak/.test(r.fm || 'oak') || r.y > 2 ? 'wood' : 'stone' : inPoly(PM(COURT), G.x, G.z) || Math.hypot(G.x, G.z) < 60 ? 'stone' : 'grass'; return play(s + (stepN++ % 4), v); }

/* ---------- wheelchair lift by the terrace steps ---------- */
let liftM, liftGate;
function buildLift() {
  const [x0, y0, x1, y1] = LIFT.q, a = P(x0, y0), b = P(x1, y1), w = b[0] - a[0], d = b[1] - a[1], cx = (a[0] + b[0]) / 2, cz = (a[1] + b[1]) / 2; liftM = new THREE.Group(); const add = (m, W, H, D, x, y, z, g = liftM) => { const e = new THREE.Mesh(bx(W, H, D), MAT[m]); e.position.set(x, y, z); e.castShadow = !MAT[m].transparent; e.receiveShadow = true; g.add(e); };
  add('zinc', w, .06, d, 0, -.02, 0); for (const s of [-1, 1]) { add('glass', w - .1, .8, .015, 0, .55, s * (d / 2 - .03)); add('frame', w, .05, .05, 0, 1, s * (d / 2 - .03)); for (const e of [-1, 1]) add('frame', .05, 1, .05, e * (w / 2 - .03), .5, s * (d / 2 - .03)); } add('xdark', .12, .3, .05, .2, 1.05, d / 2 - .06); add('yellow', .04, .04, .06, .2, 1.1, d / 2 - .07);
  liftM.position.set(cx, .04, cz); scene.add(liftM); box('zinc', .16, 2.5, .3, cx, 1.25, b[1] + .16); box('blue', .3, .02, .3, cx, 2.5, b[1] + .16); collider(cx, b[1] + .16, 0, .1, .16, 0, 2.5);
  surface([[a[0], a[1]], [b[0], a[1]], [b[0], b[1]], [a[0], b[1]]], () => LIFT.y); for (const z of [a[1] + .02, b[1] - .02]) collider(cx, z, 0, w / 2, .03, 0, 2.2);
  liftGate = new THREE.Group(); add('frame', .05, .05, d, 0, 1, 0, liftGate); add('frame', .05, .05, d, 0, .15, 0, liftGate); for (let i = 0; i <= 8; i++) add('frame', .02, .85, .02, 0, .57, -d / 2 + d * i / 8, liftGate); liftGate.position.set(a[0] - .06, 1.2, cz); scene.add(liftGate); collider(a[0] - .06, cz, 0, .03, d / 2, 1.2, 2.2); LIFT.gate = COL.at(-1); LIFT.c = [cx, cz, w, d];
}
function moveLift(dt) { const e = LIFT.to - LIFT.y; if (e) { LIFT.y += Math.sign(e) * Math.min(Math.abs(e), dt * .4); if (Math.abs(LIFT.to - LIFT.y) < .001) LIFT.y = LIFT.to; } const up = LIFT.y > 1.19; LIFT.gate.y1 = up ? -9 : 2.2; liftGate.visible = !up; liftM.position.y = LIFT.y + .04; }
function liftUse() { const [x, z, w, d] = LIFT.c, on = Math.abs(G.x - x) < w / 2 && Math.abs(G.z - z) < d / 2 && Math.abs(G.y - LIFT.y) < .3; if (LIFT.y !== LIFT.to) return null; if (on) return [LIFT.y > .6 ? 'Lift down' : 'Lift up', () => { LIFT.to = LIFT.y > .6 ? 0 : 1.2; }]; const here = G.y > .7 ? 1.2 : 0; return Math.hypot(G.x - x, G.z - z) < 1.7 && here !== LIFT.y ? ['Call the lift', () => { LIFT.to = here; }] : null; }
