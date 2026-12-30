/* Surfaces with depth. Stones, bricks and roof tiles stand out of the wall and throw small shadows in their joints (parallax with the height of the scan), joints are darker, and smooth things mirror what is on the screen. Loaded before any material is made. */

/* how deep the joints are, in metres */
const RELIEF = { cobble: .042, paver: .022, stone: .016, brick: .016, lime: .016, slate: .02, clay: .05, gravel: .014, deck: .014 };
const POM = { on: { value: 0 }, far: { value: 12 } };
const SS = { ssT: { value: null }, ssV: { value: new THREE.Matrix4() }, ssP: { value: new THREE.Matrix4() }, ssOn: { value: 0 }, has: false };
/* a material made from one of the scans: r = shade in the joints (red), roughness (green), height (blue) */
function surfaced(m, tex) { m.defines = { ...m.defines, SURF: RELIEF[tex] ? '.9' : '.4' }; if (RELIEF[tex]) { m.defines.RELIEF = RELIEF[tex].toFixed(3); m.defines.SUNLIT = 1; } }

const SURF_PARS = `
#if defined( SURF ) || defined( SUNLIT )
 float sfAO = 1., sfSun = 1.; uniform float pomOn, pomFar; vec2 sfUv, sfX, sfY;
#endif
#ifdef RELIEF
 float sfH(vec2 u, float l) { return textureLod(roughnessMap, u, l).b; }
 // follows the look into the joints until it meets the stone, then looks from there to the sun
 vec2 sfDig(vec2 u, vec2 dx, vec2 dy, vec3 view, inout float sun) {
  float far = length(view), H = RELIEF * pomOn * (1. - smoothstep(pomFar * .5, pomFar, far)); if (H < .0005) return u;
  vec3 a = - dFdx(view), b = - dFdy(view), N = normalize(cross(a, b)); vec3 p = cross(b, N), q = cross(N, a); float det = dot(a, p); if (abs(det) < 1e-12) return u; vec3 gu = (p * dx.x + q * dy.x) / det, gv = (p * dx.y + q * dy.y) / det;
  vec3 R = - normalize(view); float c = max(.16, abs(dot(R, N))); vec3 D = R * (H / c); vec2 d = vec2(dot(gu, D), dot(gv, D)); float n = floor(mix(18., 7., c)), s = 1. / n, l = max(0., .5 * log2(max(dot(dx, dx), dot(dy, dy)) * 1048576.) - .5), h = 1., was = 0., now = 0.; vec2 at = u;
  for (float i = 0.; i < 20.; i++) { now = sfH(at, l) - h; if (now >= 0. || i > n) break; was = now; h -= s; at += d * s; }
  float k = now >= 0. && now > was ? now / (now - was) : 0.; at -= d * s * k; h += s * k;
  #if NUM_DIR_LIGHTS > 0
  vec3 L = directionalLights[ 0 ].direction; float up = dot(L, N) * sign(dot(- R, N)); if (up > .03) { vec3 E = L * (H / max(.12, up)); vec2 e = vec2(dot(gu, E), dot(gv, E)) * (1. - h); float m = 0.; for (float i = 1.; i < 7.; i++) { float t = i / 7.; m = max(m, (sfH(at + e * t, l) - h - (1. - h) * t) * (1.2 - t)); } sun = 1. - .85 * smoothstep(.04, .3, m) * (1. - smoothstep(pomFar * .4, pomFar * .8, far)); }
  #endif
  return at; }
#endif
`;
function relief(q) { // comes after the other changes to a shader
  const C = THREE.ShaderChunk; Object.assign(q.uniforms, { pomOn: POM.on, pomFar: POM.far });
  q.fragmentShader = q.fragmentShader.replace('void main() {', SURF_PARS + 'void main() {')
    .replace('#include <map_fragment>', '#ifdef SURF\n sfUv = vMapUv; sfX = dFdx(vMapUv); sfY = dFdy(vMapUv);\n #ifdef RELIEF\n sfUv = sfDig(sfUv, sfX, sfY, vViewPosition, sfSun);\n #endif\n diffuseColor *= textureGrad(map, sfUv, sfX, sfY);\n#else\n#include <map_fragment>\n#endif')
    .replace('#include <roughnessmap_fragment>', '#ifdef SURF\n vec4 sfR = textureGrad(roughnessMap, sfUv, sfX, sfY); float roughnessFactor = roughness * sfR.g; sfAO = mix(1., sfR.r, SURF);\n#else\n#include <roughnessmap_fragment>\n#endif')
    .replace('#include <normal_fragment_maps>', '#ifdef SURF\n' + C.normal_fragment_maps.replace(/texture2D\( normalMap, vNormalMapUv \)/g, 'textureGrad( normalMap, sfUv, sfX, sfY )') + '\n#else\n#include <normal_fragment_maps>\n#endif')
    .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n#if defined( SURF ) || defined( SUNLIT )\n reflectedLight.indirectDiffuse *= sfAO; reflectedLight.indirectSpecular *= sfAO * sfAO;\n#endif');
}
{ const C = THREE.ShaderChunk; if (!C.normal_fragment_maps.includes('texture2D( normalMap, vNormalMapUv )')) throw Error('normal shader changed'); }

