/* What makes it look real: weathering, reflections of the actual surroundings, contact shadows, and skipping rooms that cannot be seen. */

/* ---------- shared shader inputs ---------- */
const cubeRT = n => { const r = new THREE.WebGLCubeRenderTarget(n, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); return r; };
/* two reflection probes: r = the room you are in, o = the open air round you (courtyard or road side) */
const RF = { rT: { value: null }, rLo: { value: V3(0, 0, 0) }, rHi: { value: V3(0, 0, 0) }, rC: { value: V3(0, 0, 0) }, rOn: { value: 0 }, oT: { value: null }, oLo: { value: V3(0, 0, 0) }, oHi: { value: V3(0, 0, 0) }, oC: { value: V3(0, 0, 0) }, oOn: { value: 0 }, camIn: { value: 0 }, wNoise: { value: null }, wet: { value: 0 }, wT: { value: 0 } };
function makeNoise() { // tileable cloud noise, three independent channels
  const N = 256, d = new Uint8Array(N * N * 4), ch = [[4, 8, 16, 32], [8, 16, 32, 64], [16, 32, 64, 128]].map((oct, c) => { const v = new Float32Array(N * N); let s = 11 + c * 97; const R = () => (s = (s * 16807) % 2147483647) / 2147483647; oct.forEach((n, o) => { const g = Array.from({ length: n * n }, R), k = N / n, sm = t => t * t * (3 - 2 * t); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / k, w = y / k, i = u | 0, j = w | 0, a = sm(u - i), b = sm(w - j), G = (p, q) => g[(q % n) * n + p % n]; v[y * N + x] += ((G(i, j) * (1 - a) + G(i + 1, j) * a) * (1 - b) + (G(i, j + 1) * (1 - a) + G(i + 1, j + 1) * a) * b) / 2 ** o; } }); const q = Float32Array.from(v).sort(), lo = q[q.length * .01 | 0], hi = q[q.length * .99 | 0]; return v.map(x => Math.max(0, Math.min(255, (x - lo) / (hi - lo) * 255))); });
  for (let i = 0; i < N * N; i++) { d[i * 4] = ch[0][i]; d[i * 4 + 1] = ch[1][i]; d[i * 4 + 2] = ch[2][i]; d[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
const RF_VERT = q => { q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGiP;\n#ifdef GRIME\n attribute float gh; varying float vGh;\n#endif').replace('#include <project_vertex>', '#include <project_vertex>\n{ vec4 gq = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\n gq = instanceMatrix * gq;\n#endif\n vGiP = (modelMatrix * gq).xyz; }\n#ifdef GRIME\n vGh = gh;\n#endif'); };
const RF_PARS = `
varying vec3 vGiP; uniform samplerCube rT, oT; uniform vec3 rLo, rHi, rC, oLo, oHi, oC; uniform float rOn, oOn, camIn, wet, wT; uniform sampler2D wNoise;
#ifdef GRIME
 varying float vGh;
#endif
float inBox(vec3 p, vec3 lo, vec3 hi, float e) { vec3 a = step(lo - e, p) * step(p, hi + e); return a.x * a.y * a.z; }
vec3 boxCube(samplerCube t, vec3 p, vec3 r, vec3 lo, vec3 hi, vec3 c, float lod) { r += vec3(1e-5); vec3 k = max((lo - p) / r, (hi - p) / r); return min(textureLod(t, p + r * max(0., min(k.x, min(k.y, k.z))) - c, lod).rgb, vec3(12.)); }
float rLod(float r) { return r * (1.7 - .7 * r) * 6.; }
vec3 wDir(vec3 v) { return normalize((vec4(v, 0.) * viewMatrix).xyz); }
`;
/* outdoor surfaces: 1 limewashed brick, 2 slate, 3 clay tiles, 4 paving, 5 bluestone and trim */
const WEATHER = `
#ifdef GRIME
{ vec3 fn = normalize(cross(dFdx(vGiP), dFdy(vGiP))); vec2 wq = abs(fn.y) > .6 ? vGiP.xz : vec2(abs(fn.x) > abs(fn.z) ? vGiP.z : vGiP.x, vGiP.y);
  float na = texture2D(wNoise, wq * .037).r, nb = texture2D(wNoise, wq * .23 + .37).g, nc = texture2D(wNoise, wq * 1.1).b; vec3 c = diffuseColor.rgb;
 #if GRIME == 1
  float st = texture2D(wNoise, vec2(wq.x * .42, wq.y * .021)).b, up = abs(fn.y) > .6 ? 0. : 1.;
  c *= mix(.92, 1.04, na) * mix(.95, 1.03, nc); c *= mix(vec3(1.), vec3(.96, .91, .81), smoothstep(.45, .95, nb) * .5);
  c = mix(c, c * vec3(.74, .54, .45), smoothstep(.74, .92, nb * .55 + na * .3 + nc * .25) * .3); // paint worn thin, brick showing
  c *= 1. - .2 * up * smoothstep(.5, .95, st) * smoothstep(.2, .8, na);
  float h = vGh + (nb - .5) * .7 + (nc - .5) * .25; c = mix(c, vec3(.33, .30, .24), .6 * up * smoothstep(.85, -.05, h)); c = mix(c, vec3(.15, .19, .09), .55 * up * smoothstep(.38, -.1, h) * smoothstep(.3, .7, na));
 #elif GRIME == 2
  c *= mix(.8, 1.2, na) * mix(.88, 1.12, nb); c = mix(c, c * vec3(1.1, 1.02, .9), smoothstep(.5, .9, nc) * .6); float ms = smoothstep(.74, 1.02, nb * .5 + na * .25 + nc * .35); c = mix(c, vec3(.13, .14, .085), ms * .4); c = mix(c, vec3(.42, .43, .39), smoothstep(.8, .93, nc) * smoothstep(.5, .9, nb) * .5);
 #elif GRIME == 3
  c *= mix(.7, 1.22, na) * mix(.85, 1.12, nb); c = mix(c, vec3(.13, .13, .08), smoothstep(.62, .85, nb * .6 + nc * .4) * .55);
 #elif GRIME == 4
  c *= mix(.76, 1.14, na) * mix(.88, 1.08, nb); c = mix(c, vec3(.12, .15, .06), smoothstep(.7, .92, nb * .55 + nc * .5) * .4 * step(.5, fn.y * fn.y));
 #elif GRIME == 5
  c *= mix(.75, 1.15, nb) * mix(.88, 1.1, nc);
 #endif
  c *= 1. - .3 * wet * step(.5, abs(fn.y)); diffuseColor.rgb = c; }
#endif
`;
const PUDDLE = `
#if defined(GRIME) && GRIME == 4 || defined(PUDDLE)
 float pud = 0.; if (wet > 0.) { vec3 fn = normalize(cross(dFdx(vGiP), dFdy(vGiP))); pud = wet * smoothstep(.52, .66, texture2D(wNoise, vGiP.xz * .043).r * .75 + texture2D(wNoise, vGiP.xz * .19).g * .25) * step(.95, abs(fn.y)); 
 #ifdef PUDDLE
  pud *= puddleOk;
 #endif
 roughnessFactor *= 1. - .45 * wet * step(.5, abs(fn.y)); roughnessFactor = mix(roughnessFactor, .04, pud); diffuseColor.rgb *= 1. - .45 * pud; }
#endif
`;
const PUDDLE_N = `
#if defined(GRIME) && GRIME == 4 || defined(PUDDLE)
 if (pud > 0.) { vec2 q = vGiP.xz * 9.; vec3 w = normalize(vec3(sin(q.x + wT * 7.) * sin(q.y * 1.3 - wT * 5.) * .035, 1., cos(q.y - wT * 6.) * sin(q.x * 1.2 + wT * 4.) * .035)); normal = normalize(mix(normal, normalize((viewMatrix * vec4(w, 0.)).xyz), pud)); }
#endif
`;
function outMat(m) { // everything lit by the sky: weathering, puddles, and reflections of what is really there
  const own = Object.hasOwn(m, 'onBeforeCompile') ? m.onBeforeCompile : null; if (own && !/^(terrain|blade|iwin|pooltile)$/.test(m.name)) return;
  m.onBeforeCompile = function (q, r) {
    own?.call(this, q, r); Object.assign(q.uniforms, RF, SS, LM); delete q.uniforms.has; RF_VERT(q);
    q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>' + RF_PARS + SS_PARS + LM_PARS).replace('#include <color_fragment>', '#include <color_fragment>' + WEATHER).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>' + PUDDLE).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>' + PUDDLE_N)
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
      if (oOn > 0. && material.roughness < .75) { float k = oOn * inBox(vGiP, oLo, oHi, .5); if (k > 0.) { vec3 rr = wDir(reflect(-geometryViewDir, normalize(mix(geometryNormal, geometryNormal, 1.)))); radiance = mix(radiance, boxCube(oT, vGiP, rr, oLo, oHi, oC, rLod(material.roughness)), k * smoothstep(.75, .45, material.roughness)); } }
      ` + SS_MIX + LM_LIGHT); relief(q);
  }; m.customProgramCacheKey = () => 'out' + (own ? m.name : '');
}
function glassMat(m, inside) { // window panes: clear head-on, a mirror at a flat angle, each pane slightly uneven
  m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; m.fog = false; m.envMapIntensity = 1;
  m.onBeforeCompile = q => {
    Object.assign(q.uniforms, RF); RF_VERT(q); q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>' + RF_PARS).replace('#include <opaque_fragment>', `
      { vec3 v = normalize(cameraPosition - vGiP), n = wDir(geometryNormal); if (dot(n, v) < 0.) n = -n; n = normalize(n + .0045 * vec3(sin(vGiP.y * 3.1 + vGiP.x * 2.3), sin(vGiP.x * 2.7 + vGiP.z * 3.3) * 1.6, cos(vGiP.y * 2.6 + vGiP.z * 1.9)));
        float f = .04 + .96 * pow(1. - max(0., dot(n, v)), 5.); f = min(1., f * ${inside ? '1.5' : '1.9'}); vec3 r = reflect(-v, n), L = radiance * mix(1., .12, camIn);
        float kr = rOn * inBox(cameraPosition, rLo, rHi, .1) * inBox(vGiP, rLo, rHi, .6), ko = oOn * (1. - camIn) * inBox(vGiP, oLo, oHi, .6);
        if (kr > 0.) L = mix(L, boxCube(rT, vGiP, r, rLo, rHi, rC, 0.), kr); else if (ko > 0.) L = mix(L, boxCube(oT, vGiP, r, oLo, oHi, oC, 0.), ko);
        outgoingLight = L * f + reflectedLight.directSpecular * .5 + vec3(.004, .006, .006); diffuseColor.a = min(1., f + ${inside ? '.03' : '.09'}); }
      #include <opaque_fragment>`);
  }; m.customProgramCacheKey = () => 'glass' + inside;
}
function dressMaterials() {
  RF.wNoise.value = makeNoise(); RF.rT.value = cubeRT(4).texture; RF.oT.value = cubeRT(4).texture;
  const G = { e: 1, slate: 2, clay: 3, cobble: 4, xstone: 4, deck: 4, paver: 4, gravel: 4, xbrick: 4, blue: 5, zinc: 5 };
  for (const [k, v] of Object.entries(G)) if (MAT[k]) MAT[k].defines = { ...MAT[k].defines, GRIME: v };
  MAT.terrain.defines = { ...MAT.terrain.defines, PUDDLE: 1 }; for (const k of ['terrain', 'terrain2']) if (MAT[k]) MAT[k].defines = { ...MAT[k].defines, SUNLIT: 1 };
  for (const m of new Set(Object.values(MAT))) if (m.isMeshStandardMaterial && m.userData.space === 'x' && m.name !== 'glass') outMat(m); glassMat(MAT.glass, false); glassMat(MAT.iglass, true); swayMat(MAT.bole, 9.7);
}
/* height above the ground outside, so that dirt collects at the foot of the walls */
function footHeight(b) { const C = PM(COURT), a = new Float32Array(b.p.length / 3); for (let i = 0; i < a.length; i++) { const x = b.p[i * 3], z = b.p[i * 3 + 2]; a[i] = b.p[i * 3 + 1] - Math.max(-.3, inPoly(OUTM, x, z) && Math.hypot(x, z) < 25 ? courtH(x, z) : groundH(x, z)); } return new THREE.BufferAttribute(a, 1); }

/* ---------- rain streaks under the window sills ---------- */
function makeGrime() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const g = c.getContext('2d'); let s = 5; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 190; i++) { const e = R(), x = R() < .45 ? (R() < .5 ? 6 + R() * 30 : 250 - R() * 30) : 8 + R() * 240, w = 1 + R() * 7, h = 40 + e * e * 210, a = .05 + R() * .13, q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, `rgba(52,48,38,${a})`); q.addColorStop(.35, `rgba(56,54,42,${a * .7})`); q.addColorStop(1, 'rgba(60,58,46,0)'); g.fillStyle = q; g.beginPath(); g.ellipse(x, 0, w, h, 0, 0, Math.PI); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; mat('grime', 'x', { map: t, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
}

/* ---------- contact shadows: the darkness under each piece of furniture, worked out from its own shape ---------- */
function contactShadows() {
  const names = [...new Set([...INST.values()].filter(e => KIND[e.name].coll || /^(chair|desk|stool|rug)/.test(e.name)).map(e => e.name))].filter(n => !/^(panel|bulk|pendant|lantern|tv|ext|oak|shrub|tuft|lav|hood|duck|ball)/.test(n)), Q = 64, W = 8, H = Math.ceil(names.length / W), px = new Uint8Array(Q * W * Q * H * 4), info = {};
  const R = .85; // furniture parts higher than this cast no contact shadow
  names.forEach((n, id) => {
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; const P = (KIND[n].far || KIND[n].parts).filter(p => !p.mat.transparent).map(p => p.geo); for (const g of P) { const a = g.attributes.position; for (let i = 0; i < a.count; i++) { if (a.getY(i) > R) continue; x0 = Math.min(x0, a.getX(i)); x1 = Math.max(x1, a.getX(i)); z0 = Math.min(z0, a.getZ(i)); z1 = Math.max(z1, a.getZ(i)); } } if (x0 > x1) return;
    const m = .28; x0 -= m; x1 += m; z0 -= m; z1 += m; const h = new Float32Array(Q * Q).fill(9), sx = Q / (x1 - x0), sz = Q / (z1 - z0);
    for (const g of P) { const a = g.attributes.position, ix = g.index, nt = ix ? ix.count : a.count; for (let i = 0; i < nt; i += 3) { const v = [0, 1, 2].map(k => { const j = ix ? ix.getX(i + k) : i + k; return [(a.getX(j) - x0) * sx, a.getY(j), (a.getZ(j) - z0) * sz]; }), lo = Math.min(v[0][1], v[1][1], v[2][1]); if (lo > R) continue; const e = Math.max(Math.hypot(v[1][0] - v[0][0], v[1][2] - v[0][2]), Math.hypot(v[2][0] - v[0][0], v[2][2] - v[0][2])), k = Math.min(48, Math.ceil(e * 1.5) + 1); for (let p = 0; p <= k; p++) for (let q = 0; q <= k - p; q++) { const s = p / k, t = q / k, r = 1 - s - t, u = Math.floor(v[0][0] * r + v[1][0] * s + v[2][0] * t), w = Math.floor(v[0][2] * r + v[1][2] * s + v[2][2] * t), y = v[0][1] * r + v[1][1] * s + v[2][1] * t; if (u >= 0 && w >= 0 && u < Q && w < Q && y < h[w * Q + u]) h[w * Q + u] = Math.max(0, y); } } }
    // each point of the floor looks up at what hangs over and round it
    const D = []; for (let r = 0; r < 4; r++) for (let k = 0; k < 10; k++) { const d = [.03, .1, .22, .42][r], t = k * .628 + r * .4; D.push([Math.cos(t) * d * sx, Math.sin(t) * d * sz, d]); }
    const o = (id % W) * Q, p = (id / W | 0) * Q; for (let z = 0; z < Q; z++) for (let x = 0; x < Q; x++) { let s = 0, w = 0; for (const [a, b, d] of D) { const u = Math.round(x + a), v = Math.round(z + b), k = 1 / (d + .12); w += k; if (u < 0 || v < 0 || u >= Q || v >= Q) continue; const y = h[v * Q + u]; if (y < R) s += k * (1 - y / R) * (1 - .35 * d / .42); } const ed = Math.min(x, z, Q - 1 - x, Q - 1 - z), i = ((p + z) * W * Q + o + x) * 4; px[i + 3] = Math.round(255 * Math.min(1, ed / 5) * Math.min(.78, (s / w) ** .8 * 1.7)); }
    info[n] = { id, x0, x1, z0, z1 };
  });
  const t = new THREE.DataTexture(px, Q * W, Q * H); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; const ms = new THREE.MeshBasicMaterial({ map: t, color: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); ms.name = 'contact';
  const by = new Map(); for (const e of INST.values()) { const f = info[e.name]; if (!f) continue; const far = e.room >= 0 ? ROOMS[e.room].farm : 0, id0 = far ? 'F' + far : /^[FL]/.test(e.zone) ? e.zone.slice(0, e.zone[0] === 'F' ? 2 : 1) : 0, b = by.get(id0) || by.set(id0, { p: [], u: [], i: [], zone: id0 }).get(id0); for (const [n, [x, y, z, ry, s]] of e.a.entries()) { const k = b.p.length / 3; if (/^car/.test(e.name)) (e.spot ||= [])[n] = { b, k }; const C = Math.cos(ry) * s, N = Math.sin(ry) * s, u0 = ((f.id % W) + .5 / Q) / W, v0 = ((f.id / W | 0) + .5 / Q) / H, du = (1 - 1 / Q) / W, dv = (1 - 1 / Q) / H; for (const [a, c, u, v] of [[f.x0, f.z0, 0, 0], [f.x0, f.z1, 0, 1], [f.x1, f.z1, 1, 1], [f.x1, f.z0, 1, 0]]) { const X = x + a * C + c * N, Z = z - a * N + c * C; b.p.push(X, (/^car/.test(e.name) ? floorAt(X, Z, y + .3) : y) + .024, Z); b.u.push(u0 + u * du, v0 + v * dv); } b.i.push(k, k + 1, k + 2, k, k + 2, k + 3); } }
  for (const b of by.values()) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2)); g.setIndex(b.i); b.g = g; const me = new THREE.Mesh(g, ms); me.renderOrder = 1; me.userData = { noAO: 1 }; statics.add(me); if (b.room < 0) farmPart(me, b.zone); }
}

const carShade = (e, i, on) => { const q = e.spot?.[i]; if (!q?.b.g) return; const A = q.b.g.attributes.position; for (let j = q.k; j < q.k + 4; j++) A.setY(j, on ? q.b.p[j * 3 + 1] : -60); A.needsUpdate = true; }; // the dark patch under a parked car goes when the car goes

/* ---------- skip the furniture and people of rooms that cannot be seen from here ---------- */
const VS = { d: null, by: [], key: '' };
function loadVis() { if (!window.VIS) return; VS.d = Uint8Array.from(atob(VIS.d), c => c.charCodeAt(0)); statics.traverse(m => { const r = m.userData.room; if (r !== undefined && r >= 0) { (VS.by[r] ||= []).push(m); if (m.userData.fine) fadeOn(m, () => LOD.f[r]); else if (m.userData.proxy) fadeOn(m, () => LOD.f[r] || 1, true); } }); for (const p of CREW) if (!p.way) p.roomId = ROOMS.findIndex(r => !r.out && Math.abs(r.y - p.y) < .5 && inPoly(PM(r.q), p.x, p.z)); }
const roomSeen = (r, p) => { if (G.mode === 'title') return false; /* nobody can look into the rooms from up there */ if (ROOMS[r].farm) return Math.hypot(ROOMS[r].ctr[0] - p.x, ROOMS[r].ctr[1] - p.z) < (ROOMS[r].far ??= Math.max(26, 14 + Math.max(...PM(ROOMS[r].q).map(a => Math.hypot(a[0] - ROOMS[r].ctr[0], a[1] - ROOMS[r].ctr[1]))))); if (!VS.d || ROOMS[r].novis) return true; const V = VIS, i = Math.floor((p.x - V.o[0]) / V.c), k = Math.floor((p.z - V.o[1]) / V.c); if (i < 0 || k < 0 || i >= V.n[0] || k >= V.n[1]) { const q = ROOMS[r].ctr; return Math.hypot(q[0] - p.x, q[1] - p.z) < 45; } let h = 0, b = 1e9; V.h.forEach((y, j) => { const d = Math.abs(y + 1.6 - p.y); if (d < b) { b = d; h = j; } }); return b > 1.6 || !!(VS.d[((h * V.n[1] + k) * V.n[0] + i) * V.w + (r >> 3)] >> (r & 7) & 1); };
function cullRooms(p, far) { if (!VS.d) return; const k = Math.floor((p.x - VIS.o[0]) / VIS.c) + ',' + Math.floor((p.z - VIS.o[1]) / VIS.c) + ',' + Math.round(p.y * 2) + (G.mode === 'title') + G.quality; if (k === VS.key) return; VS.key = k; VS.seen = ROOMS.map((r, i) => r.out || roomSeen(i, p));
  VS.by.forEach((a, r) => { const on = VS.seen[r]; if (far) return showRoom(r, on, 0); LOD.f[r] = roomShare(r, p); LOD.seen[r] = on; showRoom(r, on, LOD.f[r]); }); }

/* ---------- reflection probes ---------- */
const PR = { cube: null, room: null, spot: null, q: [], light: '' };
function probeInit() { const c = new THREE.CubeCamera(.08, 900, cubeRT(4)); c.coordinateSystem = renderer.coordinateSystem; c.updateCoordinateSystem(); PR.cube = c; const n = TOUCH ? 128 : 256; PR.r = [cubeRT(TOUCH ? 64 : 128), cubeRT(TOUCH ? 64 : 128)]; PR.o = [cubeRT(n), cubeRT(n)]; for (const r of ROOMS) { const p = PM(r.q); r.ctr = [p.reduce((s, a) => s + a[0] / p.length, 0), p.reduce((s, a) => s + a[1] / p.length, 0)]; } }
function shootFace(j) { // one of the six directions; hides what should not be mirrored
  // no people (they would stay in the mirror after they have left), no grass blades, ducks, signs or door handles: too small for a picture of 256 points. From outside, no furniture behind the windows either
  const hide = [pin, G.car?.g, ...GRASS.sets.map(s => s.me), ...duckMeshes, ...CREW.map(p => p.g), ...scene.children.filter(o => o.isSprite || o.material?.name === 'steel')].filter(o => o?.visible); hide.forEach(o => o.visible = false); const rt = renderer.getRenderTarget(); if (VS.d) { VS.key = ''; if (j.kind === 'o') VS.by.forEach((_, r) => showRoom(r, false, 0)); else cullRooms(j.at, true); } const sky = skyBall.position.clone(); skyBall.position.copy(j.at); skyBall.updateMatrixWorld(true);
  PR.cube.position.copy(j.at); PR.cube.updateMatrixWorld(true); renderer.setRenderTarget(j.rt, j.f); renderer.clear(); renderer.render(scene, PR.cube.children[j.f]); renderer.setRenderTarget(rt); skyBall.position.copy(sky); skyBall.updateMatrixWorld(true); hide.forEach(o => o.visible = true); if (VS.d) { VS.key = ''; cullRooms(cam.position); }
}
function ceilingOver(r) { let y = r.l === 2 ? r.y + 4 : r.y + 3; for (const c of CEILS) if (c.y > r.y + 1.8 && c.y < y + 1 && inPoly(PM(c.p), ...r.ctr)) y = Math.min(y, c.y); return y; }
function wantProbes() {
  const light = G.tod + !!G.rain; if (light !== PR.light) { PR.light = light; PR.room = PR.spot = null; PR.q.length = 0; }
  const r = G.room && !G.room.out ? G.room : null, C = PM(COURT); RF.camIn.value = r || farmIn(G.x, G.z) && !G.room?.out || G.y < -.5 || inPoly(OUTM, G.x, G.z) && !inPoly(C, G.x, G.z) && !G.room?.out ? 1 : 0;
  if (r && r !== PR.room && G.quality) { PR.room = r; PR.q = PR.q.filter(j => j.kind !== 'r'); const p = PM(r.q), X = p.map(a => a[0]), Z = p.map(a => a[1]), top = ceilingOver(r), lo = V3(Math.min(...X), r.y, Math.min(...Z)), hi = V3(Math.max(...X), top, Math.max(...Z)), at = V3(r.ctr[0], r.y + Math.min(1.75, (top - r.y) * .6), r.ctr[1]), rt = PR.r.reverse()[0]; for (let f = 0; f < 6; f++) PR.q.push({ kind: 'r', rt, f, at, lo, hi, last: f === 5 }); RF.rOn.value = 0; }
  const inC = Math.abs(G.y) < 2 && inPoly(C, G.x, G.z) && G.z > P(0, 255)[1] || RF.camIn.value, key = inC ? 'court' : Math.round(G.x / 14) + ',' + Math.round(G.z / 14);
  if (key !== PR.spot && G.quality) { PR.spot = key; PR.q = PR.q.filter(j => j.kind !== 'o'); let at, lo, hi; if (inC) { const [x, z] = P(543, 400), a = P(333, 256), b = P(790, 700); at = V3(x, 2.4, z); lo = V3(a[0], -.3, a[1]); hi = V3(b[0], 32, b[1]); } else { const y = floorAt(G.x, G.z, G.y + .3); at = V3(G.x, (y > -9 ? y : G.y) + 2.3, G.z); lo = V3(G.x - 28, at.y - 2.5, G.z - 28); hi = V3(G.x + 28, at.y + 30, G.z + 28); if (Math.abs(G.x) < 36 && G.z < P(0, 182)[1]) hi.z = P(0, 182)[1] + .3; } const rt = PR.o.reverse()[0]; for (let f = 0; f < 6; f++) PR.q.push({ kind: 'o', rt, f, at, lo, hi, last: f === 5 }); RF.oOn.value = 0; }
}
function probes(dt, all) { // one direction per frame, so that it never stutters
  if (G.mode === 'title' || G.mode === 'load') return; if (all || G.frame % 6 === 0) wantProbes();
  do { const j = PR.q.shift(); if (!j) break; shootFace(j); if (j.last) { const k = j.kind; RF[k + 'T'].value = j.rt.texture; RF[k + 'Lo'].value.copy(j.lo); RF[k + 'Hi'].value.copy(j.hi); RF[k + 'C'].value.copy(j.at); RF[k + 'On'].value = .001; } } while (all);
  for (const k of ['rOn', 'oOn']) if (RF[k].value > 0) RF[k].value = all ? 1 : Math.min(1, RF[k].value + dt * 2.5); RF.wT.value += dt; RF.wet.value += ((G.rain ? 1 : 0) - RF.wet.value) * (all ? 1 : Math.min(1, dt * .8));
}

/* ---------- soft shading in corners, from the depth of the picture itself instead of drawing everything twice ---------- */
const AOK = () => G.quality > 1 ? .5 : .4;
function fastAO() {
  const rts = [composer.renderTarget1, composer.renderTarget2]; rts[0].samples = 0; rts[0].texture.type = THREE.UnsignedByteType; /* it only holds the finished colours */ rts[1].samples = 4; rts[1].depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); const main = rts[1];
  { // the shading of corners works on fewer pixels than the depth picture. Every point is taken where its depth was measured, or floors and walls seen at a flat angle shade themselves: grey spots that move with you
    const m = gtao.gtaoMaterial, f = m.fragmentShader, snap = 'vec2 snapUv(vec2 u) { vec2 n = vec2(textureSize(tDepth, 0)); return (floor(u * n) + .5) / n; }\n', g = f.replace('vec3 getSceneUvAndDepth(', snap + 'vec3 getSceneUvAndDepth(').replace('* 0.5 + 0.5;\n			float sampleSceneDepth', '* 0.5 + 0.5; sampleUv = snapUv(sampleUv);\n			float sampleSceneDepth').replace('float depth = getDepth(vUv.xy);', 'vec2 sUv = snapUv(vUv); float depth = getDepth(sUv);').replace('getViewPosition(vUv, depth)', 'getViewPosition(sUv, depth)').replace('getViewNormal(vUv);', 'getViewNormal(sUv); viewPos += viewNormal * (.006 - viewPos.z * .0025);').replace('ao = pow(ao, scale);', 'ao = mix(pow(ao, scale), 1., smoothstep(12., 28., -viewPos.z));'); if (g.split('sUv').length < 5 || !g.includes('sampleUv = snapUv')) throw Error('corner shader changed'); m.fragmentShader = g; m.defines.FRAGMENT_OUTPUT = 'vec4(ao, viewNormal.xy, viewPos.z)'; m.needsUpdate = true; }
  { // the smoothing reads twelve neighbours. It gets their shade, direction and distance from one read each, in place of eleven
    const t = gtao.gtaoRenderTarget.texture, p = gtao.pdMaterial; t.minFilter = t.magFilter = THREE.NearestFilter; p.fragmentShader = `varying vec2 vUv; uniform sampler2D tDiffuse, tNoise; uniform vec2 resolution; uniform mat4 cameraProjectionMatrixInverse; uniform float radius, depthPhi; const vec3 disk[SAMPLES] = SAMPLE_VECTORS;
      vec3 dir(vec4 s) { return vec3(s.gb, sqrt(max(0., 1. - dot(s.gb, s.gb)))); } vec3 at(vec2 u, float z) { return vec3((u * 2. - 1.) * vec2(cameraProjectionMatrixInverse[0][0], cameraProjectionMatrixInverse[1][1]) * -z, z); }
      void main() { vec4 c = textureLod(tDiffuse, vUv, 0.); if (c.a > 0.) discard; vec3 n = dir(c), p = at(vUv, c.a); float a = textureLod(tNoise, vUv * resolution / vec2(textureSize(tNoise, 0)), 0.).r * 6.28318, w = 1., sum = c.r; vec2 o = vec2(sin(a), cos(a)); mat2 M = mat2(o.x, -o.y, o.x, o.y);
        for (int i = 0; i < SAMPLES; i++) { vec2 u = vUv + M * (disk[i].xy * (1. + disk[i].z * (radius - 1.)) / resolution); vec4 s = textureLod(tDiffuse, u, 0.); if (s.a > 0.) continue; float k = max(0., dot(n, dir(s))); k *= k * k * max(0., 1. - abs(dot(p - at(u, s.a), n)) / depthPhi); sum += k * s.r; w += k; }
        gl_FragColor = vec4(vec3(sum / w), 1.); }`; p.needsUpdate = true; }
  gtao.setGBuffer(main.depthTexture); const S = gtao.setSize.bind(gtao); gtao.setSize = (w, h) => S(Math.ceil(w * AOK()), Math.ceil(h * AOK()));
  const R = composer.render.bind(composer); gtao.output = -1; gtao.needsSwap = false; const BR = bloom.render.bind(bloom), none = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false }); renderer.initRenderTarget(none); none.texture = main.texture; bloom.render = (r, w, b, dt, m) => BR(r, w, none, dt, m); // its last step, adding the glow to the picture, goes nowhere: the last pass does that
  composer.render = dt => { composer.readBuffer = main; composer.writeBuffer = rts[0]; R(dt); };
}
