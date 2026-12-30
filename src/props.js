/* Furniture (instanced), room layouts, garden, cars, trees and the landscape round the farm. */
const KIND = {}, INST = new Map(), MAKE = {};
const rb = (w, h, d, r = .02, s = 1) => new THREE.RoundedBoxGeometry(w, h, d, s, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
const bx = (w, h, d) => new THREE.BoxGeometry(w, h, d), cy = (a, b, h, s = 16) => new THREE.CylinderGeometry(a, b, h, s), sph = (r, a = 16, b = 12) => new THREE.SphereGeometry(r, a, b);
/* kind(name, [[material, geometry, x,y,z, ry,rx,rz], ...], [half width, half depth, height]) */
function kind(name, parts, coll) {
  const by = {}; for (const [m, g, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0] of parts) { const q = (g.index ? g.toNonIndexed() : g.clone()).applyMatrix4(M4(x, y, z, ry, rx, rz)); (by[m] ||= []).push(q); }
  for (const m in by) if (!MAT[m]) throw Error('no material ' + m);
  KIND[name] = { parts: Object.entries(by).map(([m, gs]) => ({ mat: MAT[m], geo: THREE.BGU.mergeVertices(THREE.BGU.mergeGeometries(gs.map(g => { for (const k of Object.keys(g.attributes)) if (!/^(position|normal|uv)$/.test(k)) g.deleteAttribute(k); return g; }))) })), coll };
}
// nothing may stand in front of a door, a stair or the lift
const KEEP = [[322, 582], [322, 560], [325, 642]].map(q => { const [cx, cz] = P(...q); return { cx, cz, y: 1.2, ang: Math.PI / 2, half: .75 }; }), MOVED = [];
const FREE = /^(desklamp|pens|pad|binder|bowl|apple|croissant|carton|pillows|vase|globe|walllamp|manhole|panel|bulk|pendant|lantern|parasol|tuft|lav|ball|cover|bloom|clump|bollard|oak|shrub|tv|coffee|car|charger|hood|wc|basin|stall|showerh|ext|pic\d|clock|duck|gate)/;
function inDoorway(name, x, y, z, ry, s) {
  if (FREE.test(name)) return false; const c = KIND[name]?.coll || [.28, .28], hw = c[0] * s, hd = c[1] * s, C = Math.cos(ry), N = Math.sin(ry);
  return [...DOORS, ...KEEP].some(d => { if (Math.abs(d.y - y) > .7 || Math.hypot(d.cx - x, d.cz - z) > 4) return false; const nx = Math.sin(d.ang), nz = Math.cos(d.ang);
    for (let i = 0; i <= 6; i++) for (let j = 0; j <= 6; j++) { const a = hw * (i / 3 - 1), b = hd * (j / 3 - 1), px = x + a * C + b * N - d.cx, pz = z - a * N + b * C - d.cz; if (Math.abs(px * nx + pz * nz) < 1.05 && Math.abs(px * nz - pz * nx) < d.half + .1) return true; } return false; });
}
const OUTDOOR = /^(tuft|lav|ball|cover|bloom|clump|oak|shrub|car|charger|bollard|planter|picnic|sunbed|parasol|gate|gardenset|barrel|walllamp|manhole)/;
function put(name, x, y, z, ry = 0, s = 1, color) {
  const swap = SWAP[name]?.(hash2(x, z), s); if (swap && swap !== name) { name = swap; s *= SIZE[name] || 1; ry += TURN[name] || 0; }
  if (inDoorway(name, x, y, z, ry, s)) { MOVED.push([name, x, y, z]); return; }
  const hung = /^(pic\d|clock)$/.test(name) ? .2 : 0, room = OUTDOOR.test(name) ? -1 : ROOMS.findIndex(r => !r.out && y > r.y - .3 && y < r.y + (r.l === 2 ? 4.5 : 3) && inPoly(PM(r.q), x + Math.sin(ry) * hung, z + Math.cos(ry) * hung)), zone = room < 0 ? zoneOf(x, z, y) : 'r' + room;
  const key = name + '|' + zone; (INST.get(key) || INST.set(key, { name, a: [], zone, room }).get(key)).a.push([x, y, z, ry, s, color]);
  const c = KIND[name]?.coll; if (c) collider(x, z, -ry, c[0] * s, c[1] * s, y, y + c[2] * s);
  if (ON[name]) decorate(name, x, y, z, ry, s);
}
function flushInstances() {
  const o = new THREE.Object3D(), c = new THREE.Color();
  for (const e of INST.values()) if (treeKind.test(e.name)) continue; /* see trees.js */ else if (KIND[e.name].far) carSet(e); else for (const p of KIND[e.name].parts) { const { name, a } = e;
    const im = new THREE.InstancedMesh(p.geo, p.mat, a.length); a.forEach((v, i) => { o.position.set(v[0], v[1], v[2]); o.rotation.set(0, v[3], 0); o.scale.setScalar(v[4]); o.updateMatrix(); im.setMatrixAt(i, o.matrix); if (p.mat.userData.tint) im.setColorAt(i, c.set(v[5] || '#fff')); });
    im.castShadow = !p.mat.transparent && !/lamp|screen|^m_(pic|clock)/.test(p.mat.name); im.receiveShadow = true; im.computeBoundingSphere(); im.userData.set = e; im.userData.room = e.room; if (e.room < 0) farmPart(im, e.zone); statics.add(im);
  }
  openPark(PARK);
}
async function loadModels(progress) {
  const L = new THREE.GLTFLoader(), ALL = { ...MODELS, ...MODELS2, ...MODELS3 }, names = Object.keys(ALL), coll = { pothos: [.24, .24, .6], armb: [.4, .45, .8], loungec: [.45, .5, .9], ctableb: [.3, .6, .4], drawers: [.55, .22, 1.8], picnicb: [1, 1.3, .75], planterb: [.46, .2, .6], gardenset: [.45, .85, .8], barrel: [.35, .35, .87],  plant: [.22, .22, .6], sofa: [.9, .42, .7], couch: [1.37, .46, .8], arm: [.4, .45, .8], lounge: [.45, .5, .8], outset: [.4, .85, .8], ctable: [.3, .6, .4], chair: null, ext: null }; let n = 0;
  await Promise.all(names.map(async k => {
    const buf = Uint8Array.from(atob(ALL[k]), c => c.charCodeAt(0)).buffer, g = await L.parseAsync(buf, ''); g.scene.updateMatrixWorld(true); const parts = []; const sp = /^(outset|lounge|gardenset|picnicb|planterb|barrel|manhole|walllamp)$/.test(k) ? 'x' : 'i';
    g.scene.traverse(m => { if (!m.isMesh) return; const q = m.geometry.clone().applyMatrix4(m.matrixWorld); let M = m.material; for (const q of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap']) { const t = M[q]; if (t?.image && !t.userData.small) { t.userData.small = 1; t.image = shrink(t.image, 512); if (TOUCH) letGo(t); t.needsUpdate = true; } } M.name = 'm_' + k + '_' + M.name; M.userData = { space: sp, metres: 1 }; if (M.alphaTest || M.transparent) { M.transparent = false; M.alphaTest = .5; M.side = 2; } MAT[M.name] = M; parts.push({ mat: M, geo: q }); });
    KIND[k] = { parts, coll: coll[k] }; progress(++n / names.length);
  }));
}
/* pictures drawn on a canvas: room signs, screens, posters */
function canvasMat(name, w, h, draw, o = {}) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = o.glow ? new THREE.MeshStandardMaterial({ color: '#000', emissive: '#fff', emissiveMap: t, emissiveIntensity: o.glow, roughness: .3 }) : new THREE.MeshStandardMaterial({ map: t, roughness: .7, transparent: !!o.alpha, alphaTest: o.alpha ? .3 : 0 }); m.name = name; m.userData = { space: o.space || 'i', metres: 1 }; MAT[name] = m; return m; }
function picture(m, w, h, x, y, z, ry) { const me = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); me.position.set(x, y, z); me.rotation.y = ry; me.receiveShadow = true; farmPart(me, zoneOf(x, z, y)); statics.add(me); return me; }

function makeKinds() {
  const d = [['wood', rb(1.6, .028, .8, .008), 0, .735, 0]]; for (const x of [-.72, .72]) { d.push(['white', bx(.06, .7, .06), x, .37, 0], ['white', bx(.07, .03, .7), x, .015, 0], ['white', bx(.05, .03, .66), x, .705, 0]); } d.push(['white', bx(1.4, .05, .04), 0, .68, 0]);
  MAKE.desk = d;
  kind('meet', [['wood', rb(2.2, .04, 1.05, .015), 0, .73, 0], ['dark', bx(.08, .7, .7), -.75, .36, 0], ['dark', bx(.08, .7, .7), .75, .36, 0], ['dark', bx(1.5, .06, .06), 0, .3, 0], ['dark', cy(.09, .1, .035), 0, .77, 0]], [1.1, .52, .75]);
  kind('meetL', [['wood', rb(3.8, .045, 1.3, .02), 0, .73, 0], ...[-1.5, 0, 1.5].map(x => ['dark', bx(.1, .7, .8), x, .36, 0]), ['dark', cy(.1, .11, .035), -.8, .77, 0], ['dark', cy(.1, .11, .035), .8, .77, 0]], [1.9, .65, .75]);
  kind('tv', [['dark', rb(1.5, .87, .05, .012), 0, 1.45, 0]]);
  kind('ltable', [['wood', rb(2, .045, .85, .015), 0, .735, 0], ...[-.85, .85].flatMap(x => [['dark', bx(.05, .71, .05), x, .355, -.33], ['dark', bx(.05, .71, .05), x, .355, .33], ['dark', bx(.05, .04, .66), x, .02, 0]])], [1, .42, .75]);
  kind('steelc', [['steel', bx(1.2, .04, .7), 0, .9, 0], ['steel', bx(1.14, .03, .64), 0, .25, 0], ...[-.55, .55].flatMap(x => [-.3, .3].map(z => ['steel', cy(.02, .02, .9), x, .45, z])), ['ceramic', cy(.12, .12, .1, 20), -.3, .3, 0], ['orange', cy(.1, .08, .07), .3, .955, 0], ['wood', bx(.4, .025, .26), -.2, .93, .05]], [.6, .35, .92]);
  kind('hood', [['steel', bx(2.2, .3, 1), 0, 2.2, 0], ['steel', bx(.5, .5, .5), 0, 2.5, 0]]);
  kind('stall', [['grey', bx(.03, 1.95, 1.4), 0, 1.1, 0]], [.02, .7, 2]);
  kind('stallb', [['grey', bx(.03, 1.95, .8), 0, 1.1, 0]], [.02, .4, 2]); // a short screen beside a toilet that has no cubicle
  kind('showerh', [['steel', cy(.012, .012, 1.1), 0, 1.55, 0], ['steel', cy(.11, .1, .02, 20), 0, 2.1, .2], ['steel', bx(.02, .02, .22), 0, 2.11, .1]]);
  kind('shelf', [...[0, .5, 1, 1.5, 2].map(y => ['steel', bx(1.4, .03, .45), 0, y + .06, 0]), ...[-.68, .68].flatMap(x => [-.2, .2].map(z => ['steel', bx(.03, 2.1, .03), x, 1.05, z])), ['wood', bx(.4, .3, .35), -.4, .23, 0], ['grey', bx(.5, .28, .36), .3, .72, 0], ['wood', bx(.45, .34, .36), -.35, 1.25, 0], ['orange', bx(.3, .22, .3), .35, 1.7, 0], ['white', bx(.35, .3, .3), .4, 1.23, 0]], [.7, .23, 2.1]);
  kind('book', [['wood', bx(1.1, 1.9, .03), 0, .95, -.15], ...[-.55, .55].map(x => ['wood', bx(.03, 1.9, .32), x, .95, 0]), ...[0, .46, .92, 1.38, 1.87].map(y => ['wood', bx(1.1, .03, .32), 0, y + .02, 0]), ...Array.from({ length: 44 }, (_, i) => { const h = .24 + (i * 37 % 11) * .01; return [['fabric2', 'teal', 'paper', 'red', 'dark', 'yellow', 'grey'][i * 5 % 7], bx(.028 + (i % 3) * .008, h, .2), -.46 + (i % 11) * .062 + (i >> 2 & 1) * .1, [.035, .495, .955, 1.415][i / 11 | 0] + h / 2, .02]; })], [.55, .17, 1.9]);
  kind('recep', [['wood', rb(2.6, 1.05, .12, .02), 0, .54, .32], ['wood', bx(.12, 1.05, .76), -1.24, .54, 0], ['blue2', bx(2.66, .04, .34), 0, 1.07, .26], ['white', bx(2.4, .03, .7), 0, .74, -.05]], [1.3, .4, 1.08]);
  { // table football: a cabinet with a sunken field, eight rods, and eleven men on each side
    const M = [], w = .7, l = 1.24, men = (x, n, gap, m) => { for (let i = 0; i < n; i++) { const z = (i - (n - 1) / 2) * gap; M.push([m, rb(.026, .062, .036, .01, 2), x, .915, z], [m, cy(.009, .013, .05, 8), x, .862, z], [m, bx(.034, .016, .022), x + .004, .838, z], ['paper', sph(.0135, 10, 8), x, .958, z]); } };
    M.push(['wood', rb(l + .1, .24, .035, .008), 0, .87, w / 2 + .017], ['wood', rb(l + .1, .24, .035, .008), 0, .87, -w / 2 - .017], ['dark', bx(l, .02, w), 0, .765, 0], ['green', bx(l, .01, w), 0, .82, 0], ['dark', bx(l + .02, .03, w + .02), 0, .79, 0]);
    for (const e of [-1, 1]) { // the short ends, with a goal
      M.push(['wood', bx(.035, .24, .25), e * (l / 2 + .017), .87, .24], ['wood', bx(.035, .24, .25), e * (l / 2 + .017), .87, -.24], ['wood', bx(.035, .09, .24), e * (l / 2 + .017), .945, 0], ['dark', bx(.1, .1, .23), e * (l / 2 + .07), .85, 0], ['white', bx(.004, .003, .3), e * (l / 2 - .13), .826, 0], ['white', bx(.13, .003, .004), e * (l / 2 - .065), .826, .15], ['white', bx(.13, .003, .004), e * (l / 2 - .065), .826, -.15]);
      M.push(['steel', cy(.004, .004, .26, 6), e * (l / 2 + .03), 1.01, 0, 0, Math.PI / 2]); for (let i = 0; i < 8; i++) M.push([e > 0 ? 'red' : 'teal', cy(.011, .011, .018, 10), e * (l / 2 + .03), 1.01, -.1 + i * .021 + (i > 4 ? .05 : 0), 0, Math.PI / 2]); // the score
      for (const z of [-1, 1]) M.push(['wood', new THREE.CylinderGeometry(.06, .042, .76, 4, 1).rotateY(Math.PI / 4), e * (l / 2 - .06), .4, z * (w / 2 - .05)], ['dark', cy(.03, .034, .02, 14), e * (l / 2 - .06), .01, z * (w / 2 - .05)]); M.push(['wood', bx(.03, .1, w - .16), e * (l / 2 - .06), .68, 0]); }
    M.push(['white', bx(.004, .003, w), 0, .826, 0], ['white', new THREE.RingGeometry(.086, .09, 40).rotateX(-Math.PI / 2), 0, .8275, 0], ['paper', sph(.017, 14, 10), .09, .843, .06], ['dark', rb(l + .12, .016, .055, .006), 0, .995, w / 2 + .017], ['dark', rb(l + .12, .016, .055, .006), 0, .995, -w / 2 - .017]);
    [[1, 0, 1], [2, .24, 1], [3, .19, -1], [5, .12, 1], [5, .12, -1], [3, .19, 1], [2, .24, -1], [1, 0, -1]].forEach(([n, gap, t], i) => { const x = -.539 + i * .154, m = t > 0 ? 'red' : 'teal'; M.push(['steel', cy(.0075, .0075, 1.02, 10), x, .925, t * .09, 0, Math.PI / 2], ['dark', cy(.016, .014, .12, 12), x, .925, t * .63, 0, Math.PI / 2], ['dark', cy(.014, .014, .03, 10), x, .925, -t * .42, 0, Math.PI / 2]); for (const z of [-1, 1]) M.push(['steel', cy(.02, .02, .014, 14), x, .925, z * (w / 2 + .04), 0, Math.PI / 2]); men(x, n, gap, m); });
    kind('foos', M, [.72, .39, .95]);
  }
  // a bench with coat hooks over it
  kind('hooks', [['wood', rb(1.5, .04, .34, .008), 0, .45, 0], ['wood', rb(1.4, .025, .3, .006), 0, .17, 0], ...[-.68, .68].flatMap(x => [['dark', bx(.035, .43, .035), x, .215, -.14], ['dark', bx(.035, .43, .035), x, .215, .14]]), ['wood', rb(1.5, .15, .022, .006), 0, 1.62, -.17], ...[-.6, -.3, 0, .3, .6].flatMap(x => [['dark', cy(.008, .008, .07, 8), x, 1.63, -.13, 0, Math.PI / 2], ['dark', sph(.014, 10, 8), x, 1.635, -.093]]),
    ['teal', rb(.32, .36, .07, .025, 3), -.3, 1.2, -.12], ...[-.08, .08].map(x => ['teal', bx(.018, .28, .006), -.3 + x * .55, 1.49, -.115, 0, 0, x * 2.6]), ['fabric2', cy(.028, .008, .62, 10), .6, 1.24, -.11], ['dark', cy(.006, .006, .12, 8), .6, 1.59, -.11], ['white', rb(.1, .07, .26, .03, 3), -.42, .22, .02], ['white', rb(.1, .07, .26, .03, 3), -.29, .22, .02], ['dark', rb(.1, .09, .27, .03, 3), .22, .23, .01], ['dark', rb(.1, .09, .27, .03, 3), .35, .23, .03]], [.75, .19, .5]);
  kind('boiler', [['white', rb(.9, 1.8, .7, .03), 0, .95, 0], ['dark', bx(.3, .15, .01), 0, 1.4, .353], ['orange', cy(.05, .05, 1), -.25, 2.2, 0], ['steel', cy(.05, .05, 1), .25, 2.2, 0]], [.45, .35, 1.8]);
  kind('rack', [['dark', bx(.65, 2, .8), 0, 1, 0], ...Array.from({ length: 12 }, (_, i) => ['grey', bx(.55, .06, .01), 0, .3 + i * .14, .405]), ...Array.from({ length: 9 }, (_, i) => ['screen', bx(.012, .012, .012), -.2 + (i * 7 % 5) * .05, .31 + i * .14, .412])], [.33, .4, 2]);
  kind('panel', [['lamp', bx(1.2, .02, .3), 0, 0, 0], ['white', bx(1.26, .035, .36), 0, .015, 0]]); kind('pendant', [['dark', cy(.006, .006, .7, 6), 0, .5, 0], ['dark', new THREE.CylinderGeometry(.05, .2, .17, 24, 1, true), 0, .1, 0], ['warm', sph(.055, 12, 8), 0, .05, 0]]); kind('bulk', [['lamp', cy(.14, .14, .04, 20), 0, 0, 0]]);
  kind('lantern', [['frame', bx(.12, .26, .12), 0, 0, 0], ['warm', bx(.09, .17, .125), 0, -.01, 0], ['warm', bx(.125, .17, .09), 0, -.01, 0]]);
  // outside
  kind('parasol', [['frame', cy(.03, .03, 2.5, 10), 0, 1.25, 0], ['canvas', new THREE.ConeGeometry(1.65, .5, 8, 1, true), 0, 2.45, 0], ['blue', cy(.28, .3, .1, 20), 0, .05, 0]], [.15, .15, 2]);
  kind('picnic', [['xwood', rb(1.8, .05, .8, .01), 0, .74, 0], ['xwood', rb(1.8, .045, .28, .01), 0, .45, .68], ['xwood', rb(1.8, .045, .28, .01), 0, .45, -.68], ...[-.65, .65].flatMap(x => [['frame', bx(.06, .03, 1.5), x, .41, 0], ['frame', bx(.06, .74, .06), x, .37, .28, 0, .3], ['frame', bx(.06, .74, .06), x, .37, -.28, 0, -.3]])], [.9, .8, .75]);
  kind('sunbed', [['xwhite', rb(.65, .07, 1.25, .03), 0, .33, .3], ['xwhite', rb(.65, .07, .75, .03), 0, .52, -.62, 0, .55], ['xwood', bx(.7, .05, 1.9), 0, .26, 0], ...[-.3, .3].flatMap(x => [-.8, .8].map(z => ['xwood', bx(.05, .26, .05), x, .13, z]))], [.35, .95, .5]);
  kind('planter', [['blue', rb(1.1, .5, .45, .02), 0, .25, 0]], [.55, .22, .6]);
  kind('charger', [['xwhite', rb(.35, 1.45, .2, .05), 0, .73, 0], ['xdark', bx(.22, .16, .01), 0, 1.2, .101], ['pooltile', bx(.35, .04, .205), 0, 1.38, 0], ['xdark', new THREE.TorusGeometry(.17, .018, 8, 20), .2, .8, 0, Math.PI / 2]], [.2, .15, 1.5]);
  kind('bollard', [['frame', cy(.05, .05, .8, 12), 0, .4, 0], ['warm', cy(.052, .052, .08, 12), 0, .7, 0]]);
  // coat stand, and the cable tray and leads under every desk
  { const coat = (m, a, s) => [m, new THREE.LatheGeometry([[.03, 0], [.075, -.03], [.12, -.12], [.13, -.45], [.17, -.86], [.15, -.87], [.02, -.6]].map(q => new THREE.Vector2(q[0] * s, q[1])), 14).scale(1, 1, .55), Math.sin(a) * .16, 1.62, Math.cos(a) * .16, a];
    kind('coat', [['wood', cy(.018, .022, 1.72, 10), 0, .88, 0], ['wood', cy(.2, .22, .03, 20), 0, .015, 0], ...[0, 1, 2, 3].map(i => ['wood', cy(.009, .009, .22, 8).translate(0, .11, 0), 0, 1.6, 0, i * Math.PI / 2, .9]), coat('dark', .1, 1), coat('teal', 1.75, .95), coat('fabric', 3.2, 1.05)], [.2, .2, 1.7]);
    const lead = (x, z) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V3(x, .72, z), V3(x + .03, .5, z + .05), V3(x - .04, .22, z), V3(x + .1, .012, z + .06), V3(x + .3, .012, z - .02)]), 14, .006, 5), clean = g => { const q = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(q.attributes)) if (!/^(position|normal|uv)$/.test(k)) q.deleteAttribute(k); return q; };
    const g = THREE.BGU.mergeGeometries([bx(1.0, .05, .1).translate(0, .64, -.22), lead(-.3, -.22), lead(.12, -.24)].map(clean)); MAKE.leads = g; }
}

