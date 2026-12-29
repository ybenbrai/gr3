/* Less work for what is far away. Near furniture is drawn as it is. A room further off is one single simple mesh with plain colours: one draw call in place of up to sixty. */
const LOD = { near: [3.5, 6, 9], rooms: [], k: 1 };
const triCount = g => (g.index?.count || g.attributes.position.count) / 3;
/* leaves out points as long as the surface moves less than `err` metres */
function slim(g, err, keep = .1, loose) {
  if (!g.index) g = THREE.BGU.mergeVertices(g); const ix = Uint32Array.from(g.index.array), P = Float32Array.from({ length: g.attributes.position.count * 3 }, (_, i) => g.attributes.position.array[i]); if (g.attributes.position.isInterleavedBufferAttribute) for (let i = 0; i < P.length / 3; i++) { P[i * 3] = g.attributes.position.getX(i); P[i * 3 + 1] = g.attributes.position.getY(i); P[i * 3 + 2] = g.attributes.position.getZ(i); }
  const [out] = MeshoptSimplifier.simplify(ix, P, 3, Math.max(12, Math.floor(ix.length / 3 * keep) * 3), err, loose ? ['ErrorAbsolute', 'Prune', 'Permissive'] : ['ErrorAbsolute', 'Prune']); if (out.length > ix.length * .9) return g; const r = g.clone(); r.setIndex(new THREE.BufferAttribute(out, 1)); return THREE.BGU.mergeVertices(r.toNonIndexed());
}
/* only shape and flat sides, for the far version */
function rough(g, err, keep) {
  const A = g.attributes.position, n = g.index ? g.index.count : A.count, id = new Map(), V = [], ix = new Uint32Array(n); for (let i = 0; i < n; i++) { const j = g.index ? g.index.getX(i) : i, x = A.getX(j), y = A.getY(j), z = A.getZ(j), k = Math.round(x * 2000) + '_' + Math.round(y * 2000) + '_' + Math.round(z * 2000); let q = id.get(k); if (q === undefined) { id.set(k, q = V.length / 3); V.push(x, y, z); } ix[i] = q; }
  const F = new Float32Array(V), [a] = MeshoptSimplifier.simplify(ix, F, 3, Math.max(6, Math.floor(n / 3 * keep) * 3), err, ['ErrorAbsolute', 'Prune', 'Permissive']), p = new Float32Array(a.length * 3); a.forEach((j, i) => { p[i * 3] = F[j * 3]; p[i * 3 + 1] = F[j * 3 + 1]; p[i * 3 + 2] = F[j * 3 + 2]; });
  const r = new THREE.BufferGeometry(); r.setAttribute('position', new THREE.BufferAttribute(p, 3)); r.computeVertexNormals(); return r;
}
/* the mean colour of a material, read from the smallest size of its picture */
const meanCol = (() => { const S = new Map(); let rt, q, sc, oc; return m => { if (S.has(m)) return S.get(m); const c = m.color.clone(); if (m.map && m.map.image) { if (!rt) { rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.FloatType, depthBuffer: false }); oc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); sc = new THREE.Scene(); q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { t: { value: null } }, vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'uniform sampler2D t; void main(){ vec4 c = vec4(0.); for (int i = 0; i < 64; i++) c += textureLod(t, vec2(float(i % 8) + .5, float(i / 8) + .5) / 8., 6.); gl_FragColor = c / 64.; }' })); q.frustumCulled = false; sc.add(q); }
  q.material.uniforms.t.value = m.map; const old = renderer.getRenderTarget(), b = new Float32Array(4); renderer.setRenderTarget(rt); renderer.render(sc, oc); renderer.readRenderTargetPixels(rt, 0, 0, 1, 1, b); renderer.setRenderTarget(old); c.r *= b[0]; c.g *= b[1]; c.b *= b[2]; } S.set(m, c); return c; }; })();
