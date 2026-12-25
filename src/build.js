/* Materials, geometry buckets, walls, floors, roofs, stairs and collision. */
const scene = new THREE.Scene();
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const MAT = {}, ENV = { ext: null, int: null };
const col = c => new THREE.Color(c);
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const rr = (a, b) => a + (b - a) * rnd();

/* ---------- textures & materials ---------- */
const imgCache = {};
/* phones and tablets: smaller textures (a quarter of the memory), smaller shadows, thumb controls */
const TOUCH = matchMedia('(hover: none) and (pointer: coarse)').matches || navigator.maxTouchPoints > 1 && (/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || /Mac/.test(navigator.platform)); /* some Samsungs claim a mouse, iPads claim to be a Mac */ document.body.classList.toggle('touch', TOUCH);
function shrink(im, max) { const w = im.width, h = im.height, k = max / Math.max(w, h); if (!TOUCH || k >= 1) return im; const c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); im.close?.(); return c; }
const letGo = t => { t.onUpdate = () => { const im = t.image, go = () => { if (!window.READY) return setTimeout(go, 500); im.width = im.height = 0; t.onUpdate = null; }; if (im instanceof HTMLCanvasElement) go(); }; }; // the graphics chip has it now, a phone cannot afford a second copy
function loadTex(uri, srgb) {
  return new Promise((ok, no) => {
    const im = new Image(); im.onload = () => {
      const t = new THREE.Texture(shrink(im, im.width > 3000 ? 2048 : 512)); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
      if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; if (TOUCH) letGo(t); ok(t);
    }; im.onerror = no; im.src = uri;
  });
}
async function loadTextures(progress) {
  const ks = Object.keys(TEX); let n = 0;
  for (const k in LEAVES) imgCache['leaf_' + k] = await loadTex(LEAVES[k], true);
  await Promise.all(ks.map(async k => {
    const e = TEX[k]; imgCache[k] = { d: await loadTex(e.d, true), n: await loadTex(e.n), r: await loadTex(e.r) }; progress(++n / ks.length);
  }));
}
/* space 'x' = lit by the sky, 'i' = lit by the soft indoor environment */
function mat(name, space, o = {}, tex, metres = 2) {
  const m = new THREE.MeshStandardMaterial(o); m.name = name; m.userData = { space, metres };
  if (tex) { const t = imgCache[tex]; m.map = t.d; m.normalMap = t.n; m.roughnessMap = t.r; m.roughness = o.roughness ?? 1; }
  MAT[name] = m; return m;
}
function makeMaterials() {
  mat('e', 'x', { color: '#fffaf0' }, 'lime', 2.2); mat('flatroof', 'x', { color: '#4a4f54', roughness: .95 });
  mat('i', 'i', { color: '#ffffff', roughness: .95 }, 'plaster', 3); MAT.i.normalScale.set(.35, .35);
  mat('b', 'i', {}, 'brick', 1.4); mat('t', 'i', { color: '#eef6f8', roughness: .55 }, 'tile', 1.3);
  mat('ceil', 'i', { color: '#fbfaf6', roughness: 1 });
  mat('slate', 'x', { side: 2 }, 'slate', 2.6); mat('clay', 'x', {}, 'clay', 2.6);
  mat('oak', 'i', { roughness: .8 }, 'oak', 2.4); mat('concrete', 'i', { roughness: .7 }, 'concrete', 3);
  mat('carpet', 'i', {}, 'carpet', 1.2); mat('stone', 'i', { roughness: .8 }, 'stone', 2.6); mat('tile', 'i', { color: '#e9eef0', roughness: .5 }, 'tile', 1.6);
  mat('xstone', 'x', {}, 'stone', 2.4); mat('deck', 'x', { color: '#b4c2c4' }, 'deck', 2.2); mat('paver', 'x', {}, 'paver', 1.7); mat('cobble', 'x', {}, 'cobble', 1.9);
  mat('gravel', 'x', {}, 'gravel', 1.5); mat('lawn', 'x', {}, 'grass', 2.4); mat('soil', 'x', {}, 'soil', 2); mat('xbrick', 'x', {}, 'brick', 1.3); mat('bark', 'x', {}, 'bark', 1.2);
  mat('blue', 'x', { color: '#6d7780', roughness: .75 }); // Belgian bluestone
  mat('frame', 'x', { color: '#23292d', roughness: .5, metalness: .3 }); mat('iframe', 'i', { color: '#2b3236', roughness: .55, metalness: .3 });
  mat('zinc', 'x', { color: '#8d979d', roughness: .42, metalness: .75 }); mat('beam', 'i', { color: '#a8845c', roughness: .8 }, 'veneer', 1.6); mat('xwood', 'x', { color: '#a89880' }, 'veneer', 1.4); mat('gatewood', 'x', { color: '#c39a68', roughness: .8 }, 'veneer', 1.4); mat('gatewood2', 'x', { color: '#a97f50', roughness: .8 }, 'veneer', 1.4);
  mat('wood', 'i', { roughness: .62 }, 'veneer', 1.2); mat('white', 'i', { color: '#f3f4f3', roughness: .45 }); mat('grey', 'i', { color: '#7d868c', roughness: .6 }); mat('dark', 'i', { color: '#1d2023', roughness: .5 });
  mat('steel', 'i', { color: '#c3c8cb', roughness: .28, metalness: .95 }); mat('fabric', 'i', { color: '#3b444b', roughness: 1 }); mat('fabric2', 'i', { color: '#714b67', roughness: 1 }); mat('teal', 'i', { color: '#017e84', roughness: .9 });
  mat('green', 'i', { color: '#3f6b35', roughness: .8 }); mat('ceramic', 'i', { color: '#ffffff', roughness: .12 }); mat('mirror', 'i', { color: '#dfe6ea', roughness: .04, metalness: 1 });
  mat('paper', 'i', { color: '#f5f1e6', roughness: .9 }); mat('red', 'i', { color: '#b3202a', roughness: .4 }); mat('orange', 'i', { color: '#e8792a', roughness: .6 }); mat('yellow', 'i', { color: '#f0b323', roughness: .6 });
  mat('xwhite', 'x', { color: '#eceeed', roughness: .5 }); mat('xdark', 'x', { color: '#181a1c', roughness: .6 }); mat('canvas', 'x', { color: '#efe9dc', roughness: 1, side: 2 }); mat('solar', 'x', { color: '#0c1a33', roughness: .14, metalness: .55 });
  mat('blind', 'i', { color: '#d9d5ca', roughness: .95 }); makeGrime();
  mat('blue2', 'i', { color: '#59636b', roughness: .35 });
  mat('pooltile', 'x', { color: '#8fd4ea', roughness: .35 }, 'tile', .5);
  const gl = mat('glass', 'x', { color: '#cfe3e6', roughness: .03, metalness: .1, transparent: true, opacity: .2, depthWrite: false }); gl.side = 2;
  const ig = mat('iglass', 'i', { color: '#dfeeee', roughness: .05, transparent: true, opacity: .13, depthWrite: false }); ig.side = 2;
  const em = (n, c, k) => { const m = mat(n, 'i', { color: '#000', emissive: col(c), emissiveIntensity: k }); m.userData.base = k; };
  em('lamp', '#fff0d8', 2.6); em('warm', '#ffb765', 5); em('screen', '#9fc9ea', .9); em('velux', '#dcecff', 2.2);
}
function applyEnv(ext, int, kx, ki) {
  for (const m of Object.values(MAT)) if (m.isMeshStandardMaterial) { const x = m.userData.space === 'x'; m.envMap = x ? ext : int; m.userData.envBase = m.envMapIntensity = (x ? kx : ki) * (m.name === 'e' ? 1.4 : m.name === 'ceil' ? 1.25 : 1); m.needsUpdate = true; }
}