/* ---------- room layouts ---------- */
function frame(q) { const p = PM(q), W = Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]), u = [(p[1][0] - p[0][0]) / W, (p[1][1] - p[0][1]) / W], D = ((p[3][0] - p[0][0]) * -u[1] + (p[3][1] - p[0][1]) * u[0]), v = [-u[1], u[0]], ang = -Math.atan2(u[1], u[0]), sk = ((p[3][0] - p[0][0]) * u[0] + (p[3][1] - p[0][1]) * u[1]) / D; return { W, D, ang, at: (a, b) => [p[0][0] + u[0] * (a + sk * b) + v[0] * b, p[0][1] + u[1] * (a + sk * b) + v[1] * b] }; }
const blocked = (x, z, y, r) => WELLS.some(w => Math.abs(w.y - y) < .3 && inPoly(w.big, x, z)) || DOORS.some(d => Math.abs(d.y - y) < 1 && Math.hypot(d.cx - x, d.cz - z) < r) || [HOLE.B, HOLE.D].some((h, i) => (i ? Math.abs(y - 4.1) < .2 : y > 3) && inPoly(PM(h.map(([a, b]) => [a + (a < 890 ? -14 : 14), b + (b < 580 ? -14 : 14)])), x, z)) || COL.some(c => c.hw < .52 && c.hd < .52 && c.hw === c.hd && c.y0 < y + 1 && c.y1 > y + .5 && Math.hypot(c.cx - x, c.cz - z) < c.hw + .75);
/* extinguishers hang on a bracket on a free piece of wall, with the sign above: by the exits, the stairs and the kitchen */
function extinguishers() {
  const sg = canvasMat('sign_ext', 200, 200, (g, w, h) => { g.fillStyle = '#c8141e'; g.fillRect(0, 0, w, h); g.strokeStyle = '#fff'; g.lineWidth = 8; g.strokeRect(10, 10, w - 20, h - 20); g.fillStyle = '#fff'; g.beginPath(); g.roundRect(48, 74, 46, 98, 12); g.fill(); g.fillRect(62, 52, 18, 24); g.fillRect(50, 44, 44, 11); g.lineWidth = 7; g.beginPath(); g.moveTo(80, 60); g.quadraticCurveTo(116, 62, 108, 128); g.stroke(); g.beginPath(); g.moveTo(146, 168); g.bezierCurveTo(108, 150, 136, 120, 138, 92); g.bezierCurveTo(160, 112, 180, 146, 146, 168); g.fill(); });
  for (const [px, py, y] of [[506, 245, 0], [420, 200, 0], [690, 206, 0], [772, 330, 0], [920, 440, 0], [842, 612, 0], [525, 714, 0], [800, 700, 0], [935, 700, 0], [240, 560, 1.2], [205, 362, 1.2], [320, 716, 1.2], [215, 600, 1.2], [515, 190, 3.2], [845, 590, 3.2], [918, 420, 3.2], [640, 765, 3.2], [205, 600, 4.1], [240, 300, 4.1], [848, 556, 6.4], [262, 560, -1.5]]) {
    const [tx, tz] = P(px, py), l = y < -1 ? -1 : y > 6 ? 2 : y > 3 ? 1 : 0; let best = null, bd = 8;
    for (const w of MAPW) { if (w.l !== l) continue; const dx = (w.b[0] - w.a[0]) / w.len, dz = (w.b[1] - w.a[1]) / w.len; for (let s = .45; s < w.len - .45; s += .2) { if (w.ops.some(o => s > Math.min(o[1], o[2]) - .5 && s < Math.max(o[1], o[2]) + .5)) continue; const x = w.a[0] + dx * s, z = w.a[1] + dz * s, d = Math.hypot(x - tx, z - tz); if (d >= bd || (y === 4.1 && ROOFH.D(x, z) < y + 2.3)) continue;
      for (const k of [1, -1]) { const nx = dz * k, nz = -dx * k, qx = x + nx * (w.t / 2 + .36), qz = z + nz * (w.t / 2 + .36); if (!inPoly(OUTM, qx, qz) || (y === 0 && inPoly(PM(COURT), qx, qz)) || Math.abs(floorAt(qx, qz, y + .1) - y) > .05) continue; const [rx, rz] = resolve(qx, qz, y); if (Math.hypot(rx - qx, rz - qz) > .03 || !ROOMS.some(r => !r.out && Math.abs(r.y - y) < .1 && inPoly(PM(r.q), qx + nx * .5, qz + nz * .5)) && y !== 0) continue; if (DOORS.some(e => Math.abs(e.y - y) < .5 && Math.hypot(e.cx - x, e.cz - z) < e.half + .35)) continue; bd = d; best = [x + nx * w.t / 2, z + nz * w.t / 2, nx, nz]; } } }
    if (!best) continue; const [x, z, nx, nz] = best, a = Math.atan2(nx, nz); put('ext', x + nx * .1, y + .72, z + nz * .1, a, .85); box('grey', .07, .3, .02, x + nx * .01, y + .98, z + nz * .01, a); picture(sg, .2, .2, x + nx * .012, y + 1.75, z + nz * .012, a);
  }
}
/* flowers inside the low hedges, and long grass where a mower cannot go. It has its own random numbers, because the layout of the farm depends on the others */
function plantBeds() {
  let s = 4711; const r = () => (s = s * 16807 % 2147483647) / 2147483647, bed = (q, k) => { const p = PM(q), xs = p.map(a => a[0]), zs = p.map(a => a[1]), d = .36; for (let x = Math.min(...xs) + .1; x < Math.max(...xs); x += d) for (let z = Math.min(...zs) + .1; z < Math.max(...zs); z += d) { const X = x + (r() - .5) * .2, Z = z + (r() - .5) * .2; if (inPoly(p, X, Z)) put(r() < k ? 'bloom' : 'cover', X, .03, Z, r() * 6.28, .85 + r() * .35); } };
  bed([[462, 349], [508, 335], [508, 390], [465, 434]], .16); bed([[463, 527], [496, 549], [496, 613], [463, 613]], .16); bed([[593, 548], [623, 518], [623, 607], [593, 607]], .16);
  const ring = (x, z, R, n) => { for (let i = 0; i < n; i++) { const a = r() * 6.28, d = R * (.6 + r() * .6); put('clump', x + Math.cos(a) * d, .02, z + Math.sin(a) * d, r() * 6.28, .6 + r() * .6); } };
  for (const [x, y] of TREES) if (GRASSBEDS.some(b => inPoly(b, ...P(x, y)))) ring(...P(x, y), .2, 7);
}
/* over an open stairwell there is no ceiling to hang a lamp on: use the underside of the landing above, or the ceiling at the top */
function wellY(x, z, y, h) { const open = [['A', 2.9], ['Aw', 2.9], ['B', 2.9], ['B', 6.1], ['D', 3.8]].some(([k, c]) => Math.abs(y + h - c) < .4 && inPoly(PM(HOLE[k]), x, z)); if (!open) return h; const up = [...STAIRS.filter(s => s.land && s.y > y + h && inPoly(PM(s.land), x, z)).map(s => s.y - .2), ...CEILS.filter(c => c.y > y + h + .5 && inPoly(PM(c.p), x, z) && !(c.h || []).some(k => inPoly(PM(HOLE[k]), x, z))).map(c => c.y)]; return (up.length ? Math.min(...up) : y + h) - .035 - y; }
/* moves a thing back until it touches the wall behind it: rooms on the plan are not exactly as deep as the walls allow */
function toWall(x, z, y, a, back) {
  const dx = -Math.sin(a), dz = -Math.cos(a), hit = d => COL.some(c => { if (c.y0 > y + 1 || c.y1 < y + 1.6) return false; const u = x + dx * d - c.cx, v = z + dz * d - c.cz; return Math.abs(u * c.ux + v * c.uz) < c.hw && Math.abs(-u * c.uz + v * c.ux) < c.hd; });
  for (let d = 0; d < .7; d += .01) if (hit(d)) return [x + dx * (d - back), z + dz * (d - back)]; return [x, z];
}
function furnish(rooms) {
  let dk = 0; const farm = !!rooms; rooms ||= ROOMS.filter(r => !r.farm);
  for (const r of rooms) {
    const f = frame(r.q), { W, D } = f, y = r.y, A = f.ang;
    const p = (n, a, b, ro = 0, s = 1) => { let [x, z] = f.at(a, b); const back = { wc: .27, basin: .21, stallb: .4 }[n] || r.k === 'wc' && n === 'stall' && .7; if (back) [x, z] = toWall(x, z, y, A + ro, back); put(n, x, y, z, A + ro, s); }, lampY = r.lamp ? r.lamp : r.l === 2 ? 4.0 : r.w === 'D' && r.l === 1 ? 3.02 : 2.86 - (r.w === 'D' ? .28 : 0) - (r.l === 1 && r.w !== 'B' ? .38 : r.l === 1 ? -.02 : 0);
    if (!r.out) { const cx = Math.max(1, Math.round(W / 3)), cz = Math.max(1, Math.round(D / 3)); for (let i = 0; i < cx; i++) for (let j = 0; j < cz; j++) { const [x, z] = f.at(W * (i + .5) / cx, D * (j + .5) / cz), rh = r.loft ? ROOFH.B : r.w === 'D' && r.l === 1 ? ROOFH.D : null; if (rh && rh(x, z) < y + (r.loft ? 4.3 : 3.15) || r.farm && WELLS.some(w => Math.abs(w.y - y - FARMS[r.farm - 1].storey) < .3 && inPoly(w.p, x, z))) continue; const small = W < 2.2 || D < 2.2, k = /lunch|loft/.test(r.k + (r.loft ? 'loft' : '')) ? 'pendant' : small || r.k === 'base' ? 'bulk' : 'panel', h = k === 'pendant' ? (r.loft ? 3.2 : 1.95) : r.k === 'base' ? 2.36 : wellY(x, z, y, lampY); put(k, x, y + h, z, A + (W > D ? 0 : Math.PI / 2)); LAMPS.push([x, y + h - .15, z]); } }
    const desks = (m = [.5, .5, .5, .5], long = W >= D) => { // rows of facing desks
      const L = long ? W : D, B = long ? D : W, l0 = long ? m[0] : m[1], l1 = L - (long ? m[2] : m[3]), n = Math.max(1, Math.floor((l1 - l0) / 1.62)), rows = Math.max(1, Math.floor((B + .3) / 3.75)), single = B < 3.3;
      const one = (a, b, face) => { const [c, d] = long ? [a, b] : [b, a], [x, z] = f.at(c, d); if (blocked(x, z, y, 1.35)) return; const ro = (long ? (face > 0 ? 0 : Math.PI) : (face > 0 ? Math.PI / 2 : -Math.PI / 2)); dk++; put(['deskA', 'deskB', 'deskC'][dk * 7 % 3], x, y + .012, z, A + ro); const q = long ? [a + rr(-.12, .12), b + face * rr(.62, .82)] : [b + face * rr(.62, .82), a + rr(-.12, .12)], [X, Z] = f.at(...q); put(dk % 5 === 0 ? 'chairB' : dk % 7 === 0 ? 'chairT' : 'chairA', X, y + .012, Z, A + ro + rr(-.5, .5)); if (dk % 6 === 0) { const [bx1, bz1] = f.at(...(long ? [a + .6, b + face * .5] : [b + face * .5, a + .6])); put('bin', bx1, y, bz1); } };
      for (let r2 = 0; r2 < rows; r2++) for (let i = 0; i < n; i++) { const a = l0 + (l1 - l0 - n * 1.62) / 2 + (i + .5) * 1.62; if (single) { one(a, B - .45, -1); continue; } const b = B * (r2 + .5) / rows; one(a, b - .41, -1); one(a, b + .41, 1); }
    };
    const plant = (a, b, s = 1.25) => p('plant', a, b, rnd() * 6, s);
    const screenArt = (a, b, ro, art) => { p('tv', a, b, ro); const [x, z] = f.at(a, b), t = A + ro; picture(MAT['art_' + art], 1.42, .79, x + Math.sin(t) * .03, y + 1.45, z + Math.cos(t) * .03, t); };
    const chairs = (n, cx, cz, hw, hd, ka = 'chairA') => { for (let i = 0; i < n; i++) { const a = cx - hw + 2 * hw * (i + .5) / n; p(ka, a, cz - hd, Math.PI + rr(-.3, .3)); p(ka, a, cz + hd, rr(-.3, .3)); } };
    switch (r.k) {
      case 'desks': {
        if (r.loft) { for (let i = 0; i < 6; i++) { const b = 2.2 + i * 3.75; for (const s of [0, 1]) for (let j = 0; j < 2; j++) for (const fc of [-1, 1]) { const a = s ? W - .95 - j * 1.62 : .95 + j * 1.62, [x, z] = f.at(a, b + fc * .41); if (blocked(x, z, y, 1.5)) continue; dk++; put(['deskA', 'deskB', 'deskC'][dk % 3], x, y + .012, z, A + (fc > 0 ? 0 : Math.PI)); const [X, Z] = f.at(a, b + fc * 1.15); put(dk % 4 ? 'chairA' : 'chairB', X, y + .012, Z, A + (fc > 0 ? 0 : Math.PI) + rr(-.4, .4)); } } p('sofa', W / 2 - 1.2, D - 2.3, Math.PI / 2); p('ctable', W / 2, D - 2.3, 0); p('arm', W / 2 + 1.2, D - 2.3, -Math.PI / 2); for (const b of [4.1, 11.6, 19]) plant(W / 2, b, 1.5); break; }
        desks(D < 3.6 && W > D ? [.4, .3, .4, .3] : [.55, .7, .55, .7]); const [px, pz] = f.at(.35, .35); if (!blocked(px, pz, y, .9)) plant(.35, .35); const [qx, qz] = f.at(W - .35, D - .35); if (!blocked(qx, qz, y, .9)) { if (dk % 2) p('coat', W - .4, D - .4, rnd() * 6); else plant(W - .35, D - .35, 1.1); } break; }
      case 'office': p('deskA', W * .55, D * .45, Math.PI / 2); p('chairA', W * .55 + .75, D * .45, Math.PI / 2 + .2); p('deskB', W * .55, D * .45 + 1.65, Math.PI / 2); p('chairB', W * .55 + .75, D * .45 + 1.65, Math.PI / 2 - .2); p('book', W * .5, .2, 0); plant(W - .4, .45); p('chair', W * .55 - .9, D * .5, -Math.PI / 2); break;
      case 'meet': { const L = W > D * 1.15, m = L ? 0 : Math.PI / 2; const cx = /Cinderella/.test(r.n) ? 2.1 : W / 2, cz = /Fiona/.test(r.n) ? D - 1.75 : D / 2; p('meet', cx, cz, m); for (const s of [-1, 1]) for (const i of [-.62, 0, .62]) { const e = [i, s * .82], [a, b] = L ? e : [e[1], e[0]]; p('chairA', cx + a, cz + b, L ? (s > 0 ? 0 : Math.PI) : (s > 0 ? Math.PI / 2 : -Math.PI / 2)); } if (/Cinderella/.test(r.n)) screenArt(W / 2, .06, 0, r.art); else if (/Sauron/.test(r.n)) screenArt(W / 2, .08, 0, r.art); else if (/Sleeping/.test(r.n)) screenArt(.06, D / 2, Math.PI / 2, r.art); else if (/Fiona/.test(r.n)) screenArt(W / 2, D - .06, Math.PI, r.art); else screenArt(W - .07, D / 2, -Math.PI / 2, r.art); plant(W - .32, D - .32, 1.05); break; }
      case 'meetL': p('meetL', W / 2, D / 2, 0); chairs(5, W / 2, D / 2, 1.8, .98); screenArt(W / 2, .08, 0, r.art); p('board', W / 2 - 2.6, .05, 0); plant(W - .5, .5, 1.6); plant(.5, .5, 1.5); p('sofa', .55, D - 1.9, Math.PI / 2); break;
      case 'reception': p('recep', W * .5, D * .42, 0); p('chairB', W * .45, D * .42 - .75, Math.PI); plant(.4, .4, 1.7); p('sofa', W * .36, D - .45 - .1, Math.PI); { const [x, z] = f.at(W / 2, D * .42 + .386); picture(MAT.logo, 1.5, .48, x, y + .56, z, A); } p('book', W - .22, 1.1, -Math.PI / 2); break;
      case 'hallA': p('counter', W - .3, 1.3, -Math.PI / 2); p('coffee', W - .32, 1.3, -Math.PI / 2); break;
      case 'hallB': p('counter', W - .52, 3.72, -Math.PI / 2, .95); p('coffee', W - .52, 3.72, -Math.PI / 2); /* in its own corner past the stairs */ { const [x, z] = f.at(W - .7, 3.72); put('bulk', x, y + 2.86, z, A); LAMPS.push([x, y + 2.7, z]); } plant(1, 3.6, 1.6); p('sofa', 3.2, D - .5, Math.PI); break;
      case 'landing2': p('arm', W - .9, .85, -Math.PI / 2); p('ctable', W - 2.1, .85, 0); p('arm', W - 3.3, .85, Math.PI / 2); plant(W - .4, 1.5, 1.2); break;
      case 'lunch': for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) { const a = 5.1 + i * 2.35 - (j ? 2.2 : 0) + (j && i ? .9 : 0), b = 1.5 + j * 2.7; p('ltable', a, b, 0); for (const s of [-1, 1]) for (const o of [-.6, 0, .6]) p('chair', a + o, b + s * .68, s > 0 ? Math.PI : 0); } for (let i = 0; i < 2; i++) p('counter', .75 + i, .35, 0); p('coffee', .8, .33, 0); p('coffee', 1.75, .33, 0); p('fridge', .45, 2, Math.PI / 2); p('fridge', .45, 2.8, Math.PI / 2); plant(.5, D - .5, 1.7); plant(W - .5, D - .5, 1.4); break;
      case 'lunch2': for (let j = 0; j < 3; j++) { const a = 3.3, b = 1.2 + j * 2.35; p('ltable', a, b, 0); for (const s of [-1, 1]) for (const o of [-.6, 0, .6]) p('chair', a + o, b + s * .68, s > 0 ? Math.PI : 0); } p('sofa', .55, 3.4, Math.PI / 2); plant(.5, 1.2, 1.5); break;
      case 'kdesk': for (let i = 0; i < 3; i++) p('counter', .6 + i, .35, 0); p('steelc', W / 2, D / 2, 0); p('fridge', .45, 2.4, Math.PI / 2); p('fridge', .45, 3.2, Math.PI / 2); for (let i = 0; i < 2; i++) p('counter', W - .33, 2.4 + i, -Math.PI / 2); break;
      case 'kitchen': for (let i = 0; i < 4; i++) p('hob', 5.2 + i * 1.02, D - .55, Math.PI); p('hood', 6.2, D - .6, 0); p('hood', 8.3, D - .6, 0); for (let i = 0; i < 5; i++) p('steelc', 7 + i * 1.25 + (i > 2 ? 1.6 : 0), .5, 0); for (let i = 0; i < 3; i++) p('fridge', .5, .7 + i * .8, Math.PI / 2); for (let i = 0; i < 3; i++) p('counter', 14 + i, D - .4, Math.PI); p('steelc', 2.8, D - .5, 0); break;
      case 'wc': { for (let i = 0; i < 3; i++) { p('wc', W - .5, .62 + i * 1.1, -Math.PI / 2); if (i) p('stall', W - .5, .07 + i * 1.1, -Math.PI / 2); } p('basin', .3, 1.3, Math.PI / 2); p('basin', .3, 1.95, Math.PI / 2); p('stallb', .45, D - 1.1, Math.PI / 2); p('wc', .5, D - .56, Math.PI / 2); break; } // the basins and the last toilet stand on the wall opposite the cubicles, clear of the door
      case 'wc1': p('basin', W / 2, .32, 0); p('wc', W / 2, D - .38, Math.PI); break;
      case 'wcW': p('basin', W / 2, .32, 0); p('wc', W - .4, D * .5, -Math.PI / 2); break;
      case 'wcS': p('basin', .32, D * .5, Math.PI / 2); p('wc', W / 2, D - .38, Math.PI); break; // the door is where the basin would be
      case 'wc2': p('wc', W - .4, .9, -Math.PI / 2); p('basin', 1.4, .32, 0); p('wc', W - .4, D - .8, -Math.PI / 2); p('basin', 1.4, D - .32, Math.PI); break;
      case 'shower': for (let i = 0; i < 3; i++) { p('showerh', W - .05, .65 + i * 1.2, -Math.PI / 2); if (i) p('stall', W - .75, .05 + i * 1.22, Math.PI / 2); } p('basin', 1.6, .32, 0); p('basin', 2.4, .32, 0); p('wc', 1.4, D - .4, Math.PI); break;
      case 'tech': p('rack', W - .5, 1, -Math.PI / 2); p('rack', W - .5, 1.75, -Math.PI / 2); p('boiler', W / 2, .5, 0); p('shelf', W / 2, D - .35, Math.PI); break;
      case 'base': if (/plant/.test(r.n)) { p('boiler', 1, .5); p('boiler', 2.2, .5); p('rack', W - .5, 5, -Math.PI / 2); p('rack', W - .5, 5.8, -Math.PI / 2); p('shelf', 1.2, D - .4, Math.PI); } else { for (let i = 0; i < 4; i++) p('shelf', W - .35, 1.5 + i * 1.6 + (i > 1 ? 0 : 0), -Math.PI / 2); p('shelf', 1.2, .35); p('shelf', 2.8, .35); p('shelf', 1.2, D - .4, Math.PI); } break;
      case 'store': /Waste/.test(r.n) ? p('shelf', W / 2, D - .4, Math.PI) : p('shelf', W / 2, .35); p('shelf', W - .35, D / 2, -Math.PI / 2); break;
      case 'game': gameRoom(r, f, p, y, A); break;
      case 'quiet': p('sofa', W / 2, D - .5, Math.PI); p('arm', .6, D / 2, Math.PI / 2); p('ctable', W / 2, D / 2 + .2, 0); p('book', .22, D - 1.2, Math.PI / 2); plant(.45, .45, 1.4); break;
      case 'nursing': p('lounge', 1, 1, .6); p('ctable', 2, .7, Math.PI / 2, .8); p('sofa', W / 2 + .6, D - 1.4 + .3, Math.PI); plant(W - .4, .4, 1.4); break;
      case 'none': break;
      default: if (farm) farmRoom(r, f, p, y, A, { chairs, plant, screenArt }); break;
      case 'terrace': { const n = Math.floor(D / 3); for (let i = 0; i < n; i++) { const b = D * (i + .5) / n; if (blocked(...f.at(1.6, b), y, 2.2) && i % 2) continue; p('picnic', W / 2 + .7, b, Math.PI / 2 * (i % 2)); if (i % 2) p('parasol', W / 2 + .7 + 1.15, b, 0); if (i % 3 === 1) { p('outset', 1.35, b + 1, .2); } } for (let i = 0; i < D / 6; i++) { const n = MOVED.length; p('planter', W - .5, 1.5 + i * 6, Math.PI / 2); const [x, z] = f.at(W - .5, 1.5 + i * 6); if (MOVED.length > n) rnd(); else shrub(x, y + .5, z, .55); /* no planter, no bush */ } break; }
    }
    if (r.a && r.k !== 'office' && r.fm !== 'oak' || r.a && r.k === 'office') { const m = 'rug_' + r.n; if (!MAT[m]) mat(m, 'i', { color: r.a }, 'carpet', 1.2); const q = [[.35, .35], [W - .35, .35], [W - .35, D - .35], [.35, D - .35]].map(a => f.at(...a)); flat(m, q, y + .02); MAT[m].color.lerp(col('#ffffff'), .25).multiplyScalar(2.2); }
    if (r.fm && r.k === 'desks' && !r.loft && W > 4) { const [x, z] = f.at(W / 2, .02); const onGlass = MAPW.some(w => { const s = ((x - w.a[0]) * (w.b[0] - w.a[0]) + (z - w.a[1]) * (w.b[1] - w.a[1])) / w.len, o = Math.abs((x - w.a[0]) * (w.b[1] - w.a[1]) - (z - w.a[1]) * (w.b[0] - w.a[0])) / w.len; return o < .5 && w.ops.some(q => s > Math.min(q[1], q[2]) - 1.1 && s < Math.max(q[1], q[2]) + 1.1); }); if (!onGlass && !blocked(x, z, y, 1.2) && rnd() < .4) p('board', W / 2, .05, 0); }
  }
  if (!farm) { // two places that the plan leaves empty: a sitting corner in B.1.9, and the hall under the west stairs
    const y = 3.2, lamp = (x, h, z) => { put('bulk', x, h, z, 0); LAMPS.push([x, h - .15, z]); }; put('sofa', 25.52, y, 21.25, Math.PI / 2); put('ctable', 26.6, y, 21.25, 0); put('arm', 27.6, y, 21.25, -Math.PI / 2); put('plant', 25.35, y, 22.6, 1, 1.35); lamp(26.6, y + 2.46, 21.25);
    put('hooks', -17.5, 0, -20.2, Math.PI / 2); const box1 = (n, x, z, a, k, h = 0) => { put(n, x, h, z, a, k); const g = KIND[n].parts.reduce((m, p) => { p.geo.computeBoundingBox(); return Math.max(m, p.geo.boundingBox.max.y); }, 0); return h + g * k; }; const h = box1('crate', -15.25, -23.85, .06, 1); if (h < .8) box1('carton', -15.25, -23.85, .3, .9, h); box1('crate', -15.25, -23.15, 1.62, 1); box1('carton', -16.0, -23.9, .2, 1); put('plant', -17.25, 0, -22.4, 2, 1.1); lamp(-16.3, 1.37, -23.1);
  }
  // name plates beside doors
  for (const r of rooms) if (r.code || !farm && /office/.test(r.n)) { const c = r.q.reduce((a, b) => [a[0] + b[0] / 4, a[1] + b[1] / 4], [0, 0]), [cx, cz] = P(...c); let b = null, bd = 9; for (const d of DOORS) { if (Math.abs(d.y - r.y) > .5) continue; const k = Math.hypot(d.cx - cx, d.cz - cz); if (k < bd) { bd = k; b = d; } } if (!b) continue; const m = canvasMat('sign_' + r.n, farm ? 256 : 512, farm ? 100 : 200, (g, w, h) => { if (farm) { g.scale(.5, .5); w *= 2; h *= 2; } g.fillStyle = r.a || '#714b67'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = '700 58px Caveat, "Segoe Print", "Bradley Hand", cursive'; g.fillText(r.n, 28, 90, 456); g.font = '500 34px system-ui'; g.fillText((r.code || '') + '  ' + (r.w ? WING[r.w][1] : ''), 28, 152, 456); });
    const ux = Math.cos(b.ang), uz = -Math.sin(b.ang), sx = uz, sz = -ux, out = ((b.cx - cx) * sx + (b.cz - cz) * sz) > 0 ? 1 : -1; const o = b.w / 2 + .34; picture(m, .46, .18, b.cx - ux * o + sx * out * .22, r.y + 1.62, b.cz - uz * o + sz * out * .22, Math.atan2(sx * out, sz * out)); }
  if (farm) return;
  LANTERNS.forEach((q, i) => { put('lantern', q.x - Math.sin(q.a) * .1, q.y, q.z - Math.cos(q.a) * .1, q.a); LAMPS.push([q.x, q.y, q.z, 1]); });
  extinguishers(); wallArt();
}
function makeArt() {
  const A = (n, bg, draw) => canvasMat('art_' + n, 960, 540, (g, w, h) => { const k = g.createLinearGradient(0, 0, 0, h); k.addColorStop(0, bg[0]); k.addColorStop(1, bg[1]); g.fillStyle = k; g.fillRect(0, 0, w, h); draw(g, w, h); }, { glow: .85 });
  A('eye', ['#120303', '#3a0a02'], (g, w, h) => { for (let i = 40; i > 0; i--) { g.fillStyle = `hsla(${8 + i},100%,${70 - i * 1.4}%,.14)`; g.beginPath(); g.ellipse(w / 2, h / 2, 60 + i * 9, 26 + i * 4.4, 0, 0, 7); g.fill(); } g.fillStyle = '#0a0000'; g.beginPath(); g.ellipse(w / 2, h / 2, 20, 118, 0, 0, 7); g.fill(); });
  A('shoe', ['#0f3d63', '#7fd0e8'], (g, w, h) => { g.fillStyle = 'rgba(255,255,255,.85)'; for (let i = 0; i < 70; i++) { g.beginPath(); g.arc(rnd() * w, rnd() * h * .7, rnd() * 2.6, 0, 7); g.fill(); } g.fillStyle = 'rgba(235,250,255,.8)'; g.beginPath(); g.moveTo(330, 230); g.quadraticCurveTo(350, 330, 470, 360); g.quadraticCurveTo(600, 385, 660, 400); g.quadraticCurveTo(655, 425, 560, 425); g.quadraticCurveTo(440, 425, 370, 360); g.lineTo(352, 425); g.lineTo(334, 425); g.quadraticCurveTo(338, 320, 300, 250); g.fill(); });
  A('rose', ['#3c1239', '#e88bb8'], (g, w, h) => { g.translate(w / 2, h / 2 - 40); g.fillStyle = '#d92a5f'; for (let i = 9; i > 0; i--) { g.rotate(1.1); g.fillStyle = `hsl(${342 + i},75%,${66 - i * 4}%)`; g.beginPath(); g.ellipse(i * 5, 0, 20 + i * 11, 18 + i * 9, .4, 0, 7); g.fill(); } g.setTransform(1, 0, 0, 1, 0, 0); g.strokeStyle = '#2d5a2a'; g.lineWidth = 12; g.beginPath(); g.moveTo(w / 2, h / 2 + 60); g.quadraticCurveTo(w / 2 - 30, 430, w / 2 + 10, h); g.stroke(); });
  A('donkey', ['#9fc6dd', '#e9e3bd'], (g, w, h) => { g.fillStyle = '#6d8b3a'; g.beginPath(); g.ellipse(w / 2, h + 120, 800, 260, 0, 0, 7); g.fill(); g.fillStyle = '#7b7772'; g.beginPath(); g.ellipse(480, 330, 92, 130, 0, 0, 7); g.fill(); for (const s of [-1, 1]) { g.save(); g.translate(480 + s * 62, 190); g.rotate(s * .3); g.fillStyle = '#7b7772'; g.beginPath(); g.ellipse(0, -50, 24, 92, 0, 0, 7); g.fill(); g.fillStyle = '#d6b7a4'; g.beginPath(); g.ellipse(0, -45, 11, 66, 0, 0, 7); g.fill(); g.restore(); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(480 + s * 38, 290, 20, 24, 0, 0, 7); g.fill(); g.fillStyle = '#2b1a10'; g.beginPath(); g.arc(480 + s * 35, 294, 10, 0, 7); g.fill(); } g.fillStyle = '#d9d3c8'; g.beginPath(); g.ellipse(480, 420, 76, 62, 0, 0, 7); g.fill(); g.fillStyle = '#3a332e'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(480 + s * 26, 402, 9, 13, 0, 0, 7); g.fill(); } });
  A('mud', ['#f3b98c', '#7a4a24'], (g, w, h) => { g.fillStyle = '#5a3416'; g.beginPath(); g.ellipse(w / 2, 420, 380, 120, 0, 0, 7); g.fill(); g.fillStyle = '#6f4420'; for (let i = 0; i < 26; i++) { const r = 10 + rnd() * 34; g.beginPath(); g.arc(180 + rnd() * 600, 360 + rnd() * 110, r, 0, 7); g.fill(); } g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 9; for (const x of [360, 480, 600]) { g.beginPath(); g.moveTo(x, 300); g.bezierCurveTo(x - 50, 230, x + 50, 180, x, 100); g.stroke(); } });
  A('snake', ['#07140f', '#143d31'], (g, w, h) => { g.strokeStyle = '#3f9c6d'; g.lineWidth = 46; g.lineCap = 'round'; g.beginPath(); g.moveTo(190, 430); g.bezierCurveTo(420, 540, 420, 260, 560, 330); g.bezierCurveTo(760, 440, 760, 130, 560, 150); g.stroke(); g.strokeStyle = '#8bdcae'; g.lineWidth = 8; g.setLineDash([4, 26]); g.stroke(); g.setLineDash([]); g.fillStyle = '#3f9c6d'; g.beginPath(); g.ellipse(530, 150, 62, 36, .05, 0, 7); g.fill(); g.fillStyle = '#ffe14a'; g.beginPath(); g.arc(512, 138, 9, 0, 7); g.fill(); });
  // what the monitors show: a kanban board and an editor
  const ui = (g, w, h) => { g.fillStyle = '#eef0f3'; g.fillRect(0, 0, w, h); g.fillStyle = '#714b67'; g.fillRect(0, 0, w, 26); g.fillStyle = '#fff'; g.fillRect(0, 26, w, 32); g.fillStyle = '#cdd2d8'; for (let i = 0; i < 4; i++) g.fillRect(14 + i * 60, 10, 42, 6); g.fillStyle = '#714b67'; g.fillRect(14, 34, 52, 16); for (let c = 0; c < 4; c++) { const x = 14 + c * 124; g.fillStyle = '#39424a'; g.fillRect(x, 70, 60, 7); g.fillStyle = ['#12b5a2', '#f0b323', '#1fb0ea', '#ef6c82'][c]; g.fillRect(x, 82, 108, 4); for (let k = 0; k < 4 - c % 2; k++) { g.fillStyle = '#fff'; g.fillRect(x, 94 + k * 48, 110, 41); g.fillStyle = '#8b949c'; g.fillRect(x + 8, 102 + k * 48, 70 - k * 9, 5); g.fillStyle = '#c9ced3'; g.fillRect(x + 8, 113 + k * 48, 50, 4); g.fillStyle = '#714b67'; g.beginPath(); g.arc(x + 98, 125 + k * 48, 5, 0, 7); g.fill(); } } };
  canvasMat('uitmp', 512, 290, ui); MAT.screen.emissiveMap = MAT.uitmp.map; MAT.screen.emissive.set('#fff'); MAT.screen.emissiveIntensity = .95; delete MAT.uitmp;
  arcScreens();
  canvasMat('logo', 1024, 330, (g) => { g.clearRect(0, 0, 1024, 330); g.lineWidth = 46; const o = (x, c) => { g.strokeStyle = c; g.beginPath(); g.arc(x, 200, 82, 0, 7); g.stroke(); }; o(125, '#714b67'); o(365, '#8f8f8f'); g.strokeStyle = '#8f8f8f'; g.lineCap = 'round'; g.beginPath(); g.moveTo(447, 200); g.lineTo(447, 40); g.stroke(); o(625, '#8f8f8f'); o(875, '#8f8f8f'); }, { alpha: 1 });
}

