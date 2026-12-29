/* Better furniture and small things on top of it. The room layouts keep their own names ("arm", "plant"); this file picks one of several models for each place, always the same one, and puts things on desks, tables and shelves. */
const DECO = /^(desklamp|pens|pad|binder|binderopen|bowl|apple|croissant|carton|pillows|vase|globe|walllamp|manhole)$/;
const hash2 = (x, z, k = 0) => { const v = Math.sin(x * 12.9898 + z * 78.233 + k * 37.719) * 43758.5453; return v - Math.floor(v); };
/* which model stands here */
const SWAP = {
  plant: (h, s) => h < .3 ? 'plant' : h < .46 ? 'pothos' : h < .72 ? 'pachiraP' : h < .84 ? 'anthurP' : h < .93 ? 'calathP' : 'fernP',
  arm: h => h < .3 ? 'arm' : h < .62 ? 'armb' : 'loungec', ctable: h => h < .6 ? 'ctableb' : 'ctable', book: h => h < .55 ? 'drawers' : 'book', pendant: h => 'globe', lantern: () => 'walllamp', picnic: () => 'picnicb', planter: () => 'planterb',
};
const SIZE = { pothos: .95, pachiraP: .85, anthurP: 1, calathP: 1, fernP: 1, picnicb: .8, planterb: 1.19 }, TURN = { picnicb: Math.PI / 2 };
function decorKinds() {
  // a smooth pot for the plants that come without one
  const pot = (r, h) => new THREE.LatheGeometry([[.001, 0], [r * .72, 0], [r * .8, .012], [r, h - .02], [r, h], [r - .018, h], [r - .03, h - .05], [.001, h - .05]].map(q => new THREE.Vector2(...q)), 28);
  const inPot = (n, m, r, h, s, k) => { const g = pot(r, h); KIND[n] = { parts: [{ mat: MAT[m], geo: g }, { mat: MAT.soil, geo: new THREE.CircleGeometry(r - .03, 20).rotateX(-Math.PI / 2).translate(0, h - .045, 0) }, ...KIND[k].parts.map(p => ({ mat: p.mat, geo: p.geo.clone().scale(s, s, s).translate(0, h - .06, 0) }))], coll: [r, r, h] }; };
  inPot('pachiraP', 'white', .2, .36, 1, 'pachira'); inPot('anthurP', 'dark', .17, .4, 1.15, 'anthur'); inPot('calathP', 'white', .16, .34, 1.5, 'calath'); inPot('fernP', 'dark', .17, .46, 1, 'fern');
  // hung by the bottom of the lamp, like the lamps they replace
  for (const p of KIND.globe.parts) p.geo.translate(0, .95, 0);
  // the glass of the lamps glows
  const milk = MAT.warm.clone(); milk.name = 'lampmilk'; milk.userData = { ...MAT.warm.userData }; milk.color.set('#fff6e8'); milk.emissive.set('#ffdfb4'); milk.emissiveIntensity = Math.min(.85, milk.emissiveIntensity); MAT.lampmilk = milk;
  for (const k of ['globe', 'walllamp', 'desklamp']) for (const p of KIND[k].parts) if (/_(glass|light)$/.test(p.mat.name)) p.mat = k === 'globe' ? milk : MAT.warm;
  // the racks in the store rooms get real boxes in place of the plain ones
  KIND.shelf.parts = KIND.shelf.parts.filter(p => p.mat === MAT.steel);
}
/* what lies on it: [model, x, height, z, turn, size, how often] */
const ON = {
  deskA: [['desklamp', -.7, .84, -.24, .7, .62, .3], ['pens', .72, .75, -.2, .4, 1, .55], ['pad', .52, .75, .02, .15, .75, .4], ['binder', -.62, .765, .14, .3, 1, .3]],
  deskB: [['desklamp', .7, .84, -.24, -.7, .62, .3], ['pens', .6, .75, -.22, -.4, 1, .5], ['binderopen', .52, .75, .2, -.12, .9, .35], ['pothosS', -.72, .75, -.3, 0, 1, .25]],
  deskC: [['desklamp', -.72, .84, -.22, .7, .62, .3], ['pad', -.42, .75, -.12, .3, .75, .4], ['pens', .72, .75, .1, 1.4, 1, .5]],
  meet: [['pad', .5, .752, .2, .2, .9, .7], ['pens', -.45, .752, -.22, 2, 1, .7], ['binderopen', -.6, .752, .22, .1, 1, .6]],
  meetL: [['pad', .3, .755, .3, .2, .9, .8], ['pens', -.2, .755, -.2, 2, 1, .8], ['binderopen', -1.4, .755, .35, .1, 1, .7], ['binder', 1.3, .755, -.35, 2.9, 1, .7], ['bowlF', 0, .755, 0, 0, 1, .7]],
  ltable: [['pothosS', 0, .757, 0, 0, .8, 1], ['croissant', -.45, .76, .18, .6, 1, .5], ['croissant', -.38, .76, .1, 2.4, 1, .5]],
  counter: [['bowlF', .22, .92, .02, 0, 1, .35]],
  recep: [['pens', -.5, .755, 0, .4, 1, 1], ['binderopen', -.9, .755, -.05, .1, 1, 1], ['vase', -1.1, 1.09, .26, 0, .8, 1]],
  ctable: [['binder', .02, .4, .2, .5, 1, .7], ['vase', 0, .4, -.25, 0, .6, .6]], ctableb: [['binder', .02, .39, .25, .5, 1, .7], ['vase', 0, .39, -.2, 0, .6, .7]],
  drawers: [['binder', -.3, 1.13, 0, .4, 1, 1], ['vase', .3, 1.13, 0, 0, .75, .8], ['bowl', .1, 1.5, 0, 0, 1, .8], ['binder', -.3, 1.5, .02, 1.4, 1, .8], ['fernS', -.15, 1.86, 0, 0, 1, .8]],
  shelf: [['carton', -.4, .08, 0, 1.6, 1, 1], ['carton', .32, .08, 0, 1.5, .9, .8], ['carton', .3, .58, 0, 0, .95, .9], ['crate', -.28, .58, 0, 0, .85, .6], ['carton', -.38, 1.08, 0, 1.5, 1, .9], ['carton', .12, 1.08, 0, .1, .8, .8], ['carton', .42, 1.58, 0, 1.6, .9, .7], ['carton', -.3, 1.58, 0, 1.55, 1, .6], ['crate', 0, 2.08, 0, .06, .9, .5]],
  sofa: [['pillows', .42, .4, -.02, -.25, .62, .55]],
};
function decorate(name, x, y, z, ry, s) {
  const C = Math.cos(ry), N = Math.sin(ry); (ON[name] || []).forEach(([k, dx, dy, dz, t, q, often], i) => { if (hash2(x, z, i + 1) > often) return;
    const X = x + (dx * C + dz * N) * s, Z = z + (dz * C - dx * N) * s, a = ry + t + (hash2(x, z, i + 20) - .5) * .5;
    if (k === 'bowlF') { put('bowl', X, y + dy * s, Z, a); [[.05, .035, .02], [-.045, .035, .03], [0, .035, -.05], [.01, .09, .01]].forEach(([u, v, w], j) => put('apple', X + u, y + dy * s + v, Z + w, a + j * 2, 1)); }
    else if (k === 'fernS' || k === 'pothosS') put(k === 'fernS' ? 'calathP' : 'plantS', X, y + dy * s, Z, a, k === 'fernS' ? .55 : 1);
    else put(k, X, y + dy * s, Z, a, q * s); });
}
/* old things in the yard */
function yard() {
  const at = (k, px, py, ry, s) => { const [x, z] = P(px, py); put(k, x, 0, z, ry, s); };
  for (const [px, py, a] of [[685, 535, .4], [610, 676, 1.9], [480, 682, 1.4]]) at('gardenset', px, py, a, 1);
  at('barrel', 694, 440, 0, 1); at('barrel', 694, 450, 1, 1); at('crate', 695, 462, 1.6, 1);
  for (const [px, py] of [[545, 285], [690, 520], [400, 480]]) at('manhole', px, py, px, 1);
}