/* ---------- geometry buckets, one mesh per material and area ---------- */
const buckets = new Map(), statics = new THREE.Group(); scene.add(statics);
function bucket(m, zone) { const k = m + '|' + zone; let b = buckets.get(k); if (!b) buckets.set(k, b = { m, zone, p: [], n: [], u: [], i: [] }); return b; }
const zoneOf = (x, z, y) => (x < 0 ? 'w' : 'e') + (z < 0 ? 'n' : 's') + (y > 3 ? 1 : 0);
/* quad a,b,c,d counter-clockwise seen from the front; texture mapped in metres */
function quad(m, a, b, c, d, uv) {
  const M = MAT[m], s = 1 / M.userData.metres, B = bucket(m, zoneOf(a.x, a.z, a.y)), k = B.p.length / 3;
  const e1 = b.clone().sub(a), e2 = d.clone().sub(a); let n = e1.clone().cross(e2); if (n.lengthSq() < 1e-10) n = c.clone().sub(b).cross(d.clone().sub(b)); n.normalize();
  let U, W; if (Math.abs(n.y) > .92) { U = V3(1, 0, 0); W = V3(0, 0, -1); } else { U = V3(n.z, 0, -n.x).normalize(); W = n.clone().cross(U); }
  [a, b, c, d].forEach((v, j) => { B.p.push(v.x, v.y, v.z); B.n.push(n.x, n.y, n.z); uv ? B.u.push(...uv[j]) : B.u.push(v.dot(U) * s, v.dot(W) * s); });
  B.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
}
/* add any BufferGeometry to a bucket, uv regenerated as box mapping */
function addGeo(m, g, mx) {
  g = g.index ? g : THREE.BGU.mergeVertices(g); if (mx) g.applyMatrix4(mx);
  const p = g.attributes.position, n = g.attributes.normal, s = 1 / MAT[m].userData.metres, B = bucket(m, zoneOf(p.getX(0), p.getZ(0), p.getY(0))), k = B.p.length / 3;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = n.getX(i), b = n.getY(i), c = n.getZ(i); B.p.push(x, y, z); B.n.push(a, b, c);
    Math.abs(b) > .7 ? B.u.push(x * s, -z * s) : Math.abs(a) > Math.abs(c) ? B.u.push(z * s, y * s) : B.u.push(x * s, y * s);
  }
  for (let i = 0; i < g.index.count; i++) B.i.push(g.index.getX(i) + k);
}
const M4 = (x, y, z, ry = 0, rx = 0, rz = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z);
const box = (m, w, h, d, x, y, z, ry = 0, rx = 0, rz = 0) => addGeo(m, new THREE.BoxGeometry(w, h, d), M4(x, y, z, ry, rx, rz));
const cyl = (m, r0, r1, h, x, y, z, seg = 16, ry = 0, rx = 0, rz = 0) => addGeo(m, new THREE.CylinderGeometry(r0, r1, h, seg), M4(x, y, z, ry, rx, rz));
function flushBuckets() {
  for (const b of buckets.values()) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2)); g.setIndex(b.i); if (/^(e|slate|clay|cobble|xstone|deck|paver|gravel|xbrick|blue|zinc)$/.test(b.m)) g.setAttribute('gh', footHeight(b));
    const me = new THREE.Mesh(g, MAT[b.m]), M = MAT[b.m]; me.castShadow = !M.transparent && !/lamp|screen|lawn|gravel|soil|paver/.test(b.m); me.receiveShadow = !M.transparent; if (M.transparent) me.renderOrder = 5; statics.add(me);
  }
  buckets.clear();
}

/* ---------- collision ---------- */
const COL = [], GRID = new Map(), gk = (x, z) => Math.floor(x / 3) + ',' + Math.floor(z / 3);
function collider(cx, cz, ang, hw, hd, y0, y1) { // oriented box; ang is the direction of its width axis
  const c = { cx, cz, ux: Math.cos(ang), uz: Math.sin(ang), hw, hd, y0, y1 }; COL.push(c);
  const r = Math.hypot(hw, hd) + .5; for (let x = Math.floor((cx - r) / 3); x <= Math.floor((cx + r) / 3); x++) for (let z = Math.floor((cz - r) / 3); z <= Math.floor((cz + r) / 3); z++) { const k = x + ',' + z; (GRID.get(k) || GRID.set(k, []).get(k)).push(c); }
}
const SURF = []; // walkable surfaces {p: poly m, h: holes m, y | f(x,z)}
function inPoly(p, x, z) { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[i], b = p[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }
function surface(p, y, h = []) {
  const xs = p.map(a => a[0]), zs = p.map(a => a[1]); SURF.push({ p, h, y: typeof y === 'number' ? y : 0, f: typeof y === 'function' ? y : null, b: [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)] });
}
let OUTM; // building outline in metres
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function groundH(x, z) { // terrain, from the LiDAR survey: higher to the west, dropping to the road in the north
  const px = x / S + OX, py = z / S + OY; const far = ss(26, 48, Math.abs(z)); /* steep beside the raised west wing, a long gentle slope where people drive */ return 1.2 * ss(258 + 90 * far, 150 - 330 * far, px) + 1.0 * ss(110, -420, px) - .75 * ss(165, 60, py) * ss(-100, 300, px) - .5 * ss(960, 1300, px);
}
function floorAt(x, z, feet, step = .5) { // hairline gaps between slabs (door thresholds) borrow the floor next to them
  let b = floor1(x, z, feet, step); if (b === -Infinity) for (let i = 0; i < 8; i++) b = Math.max(b, floor1(x + .2 * Math.cos(i * .785), z + .2 * Math.sin(i * .785), feet, step)); return b;
}
function floor1(x, z, feet, step) { // highest surface not more than one step above the feet
  let best = -Infinity;
  for (const s of SURF) { if (x < s.b[0] || x > s.b[1] || z < s.b[2] || z > s.b[3]) continue; const y = s.f ? s.f(x, z) : s.y; if (y === null || y > feet + step || y <= best) continue; if (inPoly(s.p, x, z) && !s.h.some(h => inPoly(h, x, z))) best = y; }
  if (!inPoly(OUTM, x, z)) { const g = groundH(x, z); if (g <= feet + step && g > best) best = g; }
  const dx = x - SP.x, dz = z - SP.z, r = Math.hypot(dx, dz); // spiral stairs
  if (r > .12 && r < SPIRAL.r1 + .1) { let a = Math.atan2(dz, dx) - SPIRAL.a0; a = ((a % 6.2832) + 6.2832) % 6.2832; if (a <= SPIRAL.turn) { const y = 3.2 * a / SPIRAL.turn; if (y <= feet + step && y > best) best = y; } }
  return best;
}
const SP = { x: (SPIRAL.x - OX) * S, z: (SPIRAL.y - OY) * S };