/* ---------- plants ---------- */

const WIND = { value: 0 };
/* 30 cm of clipped box hedge, along x: many small twigs that lie almost flat on its top and sides, so that the edges stay sharp */
const HEDGE = { h: .42, w: .3 };
function hedgePiece() {
  const gs = [], { h, w } = HEDGE, add = (x, y, z, nx, ny, nz) => { const s = rr(.17, .23), g = new THREE.PlaneGeometry(s, s).toNonIndexed(), q = Math.floor(rnd() * 4), U = g.attributes.uv, N = g.attributes.normal; for (let k = 0; k < 6; k++) { U.setXY(k, (q % 2 + .004 + U.getX(k) * .992) / 2, ((q >> 1) + .004 + U.getY(k) * .992) / 2); } g.rotateZ(rnd() * 6.283); g.rotateX(rr(-.38, .38) - (ny ? Math.PI / 2 : 0)); g.rotateY((nz < 0 ? Math.PI : 0) + rr(-.38, .38)); g.translate(x, y, z); for (let k = 0; k < 6; k++) N.setXYZ(k, nx + rr(-.25, .25), ny * .9 + .3, nz); gs.push(g); };
  for (let i = 0; i < 9; i++) for (const e of [-1, 1]) add(rr(-.17, .17), .05 + (h - .08) * (i + .5) / 9, e * w / 2, 0, 0, e); for (let i = 0; i < 9; i++) add(rr(-.17, .17), h, rr(-.5, .5) * w, 0, 1, 0);
  return THREE.BGU.mergeGeometries(gs);
}
function makePlantKinds() {
  const L = n => { const m = airMat({ color: { box: '#dcbf8c', plants: '#e2d2a8', bush: '#cfc49a' }[n] || '#fff1cf', map: imgCache['leaf_' + (n === 'bush' ? 'leafB' : n)], alphaTest: .35, alphaToCoverage: true, side: 2, emissive: '#1a2408', emissiveIntensity: .5 }, n), twig = /^leaf/.test(n), one = twig || n === 'bush'; m.defines = { LEAF: 1 };
    m.onBeforeCompile = q => { airLight(q); Object.assign(q.uniforms, { wind: WIND, wNoise: RF.wNoise, tTramp: TRAMP.tex, gCam: GRASS.cam });
      // a leaf keeps the light of the crown it belongs to, on both of its sides. A card seen from its edge fades out: it would look like a smear
      q.fragmentShader = q.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);\n #if NUM_DIR_LIGHTS > 0\n normal = normalize(normal + directionalLights[0].direction * ' + (twig ? '.35' : '.6') + ');\n #endif').replace('#include <alphatest_fragment>', (one ? 'diffuseColor.a *= 1. + .3 * max(0., .5 * log2(max(dot(dFdx(vMapUv), dFdx(vMapUv)), dot(dFdy(vMapUv), dFdy(vMapUv))) * 262144.));\n' : '') + '{ vec3 cn = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))); diffuseColor.a *= smoothstep(.06, .34, abs(dot(cn, normalize(vViewPosition)))); }\n#include <alphatest_fragment>');
      if (!twig) q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nuniform float wind; uniform sampler2D wNoise; uniform vec3 gCam;' + TRAMP_GL).replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
        { mat4 M = instanceMatrix; vec3 w = (M * vec4(position, 1.)).xyz, o; float y = min(.5, position.y * .4), g = .25 + max(0., texture2D(wNoise, w.xz * .011 - vec2(wind * .021, wind * .013)).r - .33) * 2.2; // the same gusts as in the grass
          o = vec3(.83, 0., .55) * y * g * .3 + vec3(sin(wind * 2.7 + w.x * 1.9 + w.z), .3 * sin(wind * 3.9 + w.x * 3.), cos(wind * 2.3 + w.z * 2.1)) * (y + .02) * .13 * (.3 + g);
          vec3 tr = tramp(w.xz, gCam.xz); o += vec3(tr.x * .8, -tr.z * .55, tr.y * .8) * min(1., position.y * .25); transformed += transpose(mat3(M)) * o / dot(M[1].xyz, M[1].xyz); }
        #endif`); };
    if (twig) swayMat(m, SPECIES[n === 'leafA' ? 'oakA' : 'oakB'].H); return m; };
  L('leafA'); L('leafB'); L('box'); L('plants'); L('bush').vertexColors = true; { const m = new THREE.MeshStandardMaterial({ map: imgCache.leaf_hedge, color: '#93915a', roughness: 1 }); m.map.wrapS = m.map.wrapT = THREE.RepeatWrapping; m.map.repeat.set(4, 2.5); m.name = 'hedge'; m.userData = { space: 'x', metres: 2 }; MAT.hedge = m; }
  const K = (n, parts, coll) => KIND[n] = { parts: parts.map(([m, g]) => ({ mat: MAT[m], geo: g })), coll };
  const trunk = (r, h, br) => { const gs = [cy(r * .6, r, h, 9).translate(0, h / 2, 0)]; for (let i = 0; i < br; i++) { const a = i * 2.4, g = cy(r * .15, r * .38, h * .75, 6); g.translate(0, h * .37, 0); g.rotateZ(.55 + rnd() * .3); g.rotateY(a); g.translate(0, h * rr(.6, .92), 0); gs.push(g); } return THREE.BGU.mergeGeometries(gs.map(g => g.toNonIndexed())); };
  const k0 = seed, [wA, lA] = growTree(SPECIES.oakA), [wB, lB] = growTree(SPECIES.oakB); mat('bole', 'x', { color: '#e6dccb' }, 'bark', 1); for (const n of ['leafA', 'leafB']) { MAT[n].vertexColors = true; MAT[n].defines.TWIG = 1; }
  K('ball', [['bark', trunk(.09, 1.25, 0)], ['hedge', new THREE.IcosahedronGeometry(.7, 3).translate(0, 1.95, 0)], ['bush', growBush(420, .98, .98, .4, 5, 1).translate(0, 1.95, 0)]], [.18, .18, 3]);
  K('oakA', [['bole', wA], ['leafA', lA]], [.5, .5, 4]); K('oakB', [['bole', wB], ['leafB', lB]], [.3, .3, 4]);
  K('shrub', [['hedge', new THREE.IcosahedronGeometry(.42, 2)], ['bush', growBush(210, .85, .72, .52, 17)]]); K('lav', [['box', hedgePiece()]]);
  { // bed plants: a picture of a real plant on a few sheets. Pictures 2 and 3 are flowering celandine, 0 is periwinkle, 1 is grass
    const pic = (q, w, tilt, yaw, x, y, z) => { const g = new THREE.PlaneGeometry(w, w).toNonIndexed(), U = g.attributes.uv, N = g.attributes.normal; for (let i = 0; i < 6; i++) { U.setXY(i, (q % 2 + .006 + U.getX(i) * .988) / 2, ((q >> 1) + .006 + U.getY(i) * .988) / 2); N.setXYZ(i, 0, 1, .25); } return g.rotateX(-tilt).rotateY(yaw).translate(x, y, z); }, all = L => THREE.BGU.mergeGeometries(L);
    K('cover', [['plants', all([0, 1, 2, 3, 4, 5].map(i => pic(2 + i % 2, rr(.5, .62), rr(.75, 1.25), i * 1.05 + rr(-.3, .3), rr(-.16, .16), rr(.1, .17), rr(-.16, .16))))]]);
    K('bloom', [['plants', all([0, 1, 2, 3].map(i => pic(0, rr(.5, .6), .12, i * .8 + rr(-.2, .2), rr(-.08, .08), .27, rr(-.08, .08))))]]);
    K('clump', [['plants', all([0, 1, 2].map(i => pic(1, rr(.36, .44), .08, i * 1.05 + rr(-.2, .2), rr(-.03, .03), .19, rr(-.03, .03))))]]);
  }
  seed = k0; for (let i = 0; i < 16082; i++) rnd(); // the layout of the farm depends on how many random numbers the first trees took
  for (let i = 0; i < 26 * 5; i++) rnd(); // the old grass took these random numbers
}
const shrub = (x, y, z, s) => put('shrub', x, y, z, rnd() * 6, s);

