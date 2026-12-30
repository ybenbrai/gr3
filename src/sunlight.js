/* Sunlight and air: three shadow maps of growing size, haze that grows with distance, and sun shafts. Loaded before any material is made, because it changes shader parts that all materials share. */

/* ---------- shared shader parts ---------- */
{
  const C = THREE.ShaderChunk, L = C.lights_fragment_begin, a = L.indexOf('DirectionalLight directionalLight;'), b = L.indexOf('#pragma unroll_loop_end', a) + 23;
  // cascaded shadows: the lights 0, 1 and 2 are one sun with a small, a middle and a large shadow map. A point uses the smallest map that covers it, and the last tenth blends into the next one. It is lit only once
  C.lights_fragment_begin = (L.slice(0, a) + `
	getDirectionalLightInfo( directionalLights[ 0 ], directLight );
	#if NUM_DIR_LIGHTS > 1
	{ // shadows of clouds that drift over the land. The second light shines nowhere: its colour carries mist, clouds and time to every material
		vec3 cd = directionalLights[ 1 ].color; if ( cd.g > 0. ) { vec2 cp = ( vec4( geometryPosition, 0. ) * viewMatrix ).xz + cameraPosition.xz + cd.b * vec2( 3.1, 1.4 );
		float cn = sin( cp.x * .019 + sin( cp.y * .013 ) * 1.7 ) * sin( cp.y * .023 + sin( cp.x * .017 + 1. ) * 1.5 ) + .3 * sin( cp.x * .051 + cp.y * .043 + sin( cp.y * .07 ) * 1.3 ); directLight.color *= 1. - cd.g * smoothstep( .12, .5, cn ); }
	}
	#endif
	#ifdef SUNLIT
	directLight.color *= sfSun; // the small shadows in the joints
	#endif
	#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
	if ( receiveShadow && dot( geometryNormal, directLight.direction ) > -.2 ) {
		float csLeft = 1., csSun = 1., csK; vec2 csE; DirectionalLightShadow directionalLightShadow;
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
			csE = abs( vDirectionalShadowCoord[ i ].xy - .5 ) * 2.; csK = csLeft * ( 1. - smoothstep( .88, .98, max( csE.x, csE.y ) ) );
			if ( csK > .002 ) { directionalLightShadow = directionalLightShadows[ i ]; csSun += csK * ( getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) - 1. ); csLeft -= csK; }
		}
		#pragma unroll_loop_end
		#ifdef LEAF
		csSun = .4 + .6 * csSun; // a crown is not solid: light comes through
		#endif
		directLight.color *= csSun;
	}
	#endif
	RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
` + L.slice(b)).replace('getPointLightInfo( pointLight, geometryPosition, directLight );\n', 'if ( pointLight.color.r > 0. && distance( pointLight.position, geometryPosition ) < pointLight.distance ) { // a lamp that is off or out of reach costs nothing\n\t\tgetPointLightInfo( pointLight, geometryPosition, directLight );\n').replace(/(RE_Direct\([^;]*;\n)(\s*}\s*#pragma unroll_loop_end\s*#endif\s*#if \( NUM_SPOT)/, '$1\t\t}\n$2');
  C.logdepthbuf_pars_vertex = 'invariant gl_Position;\n' + C.logdepthbuf_pars_vertex; // see depthFirst()
  // softer edge of a shadow: the mean of 3 x 3 points. The chip compares and mixes four points in one read, so four reads are enough. See makeSun() for the maps
  { const S = C.shadowmap_pars_fragment, a = S.indexOf('#if defined( SHADOWMAP_TYPE_PCF )'), z = S.indexOf('#endif', a) + 6; if (a < 0) throw Error('shadow shader changed'); C.shadowmap_pars_fragment = (S.slice(0, a) + `
			vec2 st = .5 / shadowMapSize;
			#define SQ( x, y ) texture( shadowMap, vec3( shadowCoord.xy + vec2( x, y ) * st, shadowCoord.z ) )
			shadow = ( SQ( - 1., - 1. ) + SQ( 1., - 1. ) + SQ( - 1., 1. ) + SQ( 1., 1. ) ) * .25;
			` + S.slice(z)).replace('uniform sampler2D directionalShadowMap', 'uniform sampler2DShadow directionalShadowMap').replace('float getShadow( sampler2D shadowMap', 'float getShadow( sampler2DShadow shadowMap'); if (C.shadowmap_pars_fragment.split('sampler2DShadow').length !== 3) throw Error('shadow shader changed'); }
  // aerial perspective: the haze is thicker near the ground, takes the red out first, and glows towards the sun
  C.fog_fragment = `
if ( any( isnan( gl_FragColor ) ) || any( isinf( gl_FragColor ) ) ) gl_FragColor = vec4( 0., 0., 0., 1. ); // one bad pixel would grow into a black square in the glow
#ifdef USE_FOG
	if ( vFogDepth > 9. ) { vec3 hz = fogColor; float air = pow( max( 0., fogDensity * vFogDepth ), 1.5 );
	#if ( defined( STANDARD ) || defined( LAMBERT ) ) && NUM_DIR_LIGHTS > 0
		vec3 hv = normalize( - vViewPosition ); float up = ( vec4( hv, 0. ) * viewMatrix ).y * vFogDepth / 70.; air *= exp( - max( 0., cameraPosition.y ) / 70. ) * ( abs( up ) > .01 ? ( 1. - exp( - up ) ) / up : 1. );
		float mu = max( 0., dot( hv, directionalLights[ 0 ].direction ) ); hz = hz * mix( .9, 1., mu ) + directionalLights[ 0 ].color * fogColor * ( .035 * mu * mu + .09 * pow( mu + 1e-4, 16. ) );
		#if NUM_DIR_LIGHTS > 1
		float ml = directionalLights[ 1 ].color.r; if ( ml > 0. ) { float mu2 = up * 17.5; air += ml * smoothstep( 18., 90., vFogDepth ) * min( vFogDepth, 400. ) * exp( - max( 0., cameraPosition.y ) * .25 ) * ( abs( mu2 ) > .01 ? ( 1. - exp( - mu2 ) ) / mu2 : 1. ); } // mist that lies on the fields
		#endif
	#endif
	vec3 thru = exp( - air * vec3( .86, 1., 1.22 ) ); gl_FragColor.rgb = gl_FragColor.rgb * thru + hz * ( 1. - thru ) * gl_FragColor.a; }
#endif
`.replace(' * gl_FragColor.a', '');
}

/* leaves and grass: thousands of small cards one behind the other. They get the sun, its shadow and the colour of the sky, and none of the costly parts: no lamps, no reflections */
THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin.replace('#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )', '#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct ) && ! defined( LAMBERT )');
const AIR = { up: { value: new THREE.Color() }, down: { value: new THREE.Color() } }, AIRS = { day: ['#c9d9ea', 4, '#a8a578', 2.3], dusk: ['#b4b0c4', 3.6, '#8a7a5c', 1.3], night: ['#6a7ea8', .34, '#3e4648', .14] };
function setAir(k) { const [a, b, c, d] = AIRS[k]; AIR.up.value.set(a).multiplyScalar(b); AIR.down.value.set(c).multiplyScalar(d); }
function airMat(o, name) { const m = new THREE.MeshLambertMaterial(o); m.name = name; m.userData = { space: 'x', metres: 1 }; return MAT[name] = m; }
const airLight = q => { q.uniforms.airUp = AIR.up; q.uniforms.airDn = AIR.down; q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 airUp, airDn;').replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n irradiance += mix(airDn, airUp, inverseTransformDirection(normal, viewMatrix).y * .5 + .5);').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n #if defined( LEAF ) && NUM_DIR_LIGHTS > 0\n { float th = saturate(dot(- geometryViewDir, directionalLights[0].direction)); reflectedLight.directDiffuse += BRDF_Lambert(material.diffuseColor * vec3(1.1, 1.3, .42)) * mix(vec3(dot(directionalLights[0].color, vec3(.3, .6, .1))), directionalLights[0].color, .55) * (.14 + .8 * th * th * th); } /* the sun shines through the leaves */\n #endif'); };

/* ---------- the three shadow maps ---------- */
const CAS = (TOUCH ? [[15, 1024], [70, 1024]] : [[13, 2048], [42, 2048], [135, 2048]]).map(([half, px]) => ({ half, px, key: '' }));
function makeSun() {
  CAS.forEach((c, i) => { const l = c.l = new THREE.DirectionalLight('#fff', i ? i === 1 ? 1 : 0 : 4), s = l.shadow, r = c.half + 110; l.castShadow = true; s.mapSize.setScalar(c.px); s.camera.near = 1; s.camera.far = 2 * r; s.camera.left = s.camera.bottom = -c.half; s.camera.right = s.camera.top = c.half; s.camera.updateProjectionMatrix(); c.r = r; const px = 2 * c.half / c.px; s.bias = -.0001 - px * .012; s.normalBias = .02 + px * 1.6; s.radius = i ? 1.4 : 2.2; { const t = s.map = new THREE.WebGLRenderTarget(c.px, c.px, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), d = t.depthTexture = new THREE.DepthTexture(c.px, c.px, THREE.UnsignedIntType); d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter; renderer.initRenderTarget(t); Object.defineProperty(t, 'texture', { get: () => d }); } /* the materials read the depth itself */ s.autoUpdate = false; scene.add(l, l.target); });
  return CAS[0].l;
}
function placeSun() { // a map is drawn again only when you have moved far enough in it, or when something in it moved (G.shadow = null)
  { const t = TOD[G.tod]; CAS[1].l.color.setRGB(t.mist * (G.rain ? 2 : 1), G.rain ? 0 : t.cloud, WIND.value % 9000); }
  const p = G.mode === 'title' ? V3(0, 0, 0) : cam.position, d = sun.userData.dir, sky = G.tod + d.x; if (G.sunKey !== sky) { G.sunKey = sky; for (const c of CAS) c.key = ''; } else if (G.shadow === null) { CAS[0].key = ''; CAS[1].due = CAS[1].half < 60; } else if (G.shadow === 0) CAS[0].key = ''; G.shadow = 1; // the middle map takes its turn one frame later, so that one frame never draws both
  const U = V3(d.z, 0, -d.x).normalize(), W = d.clone().cross(U); let n = 0;
  for (const c of CAS) { if (c.due && !n) { c.due = false; c.key = ''; } const st = c.half * .16, key = Math.round(p.x / st) + ',' + Math.round(p.y / 6) + ',' + Math.round(p.z / st); if (key === c.key || n && c.half > 60 && c.key) continue; c.key = key; n++;
    const t = V3(Math.round(p.x / st) * st, Math.max(0, p.y - 2), Math.round(p.z / st) * st), px = 2 * c.half / c.px, u = t.dot(U), w = t.dot(W); t.addScaledVector(U, Math.round(u / px) * px - u).addScaledVector(W, Math.round(w / px) * px - w); // whole pixels, or the edges swim
    c.l.target.position.copy(t); c.l.position.copy(t).addScaledVector(d, c.r); c.l.target.updateMatrixWorld(); c.l.updateMatrixWorld(); c.l.shadow.needsUpdate = true; }
  if (n) renderer.shadowMap.needsUpdate = true;
}

/* ---------- shadows of what moves ----------
   The small map is kept until you have walked far enough. People and driven cars are drawn into it in every frame: first the small squares they stood in are put back from a copy without them, then they are drawn at their new place. */
const MOVE = { layer: 5, due: false, on: false, rects: [], list: [], fb: null, self: null };
function moverInit() {
  const c = CAS[0], g = renderer.getContext(), sm = renderer.shadowMap, draw = sm.render, rb = g.createRenderbuffer(); MOVE.fb = g.createFramebuffer();
  g.bindRenderbuffer(g.RENDERBUFFER, rb); g.renderbufferStorage(g.RENDERBUFFER, g.DEPTH_COMPONENT24, c.px, c.px); g.bindRenderbuffer(g.RENDERBUFFER, null);
  renderer.state.bindFramebuffer(g.FRAMEBUFFER, MOVE.fb); g.framebufferRenderbuffer(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.RENDERBUFFER, rb); g.drawBuffers([g.NONE]); renderer.state.bindFramebuffer(g.FRAMEBUFFER, null);
  c.l.shadow.camera.layers.set(MOVE.layer); MOVE.sc = new THREE.Scene(); MOVE.sc.matrixWorldAutoUpdate = false; MOVE.sc.overrideMaterial = new THREE.MeshDepthMaterial({ side: THREE.BackSide });
  sm.render = function (l, s, cm) { if (MOVE.on) return; const fresh = c.l.shadow.needsUpdate && sm.needsUpdate && l.includes(c.l); draw.call(sm, l, s, cm); if (fresh || MOVE.due && l.includes(c.l)) movers(fresh); };
}
function movers(fresh) {
  const c = CAS[0], g = renderer.getContext(), N = c.px, T = c.l.shadow.map, st = renderer.state, rt = renderer.getRenderTarget(), ac = renderer.autoClear, live = renderer.properties.get(T).__webglFramebuffer, C = c.l.shadow.camera; MOVE.due = false; if (!fresh && !MOVE.rects.length && !MOVE.list.length) return;
  const copy = (from, to, [x0, y0, x1, y1]) => { st.bindFramebuffer(g.READ_FRAMEBUFFER, from); st.bindFramebuffer(g.DRAW_FRAMEBUFFER, to); g.blitFramebuffer(x0, y0, x1, y1, x0, y0, x1, y1, g.DEPTH_BUFFER_BIT, g.NEAREST); };
  g.disable(g.SCISSOR_TEST); if (fresh) copy(live, MOVE.fb, [0, 0, N, N]); else for (const r of MOVE.rects) copy(MOVE.fb, live, r); st.bindFramebuffer(g.READ_FRAMEBUFFER, null); st.bindFramebuffer(g.DRAW_FRAMEBUFFER, null);
  C.updateMatrixWorld(); const k = N / 2 / c.half; MOVE.rects = []; const L = MOVE.list.filter(([o, r, up]) => { const v = o.position.clone(); v.y += up; v.applyMatrix4(C.matrixWorldInverse); const q = [v.x - r, v.y - r, v.x + r, v.y + r].map(a => Math.max(0, Math.min(N, Math.round(a * k + N / 2)))); if (q[0] >= q[2] || q[1] >= q[3]) return false; MOVE.rects.push(q); return true; });
  MOVE.on = true; renderer.autoClear = false; renderer.setRenderTarget(T); MOVE.sc.children = L.map(a => a[0]); for (const o of MOVE.sc.children) if (o.parent !== scene) o.updateMatrixWorld(); /* the others have just had their turn */ if (L.length) renderer.render(MOVE.sc, C); MOVE.sc.children = []; renderer.autoClear = ac; renderer.setRenderTarget(rt); MOVE.on = false;
}
/* who moves here, nearest first: [thing, radius, height of its middle] */
function moverStep(dt) {
  selfBody(dt); const A = MOVE.list = [], p = cam.position, me = MOVE.self; MOVE.due = true; if (G.mode === 'title' || G.mode === 'load' || G.rain) return;
  const near = [], add = (o, r, up, y) => { const d = Math.hypot(o.position.x - p.x, o.position.z - p.z); if (d < CAS[0].half + 1 && Math.abs(o.position.y - p.y) < 7) near.push([d, [o, r, up]]); };
  if (me?.on) add(me.g, 1.3, .95); for (const q of CREW) if (!q.hide && q.g.visible && (q.g.parent || q.outdoor && !q.boss && !q.net)) add(q.g, q.down ? 2.1 : q.act === 'sit' && !q.loose ? 1.1 : 1.3, q.swim || q.down ? .1 : .95);
  if (inCar()?.g) add(inCar().g, 2.7, .7); for (const o of NET.others.values()) if (o.car?.g && o.car !== inCar()) add(o.car.g, 2.7, .7);
  near.sort((a, b) => a[0] - b[0]); for (const n of near.slice(0, TOUCH ? 4 : 10)) A.push(n[1]);
}
/* your own body: never drawn, only its shadow is. It is the colleague that the other players see */
function selfBody(dt) {
  const on = (G.mode === 'play' || G.mode === 'map' || G.mode === 'pause') && !G.dead && !held() && !inCar() && !G.swim && !G.shuttle; let s = MOVE.self; if (!on) { if (s) { s.on = false; s.spot.visible = false; } return; }
  const K = Object.keys(PEEPS).filter(k => !SPECIAL.test(k) && (!NET.sex || PEEPS[k].sex === NET.sex)), kind = isBoss(NET.id) ? 'Fabien' : roleOf(NET.name)?.kind || K[NET.id % K.length];
  if (!s || s.kind !== kind) { if (s) scene.remove(s.spot); s = MOVE.self = person(kind, 'walk', G.x, G.y, G.z, 0, true); CREW.splice(CREW.indexOf(s), 1); s.spot = s.g.children[1]; s.g.remove(s.spot); s.spot.material = BLOB.m.clone(); scene.add(s.spot); striding(s); }
  s.on = true; Object.assign(s, { x: G.x, y: G.y, z: G.z, ry: G.yaw + Math.PI }); s.g.position.set(s.x, s.y, s.z); s.g.rotation.y = s.ry; stride(s, dt, G.mode === 'play' ? Math.hypot(G.sx || 0, G.sz || 0) : 0); if (G.low > .5) crouch(s);
  const f = G.ground ? G.y : floorAt(G.x, G.z, G.y); { const out = G.room ? G.room.out : !farmIn(G.x, G.z) && (!inOut(G.x, G.z) || inPoly(PM(COURT), G.x, G.z)), m = s.spot.material; m.opacity += ((out ? 0 : .28) - m.opacity) * Math.min(1, dt * 6); } /* outside you have a real shadow; indoors only a hint of one */ s.spot.visible = f > -9 && G.y - f < 1.2 && s.spot.material.opacity > .01; s.spot.position.set(G.x, f + .025, G.z);
}

/* ---------- crepuscular rays: the bright sky round the sun, smeared away from it, so that every tree and roof in front of it cuts a shaft ---------- */
const LOOK = { lookC: { value: 0 }, lookS: { value: 1 }, lookV: { value: .5 }, lookD: { value: new THREE.Vector3(1, 1, 1) }, lookL: { value: new THREE.Vector3(1, 1, 1) } }; // set for each time of day in setTime()
const RAYS = { on: { value: 0 }, map: { value: null } };
function makeRays(out, depth) {
  const rt = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false })), oc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), sc = new THREE.Scene(), at = { value: new THREE.Vector2() }, asp = { value: 1 };
  const M = (body, u) => new THREE.ShaderMaterial({ uniforms: { at, asp, ...u }, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'varying vec2 u; uniform vec2 at; uniform float asp; uniform sampler2D t; float h12(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); } void main(){' + body + '}' });
  const m1 = M('vec2 s = (at - u) * .75 / 20.; float j = h12(gl_FragCoord.xy), a = 0., w = 1., n = 0.; for (int i = 0; i < 20; i++) { vec2 p = u + s * (float(i) + j); vec2 q = (p - at) * vec2(asp, 1.); float in01 = step(0., p.x) * step(p.x, 1.) * step(0., p.y) * step(p.y, 1.); a += w * in01 * step(.99999, texture2D(t, p).r) * exp(-dot(q, q) * 9.); n += w; w *= .955; } gl_FragColor = vec4(a / n);', { t: { value: depth } }), m2 = M('vec2 s = (at - u) * .1 / 8.; float a = 0.; for (int i = 0; i < 8; i++) a += texture2D(t, u + s * float(i)).r; gl_FragColor = vec4(a / 8.);', { t: { value: rt[0].texture } }), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m1); q.frustumCulled = false; sc.add(q);
  RAYS.map.value = rt[1].texture; const f = out.material; f.uniforms.rays = RAYS.map; f.uniforms.raysOn = RAYS.on; f.uniforms.raysC = { value: new THREE.Color() };
  Object.assign(f.uniforms, { aoT: { value: null }, aoK: { value: 0 }, glT: { value: null }, glK: { value: 0 } }); Object.assign(f.uniforms, LOOK); f.fragmentShader = f.fragmentShader.replace(/}\s*$/, `
	// the look of the picture: contrast, colour, cool shade against warm light, darker corners
	{ vec3 g = gl_FragColor.rgb; float l = dot( g, vec3( .299, .587, .114 ) ); g = mix( g, g * g * ( 3. - 2. * g ), lookC ); g = max( vec3( 0. ), mix( vec3( dot( g, vec3( .299, .587, .114 ) ) ), g, lookS ) ); g *= mix( lookD, lookL, smoothstep( .08, .75, l ) ); vec2 q = vUv - .5; g *= 1. - .55 * lookV * smoothstep( .2, .62, dot( q, q ) * 1.35 ); gl_FragColor.rgb = clamp( g, 0., 1. ); }
}`).replace('uniform sampler2D tDiffuse;', 'uniform vec3 lookD, lookL; uniform float lookC, lookS, lookV; uniform sampler2D tDiffuse, rays, aoT, glT; uniform float raysOn, aoK, glK; uniform vec3 raysC;').replace('gl_FragColor = texture2D( tDiffuse, vUv );', 'gl_FragColor = vec4( texture2D( tDiffuse, vUv ).rgb, 1. ); if ( aoK > 0. ) gl_FragColor.rgb *= mix( 1., max( .45, texture2D( aoT, vUv ).r ), aoK ); if ( glK > 0. ) gl_FragColor.rgb += texture2D( glT, vUv ).rgb; if ( raysOn > 0. ) gl_FragColor.rgb += raysC * texture2D( rays, vUv ).r * raysOn;'); f.needsUpdate = true;
  const v = V3(0, 0, 0), f3 = V3(0, 0, 0);
  return { enabled: true, needsSwap: false, clear: false, renderToScreen: false, dispose() { }, setSize(w, h) { rt.forEach(r => r.setSize(Math.max(4, w >> 2), Math.max(4, h >> 2))); asp.value = w / h; },
    render(r) {
      f.uniforms.aoT.value = gtao.pdRenderTarget.texture; f.uniforms.aoK.value = gtao.enabled ? gtao.blendIntensity : 0; f.uniforms.glT.value = bloom.renderTargetsHorizontal[0].texture; f.uniforms.glK.value = bloom.enabled ? 1 : 0;
      const d = sun.userData.dir, k = G.quality > 0 ? { day: .34, dusk: .55, night: .3 }[G.tod] * (G.rain ? 0 : 1) : 0, look = cam.getWorldDirection(f3).dot(d); RAYS.on.value = k * ss(.35, .75, look); if (RAYS.on.value <= .002) { RAYS.on.value = 0; return; }
      v.copy(cam.position).addScaledVector(d, 400).project(cam); at.value.set(v.x * .5 + .5, v.y * .5 + .5); f.uniforms.raysC.value.copy(sun.color).multiplyScalar(sun.intensity * .065); const auto = r.autoClear; r.autoClear = false; for (const [m, t] of [[m1, rt[0]], [m2, rt[1]]]) { q.material = m; r.setRenderTarget(t); r.render(sc, oc); } r.autoClear = auto;
    } };
}