/* ---------- walls ---------- */
const DOORS = [], LAMPS = [], ROOFH = {}, MAPW = [];
const LANTERNS = [];
function wall(w, st) {
  let [x1, y1, x2, y2, t, L, Rm, ops = []] = w; const ox = st.f ? F[0] : 0, oy = st.f ? F[1] : 0;
  const horiz = Math.abs(x2 - x1) > Math.abs(y2 - y1), along = v => horiz ? (v - x1) / (x2 - x1) : (v - y1) / (y2 - y1);
  const a = P(x1 - ox, y1 - oy), b = P(x2 - ox, y2 - oy), len = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / len, dz = (b[1] - a[1]) / len, nx = dz, nz = -dx; // n = left side
  const ext = (L === 'e' || Rm === 'e') ? t / 2 : 0, top = st.roof ? ROOFH[st.roof] : null, foot = ext ? st.foot ?? st.y0 - (st.y0 === 0 ? .3 : 0) : st.y0;
  MAPW.push({ l: st.lvl, a, b, t, ops: ops.map(o => [o[0], along(o[1]) * len, along(o[2]) * len]), len });
  const pt = (s, o, y) => V3(a[0] + dx * s + nx * o, y, a[1] + dz * s + nz * o), rev = L === 'e' || Rm === 'e' ? 'e' : L === 'b' ? 'b' : 'i';
  const hAt = s => { if (!top) return st.y1; const q = pt(s, 0, 0); return Math.min(st.y1, top(q.x, q.z) - .1); };
  function piece(s0, s1, y0, y1, capA, capB) {
    if (s1 - s0 < .005 || y1 - y0 < .005) return; const n = top && y1 >= st.y1 - .01 ? Math.max(1, Math.ceil((s1 - s0) / .4)) : 1;
    for (let k = 0; k < n; k++) {
      const u = s0 + (s1 - s0) * k / n, v = s0 + (s1 - s0) * (k + 1) / n, hu = n > 1 || top ? Math.min(y1, hAt(u)) : y1, hv = n > 1 || top ? Math.min(y1, hAt(v)) : y1; if (hu <= y0 && hv <= y0) continue; const h = t / 2;
      quad(L, pt(v, h, y0), pt(u, h, y0), pt(u, h, hu), pt(v, h, hv)); quad(Rm, pt(u, -h, y0), pt(v, -h, y0), pt(v, -h, hv), pt(u, -h, hu));
      quad(rev, pt(u, -h, hu), pt(v, -h, hv), pt(v, h, hv), pt(u, h, hu)); if (y0 > st.y0 + .05) { quad(L, pt(u, h, y0), pt(v, h, y0), pt(v, 0, y0), pt(u, 0, y0)); quad(Rm, pt(u, 0, y0), pt(v, 0, y0), pt(v, -h, y0), pt(u, -h, y0)); }
      const endA = capA === 2 && ext, endB = capB === 2 && ext; if (k === 0 && endA) quad(rev, pt(u, h, y0), pt(u, -h, y0), pt(u, -h, hu), pt(u, h, hu)); else if (k === 0 && capA) { quad(L, pt(u, h, y0), pt(u, 0, y0), pt(u, 0, hu), pt(u, h, hu)); quad(Rm, pt(u, 0, y0), pt(u, -h, y0), pt(u, -h, hu), pt(u, 0, hu)); } if (k === n - 1 && endB) quad(rev, pt(v, -h, y0), pt(v, h, y0), pt(v, h, hv), pt(v, -h, hv)); else if (k === n - 1 && capB) { quad(Rm, pt(v, -h, y0), pt(v, 0, y0), pt(v, 0, hv), pt(v, -h, hv)); quad(L, pt(v, 0, y0), pt(v, h, y0), pt(v, h, hv), pt(v, 0, hv)); }
    }
    // skirting boards, and a double socket on the longer runs
    if (y0 <= st.y0 + .05 && y1 > st.y0 + 1 && st.lvl !== 9 && st.lvl >= 0) for (const [face, o] of [[L, 1], [Rm, -1]]) if (face === 'i' && s1 - s0 > .12) { bar(Math.max(0, s0), Math.min(len, s1), st.y0, st.y0 + .09, .014, o * (t / 2 + .007), 'white'); if (s1 - s0 > 1.7) { const q = s0 + (s1 - s0) * .3; bar(q, q + .15, st.y0 + .28, st.y0 + .36, .012, o * (t / 2 + .006), 'white'); for (const e of [.038, .112]) bar(q + e - .018, q + e + .018, st.y0 + .302, st.y0 + .338, .004, o * (t / 2 + .013), 'dark'); } }
    const m = (s0 + s1) / 2, c = pt(m, 0, 0); collider(c.x, c.z, Math.atan2(dz, dx), (s1 - s0) / 2, t / 2, y0, y1);
  }
  const O = ops.map(([ty, f, g, sill, head]) => {
    const inner = !ext, H = st.y1 - st.y0; let [s0, s1] = [along(f) * len, along(g) * len].sort((p, q) => p - q);
    if (ty === 'd' && s1 - s0 < .92) { const m = (s0 + s1) / 2; s0 = m - .47; s1 = m + .47; }
    const D = { w: [.85, 2.15], g: [inner ? .02 : .06, Math.min(2.75, H - .42)], d: [0, 2.12], D: [0, 2.3], o: [0, 2.3], h: [1.05, 2.2] }[ty];
    return { ty, s0, s1, y0: st.y0 + (sill ?? D[0]), y1: st.y0 + (head ?? D[1]) };
  }).sort((p, q) => p.s0 - q.s0);
  const fx = ext ? 'frame' : 'iframe', ang = -Math.atan2(dz, dx);
  let s = -ext; const y0 = foot;
  for (const o of O) {
    piece(s, o.s0, y0, st.y1, s === -ext ? 2 : 1, 1); piece(o.s0, o.s1, y0, o.y0 === st.y0 ? (y0 < st.y0 ? st.y0 : y0) : o.y0); piece(o.s0, o.s1, o.y1, st.y1);
    fill(o); s = o.s1;
  }
  piece(s, len + ext, y0, st.y1, s === -ext ? 2 : 1, 2);
  function bar(s0, s1, y0, y1, d, o = 0, m = fx) { const c = pt((s0 + s1) / 2, o, (y0 + y1) / 2); box(m, s1 - s0, y1 - y0, d, c.x, c.y, c.z, ang); }
  function pane(s0, s1, y0, y1) { quad(ext ? 'glass' : 'iglass', pt(s0, 0, y0), pt(s1, 0, y0), pt(s1, 0, y1), pt(s0, 0, y1)); const c = pt((s0 + s1) / 2, 0, 0); collider(c.x, c.z, -ang, (s1 - s0) / 2, .04, y0, y1); }
  function fill(o) {
    const W = o.s1 - o.s0, f = .055, side = L === 'e' ? 1 : -1;
    if (o.ty === 'w' || o.ty === 'g') {
      bar(o.s0, o.s0 + f, o.y0, o.y1, .07); bar(o.s1 - f, o.s1, o.y0, o.y1, .07); bar(o.s0, o.s1, o.y0, o.y0 + f, .07); bar(o.s0, o.s1, o.y1 - f, o.y1, .07);
      if (o.ty === 'w' && W > .75) { bar(o.s0 + W / 2 - .025, o.s0 + W / 2 + .025, o.y0, o.y1, .06); bar(o.s0, o.s1, o.y0 + (o.y1 - o.y0) * .66, o.y0 + (o.y1 - o.y0) * .66 + .035, .05); }
      if (o.ty === 'g') { const n = Math.round(W / 1.1); for (let i = 1; i < n; i++) bar(o.s0 + W * i / n - .022, o.s0 + W * i / n + .022, o.y0, o.y1, .06); }
      pane(o.s0 + f, o.s1 - f, o.y0 + f, o.y1 - f);
      if (ext && o.ty === 'w') { bar(o.s0 - .12, o.s1 + .12, o.y0 - .13, o.y0, .1, side * (t / 2 + .02), 'blue'); bar(o.s0 - .14, o.s1 + .14, o.y1, o.y1 + .19, .06, side * t / 2, 'blue');
        const hs = Math.abs(Math.sin(a[0] * 12.9898 + a[1] * 78.233 + o.s0 * 37.719) * 43758.5453) % 1, drop = Math.min(o.y0 - .13 - foot, .55 + hs * .75), gA = side > 0 ? o.s1 + .14 : o.s0 - .14, gB = side > 0 ? o.s0 - .14 : o.s1 + .14, gq = side * (t / 2 + .006), fl = hs > .5 ? 1 : 0;
        if (drop > .25) quad('grime', pt(gA, gq, o.y0 - .13 - drop), pt(gB, gq, o.y0 - .13 - drop), pt(gB, gq, o.y0 - .13), pt(gA, gq, o.y0 - .13), [[fl, 0], [1 - fl, 0], [1 - fl, 1], [fl, 1]]);
        // roller blinds, some pulled down a little
        if ((side > 0 ? Rm : L) === 'i' && W > .7) { const bl = hs < .3 ? .05 : .1 + hs * .38, bo = -side * (t / 2 - .05); bar(o.s0 + .03, o.s1 - .03, o.y1 - .07, o.y1 - .005, .06, bo, 'white'); bar(o.s0 + .05, o.s1 - .05, o.y1 - .06 - bl * (o.y1 - o.y0), o.y1 - .06, .004, bo, 'blind'); bar(o.s0 + .05, o.s1 - .05, o.y1 - .075 - bl * (o.y1 - o.y0), o.y1 - .055 - bl * (o.y1 - o.y0), .016, bo, 'white'); } bar(o.s0 - .13, o.s0, o.y0, o.y1, .05, side * t / 2, 'blue'); bar(o.s1, o.s1 + .13, o.y0, o.y1, .05, side * t / 2, 'blue');
        if ((side > 0 ? Rm : L) === 'i' && W > .7 && o.y0 - st.y0 > .8 && o.y0 - st.y0 < 1.1) { const q = -side * (t / 2 + .075), r0 = o.s0 + .02, r1 = o.s1 - .02; bar(r0, r1, st.y0 + .14, st.y0 + .7, .07, q, 'white'); for (let i = 0; i < W / .09 - 1; i++) bar(r0 + .04 + i * .09, r0 + .05 + i * .09, st.y0 + .18, st.y0 + .66, .004, q - side * .036, 'grey'); bar(r1, r1 + .05, st.y0 + .16, st.y0 + .2, .04, q, 'steel'); }
        if (t > .25) bar(o.s0, o.s1, o.y0 - .03, o.y0 + .012, t * .5, -side * t * .27, 'wood'); }
    } else if (o.ty === 'd' || o.ty === 'D') {
      bar(o.s0, o.s0 + .05, o.y0, o.y1, Math.min(t + .02, .16)); bar(o.s1 - .05, o.s1, o.y0, o.y1, Math.min(t + .02, .16)); bar(o.s0, o.s1, o.y1 - .05, o.y1, Math.min(t + .02, .16));
      if (ext) { bar(o.s0 - .16, o.s1 + .16, o.y1, o.y1 + .2, .06, side * t / 2, 'blue'); bar(o.s0 - .15, o.s0, st.y0, o.y1, .05, side * t / 2, 'blue'); bar(o.s1, o.s1 + .15, st.y0, o.y1, .05, side * t / 2, 'blue'); const q = pt(o.s0 - .45, side * (t / 2 + .1), st.y0 + 2.15); LANTERNS.push(q); }
      const W2 = W - .1, n = o.ty === 'D' ? 2 : 1, c = pt((o.s0 + o.s1) / 2, 0, st.y0);
      for (let i = 0; i < n; i++) { const hinge = i ? o.s1 - .05 : o.s0 + .05; const q = pt(hinge, 0, st.y0); DOORS.push({ x: q.x, y: q.y, z: q.z, ang: i ? ang + Math.PI : ang, w: W2 / n, h: o.y1 - st.y0 - .06, glass: ext > 0 || o.ty === 'D', dir: i ? -1 : 1, cx: c.x, cz: c.z, half: W / 2, l: st.lvl, open: 0 }); }
      if (ext && st.lvl === 0) bar(o.s0, o.s1, st.y0 - .06, st.y0 + .012, t + .3, 0, 'xstone');
    } else if (o.ty === 'h') { bar(o.s0 - .05, o.s1 + .05, o.y0 - .04, o.y0 + .02, t + .4, 0, 'wood'); }
  }
}