/* ---------- courtyard garden ---------- */
let water, waterN;
/* the courtyard rises to the south-west (LiDAR), and runs out level at the walls, the pool and the steps */
let COURTG; const CN = 121;
function courtH(x, z) {
  if (!COURTG) { COURTG = new Float32Array(CN * CN); const X = [400, 480, 560, 680, 800], Y = [285, 400, 560, 670], V = [[.41, .1, 0, 0, 0], [.54, .21, 0, 0, 0], [.74, .63, .26, .19, .16], [.87, .85, .83, .74, .43]], C = PM(COURT), pr = PM([[565, 298], [672, 298], [672, 474], [565, 474]]);
    const idx = (a, v) => { let i = 0; while (i < a.length - 2 && v > a[i + 1]) i++; return [i, Math.max(0, Math.min(1, (v - a[i]) / (a[i + 1] - a[i])))]; }, seg = (p, x, z) => { let d = 1e9; p.forEach((a, i) => { const b = p[(i + 1) % p.length], ux = b[0] - a[0], uz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * ux + (z - a[1]) * uz) / (ux * ux + uz * uz))); d = Math.min(d, Math.hypot(x - a[0] - ux * t, z - a[1] - uz * t)); }); return d; };
    for (let j = 0; j < CN; j++) for (let i = 0; i < CN; i++) { const x = -30 + i * .5, z = -30 + j * .5; if (!inPoly(C, x, z)) continue; const [a, s] = idx(X, x / S + OX), [b, t] = idx(Y, z / S + OY), v = (V[b][a] * (1 - s) + V[b][a + 1] * s) * (1 - t) + (V[b + 1][a] * (1 - s) + V[b + 1][a + 1] * s) * t; COURTG[j * CN + i] = v * ss(.8, 6.5, seg(C, x, z)) * (inPoly(pr, x, z) ? 0 : ss(0, 4, seg(pr, x, z))); } }
  const u = (x + 30) * 2, v = (z + 30) * 2, i = Math.floor(u), j = Math.floor(v); if (i < 0 || j < 0 || i >= CN - 1 || j >= CN - 1) return 0; const s = u - i, t = v - j, k = j * CN + i; return (COURTG[k] * (1 - s) + COURTG[k + 1] * s) * (1 - t) + (COURTG[k + CN] * (1 - s) + COURTG[k + CN + 1] * s) * t;
}
function buildGarden() { // lay the garden out flat, then drape everything over the slope
  const s0 = new Map([...buckets].map(([k, b]) => [k, [b.p.length / 3, b.i.length]])), i0 = new Map([...INST].map(([k, v]) => [k, v.a.length])), c0 = COL.length, l0 = LAMPS.length, f0 = SURF.length; layGarden();
  for (const [k, b] of buckets) { const [v0, t0] = s0.get(k) || [0, 0]; if (b.i.length === t0) continue; let T = b.i.splice(t0); const mid = new Map(), M = (a, c) => { const q = a < c ? a + '_' + c : c + '_' + a; let m = mid.get(q); if (m === undefined) { m = b.p.length / 3; for (const [A, n] of [[b.p, 3], [b.n, 3], [b.u, 2]]) for (let e = 0; e < n; e++) A.push((A[a * n + e] + A[c * n + e]) / 2); mid.set(q, m); } return m; }, far = (a, c) => Math.hypot(b.p[a * 3] - b.p[c * 3], b.p[a * 3 + 2] - b.p[c * 3 + 2]) > .8;
    for (let go = true, it = 0; go && it < 8; it++) { go = false; const O = []; for (let i = 0; i < T.length; i += 3) { let [a, c, d] = [T[i], T[i + 1], T[i + 2]], e = [far(a, c), far(c, d), far(d, a)], n = e[0] + e[1] + e[2]; if (!n) { O.push(a, c, d); continue; } go = true; while (n < 3 && !(e[0] && (n === 1 || e[1]))) { [a, c, d] = [c, d, a]; e = [e[1], e[2], e[0]]; } const m = M(a, c); if (n === 1) O.push(a, m, d, m, c, d); else { const q = M(c, d); if (n === 2) O.push(m, c, q, a, m, q, a, q, d); else { const r = M(d, a); O.push(a, m, r, m, c, q, r, q, d, m, q, r); } } } T = O; }
    for (const t of T) b.i.push(t); for (let i = v0; i < b.p.length / 3; i++) b.p[i * 3 + 1] += courtH(b.p[i * 3], b.p[i * 3 + 2]); }
  for (const [k, v] of INST) for (let i = i0.get(k) || 0; i < v.a.length; i++) v.a[i][1] += courtH(v.a[i][0], v.a[i][2]); for (const c of COL.slice(c0)) { const h = courtH(c.cx, c.cz); c.y0 += h; c.y1 += h; } for (const l of LAMPS.slice(l0)) l[1] += courtH(l[0], l[2]); SURF[f0].f = courtH;
}
function layGarden() {
  const court = PM(COURT), pool = PM(POOL); flat('cobble', court, 0, [pool]); surface(court, 0, [pool]);
  const step = (m, p, y, h = []) => flat(m, PM(p), y, h.map(PM));
  // stone band round the pool, water, basin with walk-out steps at the round end
  const c0 = [619.5, 375], grow = k => POOL.map(([x, y]) => { const dx = x - c0[0], dy = y - c0[1]; return [c0[0] + dx * (1 + k / 30), c0[1] + dy * (1 + k / 62)]; });
  step('xstone', [[572, 305], [662, 304], [664, 466], [576, 467]], .015, [POOL]); const lip = grow(5); flat('blue', PM(lip), .05, [pool]); skirt('blue', PM(lip), 0, .05);
  flat('pooltile', pool, -1.4); skirt('pooltile', pool, -1.4, .05, true);
  const zA = P(0, 424)[1], zB = P(0, 454)[1]; surface(pool, (x, z) => z < zA ? -1.4 : -1.4 + 1.42 * Math.min(1, (z - zA) / (zB - zA))); { const n = 7; for (let i = 0; i < n; i++) { const y0 = 424 + 30 * i / n, w = i < 1 ? 28 : 24 * Math.sqrt(Math.max(.05, 1 - ((y0 - 430) / 25) ** 2)); const a = P(621.5 - w, y0), b = P(621.5 + w, y0 + 30 / n + (n - i) * .0), h = 1.4 * (i + 1) / n - .1; box('pooltile', b[0] - a[0], h, b[1] - a[1], (a[0] + b[0]) / 2, -1.4 + h / 2, (a[1] + b[1]) / 2); } }
  const S1 = 256, d = new Uint8Array(S1 * S1 * 4), hgt = (x, y) => { let v = 0; const t = Math.PI * 2 / S1; for (const [a, b, p, k] of [[3, 2, 0, 1], [-2, 4, 1, .8], [5, -3, 2, .5], [7, 6, 4, .35], [-9, 5, 3, .25], [11, -8, 5, .16], [4, 13, 1, .14]]) v += k * Math.sin((a * x + b * y) * t + p + .8 * Math.sin((b * x - a * y) * t)); return v; };
  for (let y = 0; y < S1; y++) for (let x = 0; x < S1; x++) { const k = (y * S1 + x) * 4, dx = hgt(x + 1, y) - hgt(x - 1, y), dy = hgt(x, y + 1) - hgt(x, y - 1); d[k] = 128 - dx * 170; d[k + 1] = 128 - dy * 170; d[k + 2] = 235; d[k + 3] = 255; }
  waterN = new THREE.DataTexture(d, S1, S1); waterN.wrapS = waterN.wrapT = THREE.RepeatWrapping; waterN.magFilter = THREE.LinearFilter; waterN.minFilter = THREE.LinearMipmapLinearFilter; waterN.generateMipmaps = true; waterN.needsUpdate = true; waterN.repeat.set(.45, .45);
  const wm = mat('water', 'x', { color: '#3d9fb4', roughness: .04, metalness: .1, transparent: true, opacity: .34, normalMap: waterN }); waterShade(wm); wm.normalScale.set(.35, .35); const g = new THREE.ShapeGeometry(shapeOf(pool)); g.rotateX(-Math.PI / 2); water = new THREE.Mesh(g, wm); water.position.y = -.12; water.renderOrder = 4; scene.add(water);
  for (let i = 0; i < 4; i++) { const [x, z] = P(677, 322 + i * 34); put('sunbed', x, 0, z, -Math.PI / 2 + rr(-.08, .08)); } { const [x, z] = P(680, 338); put('parasol', x, 0, z, 0, .95); const [a, b] = P(680, 408); put('parasol', a, 0, b, 0, .95); }
  // planting beds, gravel paths and box edging (four quarters round the central cross)
  const beds = [[[421, 311], [523, 311], [528, 440], [499, 440], [474, 466], [424, 466]], [[426, 492], [478, 492], [505, 517], [531, 517], [534, 655], [431, 656]], [[563, 517], [588, 517], [608, 492], [659, 491], [662, 652], [566, 654]]];
  const edge = (a, b, { h, w } = HEDGE) => { const p = P(...a), q = P(...b), L = Math.hypot(q[0] - p[0], q[1] - p[1]), yw = -Math.atan2(q[1] - p[1], q[0] - p[0]), x = (p[0] + q[0]) / 2, z = (p[1] + q[1]) / 2; box('hedge', L, h - .03, w - .05, x, h / 2, z, yw); collider(x, z, -yw, L / 2, w / 2, 0, h + .25); const n = Math.round(L / .3); for (let i = 0; i <= n; i++) { rnd(); put('lav', p[0] + (q[0] - p[0]) * i / n, 0, p[1] + (q[1] - p[1]) * i / n, yw + (i % 2) * Math.PI); } };
  for (const b of beds) { const m = PM(b); GRASSBEDS.push(m); flat('lawn', m, .035); skirt('blue', m, 0, .06); const c = b.reduce((s, p) => [s[0] + p[0] / b.length, s[1] + p[1] / b.length], [0, 0]); for (let i = 0; i < 1500; i++) { const xs = b.map(p => p[0]), ys = b.map(p => p[1]), q = [rr(Math.min(...xs), Math.max(...xs)), rr(Math.min(...ys), Math.max(...ys))]; if (inPoly(b, ...q)) { const [x, z] = P(...q); tuft(x, .03, z, rnd() * 6, rr(.5, .9)); } } }
  // inner parterre hedges, as sketched on the plan
  for (const [a, b] of [[[458, 345], [458, 440]], [[458, 345], [483, 345]], [[466, 440], [512, 392]], [[512, 392], [512, 330]], [[466, 510], [500, 545]], [[500, 545], [500, 618]], [[458, 520], [458, 618]], [[500, 618], [458, 618]], [[628, 510], [588, 545]], [[588, 545], [588, 612]], [[628, 510], [628, 612]], [[588, 612], [628, 612]]]) edge(a, b);
  // the cross: raised stone channels and the round brick centre
  const arm = (x0, y0, x1, y1) => { const p = PM([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]); flat('gravel', p, .03); const e = (a, b) => { const c = P(...a), f = P(...b), L = Math.hypot(f[0] - c[0], f[1] - c[1]); box('blue', L + .12, .1, .12, (c[0] + f[0]) / 2, .05, (c[1] + f[1]) / 2, -Math.atan2(f[1] - c[1], f[0] - c[0])); }; e([x0, y0], [x1, y0]); e([x1, y0], [x1, y1]); e([x1, y1], [x0, y1]); e([x0, y1], [x0, y0]); };
  arm(527, 314, 551, 448); arm(537, 508, 562, 650); arm(428, 467, 513, 490); arm(573, 465, 655, 488);
  const C = P(543, 478), ring = (r, n = 48) => Array.from({ length: n }, (_, i) => [C[0] + r * Math.cos(i / n * 6.2832), C[1] + r * Math.sin(i / n * 6.2832)]); flat('xbrick', ring(2.45), .045); flat('blue', ring(2.6), .06, [ring(2.42)]); skirt('blue', ring(2.6), 0, .06);
  cyl('blue', .5, .62, .5, C[0], .3, C[1], 28); cyl('xstone', .62, .62, .07, C[0], .58, C[1], 28); collider(C[0], C[1], 0, .5, .5, 0, .62);
  for (const [x, y, r] of TREES) { const [a, b] = P(x, y); put('oakB', a, 0, b, rnd() * 6, r / 13 * .5); }
  plantBeds();
  for (const [x, y] of [[400, 320], [400, 420], [400, 540], [400, 640], [690, 600], [780, 640]]) { const [a, b] = P(x, y); put('bollard', a, 0, b); LAMPS.push([a, .9, b, 1]); }
  for (const [x, y, a] of [[690, 590, Math.PI / 2], [560, 676, .03]]) { const [p, q] = P(x, y); put('picnic', p, 0, q, a); }
  for (const x of [380, 412]) { const [a, b] = P(x === 380 ? 376 : 417, 270); put('planter', a, 0, b + .3, 0, .8); shrub(a, .4, b + .3, .54); }
  yard();
}