const inProxy = m => !m.transparent && !m.alphaTest && !(m.emissiveIntensity > 0 && m.emissive.getHex()) && !/screen|lamp|mirror/.test(m.name);
const paintGeo = (g, c) => { const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };

const plain = (() => { const S = new Map(); return m => { if (!S.has(m)) { const g = m.name.endsWith('glass'), q = new THREE.MeshStandardMaterial({ color: g ? new THREE.Color(.012, .015, .018) : meanCol(m), roughness: g ? .06 : m.roughness, metalness: g ? 0 : m.metalness }); q.name = m.name; S.set(m, q); } return S.get(m); }; })(); // a material as one colour, for the far version of a car
async function slimKinds() {
  await MeshoptSimplifier.ready; mat('far_i', 'i', { vertexColors: true, roughness: .75 }); for (const s of 'ix') mat('flat_' + s, s, { vertexColors: true }).defines.FLATS = 1;
  const hub = new THREE.MeshStandardMaterial({ color: '#1b1d20', roughness: .7 }); hub.name = 'hub'; const used = new Set([...INST.values()].map(e => e.name)), done = new Map(), low = new Map(), once = (g, f) => low.get(g) || low.set(g, f()).get(g); for (const n of Object.keys(KIND)) if (n.startsWith('car')) used.add(n);
  for (const n of used) { const K = KIND[n]; if (treeKind.test(n)) continue; const car = !!K.far;
    K.parts = K.parts.map(p => { const T = triCount(p.geo); if (p.mat.alphaTest || T < 300 || p.geo.userData.done) return p; let g = done.get(p.geo); if (!g) done.set(p.geo, g = slim(p.geo, car ? (/rim|tyre/.test(p.mat.name) ? .006 : .002) : /plant/.test(p.mat.name) ? .006 : .0015, car ? .3 : .15, /rim|tyre|plant/.test(p.mat.name))); return { ...p, geo: g }; });
    if (car) { const B = K.far.filter(p => !/^(paint|rustpaint|cardecal|odooplate|carplate)$/.test(p.mat.name)), pt = K.far.filter(p => !B.includes(p)); K.far = [...pt.map(p => triCount(p.geo) < 400 ? p : { ...p, geo: once(p.geo, () => slim(p.geo, .006, .4)) }), ...B.map(p => ({ mat: plain(p.mat), geo: once(p.geo, () => { if (p.mat.name.endsWith('rim')) return slim(p.geo, .006, .45, true); /* the thin spokes keep their shape */ return THREE.BGU.toCreasedNormals(rough(p.geo, .01, .3), .7); }) })), ...(K.ax ? [{ mat: hub, geo: THREE.BGU.mergeGeometries([[0, 1], [1, 1], [0, -1], [1, -1]].map(([a, s]) => new THREE.CircleGeometry(K.wr * .74, 14).rotateY(s > 0 ? 0 : Math.PI).translate(K.ax[a], K.wr, s * .72))) }] : [])]; } // the dark inside of the wheels; carParts() makes one shape of all this
  }
}
function buildProxies() { // the far version of every room
  const by = new Map(), rg = new Map(), M = new THREE.Matrix4(), Q = new THREE.Object3D();
  for (const e of INST.values()) { if (e.room < 0 || KIND[e.name].far || treeKind.test(e.name)) continue; const L = by.get(e.room) || by.set(e.room, []).get(e.room);
    for (const p of KIND[e.name].parts) { if (!inProxy(p.mat)) continue; let g = rg.get(p.geo); if (!g) rg.set(p.geo, g = rough(p.geo, .02, .12)); if (!g.attributes.position.count) continue; for (const v of e.a) { Q.position.set(v[0], v[1], v[2]); Q.rotation.set(0, v[3], 0); Q.scale.setScalar(v[4]); Q.updateMatrix(); const c = meanCol(p.mat).clone(); if (p.mat.userData.tint && v[5]) c.multiply(new THREE.Color(v[5])); L.push(paintGeo(g.clone(), c).applyMatrix4(Q.matrix)); } } }
  statics.traverse(m => { if (m.isInstancedMesh && m.userData.set && m.userData.room >= 0 && inProxy(m.material)) m.userData.fine = 1; });
  for (const [r, L] of by) { if (!L.length) continue; const me = new THREE.Mesh(THREE.BGU.mergeGeometries(L), MAT.far_i); me.castShadow = false; me.receiveShadow = true; me.userData.room = r; me.userData.proxy = 1; me.visible = false; statics.add(me); const q = PM(ROOMS[r].q), X = q.map(a => a[0]), Z = q.map(a => a[1]); LOD.rooms[r] = [Math.min(...X), Math.max(...X), ROOMS[r].y, ROOMS[r].y + 2.5, Math.min(...Z), Math.max(...Z)]; }
}
/* ---------- fewer draw calls ---------- */
/* Every material without a picture is only a colour, a roughness and a metalness. These go into the points themselves, so that chairs, desks, window frames and pipes share one material and are drawn together. aRM: roughness, metalness, and how much of the colour comes from the instance (the paint of a car) */
{ const C = THREE.ShaderChunk, add = (k, s) => { C[k] += '\n#ifdef FLATS\n' + s + '\n#endif\n'; }; add('color_pars_vertex', 'attribute vec3 aRM; varying vec2 vRM;'); add('color_vertex', 'vRM = aRM.xy;\n#ifdef USE_INSTANCING_COLOR\n vColor.xyz = color.xyz * mix( vec3( 1. ), instanceColor.xyz, aRM.z );\n#endif'); add('color_pars_fragment', 'varying vec2 vRM;'); add('roughnessmap_fragment', 'roughnessFactor = vRM.x;'); add('metalnessmap_fragment', 'metalnessFactor = vRM.y;'); }
const isFlat = m => m.isMeshStandardMaterial && !m.isMeshPhysicalMaterial && !m.map && !m.normalMap && !m.roughnessMap && !m.transparent && !m.alphaTest && !m.polygonOffset && m.side === 0 && !m.emissiveMap && !m.emissive.getHex() && !m.defines.FLATS && !/^(ceil|blue|zinc|terrain|iwin)$/.test(m.name);
/* one shape from many: L = [{ geo, mat, at: matrix or nothing }]. The shape remembers where each material starts, for the fault reports */
function fuse(L, flat) {
  const idx = g => g.index ? g.index.count : g.attributes.position.count; let nv = 0, ni = 0; for (const { geo } of L) { nv += geo.attributes.position.count; ni += idx(geo); }
  const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), U = flat ? null : new Float32Array(nv * 2), C = flat && new Float32Array(nv * 3), Q = flat && new Uint8Array(nv * 4), H = !flat && L.every(e => e.geo.attributes.gh) ? new Float32Array(nv) : null, I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni), v = V3(0, 0, 0), nm = new THREE.Matrix3(), names = []; let o = 0, q = 0;
  for (const { geo, mat: m, at } of L) { const { position: a, normal: b, uv, color, gh } = geo.attributes, n = a.count; if (at) nm.getNormalMatrix(at);
    for (let i = 0; i < n; i++) { const k = o + i; v.fromBufferAttribute(a, i); if (at) v.applyMatrix4(at); v.toArray(P, k * 3); v.fromBufferAttribute(b, i); if (at) v.applyMatrix3(nm).normalize(); v.toArray(N, k * 3); if (U && uv) { U[k * 2] = uv.getX(i); U[k * 2 + 1] = uv.getY(i); } if (H) H[k] = gh.getX(i);
      if (flat) { const c = m.color, t = m.vertexColors && color; C[k * 3] = c.r * (t ? color.getX(i) : 1); C[k * 3 + 1] = c.g * (t ? color.getY(i) : 1); C[k * 3 + 2] = c.b * (t ? color.getZ(i) : 1); Q[k * 4] = Math.round(m.roughness * 255); Q[k * 4 + 1] = Math.round(m.metalness * 255); Q[k * 4 + 2] = m.userData.tint ? 255 : 0; } }
    const c = idx(geo); names.push([q / 3, m.name]); for (let i = 0; i < c; i++) I[q + i] = o + (geo.index ? geo.index.getX(i) : i); o += n; q += c; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); if (U) g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); if (H) g.setAttribute('gh', new THREE.BufferAttribute(H, 1)); if (flat) { g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('aRM', new THREE.BufferAttribute(Q, 4, true)); } g.setIndex(new THREE.BufferAttribute(I, 1)); g.userData.names = names; return g;
}
/* everything that stands still and looks the same comes together: the building over all its areas, the furniture for each room */
function gather() {
  const T = new Map(), own = new Map(), shape = new Map(), gone = [], part = new Map(FARMPARTS.map(q => [q.me, q])); statics.updateMatrixWorld(true);
  for (const m of statics.children) { const M = m.material, u = m.userData, inst = m.isInstancedMesh; if (!m.isMesh || Array.isArray(M) || u.proxy || M.name === 'contact' || M.userData.tint || inst && (!u.set || M.isMeshLambertMaterial) || Object.keys(M.defines || {}).includes('TWIG')) continue;
    if (inst && isFlat(M) && /^(desk[ABC]|chair[ABT])$/.test(u.set.name)) { const id = u.set.name.startsWith('chair') ? ['chair', u.room, ...(part.has(m) ? [part.get(m).f.id, part.get(m).far, part.get(m).inn] : [])].join('|') : u.set, L = own.get(id) || own.set(id, new Map()).get(id); (L.get(u.set) || L.set(u.set, []).get(u.set)).push(m); continue; }
    const flat = isFlat(M), k = [flat ? 'flat_' + M.userData.space : M.uuid, u.room ?? -1, m.castShadow, m.receiveShadow, m.renderOrder, u.fine || 0, ...(part.has(m) ? [part.get(m).f.id, part.get(m).far, part.get(m).inn] : [])].join('|'); (T.get(k) || T.set(k, { L: [], flat, M: flat ? MAT['flat_' + M.userData.space] : M, m }).get(k)).L.push(m); }
  // hundreds of desks and chairs: one shape for each kind, not one for each room. The three chairs share a shape, the colour of the seat belongs to the place
  const seat = MAT.fabric.clone(); seat.color.set('#fff'); seat.userData = { ...seat.userData, tint: true };
  for (const [e, by] of own) { const S = [...by.values()], m = S[0][0], chair = typeof e === 'string', n = chair ? 'chair' : e.name, cloth = L => L.find(o => /^(fabric2?|teal)$/.test(o.material.name)), g = shape.get(n) || shape.set(n, fuse(S[0].map(o => ({ geo: o.geometry, mat: chair && o === cloth(S[0]) ? seat : o.material })), true)).get(n), me = new THREE.InstancedMesh(g, MAT.flat_i, S.reduce((k, L) => k + L[0].count, 0)); let k = 0;
    for (const L of S) { const c = L[0].count; me.instanceMatrix.array.set(L[0].instanceMatrix.array, k * 16); if (chair) for (let i = 0; i < c; i++) me.setColorAt(k + i, cloth(L).material.color); k += c; gone.push(...L); }
    me.computeBoundingSphere(); Object.assign(me, { castShadow: m.castShadow, receiveShadow: m.receiveShadow, renderOrder: m.renderOrder, userData: { ...m.userData } }); statics.add(me); if (part.has(m)) { FARMPARTS.push({ ...part.get(m), me }); for (const o of S.flat()) FARMPARTS.splice(FARMPARTS.indexOf(part.get(o)), 1); } }
  for (const { L, flat, M, m } of T.values()) { if (L.length < 2) continue; const same = L.every(o => o.isInstancedMesh && o.geometry === m.geometry); let me;
    if (same) { me = new THREE.InstancedMesh(m.geometry, m.material, L.reduce((s, o) => s + o.count, 0)); let n = 0; for (const o of L) { me.instanceMatrix.array.set(o.instanceMatrix.array, n * 16); n += o.count; } me.computeBoundingSphere(); }
    else { const E = []; for (const o of L) if (o.isInstancedMesh) for (let i = 0; i < o.count; i++) { const at = new THREE.Matrix4(); o.getMatrixAt(i, at); E.push({ geo: o.geometry, mat: o.material, at }); } else E.push({ geo: o.geometry, mat: o.material, at: o.matrixWorld.equals(_id) ? null : o.matrixWorld }); me = new THREE.Mesh(fuse(E, flat), M); }
    Object.assign(me, { castShadow: m.castShadow, receiveShadow: m.receiveShadow, renderOrder: m.renderOrder }); me.userData = { ...m.userData, set: L.some(o => o.userData.set) ? { name: L.length > 1 && !same ? 'several' : m.userData.set?.name } : undefined }; gone.push(...L); statics.add(me); if (part.has(m)) { FARMPARTS.push({ ...part.get(m), me }); for (const o of L) FARMPARTS.splice(FARMPARTS.indexOf(part.get(o)), 1); } }
  for (const o of gone) { statics.remove(o); if (o.isInstancedMesh) o.dispose(); }
}
const _id = new THREE.Matrix4();
/* ---------- no sudden change ---------- */
/* Between two distances the simple and the detailed version of a thing are drawn together. Every point of the picture has four samples: the nearer you are, the more of them go to the detailed version, and the other gets the rest. Only the distance counts: when you stand still, nothing changes. This needs no other shader. */
function fadeOn(m, share, rest) {
  let on = false; m.onBeforeRender = r => { const v = share(); if (on = v < .999) { const g = r.getContext(); g.enable(g.SAMPLE_COVERAGE); g.sampleCoverage(v, !!rest); } };
  m.onAfterRender = r => { if (on) { const g = r.getContext(); g.disable(g.SAMPLE_COVERAGE); on = false; } };
}
/* for each of n things, how many of the four samples are in detail: 4 near by, 0 far away */
const shares = n => ({ cur: new Uint8Array(n).fill(9) }), share = (d, end, band) => Math.max(0, Math.min(1, (end - d) / band));
function shareStep(w, f) { // f(i): from 0 (far) to 1 (near). true: something has changed
  let ch = false; for (let i = 0; i < w.cur.length; i++) { const v = f(i) * 4; if (Math.abs(v - w.cur[i]) > .6 || (v <= 0 || v >= 4) && v !== w.cur[i]) { w.cur[i] = Math.round(v); ch = true; } } return ch;
}
/* the list a thing is drawn in: 0 near, 1 far, then for 1, 2 and 3 samples a near and a far one */
const listsOf = c => c === 4 ? [0] : c ? [c * 2, c * 2 + 1] : [1], LISTS = [0, 1, 2, 3, 4, 5, 6, 7], listFade = (m, q) => { if (q > 1) fadeOn(m, () => (q >> 1) / 4, q % 2 === 1); };
const roomShare = (r, p) => { const b = LOD.rooms[r]; if (!b) return 1; const d = (v, a, c) => Math.max(a - v, 0, v - c), n = LOD.near[G.quality]; return share(Math.hypot(d(p.x, b[0], b[1]), d(p.y, b[2], b[3]) * 1.5, d(p.z, b[4], b[5])), n + 1, n * .4); };
LOD.f = []; LOD.seen = [];
function showRoom(r, on, f) { for (const m of VS.by[r] || []) m.visible = on && (m.userData.fine ? f > 0 : m.userData.proxy ? f < 1 : true); }
function roomFade(p) { LOD.seen.forEach((on, r) => { if (!on) return; const f = roomShare(r, p), was = LOD.f[r]; if (f === was) return; LOD.f[r] = f; if (f % 1 === 0 || was % 1 === 0) showRoom(r, on, f); }); }