/* ---------- flat surfaces ---------- */
function shapeOf(p, holes = []) { const s = new THREE.Shape(p.map(a => new THREE.Vector2(a[0], -a[1]))); for (const h of holes) s.holes.push(new THREE.Path(h.map(a => new THREE.Vector2(a[0], -a[1])))); return s; }
function flat(m, p, y, holes = [], down = false) {
  const g = new THREE.ShapeGeometry(shapeOf(p, holes)); g.rotateX(-Math.PI / 2); g.translate(0, y, 0);
  if (down) { const i = g.index; for (let k = 0; k < i.count; k += 3) { const a = i.getX(k); i.setX(k, i.getX(k + 2)); i.setX(k + 2, a); } const n = g.attributes.normal; for (let k = 0; k < n.count; k++) n.setXYZ(k, 0, -1, 0); }
  addGeo(m, g);
}
const PM = p => p.map(a => P(a[0], a[1]));
function skirt(m, p, y0, y1, solid) { // vertical faces round a polygon
  let A = 0; p.forEach((a, i) => { const b = p[(i + 1) % p.length]; A += a[0] * b[1] - b[0] * a[1]; }); const q = A > 0 ? p : [...p].reverse();
  q.forEach((a, i) => { const b = q[(i + 1) % q.length]; quad(m, V3(b[0], y0, b[1]), V3(a[0], y0, a[1]), V3(a[0], y1, a[1]), V3(b[0], y1, b[1])); });
}
function buildFloors() {
  for (const s of SLABS) { const p = PM(s.p), h = (s.h || []).map(k => PM(HOLE[k])); flat(s.m, p, s.y, h); surface(p, s.y, h); h.forEach(q => { const r = [...q].reverse(); r.forEach((a, i) => { const b = r[(i + 1) % r.length]; for (const [u, v] of [[a, b], [b, a]]) quad('i', V3(u[0], s.y - .3, u[1]), V3(v[0], s.y - .3, v[1]), V3(v[0], s.y, v[1]), V3(u[0], s.y, u[1])); }); }); }
  for (const c of CEILS) { flat('ceil', PM(c.p), c.y, (c.h || []).map(k => PM(HOLE[k])), true); if (c.side) { const r = PM(c.p); r.forEach((a, i) => { const b = r[(i + 1) % r.length]; for (const [u, v] of [[a, b], [b, a]]) quad('i', V3(u[0], c.side, u[1]), V3(v[0], c.side, v[1]), V3(v[0], c.y, v[1]), V3(u[0], c.y, u[1])); }); } }
  for (const s of LANDINGS) { const p = PM(s.p); flat(s.m === 'stone' ? 'xstone' : s.m, p, s.y); surface(p, s.y); skirt(s.m === 'deck' ? 'xbrick' : 'xstone', p, -.1, s.y); }
  for (const r of ROOMS) if (r.fm && !r.out) { const cx = r.q.reduce((s, a) => s + a[0] / r.q.length, 0), cy = r.q.reduce((s, a) => s + a[1] / r.q.length, 0), g = PM(r.q.map(([x, y]) => [x + Math.sign(x - cx) * 2.45, y + Math.sign(y - cy) * 2.45])); /* floors meet under the walls and in open doorways */ flat(r.fm, g, r.y + .018, []); }
}