/* ---------- landscape ---------- */
const AE = (ax, ay) => { const dx = ax - 700, dy = ay - 703; return [543 + 1.463 * (.899 * dx - .438 * dy), 478 + 1.463 * (.438 * dx + .899 * dy)]; }; // aerial photo pixel -> plan pixel
const TER = { ext: 130 };
function buildTerrain() {
  // paint a mask: red = pavers, green = asphalt, blue = concrete road, black = grass
  const N = 2048, E = TER.ext, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, N, N);
  const M = (a) => { const [x, z] = P(...AE(...a)); return [(x + E) / (2 * E) * N, (z + E) / (2 * E) * N]; }, poly = (f, p) => { g.fillStyle = f; g.beginPath(); p.forEach((a, i) => g[i ? 'lineTo' : 'moveTo'](...M(a))); g.closePath(); g.fill(); };
  const R1 = '#f00', G1 = '#0f0', K = '#000';
  poly(R1, [[205, 412], [285, 398], [300, 455], [440, 400], [430, 375], [480, 370], [760, 340], [800, 440], [770, 480], [540, 560], [500, 520], [440, 610], [430, 660], [500, 940], [510, 1000], [430, 985], [0, 1205], [-120, 1260], [-120, 640], [0, 600], [240, 560]]);
  poly(R1, [[850, 335], [890, 332], [945, 520], [905, 530]]); poly(R1, [[770, 175], [915, 140], [970, 275], [800, 305]]);
  poly(K, [[360, 520], [425, 480], [440, 560], [440, 610], [395, 615]]); poly(K, [[270, 405], [420, 390], [470, 500], [430, 480], [410, 420], [295, 455]]); poly(K, [[480, 382], [650, 352], [560, 395], [490, 425]]);
  for (const p of [[[300, 455], [410, 420], [418, 455], [306, 498]], [[215, 625], [285, 600], [420, 875], [340, 905]], [[120, 610], [152, 600], [262, 820], [215, 832]], [[20, 725], [48, 718], [300, 940], [150, 1040], [-120, 900], [-120, 820], [130, 930], [170, 905]], [[200, 1060], [440, 940], [452, 965], [0, 1200], [0, 1160]]]) poly(G1, p);
  poly(K, [[152, 600], [185, 588], [275, 845], [235, 868], [50, 745], [0, 725], [0, 700], [130, 800], [225, 830]]); poly(K, [[-120, 640], [0, 600], [105, 588], [112, 610], [0, 720], [-120, 800]]);
  g.fillStyle = R1; g.beginPath(); [[262, 184], [700, 184], [700, 100], [470, 60], [262, 80]].forEach((a, i) => { const [x, z] = P(...a); g[i ? 'lineTo' : 'moveTo']((x + E) / (2 * E) * N, (z + E) / (2 * E) * N); }); g.fill();
  const mask = new THREE.CanvasTexture(c); mask.flipY = false; mask.anisotropy = 8;
  // height grid, fine near the building
  const line = []; for (let v = -E * 5; v < -E; v += 40) line.push(v); for (let v = -E; v < -48; v += 2.5) line.push(v); for (let v = -48; v < 48; v += .8) line.push(v); for (let v = 48; v < E; v += 2.5) line.push(v); for (let v = E; v <= E * 5; v += 40) line.push(v);
  const n = line.length, p = [], u = [], ix = [], inside = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = line[i], z = line[j]; const inn = inPoly(OUTM, x, z); inside.push(inn); p.push(x, groundH(x, z) - (inn ? .06 : 0), z); u.push(x, z); }
  const deep = (i, j) => inside[j * n + i]; for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { if (deep(i, j) && deep(i + 1, j) && deep(i, j + 1) && deep(i + 1, j + 1)) continue; const a = j * n + i; ix.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); G.setIndex(ix); G.computeVertexNormals();
  const m = groundMaterial(mask, E);
  const t = new THREE.Mesh(G, m); t.receiveShadow = true; scene.add(t);
  // far tree belts closing the horizon
  { const c2 = document.createElement('canvas'); c2.width = 4096; c2.height = 256; const q = c2.getContext('2d'); const W = Math.PI * 2 / 4096; for (let L = 0; L < 3; L++) for (let i = 0; i < 2200; i++) { const x = rnd() * 4096, r = rr(9, 30), top = 128 - 34 * Math.sin(x * W * 2 + L * 2) - 20 * Math.sin(x * W * 7 + L) - 12 * Math.sin(x * W * 19 + L * 3), y = 256 - rnd() * (256 - top) * (1 - L * .22); q.fillStyle = `hsl(${rr(88, 118)},${rr(16, 26)}%,${rr(20, 27) + (2 - L) * 4}%)`; for (const dx of [-4096, 0, 4096]) { q.beginPath(); q.ellipse(x + dx, y, r * .5, r, 0, 0, 7); q.fill(); } } /* one picture is 800 m wide and 24 m high: crowns are drawn narrow, so that they are round in the world */ const tx = new THREE.CanvasTexture(c2); tx.colorSpace = THREE.SRGBColorSpace; tx.wrapS = THREE.RepeatWrapping; tx.repeat.x = 5; tx.anisotropy = 8; for (const [r, h, o] of [[640, 24, 0], [685, 38, .37]]) { const tt = tx.clone(); tt.offset.x = o; const m = new THREE.MeshStandardMaterial({ map: tt, alphaTest: .5, side: 2, roughness: 1 }); m.name = 'belt' + r; m.userData = { space: 'x', metres: 1 }; MAT[m.name] = m; const e = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 80, 1, true), m); e.position.y = h / 2 - 1.5; e.geometry.attributes.normal.array.forEach((_, i, a) => { a[i] = i % 3 === 1 ? 1 : 0; }); scene.add(e); } }
  const isPaved = (x, z) => { const i = Math.round((x + E) / (2 * E) * N), j = Math.round((z + E) / (2 * E) * N); return i >= 0 && j >= 0 && i < N && j < N && MD[(j * N + i) * 4] + MD[(j * N + i) * 4 + 1] + MD[(j * N + i) * 4 + 2] > 60 || inLLN(x) && llnPaved(x, z); }; const MD = g.getImageData(0, 0, N, N).data; G.paved = isPaved;
  // cars where the aerial photo shows them
  const CC = ['#f4f5f5', '#f4f5f5', '#eceeee', '#e9ebec', '#cfd4d7', '#8b9298', '#2b2f33', '#20304a', '#f2f3f3', '#a3222b', '#5b6670', '#f7f7f7'], Q = [];
  const row = (a, b, n, yaw, skip = []) => { for (let i = 0; i < n; i++) if (!skip.includes(i)) Q.push([a[0] + (b[0] - a[0]) * i / (n - 1), a[1] + (b[1] - a[1]) * i / (n - 1), yaw]); };
  row([540, 517], [729, 440], 9, 1.23, [7]); row([505, 433], [590, 400], 4, 1.23, [1]); row([338, 540], [362, 578], 3, .28); row([312, 698], [356, 886], 9, .3, [4]); row([358, 722], [396, 866], 7, .3, [2]); row([257, 1052], [440, 945], 9, 1.05, [6]);
  row([210, 768], [232, 810], 3, .5); row([32, 836], [146, 896], 6, -1.12); row([196, 916], [220, 928], 2, -1.12); row([95, 545], [150, 520], 3, 1.23); Q.push([395, 440, 1.2], [383, 627, .3], [276, 950, .45], [55, 965, -1.1], [122, 995, -1.1]);
  for (const [n, [ax, ay, yaw]] of Q.entries()) { const [x, z] = P(...AE(ax, ay)); const yw = -(yaw + .454) + (rnd() < .5 ? Math.PI : 0) + rr(-.02, .02), cc = CC[rnd() * CC.length | 0]; white = /^#[ef]/.test(cc); put((white ? 'carOdoo_' : 'car_') + carShapeOf(n), x, groundH(x, z), z, yw, 1, white ? cc : ['#8f959a', '#1d3a63', '#a3222b', '#24282b', '#2f5547', '#7f868b', '#b9612a', '#4a6f8f', '#8d8064'][n * 4 % 9]); }
  for (const [a, b] of [[316, 536], [324, 556], [332, 577], [285, 470]]) { const [x, z] = P(...AE(a, b)); put('charger', x, groundH(x, z), z, 1.2); }
  // trees: hedge line north, woods north-east, stream line east, parking trees
  const tr = (ax, ay, s = 1, k) => { const [x, z] = P(...AE(ax, ay)); if (inPoly(OUTM, x, z) || nearRoad(x, z, 2.2)) return; put(k || (rnd() < .55 ? 'oakA' : 'oakB'), x, groundH(x, z) - .1, z, rnd() * 6, s * rr(.85, 1.2)); };
  tr(225, 583, .95, 'oakA'); tr(92, 655, .85, 'oakA'); tr(-20, 690, .9); tr(110, 925, .8, 'oakA'); tr(395, 505, .7); tr(280, 420, .6); tr(1015, 620, .55); for (let i = 0; i < 9; i++) tr(690 + rr(-14, 14), 20 + i * 32, .75);
  for (let i = 0; i < 95; i++) { const x = rr(960, 1750), y = rr(-420, 240); if (y < 190 - (x - 960) * .28) tr(x, y, 1.15); } for (let i = 0; i < 44; i++) tr(1250 + rr(-45, 60) + (i > 30 ? 60 : 0), 480 + i * 27, .85); for (let i = 0; i < 24; i++) tr(1000 + i * 16 + rr(-10, 10), 1400 + rr(-60, 120) - i * 3, .9);
  for (let i = 0; i < 150; i++) { const a = rnd() * 6.283, r = rr(210, 330), x = Math.cos(a) * r, z = Math.sin(a) * r; if (z < -60 && x < 10 || nearRoad(x, z, 4)) continue; put(rnd() < .5 ? 'oakA' : 'oakB', x, groundH(x, z) - .2, z, rnd() * 6, rr(1, 1.7)); }
  for (const [x, y] of [[420, 480], [440, 540], [470, 505], [385, 600], [500, 400], [560, 372]]) { const [a, b] = P(...AE(x, y)); shrub(a, groundH(a, b) + .3, b, 1.1); }
  let k = 0; for (let i = 0; i < 26000 && k < 9000; i++) { const x = rr(-62, 62), z = rr(-55, 55); if (inPoly(OUTM, x, z) || isPaved(x, z) || isPaved(x + .3, z) || isPaved(x, z + .3) || nearRoad(x, z, .3)) continue; const s = rr(.7, 1.5); tuft(x, groundH(x, z) - .02, z, rnd() * 6, s); k++; }
  buildRoads(); buildFarms(); buildLLN(); raceLine(); buildWindows(); buildGrass(isPaved);
}
