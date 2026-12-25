/* photo.js - "photographed model" renderer for the 3D kit (window.P). Replaces K.shot when a scene should look like a real table-top photo.
   One picture = average of n partial exposures. Each partial exposure uses another point of the window (soft sun shadow), another direction of the
   room (true ambient light in folds), another point of the lens (depth of field) and another sub-pixel position (antialiasing), optionally another
   moment (motion blur). The sample pattern is the same in every frame, so nothing flickers. No bloom, no screen-space AO, no edge lights. */
(function () {
  const T = THREE, K = window.K, V = K.V, R = K.renderer, W = 1080, H = 1920, TAU = Math.PI * 2, GA = 2.399963229728653;
  const P = window.P = {}, img = {};
  // ---------------------------------------------------------------- embedded assets
  const load = (k) => new Promise((ok, no) => { const i = new Image(); i.onload = () => { img[k] = i; ok(); }; i.onerror = no; i.src = ASSETS.tex[k]; });
  P.ready = Promise.all([...Object.keys(ASSETS.tex).map(load), ...['Reenie Beanie', 'Newsreader', 'Libre Franklin'].map(f => document.fonts.load(`700 40px "${f}"`))]);
  P.img = img; const texs = {};
  P.tex = (k, o = {}) => { const id = k + JSON.stringify(o); if (texs[id]) return texs[id]; const t = new T.Texture(img[k]); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(...(o.rep || [1, 1])); t.offset.set(...(o.off || [0, 0])); t.rotation = o.rot || 0; t.anisotropy = o.an || 2; if (o.srgb) t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true; return texs[id] = t; };
  const un = (s, C) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new C(u.buffer); };
  const geos = new Map(); P.geo = (m) => { if (geos.has(m)) return geos.get(m); const g = new T.BufferGeometry(), q = un(m.p, Uint16Array), p = new Float32Array(q.length); for (let i = 0; i < q.length; i++) { const a = i % 3; p[i] = m.lo[a] + q[i] / 65535 * (m.hi[a] - m.lo[a]); } g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('normal', new T.BufferAttribute(un(m.n, Int8Array), 3, true)); g.setAttribute('cav', new T.BufferAttribute(un(m.a, Uint8Array), 1, true)); g.setIndex(new T.BufferAttribute(un(m.i, Uint32Array), 1)); geos.set(m, g); return g; };

  // ---------------------------------------------------------------- materials
  // hand-painted plaster: triplanar brush strokes as bump, dark glaze in folds (vertex attribute cav), rubbed ivory on the crests, uneven gloss
  P.plaster = (o = {}) => { const m = new T.MeshPhysicalMaterial({ color: o.color || 0xd8cbb0, roughness: o.rough || .62, metalness: 0, clearcoat: o.coat == null ? .25 : o.coat, clearcoatRoughness: .42 });
    const u = { tH: { value: P.tex('plaster') }, tM: { value: P.tex('mottle') }, glaze: { value: new T.Color(o.glaze || 0x3a1f16) }, worn: { value: new T.Color(o.worn || 0xe3d8c0) }, k: { value: new T.Vector4(o.scale || .9, o.bump == null ? .012 : o.bump, o.wear == null ? .5 : o.wear, o.dirt == null ? 1 : o.dirt) }, cavOn: { value: o.cav === false ? 0 : 1 }, folia: { value: o.folia || 0 }, fc: { value: V(...(o.fc || [0, 0, 0])) } };
    m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float cav; varying float vCav; varying vec3 vO, vON; uniform float cavOn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCav = mix(.8, cav, cavOn); vO = position; vON = normal;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying float vCav; varying vec3 vO, vON; uniform sampler2D tH, tM; uniform vec3 glaze, worn; uniform vec4 k; uniform float folia; uniform vec3 fc; float gMot, fol;
        float tri(sampler2D t, vec3 p, vec3 w){ return texture2D(t, p.yz).r*w.x + texture2D(t, p.xz).r*w.y + texture2D(t, p.xy).r*w.z; }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 tw = pow(abs(normalize(vON)), vec3(4.)); tw /= tw.x+tw.y+tw.z; gMot = tri(tM, vO*.33, tw); float fin = tri(tH, vO*k.x, tw);
        diffuseColor.rgb *= .62 + .62*gMot; diffuseColor.rgb *= .84 + .32*fin; diffuseColor.rgb *= mix(vec3(1.), vec3(.93,.80,.56), .55);
        fol = 0.; if (folia > 0.) { vec3 fp = vO - fc; float fy = atan(fp.y, -fp.z) + (gMot-.5)*.30 + .16*sin(abs(fp.x)*5.) ; float fw = fwidth(fy*folia), fa = smoothstep(1.1, .35, fw); float s1 = .5+.5*sin(fy*folia*2. + (gMot-.5)*3.); fol = smoothstep(.0,.7,s1)*fa; diffuseColor.rgb = mix(glaze, diffuseColor.rgb, mix(.80, .46+.54*smoothstep(.02,.45,s1), fa)); }
        float cv = smoothstep(.02, .42, vCav + (fin-.5)*.12), sm = smoothstep(.10, .62, vCav); diffuseColor.rgb = mix(mix(vec3(dot(diffuseColor.rgb, vec3(.3,.6,.1))), diffuseColor.rgb, .45)*vec3(.62,.50,.40), diffuseColor.rgb, sm); diffuseColor.rgb = mix(mix(diffuseColor.rgb, glaze, .88*k.w), diffuseColor.rgb, cv);
        float wr = smoothstep(.42, .70, vCav + (gMot-.5)*.55 + (fin-.5)*.35) * k.z; diffuseColor.rgb = mix(diffuseColor.rgb, mix(worn, diffuseColor.rgb*1.9 + .03, .62), wr);`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + (gMot-.5)*.45, .2, 1.);')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { float h = tri(tH, vO*k.x, tw)*k.y; vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition); vec3 r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1); vec3 gr = sign(det)*(dFdx(h)*r1 + dFdy(h)*r2); normal = normalize(abs(det)*normal - gr); }`); };
    return m; };
  P.std = (o) => new T.MeshPhysicalMaterial(o);

  // ---------------------------------------------------------------- light: a window on the left, a dim room around it
  P.studio = (s, o = {}) => {
    const mk = () => { const l = new T.DirectionalLight(0xffffff, 1); l.castShadow = true; l.shadow.mapSize.set(o.map || 2048, o.map || 2048); l.shadow.bias = -.0006; l.shadow.normalBias = .012; s.add(l, l.target); return l; };
    const L0 = { sun: mk(), sky: mk(), hemi: new T.HemisphereLight(0xffffff, 0xffffff, 1) }; s.add(L0.hemi);
    if (!P.env) { const e = new T.Scene(), pm = new T.PMREMGenerator(R), add = (w, h, p, c) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(...c), side: T.DoubleSide })); m.position.set(...p); m.lookAt(0, 0, 0); e.add(m); };
      e.add(new T.Mesh(new T.SphereGeometry(30, 32, 16), new T.MeshBasicMaterial({ color: new T.Color(.16, .15, .135), side: T.BackSide })));
      for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) add(3.1, 4.1, [-11, 4.2 + j * 4.5, 5.2 - i * 3.5], [7, 7.4, 8]);   // four window panes, visible in every gloss
      add(20, 14, [0, -8, 0], [.13, .085, .05]); add(16, 9, [13, 3, 0], [.30, .27, .22]); P.env = pm.fromScene(e, .01).texture; }
    s.environment = P.env; s.userData.L = L0; if (o.window !== false) { const m = new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: T.DoubleSide }), D = V(-.62, .58, .52).normalize(), g = new T.Group(), [ww, wh] = o.win || [5.4, 6.4], bar = .17; for (const [a, b, x, y] of [[ww, bar, 0, wh * .16], [bar * 1.3, wh, 0, 0], [ww, bar, 0, -wh * .22]]) { const q = new T.Mesh(new T.PlaneGeometry(a, b), m); q.position.set(x, y, 0); q.castShadow = true; g.add(q); }
      { const R4 = (w, h) => [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], sh = new T.Shape(R4(46, 26 + wh).map(a => new T.Vector2(...a))); sh.holes.push(new T.Path(R4(ww, wh).map(a => new T.Vector2(...a))));
        // o.patch = [x, y, z, w, h]: a second window whose light falls exactly on this upright rectangle (e.g. the writing on the board)
        if (o.patch) { const [px, py, pz, w, h] = o.patch, c = D.clone().multiplyScalar(9).add(V(...(o.winAt || [0, 1.4, 0]))), a = Math.atan2(D.x, D.z), nn = V(Math.sin(a), 0, Math.cos(a)), ex = V(Math.cos(a), 0, -Math.sin(a)); sh.holes.push(new T.Path(R4(w, h).map(([x, y]) => { const t = V(px + x, py + y, pz), s0 = c.clone().sub(t).dot(nn) / D.dot(nn), q = t.addScaledVector(D, s0).sub(c); return new T.Vector2(q.dot(ex), q.y); }))); if (P.dbg) console.error('patch hole ' + sh.holes[1].getPoints().map(v => v.x.toFixed(1) + ',' + v.y.toFixed(1)).join(' ')); }
        const q = new T.Mesh(new T.ShapeGeometry(sh), m); q.castShadow = true; g.add(q); } g.position.copy(D).multiplyScalar(9).add(V(...(o.winAt || [0, 1.4, 0]))); g.rotation.set(0, Math.atan2(D.x, D.z), 0); s.add(g); P.win = g; } return L0; };
  // room radiance for a direction (window side bright and cool, ceiling soft, right wall warm, below the table edge dark)
  const sky = (d, o) => { const w = Math.pow(Math.max(0, d.dot(o.win)), 3), up = Math.max(0, d.y); return [.16 + 1.35 * w + .22 * up, .165 + 1.42 * w + .215 * up, .16 + 1.62 * w + .2 * up].map((v, i) => v + Math.max(0, d.x) * [.13, .10, .06][i]); };

  // ---------------------------------------------------------------- exposure loop
  let w = 0, h = 0, rt, acc, small, small2; const quadCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), qs = new T.Scene(), quad = new T.Mesh(new T.PlaneGeometry(2, 2)); quad.frustumCulled = false; qs.add(quad);
  const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', mat = (u, f, o = {}) => new T.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: f, depthTest: false, depthWrite: false, toneMapped: false, ...o });
  const addM = mat({ t: { value: null }, d: { value: null }, a: { value: 1 }, near: { value: .1 }, far: { value: 60 }, foc: { value: 5 }, k: { value: 0 }, px: { value: new T.Vector2() }, rot: { value: 0 } }, `
    varying vec2 vUv; uniform sampler2D t, d; uniform float a, near, far, foc, k, rot; uniform vec2 px;
    float vz(vec2 u){ float q = texture2D(d, u).x; return near*far/(far-(far-near)*q); }
    float cc(float z){ return min(abs(1./foc-1./z)*foc*k, 9.); }                 // radius in pixels still missing between two lens points
    void main(){ float z0 = vz(vUv), c0 = cc(z0); vec3 s = texture2D(t, vUv).rgb; float ws = 1.;
      if (c0 > .6) for (int i=0;i<6;i++){ float an = rot + float(i)*1.0472; vec2 u = vUv + vec2(cos(an), sin(an))*c0*px*(.55 + .45*mod(float(i),2.)); float z = vz(u), w = (z > z0-.25 ? 1. : clamp(cc(z)/max(c0,.01),0.,1.)); s += min(texture2D(t, u).rgb, vec3(14.))*w; ws += w; }
      gl_FragColor = vec4(min(s/ws, vec3(14.))*a, 1.); }`, { blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor });
  const blurM = mat({ t: { value: null }, d: { value: new T.Vector2() }, th: { value: 0 } }, 'varying vec2 vUv; uniform sampler2D t; uniform vec2 d; uniform float th; void main(){ vec3 s = vec3(0.); float ws = 0.; for (int i=-12;i<=12;i++){ float q = float(i)/6.; float g = exp(-q*q); s += max(texture2D(t, vUv+d*float(i)).rgb - th, 0.)*g; ws += g; } gl_FragColor = vec4(s/ws, 1.); }');
  // print: AgX tone curve (soft highlights that lose colour like film), split toning, red halation around very bright edges, uneven grain, slight corner falloff
  const finM = mat({ t: { value: null }, b: { value: null }, tM: { value: null }, ex: { value: 1 }, seed: { value: 0 }, grain: { value: .05 }, vig: { value: .2 }, sat: { value: 1.22 }, con: { value: 1.24 }, res: { value: new T.Vector2() } }, `
    varying vec2 vUv; uniform sampler2D t, b; uniform float ex, seed, grain, vig, sat, con; uniform vec2 res;
    vec3 agx(vec3 c){ const mat3 A = mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104);
      c = clamp((log2(max(A*c, 1e-10)) + 12.47393)/16.500, 0., 1.); vec3 x2 = c*c, x4 = x2*x2; return 15.5*x4*x2 - 40.14*x4*c + 31.96*x4 - 6.868*x2*c + .4298*x2 + .1191*c - .00232; }
    vec3 eo(vec3 c){ const mat3 B = mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116); return B*c; }
    float hs(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); }
    float gn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hs(i), hs(i+vec2(1,0)), f.x), mix(hs(i+vec2(0,1)), hs(i+vec2(1,1)), f.x), f.y) - .5; }
    void main(){ vec3 c = texture2D(t, vUv).rgb; c += texture2D(b, vUv).rgb*vec3(.10,.035,.012); vec2 q = vUv-.5; q.x *= .5625; float r = length(q); c *= ex*(1.-vig*smoothstep(.12,.60,r));
      c = agx(c); float l = dot(c, vec3(.2126,.7152,.0722)); c = pow(max(c, 0.), vec3(con)); l = dot(c, vec3(.2126,.7152,.0722)); c = l + (c-l)*sat; c = eo(c); l = clamp(dot(c, vec3(.2126,.7152,.0722)), 0., 1.);
      c += mix(vec3(-.006,.004,.010), vec3(.012,.004,-.014), smoothstep(.1,.75,l));
      vec2 p = vUv*res/res.y*1920.; mat2 r1 = mat2(.799,.602,-.602,.799), r2 = mat2(.326,.946,-.946,.326), r3 = mat2(.978,-.208,.208,.978); float g = gn(r1*p/1.45+seed*17.3)*.55 + gn(r2*p/2.1+seed*9.1+40.)*.42 + gn(r3*p/3.9+seed*5.3+90.)*.26 + (hs(p+seed*3.7)-.5)*.16; float amt = grain*(.35 + 1.1*sqrt(max(l, 0.))*(1.-l)*1.6);
      c += g*amt*vec3(1.,.96,1.06); gl_FragColor = vec4(clamp(c, 0., 1.), 1.); }`);
  const run = (m, target) => { quad.material = m; R.setRenderTarget(target); R.render(qs, quadCam); };
  const size = () => { const s = R.getSize(new T.Vector2()); if (s.x === w && s.y === h) return; w = s.x; h = s.y; for (const q of [rt, acc, small, small2]) if (q) q.dispose(); const o = { type: T.HalfFloatType, depthBuffer: false }; rt = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType }); rt.depthTexture = new T.DepthTexture(w, h, T.UnsignedIntType); acc = new T.WebGLRenderTarget(w, h, { type: T.FloatType, depthBuffer: false }); small = new T.WebGLRenderTarget(w >> 2, h >> 2, o); small2 = new T.WebGLRenderTarget(w >> 2, h >> 2, o); };
  const frac = (x) => x - Math.floor(x), h1 = (i) => frac(i * .7548776662466927 + .5), h2 = (i) => frac(i * .5698402909980532 + .5), pr = (i, k) => frac((i + .5) * [.6180339887, .7548776662, .5698402910, .8191725134, .6710436067, .5497004779][k]);
  // o: {scene, camera, t, n, focus, ap (lens radius in units), center, box (half size lit area), sun:{dir,size,I,color}, fill, exposure, pose(t), shutter}
  P.expose = (o) => {
    const T0 = performance.now(); size(); const n = o.n || 32, cam = o.camera, L0 = o.scene.userData.L, c = o.center || V(0, .8, 0), q = o.box || 3, s = Object.assign({ dir: V(-.62, .58, .52), size: .020, I: 10.5, color: 0xffe3bd }, o.sun), S0 = s.dir.clone().normalize();
    const sx = new T.Vector3().crossVectors(S0, V(0, 1, 0)).normalize(), sy = new T.Vector3().crossVectors(sx, S0), wd = { win: V(...(o.win || [-.86, .34, .36])).normalize() }, sp = R.shadowMap.type; R.shadowMap.type = T.PCFShadowMap;
    for (const l of [L0.sun, L0.sky]) { Object.assign(l.shadow.camera, { left: -q, right: q, top: q, bottom: -q, near: .5, far: 40 }); l.shadow.camera.updateProjectionMatrix(); l.target.position.copy(c); }
    L0.sun.shadow.radius = 2.2; L0.sky.shadow.radius = 1; L0.sun.color.set(s.color); L0.sun.intensity = s.I; const am = o.fill == null ? 1 : o.fill; L0.hemi.color.setRGB(.55, .55, .52); L0.hemi.groundColor.setRGB(.42, .27, .16); L0.hemi.intensity = .34 * am; o.scene.environmentIntensity = o.gloss == null ? .5 : o.gloss;
    const LI = o.lights; if (LI) { L0.hemi.intensity = 0; L0.sun.shadow.radius = L0.sky.shadow.radius = 2.4; }      // real light capture (parts/echt.js): 2 of its 2n lights per exposure
    R.setRenderTarget(acc); R.setClearColor(0, 0); R.clear(); cam.aspect = W / H; const base = new T.Vector3(), rx = new T.Vector3(), ry = new T.Vector3(), rz = new T.Vector3();
    for (let i = 0; i < n; i++) {
      if (P.win) P.win.visible = true; if (o.pose) o.pose(o.t + (o.shutter ? ((i + .5) / n - .5) * o.shutter : 0));
      const a = i * GA, ds = Math.sqrt((i + .5) / n), u = 1 - 1.18 * pr(i, 0), az = TAU * pr(i, 1), sr = Math.sqrt(1 - u * u), d = V(sr * Math.cos(az), u, sr * Math.sin(az));
      L0.sun.position.copy(c).addScaledVector(S0, 18).addScaledVector(sx, Math.cos(a) * ds * s.size * 18).addScaledVector(sy, Math.sin(a) * ds * s.size * 18);
      if (LI) { [L0.sun, L0.sky].forEach((l, j) => { const q = LI[(i * 2 + j) % LI.length]; l.position.copy(c).addScaledVector(q.d, 18); l.color.setRGB(...q.c); l.intensity = n; }); if (o.each) o.each(i, n); } else { const rad = sky(d, wd); L0.sky.color.setRGB(...rad); L0.sky.intensity = TAU * 1.18 * am * .5; L0.sky.position.copy(c).addScaledVector(d, 18); }
      cam.updateProjectionMatrix(); cam.updateMatrixWorld(); base.copy(cam.position); cam.matrixWorld.extractBasis(rx, ry, rz);
      const la = TAU * pr(i, 2), lr = Math.sqrt(pr(i, 3)) * (o.ap || 0), ox = Math.cos(la) * lr, oy = Math.sin(la) * lr, e = cam.projectionMatrix.elements, f = o.focus || 5;
      const g1 = Math.sqrt(-2 * Math.log(1 - .98 * pr(i, 4))) * .46, g2 = TAU * pr(i, 5);
      e[8] = -e[0] * ox / f - g1 * Math.cos(g2) * 2 / w; e[9] = -e[5] * oy / f - g1 * Math.sin(g2) * 2 / h;
      cam.position.addScaledVector(rx, ox).addScaledVector(ry, oy); cam.updateMatrixWorld(); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
      R.setRenderTarget(rt); R.setClearColor(0x05070a, 1); R.clear(); R.render(o.scene, cam); cam.position.copy(base);
      R.autoClear = false; { const U = addM.uniforms; U.t.value = rt.texture; U.d.value = rt.depthTexture; U.a.value = 1 / n; U.near.value = cam.near; U.far.value = cam.far; U.foc.value = f; U.k.value = (o.ap || 0) * e[5] * h * .5 / f * 1.25 / Math.sqrt(n) * Math.sqrt(2) * (o.gap == null ? 1 : o.gap); U.px.value.set(1 / w, 1 / h); U.rot.value = i * GA; run(addM, acc); } R.autoClear = true;
    }
    cam.updateProjectionMatrix(); cam.updateMatrixWorld(); R.shadowMap.type = sp;
    const B = blurM.uniforms; B.t.value = acc.texture; B.th.value = 1.6; B.d.value.set(1.6 / (w >> 2), 0); run(blurM, small); B.t.value = small.texture; B.th.value = 0; B.d.value.set(0, 1.6 / (h >> 2)); run(blurM, small2);
    const F = finM.uniforms; F.t.value = acc.texture; F.b.value = small2.texture; F.ex.value = o.exposure || 1; F.seed.value = Math.round((o.t || 0) * 12) % 97; F.res.value.set(w, h); for (const k of ['grain', 'vig', 'sat', 'con']) if (o[k] != null) F[k].value = o[k]; run(finM, null);
    if (P.dbg) { const g = R.getContext(); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array(4)); console.error(`exposure n=${n} ${w}x${h}: ${((performance.now() - T0) / 1000).toFixed(1)} s, tris ${R.info.render.triangles}`); }
    return R.domElement; };
  P.dbg = 0;                                                               // 1 = print the exposure time of every picture
  P.shot = (ctx, o) => { const el = P.expose(o); ctx.drawImage(el, 0, 0, W, H); };
  P.twos = (t, fps = 12) => Math.floor(t * fps + 1e-4) / fps;            // stop-motion clock: models move 12 times a second, the camera may move freely

  // ---------------------------------------------------------------- hand lettering
  const cv = (W0, H0) => { const c = document.createElement('canvas'); c.width = W0; c.height = H0; return c; };
  // chalk on slate: draw(g) paints white lines or text; the board's tooth eats into it
  P.chalkTex = (W0, H0, draw, o = {}) => { const c = cv(W0, H0), g = c.getContext('2d'), k = cv(W0, H0), kg = k.getContext('2d'); draw(kg);
    const m = cv(W0, H0), mg = m.getContext('2d'); mg.drawImage(k, 0, 0); mg.globalCompositeOperation = 'source-in'; mg.fillStyle = mg.createPattern(img.mottle, 'repeat'); mg.fillRect(0, 0, W0, H0);
    const id = kg.getImageData(0, 0, W0, H0), a = id.data; let sd = 5; const n = cv(512, 512).getContext('2d'); n.drawImage(img.plaster, 0, 0, 512, 512); const N = n.getImageData(0, 0, 512, 512).data;
    for (let y = 0; y < H0; y++) for (let x = 0; x < W0; x++) { const i = (y * W0 + x) * 4; if (!a[i + 3]) continue; sd = (sd * 16807) % 2147483647; const q = N[((y * 2 % 512) * 512 + (x * 2 % 512)) * 4] / 255 + (sd / 2147483647 - .5) * .5; a[i + 3] *= Math.max(.12, Math.min(1, (q - .30) * 3.1)); }
    kg.putImageData(id, 0, 0);
    if (o.bg !== false) { g.fillStyle = '#333'; g.drawImage(img.board, 0, 0, W0, H0); g.globalAlpha = .10; g.filter = 'blur(26px)'; g.drawImage(m, 10, 14); g.filter = 'none'; g.globalAlpha = .93; } g.drawImage(k, 0, 0); g.globalAlpha = 1;
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
  // paper label as caption: ink on a cut card, one line, no outline, no glow; act = index of the spoken word (pencil underline)
  P.label = (ctx, txt, o = {}) => { const s = o.size || 62, y = o.y || 1330, cx = o.x || 470, rot = o.rot == null ? -.012 : o.rot; ctx.save(); ctx.translate(cx, y); ctx.rotate(rot); ctx.font = `${o.weight || 650} ${s}px "Libre Franklin"`; ctx.letterSpacing = '-0.6px'; const ws = txt.split(' '), sp = ctx.measureText(' ').width, mw = ws.map(q => ctx.measureText(q).width), tw = mw.reduce((a, b) => a + b, 0) + sp * (ws.length - 1), pw = tw + s * 1.05, ph = s * 1.62;
    const cut = (g) => { g.beginPath(); g.moveTo(-pw / 2 + 2, -ph / 2 + 3); g.lineTo(pw / 2 - 3, -ph / 2 - 1); g.lineTo(pw / 2 + 1, ph / 2 - 3); g.lineTo(-pw / 2 - 2, ph / 2 + 1); g.closePath(); };
    { const c = cv(Math.ceil(pw + 160), Math.ceil(ph + 160)), g = c.getContext('2d'); g.translate(c.width / 2, c.height / 2); for (const [b, oy, al] of [[17, 18, .42], [3.5, 5, .50]]) { g.save(); g.filter = `blur(${b}px)`; g.translate(4, oy); g.fillStyle = `rgba(16,10,6,${al})`; cut(g); g.fill(); g.restore(); } ctx.drawImage(c, -c.width / 2, -c.height / 2); }
    ctx.save(); cut(ctx); ctx.clip(); ctx.fillStyle = '#f6f0e2'; ctx.fillRect(-pw, -ph, pw * 2, ph * 2); ctx.globalAlpha = .9; ctx.globalCompositeOperation = 'multiply'; ctx.drawImage(img.paper, 200, 160, pw * .8, ph * .8, -pw / 2 - 4, -ph / 2 - 4, pw + 8, ph + 8); ctx.restore();
    let x = -tw / 2; ctx.textBaseline = 'alphabetic'; ws.forEach((q, i) => { if (i === o.act) { ctx.strokeStyle = 'rgba(168,58,36,.88)'; ctx.lineWidth = s * .085; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x - 4, s * .50); ctx.bezierCurveTo(x + mw[i] * .3, s * .43, x + mw[i] * .7, s * .56, x + mw[i] + 5, s * .46); ctx.stroke(); } ctx.fillStyle = '#211c18'; ctx.fillText(q, x, s * .345); x += mw[i] + sp; }); ctx.restore(); };
})();