/* ---------- mirrors: what is on the screen, from the picture before this one ---------- */
const SS_PARS = `
uniform sampler2D ssT; uniform mat4 ssV, ssP; uniform float ssOn;
// walks along the mirrored look, in longer and longer steps, until something in the last picture is in the way. a = how sure it is
vec4 onScreen(vec3 p, vec3 r) {
 if (ssOn < .5) return vec4(0.); vec3 v = (ssV * vec4(p, 1.)).xyz, d = mat3(ssV) * r; if (d.z > .85) return vec4(0.); float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), t = .06 + .012 * - v.z, t0 = 0., g = 1.27; t *= 1. + .27 * j;
 for (int i = 0; i < 26; i++) { vec3 q = v + d * t; if (q.z > -.1) break; vec4 c = ssP * vec4(q, 1.); vec2 u = c.xy / c.w * .5 + .5; if (u.x < 0. || u.x > 1. || u.y < 0. || u.y > 1.) break; float z = textureLod(ssT, u, 0.).a, dz = - q.z - z;
  if (dz > 0.) { if (dz < .12 + (t - t0) * 1.4) { float a = t0, b = t; for (int k = 0; k < 5; k++) { float m = (a + b) * .5; q = v + d * m; c = ssP * vec4(q, 1.); u = c.xy / c.w * .5 + .5; if (- q.z > textureLod(ssT, u, 0.).a) b = m; else a = m; }
    if (abs(- q.z - textureLod(ssT, u, 0.).a) > .1 + .03 * b) return vec4(0.); vec2 e = smoothstep(vec2(0.), vec2(.12), u) * smoothstep(vec2(0.), vec2(.12), 1. - u); return vec4(min(textureLod(ssT, u, 0.).rgb, vec3(12.)), e.x * e.y * (1. - smoothstep(.5, .85, d.z))); } }
  t0 = t; t *= g; }
 return vec4(0.); }
`;
const SS_MIX = 'if (ssOn > .5 && material.roughness < .34) { vec4 sm = onScreen(vGiP, wDir(reflect(- geometryViewDir, geometryNormal))); radiance = mix(radiance, sm.rgb, sm.a * smoothstep(.34, .16, material.roughness)); }';
function keepPicture(pass, main) { // half as many points in each direction: colour, and in alpha the distance
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }), oc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), sc = new THREE.Scene(), m = new THREE.ShaderMaterial({ uniforms: { t: { value: null }, d: { value: null }, nf: { value: new THREE.Vector2() } }, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'varying vec2 u; uniform sampler2D t, d; uniform vec2 nf; void main() { float z = texture2D(d, u).r; gl_FragColor = vec4(texture2D(t, u).rgb, nf.x * nf.y / (nf.y - z * (nf.y - nf.x))); }' }), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false; sc.add(q); rt.texture.minFilter = rt.texture.magFilter = THREE.LinearFilter; SS.ssT.value = rt.texture;
  const R = pass.render, S = pass.setSize?.bind(pass); pass.setSize = (w, h) => { S?.(w, h); rt.setSize(Math.max(4, w >> 1), Math.max(4, h >> 1)); SS.has = false; };
  pass.render = (r, w, read, dt, k) => { const on = QL[G.quality].mirror > 0; SS.ssOn.value = on && SS.has ? 1 : 0; R(r, w, read, dt, k); SS.ssOn.value = 0; if (!on) { SS.has = false; return; } m.uniforms.t.value = main.texture; m.uniforms.d.value = main.depthTexture; m.uniforms.nf.value.set(cam.near, cam.far); const ac = r.autoClear; r.autoClear = false; r.setRenderTarget(rt); r.render(sc, oc); r.autoClear = ac; SS.ssV.value.copy(cam.matrixWorldInverse); SS.ssP.value.copy(cam.projectionMatrix); SS.has = true; };
}