/* ---------- roofs ---------- */
function buildRoofs() {
  for (const r of ROOFS) {
    let [nw, ne, se, sw] = PM(r.q); // run along the ridge: e0a->e0b is eave side 0, e1a->e1b is eave side 1
    const [a0, b0, a1, b1] = r.axis === 'v' ? [nw, sw, ne, se] : [nw, ne, sw, se], mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], ra = mid(a0, a1), rb = mid(b0, b1), half = Math.hypot(a0[0] - a1[0], a0[1] - a1[1]) / 2, pitch = (r.ridge - r.eave) / half;
    const ax = [rb[0] - ra[0], rb[1] - ra[1]], al = Math.hypot(...ax), un = [ax[0] / al, ax[1] / al], pn = [-un[1], un[0]];
    ROOFH[r.id] = (x, z) => r.ridge - Math.abs((x - ra[0]) * pn[0] + (z - ra[1]) * pn[1]) * pitch;
    const ov = .32, og = .18, at = (e, t, up, lift) => { // e: eave side, t along 0..1, up 0 eave .. 1 ridge
      const A = e ? a1 : a0, B = e ? b1 : b0, p = [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t], q = [ra[0] + (rb[0] - ra[0]) * t, ra[1] + (rb[1] - ra[1]) * t];
      return V3(p[0] + (q[0] - p[0]) * up, r.eave + (r.ridge - r.eave) * up + lift, p[1] + (q[1] - p[1]) * up); };
    const o0 = -og / al, o1 = 1 + og / al, u0 = -ov / half;
    for (const e of [0, 1]) {
      const c = [at(e, o0, u0, .12), at(e, o1, u0, .12), at(e, o1, 1, .12), at(e, o0, 1, .12)], n = c[1].clone().sub(c[0]).cross(c[3].clone().sub(c[0])), q = n.y > 0 ? c : [c[1], c[0], c[3], c[2]];
      quad('slate', ...q); const lo = q.map(v => v.clone().setY(v.y - .16)); quad('xwood', lo[1], lo[0], lo[3], lo[2]);
      for (const [i, j] of [[0, 1], [1, 2], [3, 0]]) quad('zinc', lo[i], lo[j], q[j], q[i]);
      const g0 = at(e, o0, u0, .06), g1 = at(e, o1, u0, .06), gl = g0.distanceTo(g1), gm = g0.clone().add(g1).multiplyScalar(.5); cyl('zinc', .075, .075, gl, gm.x, gm.y, gm.z, 10, -Math.atan2(g1.z - g0.z, g1.x - g0.x), 0, Math.PI / 2);
      for (const t of r.id === 'A1' ? [.01] : r.id === 'A2' ? [.99] : [.01, .99]) { const d = at(e, t, -.05 / half, 0), h = r.eave - .1; cyl('zinc', .045, .045, h + .1, d.x, h / 2 - .1, d.z, 8); }
      const slope = Math.atan(pitch), len = at(e, 0, 0, 0).distanceTo(at(e, 0, 1, 0)), dir = at(e, .5, 1, 0).sub(at(e, .5, 0, 0)).normalize(), yaw = Math.atan2(-dir.x, -dir.z);
      const patch = (m, t, up, w, h, th, lift) => { const c = at(e, t, up, 0), nn = V3(dir.x, 0, dir.z).multiplyScalar(-Math.sin(slope)).setY(Math.cos(slope)).normalize(); c.addScaledVector(nn, lift); box(m, w, th, h, c.x, c.y, c.z, yaw, slope); return c; };
      const vx = (r.vel || []).filter(v => v[0] === e).map(v => v[1]); vx.forEach(t => { patch('frame', t, .42, 1.0, 1.35, .1, .17); patch('solar', t, .42, .84, 1.18, .02, .235); patch('velux', t, .42, .86, 1.2, .004, -.135); for (const q of [-.45, .45]) patch('white', t + q / al, .42, .05, 1.3, .12, -.1); { const du = .63 / Math.hypot(half, r.ridge - r.eave); for (const q of [-du, du]) patch('white', t, .42 + q, .95, .05, .12, -.1); }  });
      if (r.solar === e) { const n = Math.floor(al / 1.1); for (let i = 1; i < n; i++) for (const up of [.36, .72]) { const t = (i + .0) / n; if (vx.some(v => Math.abs(v - t) * al < 1.15) && up < .6) continue; patch('zinc', t, up, 1.04, len * .335, .035, .19); patch('solar', t, up, 1.0, len * .325, .02, .215); } }
    }
    cyl('zinc', .09, .09, al + .3, (ra[0] + rb[0]) / 2, r.ridge + .14, (ra[1] + rb[1]) / 2, 10, -Math.atan2(un[1], un[0]), 0, Math.PI / 2);
    for (const [A, B, C, s] of [[a0, a1, ra, 0], [b0, b1, rb, 1]]) { // gables, limewashed on both sides plus indoor face
      const y = Math.min(r.eave, 5.7) - (r.id === 'B' || r.id === 'S' ? 0 : .0), lo = r.id === 'B' ? 6.2 : r.id === 'D' ? 4 : y - .05, p = (q, h, k) => V3(q[0] - un[0] * k * (s ? 1 : -1), h, q[1] - un[1] * k * (s ? 1 : -1));
      for (const [k, m, fl] of [[0, 'e', s], [.36, 'i', !s]]) { const g = [p(A, lo, k), p(B, lo, k), p(B, r.eave, k), p(A, r.eave, k)], t3 = [p(A, r.eave, k), p(B, r.eave, k), p(C, r.ridge, k), p(C, r.ridge, k)]; const w = (s ? 1 : -1) * (m === 'e' ? 1 : -1), q0 = g[1].clone().sub(g[0]).cross(g[3].clone().sub(g[0])), f = (q0.x * un[0] + q0.z * un[1]) * w < 0; for (const q of [g, t3]) f ? quad(m, q[1], q[0], q[3], q[2]) : quad(m, ...q); }
    }
    if (r.id === 'D' || r.id === 'B') { // visible attic: white lining, tie beams and rafters
      const fl = r.id === 'D' ? 4.1 : 6.4, H = r.id === 'D' ? 3.1 : 4.2, cu = (fl + H - r.eave) / (r.ridge - r.eave), low = .02;
      for (const e of [0, 1]) { const vx = (r.vel || []).filter(v => v[0] === e).map(v => v[1]).sort((x, y) => x - y), hw = .46 / al, uh = .62 / Math.hypot(half, r.ridge - r.eave), L = (t0, t1, u0, u1) => { if (t1 - t0 < 1e-4) return; const q = [at(e, t0, u0, -.16), at(e, t1, u0, -.16), at(e, t1, u1, -.16), at(e, t0, u1, -.16)], n = q[1].clone().sub(q[0]).cross(q[3].clone().sub(q[0])); n.y < 0 ? quad('i', ...q) : quad('i', q[1], q[0], q[3], q[2]); };
        let t = 0; for (const v of vx) { L(t, v - hw, low, cu); L(v - hw, v + hw, low, .42 - uh); L(v - hw, v + hw, .42 + uh, cu); t = v + hw; } L(t, 1, low, cu); }
      { const c = [at(0, 0, cu, -.16), at(0, 1, cu, -.16), at(1, 1, cu, -.16), at(1, 0, cu, -.16)]; quad('ceil', ...c); quad('ceil', c[3], c[2], c[1], c[0]); }
      const n = Math.round(al / 3.4); for (let i = 1; i < n; i++) { const t = i / n; if ((r.vel || []).some(v => Math.abs(v[1] - t) * al < .55)) continue; const yaw = -Math.atan2(pn[1], pn[0]);
        const c0 = at(0, t, cu * .93, -.12), c1 = at(1, t, cu * .93, -.12), m = c0.clone().add(c1).multiplyScalar(.5); box('beam', c0.distanceTo(c1) - .55, .22, .16, m.x, m.y, m.z, yaw);
        for (const e of [0, 1]) { const p = at(e, t, .1, -.14), q = at(e, t, cu, -.14), c = p.clone().add(q).multiplyScalar(.5), g = new THREE.BoxGeometry(.14, .16, p.distanceTo(q)); const o = new THREE.Object3D(); o.position.copy(c); o.lookAt(q); o.updateMatrix(); addGeo('beam', g, o.matrix); } }
    }
  }
}
/* single-pitch and flat roofs, porch tower */
function buildSpecialRoofs() {
  const T = (m, q, ys, under = 'ceil') => { const v = PM(q).map((p, i) => V3(p[0], ys[i], p[1])); const n = v[1].clone().sub(v[0]).cross(v[3].clone().sub(v[0])); const w = n.y > 0 ? v : [v[1], v[0], v[3], v[2]]; quad(m, ...w); const lo = w.map(p => p.clone().setY(p.y - .22)); quad(under, lo[1], lo[0], lo[3], lo[2]); for (let i = 0; i < 4; i++) quad('zinc', lo[i], lo[(i + 1) % 4], w[(i + 1) % 4], w[i]); };
  T('clay', [[696, 319], [768, 318], [774, 571], [703, 572]], [3.25, 4.25, 4.25, 3.25]); // lean-to along the barn: red-brown tiles
  T('slate', [[120, 692], [277, 709], [277, 760], [122, 762]], [5.15, 5.15, 4.3, 4.3], 'xwood'); // kitchen
  const wq = (m, pts) => { quad(m, ...pts); quad(m, pts[1], pts[0], pts[3], pts[2]); }, W = (a, b, y0, ya, yb) => { const p = P(...a), q = P(...b); wq('e', [V3(p[0], y0, p[1]), V3(q[0], y0, q[1]), V3(q[0], yb, q[1]), V3(p[0], ya, p[1])]); };
  W([122, 694], [124, 759], 4, 5.05, 4.2); W([122, 694], [164, 697], 4, 5.05, 5.05); W([700, 321], [767, 321], 3, 3.2, 4.15); W([707, 569], [774, 567], 3, 3.2, 4.15);
  T('flatroof', [[834, 622], [937, 620], [943, 765], [840, 767]], [6.35, 6.35, 6.35, 6.35]); skirt('e', PM([[835, 625], [936, 622], [941, 763], [842, 766]]), 5.6, 6.6); skirt('zinc', PM([[834, 624], [937, 621], [942, 764], [841, 767]]), 6.55, 6.68);
  const ac = (x, y) => { const p = P(x, y); box('xwhite', 1.3, 1.1, .9, p[0], 6.9, p[1], .05); box('xdark', .9, .8, .02, p[0], 6.9, p[1] + .46, .05); }; ac(880, 660); ac(905, 662); ac(885, 700);
  // porch with dovecote and bell turret
  const X0 = 369, X1 = 424, Y0 = 180, Y1 = 238, H0 = 3.2, H1 = 7.4, c = P((X0 + X1) / 2, (Y0 + Y1) / 2), hw = (X1 - X0) * S / 2, hd = (Y1 - Y0) * S / 2;
  skirt('e', [[c[0] - hw, c[1] - hd], [c[0] + hw, c[1] - hd], [c[0] + hw, c[1] + hd], [c[0] - hw, c[1] + hd]], 5.6, H1); box('blue', hw * 2 + .2, .16, hd * 2 + .2, c[0], H1 - .1, c[1]);
  const pyr = (m, cx, cz, a, b, y0, y1, a2, b2) => { const k = [[-a, -b], [a, -b], [a, b], [-a, b]], l = [[-a2, -b2], [a2, -b2], [a2, b2], [-a2, b2]]; for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; quad(m, V3(cx + k[j][0], y0, cz + k[j][1]), V3(cx + k[i][0], y0, cz + k[i][1]), V3(cx + l[i][0], y1, cz + l[i][1]), V3(cx + l[j][0], y1, cz + l[j][1])); } };
  pyr('slate', c[0], c[1], hw + .35, hd + .35, H1 - .05, H1 + .55, hw - .15, hd - .15); pyr('slate', c[0], c[1], hw - .15, hd - .15, H1 + .55, 11, .62, .62);
  box('zinc', 1.4, .1, 1.4, c[0], 11.02, c[1]); for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) box('xwood', .13, 1.35, .13, c[0] + i * .48, 11.75, c[1] + j * .48);
  for (let k = 0; k < 6; k++) for (const a of [0, Math.PI / 2]) for (const s of [-1, 1]) box('xwood', .86, .03, .13, c[0] + (a ? s * .48 : 0), 11.3 + k * .18, c[1] + (a ? 0 : s * .48), a, s * (a ? .6 : -.6) * (a ? 1 : -1));
  cyl('zinc', .16, .27, .36, c[0], 11.85, c[1]); pyr('slate', c[0], c[1], .82, .82, 12.4, 12.75, .5, .5); pyr('slate', c[0], c[1], .5, .5, 12.75, 14.1, .03, .03);
  cyl('zinc', .02, .03, .9, c[0], 14.5, c[1], 8); box('zinc', .5, .02, .02, c[0], 14.55, c[1]); box('zinc', .02, .02, .5, c[0], 14.55, c[1]); addGeo('yellow', new THREE.SphereGeometry(.07, 12, 8), M4(c[0], 14.2, c[1])); box('zinc', .42, .2, .015, c[0] + .1, 14.85, c[1], .6);
  // dovecote: rows of nesting holes in the porch front
  for (const z of [c[1] - hd - .01, c[1] + hd + .01]) { for (let r = 0; r < 2; r++) for (let i = -2; i <= 2; i++) if ((i + r) % 2 === 0) { box('xdark', .16, .22, .04, c[0] + i * .42, 6.25 + r * .42, z); box('blue', .3, .05, .16, c[0] + i * .42, 6.11 + r * .42, z); } }
  // arches: front, back; walls above the passage
  const arch = (z, y0) => { const g = P(373, 0)[0] - .1, h = P(420, 0)[0] + .1, w = h - g, sh = new THREE.Shape(); sh.moveTo(g, 0 + 2.35); const cx = (g + h) / 2, r = w / 2; for (let i = 0; i <= 20; i++) { const a = Math.PI - Math.PI * i / 20; sh.lineTo(cx + r * Math.cos(a), 2.35 + .78 * Math.sin(a)); } sh.lineTo(h, 5.9); sh.lineTo(g, 5.9); sh.closePath();
    const e = new THREE.ExtrudeGeometry(sh, { depth: .45, bevelEnabled: false }); addGeo('e', e, M4(0, 0, z)); collider(cx, z + .22, 0, r, .3, 3.2, 6);
    const ring = new THREE.Shape(); for (let i = 0; i <= 24; i++) { const a = Math.PI - Math.PI * i / 24; ring[i ? 'lineTo' : 'moveTo'](cx + (r + .22) * Math.cos(a), 2.35 + 1.0 * Math.sin(a)); } for (let i = 24; i >= 0; i--) { const a = Math.PI - Math.PI * i / 24; ring.lineTo(cx + r * Math.cos(a), 2.35 + .78 * Math.sin(a)); }
    addGeo('blue', new THREE.ExtrudeGeometry(ring, { depth: .53, bevelEnabled: false }), M4(0, 0, z - .04)); for (const s of [g - .11, h + .11]) box('blue', .24, 2.35, .53, s, 1.175, z + .225); };
  arch(P(0, 181)[1]); arch(P(0, 234)[1]); const vq = PM([[372, 184], [421, 184], [421, 236], [372, 236]]); flat('xwood', vq, 3.12, [], true); for (let i = 0; i < 7; i++) box('xwood', 4.2, .16, .14, c[0], 3.05, P(0, 188 + i * 7.6)[1]);
  // small windows in the porch storey
  for (const z of [c[1] - hd]) { box('blue', .95, 1.15, .06, c[0], 4.75, z); box('frame', .7, .9, .08, c[0], 4.75, z - .01); box('solar', .6, .8, .09, c[0], 4.75, z - .012); }
}

