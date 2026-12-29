/* Small things that give the place its mood: dust in the evening sun, fireflies at night, flocks of birds, lightning, and eyes that get used to the dark. */
const MOOD = { kind: { value: 0 }, at: { value: new THREE.Vector3() }, sunC: { value: new THREE.Color() }, sunD: { value: new THREE.Vector3(0, 1, 0) }, flash: 0, wait: 6, eye: 1 };
function moodInit() {
  let s = 7; const R = () => (s = s * 16807 % 2147483647) / 2147483647, n = TOUCH ? 160 : 420, a = new Float32Array(n * 3).map(R), b = new Float32Array(n).map(R), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('seed', new THREE.BufferAttribute(b, 1));
  const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: WIND, ...MOOD } }; for (const k of ['flash', 'wait', 'eye']) delete add.uniforms[k];
  MOOD.dust = new THREE.Points(g, new THREE.ShaderMaterial({ ...add, uniforms: { ...add.uniforms, px: { value: 1 } }, vertexShader: `attribute float seed; uniform float t, kind, px; uniform vec3 at, sunD; varying float a; void main() {
      vec3 box = kind > 1.5 ? vec3(44., 2.6, 44.) : vec3(22., 7., 22.), q = position * box; float f = seed * 40.; // the cloud of points moves with you and wraps round
      q += kind > 1.5 ? vec3(sin(t * .5 + f), .5 * sin(t * .8 + f * 2.), cos(t * .4 + f * 1.7)) * 1.6 : vec3(t * .35 + sin(t * .3 + f), sin(t * .22 + f) * .6 - t * .04, t * .16 + cos(t * .27 + f));
      vec3 c = vec3(at.x, kind > 1.5 ? floor(at.y) + .35 : at.y + 1., at.z); vec3 p = mod(q - c + box * .5, box) - box * .5 + c; if (kind > 1.5) p.y = at.y - 1.5 + mod(q.y, box.y);
      vec4 v = viewMatrix * vec4(p, 1.); float d = -v.z; gl_Position = projectionMatrix * v; vec3 e = normalize(p - cameraPosition);
      a = kind > 1.5 ? pow(max(0., sin(t * (.9 + seed) + f * 6.)), 3.) * 2.6 : (.10 + 1.5 * pow(max(0., dot(e, sunD)), 5.)) * (.4 + .6 * sin(t * 1.3 + f * 5.)); a *= smoothstep(box.x * .5, box.x * .3, d) * smoothstep(.4, 1.6, d); gl_PointSize = clamp(px * (kind > 1.5 ? .075 : .018) * (.6 + seed) / d, 1.5, 26.); }`,
    fragmentShader: 'uniform float kind; uniform vec3 sunC; varying float a; void main() { vec2 q = gl_PointCoord - .5; float r = max(0., 1. - length(q) * 2.); r *= r; gl_FragColor = vec4((kind > 1.5 ? vec3(1.5, 2.1, .35) : sunC) * a * r, 1.); }' }));
  MOOD.dust.frustumCulled = false; MOOD.dust.renderOrder = 7; MOOD.dust.userData.noAO = 1; scene.add(MOOD.dust);
  // three flocks; every bird is two wings that beat
  const p = [], w = [], o = [], N = TOUCH ? 24 : 48; for (let i = 0; i < N; i++) { const k = i % 3, m = Math.floor(i / 3), side = m % 2 ? 1 : -1, r = Math.ceil(m / 2), ox = -r * 2.6 + R() * .9, oz = side * r * 2 + R() * .9, oy = R() * 1.6; for (const v of [[.35, 0, 0], [-.3, 0, 0], [0, 0, 1], [-.3, 0, 0], [.35, 0, 0], [0, 0, -1]]) { p.push(...v); w.push(Math.abs(v[2]), k, R() * .01 + i * .37); o.push(ox, oy, oz); } }
  const B = new THREE.BufferGeometry(); B.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); B.setAttribute('w', new THREE.Float32BufferAttribute(w, 3)); B.setAttribute('o', new THREE.Float32BufferAttribute(o, 3));
  MOOD.birds = new THREE.Mesh(B, new THREE.ShaderMaterial({ side: 2, transparent: true, uniforms: { t: WIND, hazeC: { value: scene.fog.color } }, vertexShader: `attribute vec3 w, o; uniform float t; varying float far; void main() {
      float k = w.y, R = 95. + k * 55., s = t * (9. + k * 1.5) / R * (k == 1. ? -1. : 1.) + k * 2.1, dir = k == 1. ? -1. : 1.; vec3 c = vec3(cos(s) * R, 26. + k * 11. + sin(t * .13 + k) * 5., sin(s) * R - 10.), f = normalize(vec3(-sin(s) * dir, 0., cos(s) * dir)), r = vec3(-f.z, 0., f.x);
      float beat = sin(t * (7.5 + fract(w.z) * 2.) + w.z * 9.) * smoothstep(-.6, .5, sin(t * .7 + w.z)); vec3 q = (position * vec3(1., 1., 1.15) + vec3(0., w.x * beat * .55, 0.)) * .62 + o; q.y += sin(t * .9 + w.z * 3.) * .5; vec4 v = viewMatrix * vec4(c + f * q.x + r * q.z + vec3(0., q.y, 0.), 1.); far = -v.z; gl_Position = projectionMatrix * v; }`,
    fragmentShader: 'uniform vec3 hazeC; varying float far; void main() { gl_FragColor = vec4(mix(vec3(.012), hazeC, smoothstep(60., 420., far) * .7), 1.); }' })); MOOD.birds.frustumCulled = false; MOOD.birds.userData.noAO = 1; scene.add(MOOD.birds);
}
function mood(dt) {
  if (!MOOD.dust) return; const night = G.tod === 'night', t = TOD[G.tod], inn = inPoly(OUTM, cam.position.x, cam.position.z) && !inPoly(PM(COURT), cam.position.x, cam.position.z), play = G.mode !== 'title' && G.mode !== 'load';
  MOOD.dust.visible = play && !inn && !G.rain && G.quality > 0; MOOD.birds.visible = !night && !G.rain; MOOD.kind.value = night ? 2 : 1; MOOD.at.value.copy(cam.position); MOOD.sunC.value.copy(sun.color).multiplyScalar(G.tod === 'dusk' ? 3 : 1); MOOD.sunD.value.copy(sun.userData.dir); MOOD.dust.material.uniforms.px.value = renderer.domElement.height * G.scale * .74;
  // from outside in the dark, lit rooms look bright; once you are in, your eyes get used to it
  const want = inn || G.tod === 'day' ? 1 : night ? 3.4 : 1.9; MOOD.eye += (want - MOOD.eye) * Math.min(1, dt * 1.8); GI.giW.value.w = GIW[G.tod][3] * MOOD.eye; { const k = night ? Math.min(1, (MOOD.eye - 1) / 1.2) : G.tod === 'dusk' ? Math.min(1, (MOOD.eye - 1) / .7) * .6 : 0; GI.giT.value.set(1 + .25 * k, 1 - .12 * k, 1 - .5 * k); } // and warm
  // lightning: a soft double flash, the thunder comes later
  if (G.rain && play) { MOOD.wait -= dt; if (MOOD.wait < 0) { MOOD.wait = 9 + Math.random() * 16; MOOD.flash = 1; if (AC && !G.mute) { const d = 700 + Math.random() * 1800; setTimeout(() => { if (G.rain && !G.mute) { burst(90, .6, 3.2, .7, 'lowpass'); burst(160, .5, 1.2, .35, 'lowpass'); } }, d); } } }
  MOOD.flash = Math.max(0, MOOD.flash - dt * 1.6); const f = MOOD.flash; renderer.toneMappingExposure = t.exp * (1 + (inn ? .25 : .9) * Math.max(0, f * f * (.65 + .35 * Math.cos(f * 14))));
}