/* ---------- water: waves that cross each other, a clear mirror at a flat angle, sparks of the sun ---------- */
function waterShade(m) {
  m.onBeforeCompile = q => {
    Object.assign(q.uniforms, RF, SS); RF_VERT(q); delete q.uniforms.has;
    q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>' + RF_PARS + SS_PARS).replace('void main() {', `vec2 wv(vec2 p) { return texture2D(normalMap, p * .31 + wT * vec2(.021, .013)).xy + texture2D(normalMap, p.yx * .57 - wT * vec2(.017, .029)).xy + .6 * texture2D(normalMap, p * 1.7 + wT * vec2(-.05, .043)).xy - 1.3 * (128. / 255.) * 2.; }
      void main() {`)
      .replace('#include <normal_fragment_maps>', 'vec2 wn = wv(vGiP.xz) * .11 * (1. + wet * 1.5); vec3 wN = normalize(vec3(wn.x, 1., wn.y)); normal = normalize((viewMatrix * vec4(wN, 0.)).xyz);')
      .replace('#include <opaque_fragment>', `
      { vec3 v = normalize(cameraPosition - vGiP); if (v.y > 0.) { vec3 r = reflect(-v, wN); r.y = abs(r.y); float f = .02 + .98 * pow(1. - max(0., dot(wN, v)), 5.); vec3 L = radiance; float ko = oOn * inBox(vGiP, oLo, oHi, .6); if (ko > 0.) L = mix(L, boxCube(oT, vGiP, r, oLo, oHi, oC, 0.), ko); vec4 s = onScreen(vGiP, r); L = mix(L, s.rgb, s.a);
        float a = f + (1. - f) * .16; outgoingLight = (L * f + reflectedLight.directSpecular + (reflectedLight.directDiffuse + reflectedLight.indirectDiffuse) * .16) / a; diffuseColor.a = min(1., a); } }
      #include <opaque_fragment>`);
  }; m.customProgramCacheKey = () => 'water';
}

/* ---------- pools of lamp light: every lamp outside shines at night, not only the four nearest. A small map from above, drawn again when you have walked on: red = how much light, green = how high the lamp hangs ---------- */
const LM = { lmT: { value: null }, lmO: { value: new THREE.Vector3(0, 0, 0) }, lmK: { value: 0 } }, LMN = 256, LMC = .375;
function lampMap(p) {
  const night = G.tod === 'night' ? 1 : G.tod === 'dusk' ? .3 : 0; LM.lmK.value = night; if (!night) return; if (!LM.lmT.value) { const t = LM.lmT.value = new THREE.DataTexture(new Uint8Array(LMN * LMN * 4), LMN, LMN); t.magFilter = t.minFilter = THREE.LinearFilter; LM.lmO.value.x = 1e9; } const o = LM.lmO.value, W = LMN * LMC; if (Math.hypot(p.x - o.x - W / 2, p.z - o.y - W / 2) < 14) return;
  o.set(Math.round((p.x - W / 2) / LMC) * LMC, Math.round((p.z - W / 2) / LMC) * LMC, W); const A = new Float32Array(LMN * LMN), H = new Float32Array(LMN * LMN), d = LM.lmT.value.image.data; for (const [x, y, z, k] of LAMPS) { if (!k) continue; const i0 = (x - o.x) / LMC, j0 = (z - o.y) / LMC, R = (k > 1 ? 11 : 6.5) / LMC; if (i0 < -R || j0 < -R || i0 > LMN + R || j0 > LMN + R) continue; for (let j = Math.max(0, Math.ceil(j0 - R)); j <= Math.min(LMN - 1, j0 + R); j++) for (let i = Math.max(0, Math.ceil(i0 - R)); i <= Math.min(LMN - 1, i0 + R); i++) { const r = Math.hypot(i - i0, j - j0) / R; if (r >= 1) continue; const v = (1 - r * r) ** 2 / (1 + r * r * 14) * (k > 1 ? 1.5 : 1); A[j * LMN + i] += v; H[j * LMN + i] += v * y; } }
  for (let i = 0; i < A.length; i++) { d[i * 4] = Math.min(255, A[i] * 110); d[i * 4 + 1] = A[i] ? Math.max(0, Math.min(255, H[i] / A[i] * 12 + 60)) : 0; } LM.lmT.value.needsUpdate = true;
}
const LM_PARS = 'uniform sampler2D lmT; uniform vec3 lmO; uniform float lmK;\n';
const LM_LIGHT = `
#if defined( RE_IndirectDiffuse )
 if (lmK > 0.) { vec2 lu = (vGiP.xz - lmO.xy) / lmO.z; if (lu.x > 0. && lu.x < 1. && lu.y > 0. && lu.y < 1.) { vec2 lt = texture2D(lmT, lu).rg; float dy = vGiP.y - (lt.y * 255. - 60.) / 12.; irradiance += vec3(1., .56, .24) * lt.x * lmK * 3.4 / (1. + dy * dy * .22); } }
#endif
`;