/* ---------- stairs ---------- */
function buildStairs() {
  for (const s of STAIRS) {
    if (s.land) { const p = PM(s.land); flat('wood', p, s.y); surface(p, s.y); flat('i', p, s.y - .2, [], true); for (const q of [p, [...p].reverse()]) skirt('i', q, s.y - .2, s.y); continue; }
    const a = P(s.a[0], s.a[1]), b = P(s.b[0], s.b[1]), L = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [-d[1], d[0]], w = s.w / 2, H = s.b[2] - s.a[2], N = Math.round(Math.abs(H) / .178), yaw = -Math.atan2(d[1], d[0]), g = L / N;
    const up = H > 0, lo = up ? s.a[2] : s.b[2];
    for (let i = 0; i < N; i++) { const m = (i + .5) * g, x = a[0] + d[0] * m, z = a[1] + d[1] * m, y = s.a[2] + H * (up ? (i + 1) / N : i / N), k = s.stone ? 'xstone' : 'wood';
      box(k, g + .03, .045, s.w, x, y - .0225, z, yaw); if (s.stone) box(k, g, Math.max(.05, y - .04 - Math.min(lo, y - .2)), s.w, x, (y - .04 + Math.min(lo, y - .2)) / 2, z, yaw); else box('white', .02, .16, s.w, x + (up ? -1 : 1) * d[0] * g / 2, y - .12, z + (up ? -1 : 1) * d[1] * g / 2, yaw); }
    const e = .12, q = [[a[0] - d[0] * e + n[0] * w, a[1] - d[1] * e + n[1] * w], [b[0] + d[0] * e + n[0] * w, b[1] + d[1] * e + n[1] * w], [b[0] + d[0] * e - n[0] * w, b[1] + d[1] * e - n[1] * w], [a[0] - d[0] * e - n[0] * w, a[1] - d[1] * e - n[1] * w]];
    surface(q, (x, z) => { const t = ((x - a[0]) * d[0] + (z - a[1]) * d[1]) / L; return s.a[2] + H * Math.min(1, Math.max(0, t)); });
    const mk = (o, h, th, m, dy) => { const p = V3(a[0] + n[0] * o, s.a[2] + dy, a[1] + n[1] * o), r = V3(b[0] + n[0] * o, s.b[2] + dy, b[1] + n[1] * o), O = new THREE.Object3D(); O.position.copy(p).add(r).multiplyScalar(.5); O.lookAt(r); O.updateMatrix(); addGeo(m, new THREE.BoxGeometry(th, h, p.distanceTo(r)), O.matrix); };
    if (!s.stone) for (const o of [-w, w]) mk(o, .26, .04, 'white', -.15); const fr = s.stone ? 'frame' : 'iframe';
    if (!s.stone || s.w > 1.2) for (const o of [-w + .03, w - .03]) { mk(o, .04, .04, fr, .95); for (let i = 0; i <= 3; i++) { const t = i / 3; box(fr, .025, .95, .025, a[0] + (b[0] - a[0]) * t + n[0] * o, s.a[2] + H * t + .475, a[1] + (b[1] - a[1]) * t + n[1] * o, yaw); } }
  }
  // spiral stairs between wings C and D
  const T = 18, sp = SPIRAL; cyl('frame', .07, .07, 4.3, SP.x, 2.15, SP.z, 14);
  for (let i = 0; i < T; i++) { const a = sp.a0 + sp.turn * (i + .5) / T, y = 3.2 * (i + 1) / T, da = sp.turn / T * .54, sh = new THREE.Shape(); sh.moveTo(.06, 0); sh.lineTo(sp.r1 * Math.cos(da), sp.r1 * Math.sin(da)); sh.lineTo(sp.r1 * Math.cos(da), -sp.r1 * Math.sin(da)); sh.closePath(); const g = new THREE.ExtrudeGeometry(sh, { depth: .04, bevelEnabled: false }); g.rotateX(Math.PI / 2); addGeo('zinc', g, M4(SP.x, y, SP.z, -a));
    for (const k of [-.3, .3]) box('frame', .02, 1, .02, SP.x + (sp.r1 - .02) * Math.cos(a + da * k * 2), y + .5, SP.z + (sp.r1 - .02) * Math.sin(a + da * k * 2)); const w = 2 * sp.r1 * Math.tan(da) + .03; const O = M4(SP.x + sp.r1 * Math.cos(a), y + .98 - .09, SP.z + sp.r1 * Math.sin(a), -a - Math.PI / 2, 0, -Math.atan2(3.2 / T, w) * -1); addGeo('frame', new THREE.BoxGeometry(w * 1.03, .04, .04), O); }
  const br = PM([[421, 721], [443, 720], [443, 731], [424, 732]]); flat('zinc', br, 3.2); flat('zinc', br, 3.15, [], true); skirt('frame', br, 3.1, 3.2); surface(br, 3.2);
  const rail = (a, b, y, m = 'iframe', h = 1) => { const p = P(...a), q = P(...b), L = Math.hypot(q[0] - p[0], q[1] - p[1]), yaw = -Math.atan2(q[1] - p[1], q[0] - p[0]), cx = (p[0] + q[0]) / 2, cz = (p[1] + q[1]) / 2; box(m, L, .045, .045, cx, y + h, cz, yaw); box(m, L, .03, .03, cx, y + .1, cz, yaw); const n = Math.max(2, Math.round(L / .13)); for (let i = 0; i <= n; i++) box(m, .014, h, .014, p[0] + (q[0] - p[0]) * i / n, y + h / 2, p[1] + (q[1] - p[1]) * i / n); collider(cx, cz, -yaw, L / 2, .04, y, y + h); };
  rail([426, 720.8], [440, 720], 3.2, 'frame'); rail([426, 732], [440, 731.6], 3.2, 'frame');
  // guard rails round the stairwells
  rail([867, 584], [903, 584], 3.2); rail([867, 583], [903, 583], 0 + 6.4); rail([914, 567], [914, 600], 6.4); rail([868, 600], [914, 600], 3.2); rail([868, 600], [914, 600], 6.4); rail([914, 567], [914, 600], 3.2); rail([867, 567], [867, 582], 6.4);
  rail([477, 234], [490, 234], 3.2); rail([347, 214], [347, 236], 3.2); rail([347, 236], [364, 236], 3.2); rail([208, 556], [208, 586], 4.1); rail([180, 556], [208, 556], 4.1); rail([171, 551.3], [171, 537.6], 1.2, 'iframe', .01);
  // terrace balustrade: glass with steel posts
  const gr = (a, b) => { const p = P(...a), q = P(...b), L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.round(L / 1.6)), yaw = -Math.atan2(q[1] - p[1], q[0] - p[0]); for (let i = 0; i <= n; i++) box('frame', .05, 1, .05, p[0] + (q[0] - p[0]) * i / n, 1.7, p[1] + (q[1] - p[1]) * i / n, yaw); box('frame', L, .045, .06, (p[0] + q[0]) / 2, 2.2, (p[1] + q[1]) / 2, yaw); quad('glass', V3(p[0], 1.28, p[1]), V3(q[0], 1.28, q[1]), V3(q[0], 2.15, q[1]), V3(p[0], 2.15, p[1])); collider((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, -yaw, L / 2, .05, 0, 2.2); };
  gr([274, 322], [331, 322]); gr([331, 322], [339.5, 549]); gr([339.5, 549], [320, 550]); gr([320, 571], [324, 572]); gr([325.2, 591], [327.7, 634]); gr([328.7, 650.5], [331, 692]);
  // plaster lining of the nursing room, inside the old porch tower
  { const a = P(375, 191.9), b = P(422, 232), y0 = 4.1, y1 = 6.3, two = (u, v) => { quad('i', V3(u[0], y0, u[1]), V3(v[0], y0, v[1]), V3(v[0], y1, v[1]), V3(u[0], y1, u[1])); quad('i', V3(v[0], y0, v[1]), V3(u[0], y0, u[1]), V3(u[0], y1, u[1]), V3(v[0], y1, v[1])); }; two([a[0], a[1]], [b[0], a[1]]); two([a[0], a[1]], [a[0], b[1]]); { const e = P(419.7, 191.9), f = P(421.8, 232.2), q = (u, v, y0, y1) => { for (const [m, n] of [[u, v], [v, u]]) quad('i', V3(m[0], y0, m[1]), V3(n[0], y0, n[1]), V3(n[0], y1, n[1]), V3(m[0], y1, m[1])); }; q([e[0], e[1]], [e[0], f[1]], 5.56, 6.3); /* the tower's outer wall starts here: cover it, and close the ledge below */ quad('i', V3(e[0], 5.56, e[1]), V3(f[0], 5.56, e[1]), V3(f[0], 5.56, f[1]), V3(e[0], 5.56, f[1])); } collider((a[0] + b[0]) / 2, a[1], 0, (b[0] - a[0]) / 2, .04, y0, y1); collider(a[0], (a[1] + b[1]) / 2, 0, .04, (b[1] - a[1]) / 2, y0, y1); }
  // raised landing in Cinderella: closed below, railed above
  rail([434.8, 217.5], [434.8, 229], 4.1); rail([424.6, 217.5], [434.8, 217.5], 4.1); { const a = P(424.6, 217.5), b = P(434.8, 229), c = P(434.6, 247.5); box('i', b[0] - a[0], .7, b[1] - a[1], (a[0] + b[0]) / 2, 3.55, (a[1] + b[1]) / 2); collider((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0, (b[0] - a[0]) / 2, (b[1] - a[1]) / 2, 3.2, 3.9); collider(c[0], (b[1] + c[1]) / 2, 0, .03, (c[1] - b[1]) / 2, 3.2, 5); } gr([331, 692], [290, 693.5]);
}
function buildWalls() {
  for (const st of WALLS) for (const w of st.w) wall(w, st);
  for (const [x, y, s, d, y0, y1] of COLS) { const p = P(x, y); s === 'o' ? cyl(d > .5 ? 'b' : 'iframe', d / 2, d / 2, y1 - y0, p[0], (y0 + y1) / 2, p[1], 24) : box(d > .7 ? 'b' : 'i', d, y1 - y0, d, p[0], (y0 + y1) / 2, p[1]); if (s === 'o' && d < .5) { cyl('iframe', d * .8, d * .55, .16, p[0], y1 - .4, p[1], 24); } collider(p[0], p[1], 0, d / 2, d / 2, y0, y1); }
  // oak beams between the barn's bays
  for (const [y, z] of [[2.76, 308.5], [2.76, 372.5], [2.76, 435.5]]) { const a = P(797, z), b = P(922, z); box('beam', b[0] - a[0], .28, .24, (a[0] + b[0]) / 2, y, a[1]); }
  for (const z of [309, 373, 436, 498]) { const a = P(848, z), b = P(923, z); box('beam', b[0] - a[0], .28, .24, (a[0] + b[0]) / 2, 5.97, a[1]); }
}
