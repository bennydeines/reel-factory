/* kit3d.js - deterministic 3D studio on top of three.js (window.THREE from vendor/three.bundle.js).
   K.shot(ctx, {scene, camera, ...}) renders one WebGL frame and paints it into the 2D scene layer, so titles,
   callouts, captions and transitions of the canvas engine keep working on top of real 3D.
   Everything must be a pure function of time: no state between frames (4 workers render different parts). */
(function () {
  const T = window.THREE, W = 1080, H = 1920;
  const K = window.K = { T, W, H };
  const V = K.V = (x, y, z) => new T.Vector3(x, y, z);
  const TAU = Math.PI * 2;

  // ---------------------------------------------------------------- renderer
  const R = K.renderer = new T.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  R.setPixelRatio(1);
  R.toneMapping = T.NoToneMapping;            // tone mapping happens in the final pass
  R.shadowMap.enabled = true;
  R.shadowMap.type = T.PCFShadowMap;
  R.localClippingEnabled = true;
  K.gpu = (() => { const g = R.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : ''; })();

  let rtMain, rtAO, rtMix, rtDof, bloom, w = W, h = H;
  K.resize = (s) => {
    w = Math.round(W * s); h = Math.round(H * s);
    R.setSize(w, h, false);
    for (const r of [rtMain, rtAO, rtMix, rtDof]) if (r) r.dispose();
    rtMain = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, samples: 4 });
    rtMain.depthTexture = new T.DepthTexture(w, h, T.FloatType);
    rtAO = new T.WebGLRenderTarget(w >> 1, h >> 1, { type: T.UnsignedByteType, depthBuffer: false });
    rtMix = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, depthBuffer: false });
    rtDof = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, depthBuffer: false });
    bloom = new T.UnrealBloomPass(new T.Vector2(w / 2, h / 2), 0.4, 0.55, 1.0);
    bloom.setSize(w / 2, h / 2);
  };

  // ---------------------------------------------------------------- full-screen passes
  const quadCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quadScene = new T.Scene();
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2)); quad.frustumCulled = false; quadScene.add(quad);
  const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
  const pass = (uniforms, fragmentShader) => new T.ShaderMaterial({ uniforms, vertexShader: VS, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false });
  const run = (mat, target) => { quad.material = mat; R.setRenderTarget(target); R.render(quadScene, quadCam); };
  const DEPTH = `uniform sampler2D tDepth; uniform float near, far; uniform mat4 invP;
    float viewZ(vec2 uv){ float d = texture2D(tDepth, uv).x; return (near*far)/((far-near)*d - far); }
    vec3 viewPos(vec2 uv){ float d = texture2D(tDepth, uv).x; vec4 p = invP*vec4(vec3(uv, d)*2.-1., 1.); return p.xyz/p.w; }`;

  const aoMat = pass({ tDepth: { value: null }, near: { value: .1 }, far: { value: 100 }, invP: { value: new T.Matrix4() }, proj: { value: new T.Matrix4() }, radius: { value: .3 }, res: { value: new T.Vector2() } }, `
    varying vec2 vUv; ${DEPTH} uniform mat4 proj; uniform float radius; uniform vec2 res;
    float ign(vec2 p){ return fract(52.9829189*fract(dot(p, vec2(0.06711056,0.00583715)))); }
    void main(){
      vec3 p = viewPos(vUv);
      if (-p.z > far*.9) { gl_FragColor = vec4(1.); return; }
      vec2 px = 1./res;
      vec3 dx1 = viewPos(vUv+vec2(px.x,0.))-p, dx2 = p-viewPos(vUv-vec2(px.x,0.));
      vec3 dy1 = viewPos(vUv+vec2(0.,px.y))-p, dy2 = p-viewPos(vUv-vec2(0.,px.y));
      vec3 n = normalize(cross(abs(dx1.z)<abs(dx2.z)?dx1:dx2, abs(dy1.z)<abs(dy2.z)?dy1:dy2));
      float rs = radius*proj[1][1]*.5/(-p.z);       // radius in uv.y
      rs = min(rs, .09);
      float a0 = ign(gl_FragCoord.xy)*6.2831853, occ = 0.;
      for (int i=0;i<12;i++){
        float k = (float(i)+.5)/12., a = a0 + float(i)*2.39996;
        vec2 o = vec2(cos(a)*res.y/res.x, sin(a))*rs*sqrt(k);
        vec3 d = viewPos(vUv+o)-p; float l = length(d);
        occ += max(0., dot(n, d)/max(l,1e-4) - .08) * smoothstep(radius*1.6, radius*.2, l);
      }
      gl_FragColor = vec4(vec3(clamp(1. - occ/12.*2.1, 0., 1.)), 1.);
    }`);

  const mixMat = pass({ tColor: { value: null }, tAO: { value: null }, tDepth: { value: null }, near: { value: .1 }, far: { value: 100 }, invP: { value: new T.Matrix4() }, px: { value: new T.Vector2() }, ao: { value: 1 } }, `
    varying vec2 vUv; uniform sampler2D tColor, tAO; uniform vec2 px; uniform float ao; ${DEPTH}
    void main(){
      vec4 c = texture2D(tColor, vUv); float z = viewZ(vUv), s = 0., ws = 0.;
      for (int y=-1;y<=1;y++) for (int x=-1;x<=1;x++){ vec2 u = vUv+vec2(float(x),float(y))*px*2.6; float wz = 1./(1.+abs(viewZ(u)-z)*30.); s += texture2D(tAO,u).x*wz; ws += wz; }
      float o = mix(1., s/ws, ao), l = max(c.r, max(c.g, c.b));
      o = mix(o, 1., smoothstep(1.2, 3., l));       // glowing things are not darkened
      gl_FragColor = vec4(min(c.rgb*o, vec3(9.)), 1.);   // clamp: tiny highlights must not flood the frame
    }`);

  const dofMat = pass({ tColor: { value: null }, tDepth: { value: null }, near: { value: .1 }, far: { value: 100 }, invP: { value: new T.Matrix4() }, focus: { value: 5 }, range: { value: .6 }, maxR: { value: 14 }, res: { value: new T.Vector2() } }, `
    varying vec2 vUv; uniform sampler2D tColor; uniform float focus, range, maxR; uniform vec2 res; ${DEPTH}
    float coc(float z){ float d = abs(-z-focus); return clamp((d-range)/(range*3.+.15*focus), 0., 1.); }
    void main(){
      float zc = viewZ(vUv), c0 = coc(zc); vec3 col = texture2D(tColor, vUv).rgb; float tot = 1.;
      float r = maxR*res.y/1920.;
      for (int i=1;i<=32;i++){
        float k = sqrt(float(i)/32.), a = float(i)*2.39996323;
        vec2 u = vUv + vec2(cos(a), sin(a))*k*r/res; float z = viewZ(u), c = coc(z);
        float use = (z > zc) ? c : c0;              // nearer blurry things bleed over, sharp ones do not
        float wt = smoothstep(k-.12, k+.05, use);
        col += min(texture2D(tColor, u).rgb, vec3(12.))*wt; tot += wt;
      }
      gl_FragColor = vec4(col/tot, 1.);
    }`);

  const finMat = pass({ tColor: { value: null }, uTime: { value: 0 }, exposure: { value: 1 }, vig: { value: .34 }, sat: { value: 1.1 }, res: { value: new T.Vector2() }, ca: { value: 0 } }, `
    varying vec2 vUv; uniform sampler2D tColor; uniform float uTime, exposure, vig, sat, ca; uniform vec2 res;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + uTime*7.13)*43758.5453); }
    vec3 RRT(vec3 v){ vec3 a = v*(v+.0245786)-.000090537, b = v*(.983729*v+.4329510)+.238081; return a/b; }
    vec3 aces(vec3 c){ const mat3 A = mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777), B = mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); return clamp(B*RRT(A*c),0.,1.); }
    void main(){
      vec2 q = vUv-.5, o = q*ca; vec3 c = vec3(texture2D(tColor, vUv+o).r, texture2D(tColor, vUv).g, texture2D(tColor, vUv-o).b);
      c = aces(c*exposure/.6*.9);
      float l = dot(c, vec3(.2126,.7152,.0722)); c = max(vec3(0.), mix(vec3(l), c, sat));
      q.x *= .5625; c *= 1.-vig*smoothstep(.2,.62,length(q));
      c = mix(c*12.92, 1.055*pow(c, vec3(1./2.4))-.055, step(.0031308, c));
      c += (h(vUv*res)-.5)*.016;
      gl_FragColor = vec4(c, 1.);
    }`);

  // o: {scene, camera, t, ao=1, aoRadius=.25, dof:{focus, range, max}, bloom:{strength, radius, threshold}, exposure, sat, vig, ca}
  K.render = (o) => {
    const cam = o.camera; cam.aspect = W / H; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const set = (m, src) => { const u = m.uniforms; if (u.tDepth) { u.tDepth.value = rtMain.depthTexture; u.near.value = cam.near; u.far.value = cam.far; u.invP.value.copy(cam.projectionMatrixInverse); } if (u.tColor) u.tColor.value = src; };
    R.setRenderTarget(rtMain); R.clear(); R.render(o.scene, cam);
    let cur = rtMain;
    if (o.ao !== 0) {
      set(aoMat); aoMat.uniforms.proj.value.copy(cam.projectionMatrix); aoMat.uniforms.radius.value = o.aoRadius || .25; aoMat.uniforms.res.value.set(w >> 1, h >> 1); run(aoMat, rtAO);
      set(mixMat, cur.texture); mixMat.uniforms.tAO.value = rtAO.texture; mixMat.uniforms.px.value.set(1 / w, 1 / h); mixMat.uniforms.ao.value = o.ao == null ? 1 : o.ao; run(mixMat, rtMix); cur = rtMix;
    }
    if (o.dof) {
      set(dofMat, cur.texture); const u = dofMat.uniforms; u.focus.value = o.dof.focus; u.range.value = o.dof.range || .5; u.maxR.value = o.dof.max || 14; u.res.value.set(w, h);
      run(dofMat, rtDof); cur = rtDof;
    }
    const b = Object.assign({ strength: .2, radius: .5, threshold: 3.2 }, o.bloom);
    if (b.strength > 0) { bloom.strength = b.strength; bloom.radius = b.radius; bloom.threshold = b.threshold; R.autoClear = false; bloom.render(R, null, cur, 0, false); R.autoClear = true; }
    const f = finMat.uniforms; set(finMat, cur.texture); f.uTime.value = o.t || 0; f.exposure.value = o.exposure || 1; f.vig.value = o.vig == null ? .34 : o.vig; f.sat.value = o.sat || 1.1; f.ca.value = o.ca || 0; f.res.value.set(w, h);
    run(finMat, null);
    return R.domElement;
  };
  // paints one frame; o.pose(t) sets the scene for time t; o.mb = sub-frames for motion blur over o.shutter seconds
  K.shot = (ctx, o) => {
    const n = Math.max(1, o.mb | 0), sh = o.shutter || 1 / 60;
    for (let i = 0; i < n; i++) {
      if (o.pose) o.pose(o.t + (n > 1 ? (i / n - .5) * sh : 0));
      const el = K.render(o);
      ctx.save(); ctx.globalAlpha = (o.alpha == null ? 1 : o.alpha) / (i + 1); ctx.drawImage(el, 0, 0, W, H); ctx.restore();
    }
  };
  K.project = (v, cam) => { const p = v.clone().project(cam); return [(p.x * .5 + .5) * W, (-p.y * .5 + .5) * H, p.z]; };
  K.at = (obj, x = 0, y = 0, z = 0) => obj.localToWorld(V(x, y, z));

  // ---------------------------------------------------------------- textures (deterministic)
  const rnd = L.mulberry ? L.mulberry(4242) : (() => { let s = 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  const canvasTex = (s, draw, rep = 1, srgb = false) => {
    const c = document.createElement('canvas'); c.width = c.height = s; draw(c.getContext('2d'), s);
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rep, rep); t.anisotropy = 4; if (srgb) t.colorSpace = T.SRGBColorSpace; return t;
  };
  K.canvasTex = canvasTex;
  const noise = (g, s, n, lo, hi, r0, r1) => { for (let i = 0; i < n; i++) { const v = lo + (hi - lo) * rnd() | 0; g.fillStyle = `rgba(${v},${v},${v},.35)`; g.beginPath(); g.arc(rnd() * s, rnd() * s, r0 + rnd() * (r1 - r0), 0, TAU); g.fill(); } };
  const TX = K.tex = {
    cast: canvasTex(512, (g, s) => { g.fillStyle = '#808080'; g.fillRect(0, 0, s, s); noise(g, s, 9000, 60, 200, .8, 3.2); }, 2),
    brushed: canvasTex(512, (g, s) => { g.fillStyle = '#8a8a8a'; g.fillRect(0, 0, s, s); for (let i = 0; i < 2600; i++) { const v = 90 + rnd() * 120 | 0; g.strokeStyle = `rgba(${v},${v},${v},.25)`; g.lineWidth = .6 + rnd() * 1.2; const y = rnd() * s, x = rnd() * s; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 60 + rnd() * 240, y); g.stroke(); } }, 1),
    smudge: canvasTex(512, (g, s) => { g.fillStyle = '#9a9a9a'; g.fillRect(0, 0, s, s); noise(g, s, 500, 70, 210, 8, 46); noise(g, s, 1500, 90, 190, 1, 4); }, 1),
  };

  // ---------------------------------------------------------------- materials
  const phys = (o) => new T.MeshPhysicalMaterial(o), std = (o) => new T.MeshStandardMaterial(o);
  K.M = {
    steel: std({ color: 0xc9ced6, metalness: 1, roughness: .3, roughnessMap: TX.brushed }),
    polished: std({ color: 0xe4e8ee, metalness: 1, roughness: .16, roughnessMap: TX.smudge }),
    forged: std({ color: 0x9aa1ab, metalness: 1, roughness: .52, bumpMap: TX.cast, bumpScale: .6 }),
    alu: std({ color: 0xb9bfc8, metalness: .95, roughness: .55, bumpMap: TX.cast, bumpScale: 1.0 }),
    aluMach: std({ color: 0xdfe3e8, metalness: 1, roughness: .28, roughnessMap: TX.brushed }),
    dark: std({ color: 0x23272e, metalness: .7, roughness: .5, bumpMap: TX.cast, bumpScale: .5 }),
    black: phys({ color: 0x0c0e12, metalness: 0, roughness: .42, clearcoat: .4, clearcoatRoughness: .3 }),
    rubber: std({ color: 0x15171a, metalness: 0, roughness: .86, bumpMap: TX.cast, bumpScale: .4 }),
    ceramic: phys({ color: 0xf4f1ea, metalness: 0, roughness: .22, clearcoat: 1, clearcoatRoughness: .08 }),
    pipe: std({ color: 0xb58a63, metalness: 1, roughness: .42, roughnessMap: TX.smudge, bumpMap: TX.cast, bumpScale: .3 }),   // heat-tinted steel
    brass: std({ color: 0xe0a83c, metalness: 1, roughness: .26, roughnessMap: TX.smudge }),
    copper: std({ color: 0xe07a45, metalness: 1, roughness: .28, roughnessMap: TX.smudge }),
    cut: phys({ color: 0xa3130d, metalness: .05, roughness: .42, clearcoat: .6, clearcoatRoughness: .25 }),   // painted section faces
    water: phys({ color: 0x1676ff, metalness: .1, roughness: .25, emissive: 0x0a3cff, emissiveIntensity: .35, clearcoat: 1 }),
    oil: phys({ color: 0xc87a10, metalness: 0, roughness: .06, transparent: true, opacity: .8, clearcoat: 1 }),
    paint: (c) => phys({ color: c, metalness: .35, roughness: .34, clearcoat: 1, clearcoatRoughness: .06 }),
    glass: phys({ color: 0x9cc8ff, metalness: 0, roughness: .06, transparent: true, opacity: .13, clearcoat: 1, side: T.DoubleSide, depthWrite: false }),
    glow: (c, i = 3) => { const k = new T.Color(c).multiplyScalar(i); return new T.MeshBasicMaterial({ color: k, toneMapped: false }); },
  };

  // ---------------------------------------------------------------- environment + stage
  const pm = new T.PMREMGenerator(R);
  const panel = (sc, pw, ph, pos, rgb) => { const m = new T.Mesh(new T.PlaneGeometry(pw, ph), new T.MeshBasicMaterial({ color: new T.Color(...rgb), side: T.DoubleSide })); m.position.set(...pos); m.lookAt(0, 0, 0); sc.add(m); };
  K.makeEnv = (kind = 'studio') => {
    const s = new T.Scene();
    const dome = new T.Mesh(new T.SphereGeometry(30, 32, 16), new T.ShaderMaterial({ side: T.BackSide, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 d; void main(){ float y = normalize(d).y; gl_FragColor = vec4(mix(vec3(.05,.06,.08), vec3(.13,.17,.25), smoothstep(-.2,.9,y)), 1.); }' }));
    s.add(dome);
    panel(s, 9, 5, [-5, 11, 7], [5, 5, 5.2]);        // big soft key
    panel(s, 2.2, 14, [13, 3, 4], [4, 3.6, 3.1]);  // warm strip right
    panel(s, 2.2, 14, [-13, 3, 1], [1.6, 2.8, 5]);   // cool strip left
    panel(s, 14, 1.6, [0, 6, -12], [3, 3.4, 4]);     // back rim
    panel(s, 6, 2, [2, -2, 13], [.7, .75, .9]);      // faint front fill
    return pm.fromScene(s, .015).texture;
  };
  let envStudio = null;
  // dark product studio: gradient backdrop, glossy floor with soft light pool, key/rim lights with shadows
  K.stage = (o = {}) => {
    const s = new T.Scene();
    envStudio = envStudio || K.makeEnv();
    s.environment = envStudio; s.environmentIntensity = o.env == null ? .85 : o.env;
    const c0 = new T.Color(o.top || 0x070b14), c1 = new T.Color(o.mid || 0x1b3560), c2 = new T.Color(o.low || 0x05070c);
    const back = new T.Mesh(new T.SphereGeometry(60, 48, 24), new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, uniforms: { a: { value: c0 }, b: { value: c1 }, c: { value: c2 }, k: { value: o.glow == null ? 1 : o.glow }, dir: { value: V(...(o.glowDir || [0, .06, -1])).normalize() } },
      vertexShader: 'varying vec3 d; void main(){ d = (modelMatrix*vec4(position,0.)).xyz; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying vec3 d; uniform vec3 a,b,c,dir; uniform float k; void main(){ vec3 n = normalize(d); float g = pow(max(0., dot(n, dir)), 5.); vec3 q = mix(c, a, smoothstep(-.25,.35,n.y)); gl_FragColor = vec4(q + b*g*k*.55, 1.); }' }));
    back.renderOrder = -10; back.frustumCulled = false; s.add(back); s.userData.back = back;
    if (o.floor !== false) {
      const fl = new T.Mesh(new T.CircleGeometry(40, 64), std({ color: o.floorColor || 0x10151f, metalness: o.floorMetal == null ? .35 : o.floorMetal, roughness: o.floorRough || .34, roughnessMap: TX.smudge, transparent: true, alphaMap: K.radialAlpha() }));
      fl.rotation.x = -Math.PI / 2; fl.position.y = o.floorY || 0; fl.receiveShadow = true; s.add(fl); s.userData.floor = fl;
    }
    const key = new T.DirectionalLight(o.keyColor || 0xfff7ee, o.key == null ? 2.6 : o.key);
    key.position.set(...(o.keyPos || [-4, 8, 6])); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
    const q = o.shadow || 5; Object.assign(key.shadow.camera, { left: -q, right: q, top: q, bottom: -q, near: .5, far: 30 });
    key.shadow.bias = -.0004; key.shadow.normalBias = .02; key.shadow.radius = 5;
    s.add(key, key.target); s.userData.key = key;
    if (o.front) { const fr = new T.DirectionalLight(0xe8f0ff, o.front); fr.position.set(...(o.frontPos || [2, 3, 9])); s.add(fr); }
    const rimA = new T.DirectionalLight(0x4d8dff, o.rim == null ? 3 : o.rim); rimA.position.set(...(o.rimA || [-7, 3, -6])); s.add(rimA);
    const rimB = new T.DirectionalLight(o.rimBColor || 0xff8a3c, o.rimBI == null ? (o.rim == null ? 3 : o.rim) * .7 : o.rimBI); rimB.position.set(...(o.rimB || [7, 4, -5])); s.add(rimB);
    return s;
  };
  let _ra = null;
  K.radialAlpha = () => _ra || (_ra = canvasTex(256, (g, s) => { const q = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); q.addColorStop(0, '#fff'); q.addColorStop(.18, '#ddd'); q.addColorStop(.5, '#000'); g.fillStyle = q; g.fillRect(0, 0, s, s); }));

  // ---------------------------------------------------------------- camera
  K.cam = (fov = 30, near = .1, far = 120) => new T.PerspectiveCamera(fov, W / H, near, far);
  // keys: [[t, [px,py,pz], [lx,ly,lz], fov?, ease?], ...]; smooth Catmull-Rom through the keys, no stops in between
  K.camPath = (cam, keys, t, o = {}) => {
    const n = keys.length; let i = 0; while (i < n - 2 && t >= keys[i + 1][0]) i++;
    const a = keys[i], b = keys[Math.min(n - 1, i + 1)], u0 = b[0] > a[0] ? L.clamp((t - a[0]) / (b[0] - a[0])) : 1;
    const u = n === 2 || b[4] ? (L.E[b[4] || 'inOutCubic'])(u0) : u0;
    const p0 = keys[Math.max(0, i - 1)], p3 = keys[Math.min(n - 1, i + 2)];
    const cr = (g) => { const [v0, v1, v2, v3] = [g(p0), g(a), g(b), g(p3)], d = b[0] - a[0] || 1;
      const m1 = i > 0 ? (v2 - v0) / (b[0] - p0[0]) * d : 0, m2 = i < n - 2 ? (v3 - v1) / (p3[0] - a[0]) * d : 0;
      if (b[4] || n === 2) return v1 + (v2 - v1) * u;
      const u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * v1 + (u3 - 2 * u2 + u) * m1 + (3 * u2 - 2 * u3) * v2 + (u3 - u2) * m2; };
    const P = V(cr(k => k[1][0]), cr(k => k[1][1]), cr(k => k[1][2])), Q = V(cr(k => k[2][0]), cr(k => k[2][1]), cr(k => k[2][2]));
    const hh = o.hand == null ? .012 : o.hand;      // tiny hand-held drift keeps the shot alive
    P.x += Math.sin(t * 1.3) * hh; P.y += Math.sin(t * 1.7 + 1) * hh; Q.x += Math.sin(t * 1.1 + 2) * hh * .5;
    if (o.shake) { P.x += Math.sin(t * 71) * o.shake; P.y += Math.sin(t * 83 + 1) * o.shake; Q.x += Math.sin(t * 67 + 2) * o.shake * .6; Q.y += Math.sin(t * 91) * o.shake * .6; }
    cam.position.copy(P); cam.up.set(Math.sin(o.roll || 0), Math.cos(o.roll || 0), 0); cam.lookAt(Q); cam.fov = cr(k => k[3] || 30); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    return { dist: P.distanceTo(Q), pos: P, look: Q };
  };

  // ---------------------------------------------------------------- geometry helpers
  K.mesh = (g, m, o = {}) => { const x = new T.Mesh(g, m); x.castShadow = o.cast !== false; x.receiveShadow = o.receive !== false; if (o.p) x.position.set(...o.p); if (o.r) x.rotation.set(...o.r); if (o.s) x.scale.set(...(Array.isArray(o.s) ? o.s : [o.s, o.s, o.s])); return x; };
  K.cyl = (r, l, m, o = {}) => K.mesh(new T.CylinderGeometry(o.r2 == null ? r : o.r2, r, l, o.seg || 48, 1, !!o.open), m, o);
  K.box = (x, y, z, m, o = {}) => K.mesh(new T.RoundedBoxGeometry(x, y, z, 3, o.rad == null ? Math.min(x, y, z) * .12 : o.rad), m, o);
  // profile [[radius, y], ...] in any direction; orientation is fixed so that faces point outwards (needed for booleans)
  K.lathe = (pts, m, o = {}) => { let a = 0; pts.forEach((q, i) => { const n = pts[(i + 1) % pts.length]; a += q[0] * n[1] - n[0] * q[1]; }); if (a < 0) pts = pts.slice().reverse(); return K._lathe(pts, m, o); };
  K._lathe = (pts, m, o = {}) => K.mesh(new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), o.seg || 64), m, o);
  K.shape = (pts, holes = []) => { const s = new T.Shape(pts.map(p => new T.Vector2(p[0], p[1]))); for (const q of holes) s.holes.push(new T.Path(q.map(p => new T.Vector2(p[0], p[1])))); return s; };
  K.circle = (x, y, r, n = 32) => Array.from({ length: n }, (_, i) => [x + Math.cos(-i / n * TAU) * r, y + Math.sin(-i / n * TAU) * r]);
  K.extrude = (shape, depth, m, o = {}) => { const bv = o.bevel == null ? .012 : o.bevel; const g = new T.ExtrudeGeometry(shape, { depth: depth - bv * 2, bevelEnabled: bv > 0, bevelSize: bv, bevelThickness: bv, bevelSegments: 2, curveSegments: o.curve || 24 }); g.translate(0, 0, -(depth - bv * 2) / 2); return K.mesh(g, m, o); };
  // closed (capped) tube along points - watertight, so it can be used for boolean cuts
  K.tubeGeo = (pts, r, seg = 48, rs = 24, closedEnds = true) => {
    const cv = new T.CatmullRomCurve3(pts.map(p => V(...p))), rad = typeof r === 'function' ? r : () => r;
    const fr = cv.computeFrenetFrames(seg, false), pos = [], uv = [], idx = [];
    for (let i = 0; i <= seg; i++) { const u = i / seg, c = cv.getPointAt(u), R0 = rad(u); for (let j = 0; j <= rs; j++) { const a = j / rs * TAU; const n = fr.normals[i].clone().multiplyScalar(Math.cos(a)).addScaledVector(fr.binormals[i], Math.sin(a)); pos.push(c.x + n.x * R0, c.y + n.y * R0, c.z + n.z * R0); uv.push(u * 4, j / rs); } }
    for (let i = 0; i < seg; i++) for (let j = 0; j < rs; j++) { const a = i * (rs + 1) + j, b = a + rs + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    if (closedEnds) for (const [i, flip] of [[0, true], [seg, false]]) { const c = cv.getPointAt(i / seg), k = pos.length / 3; pos.push(c.x, c.y, c.z); uv.push(0, 0); for (let j = 0; j < rs; j++) { const a = i * (rs + 1) + j; flip ? idx.push(k, a + 1, a) : idx.push(k, a, a + 1); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); g.userData.curve = cv; return g;
  };
  // boolean modelling: K.csg(base, [[op, mesh], ...]) with real materials on the cut faces
  const ev = new T.Evaluator(); ev.useGroups = true;
  const toBrush = (m) => { m.updateMatrixWorld(true); const g = m.geometry.clone().applyMatrix4(m.matrixWorld); if (!Array.isArray(m.material)) g.clearGroups(); const b = new T.Brush(g, m.material); b.updateMatrixWorld(true); return b; };
  K.csg = (base, ops) => {
    let cur = toBrush(base);
    for (const [op, m] of ops) { cur = ev.evaluate(cur, toBrush(m), op === 'add' ? T.ADDITION : op === 'and' ? T.INTERSECTION : T.SUBTRACTION); }
    const out = new T.Mesh(cur.geometry, cur.material); out.castShadow = out.receiveShadow = true; return out;
  };
  K.spring = (r, len, turns, wire, m) => { const pts = []; for (let i = 0; i <= turns * 18; i++) { const u = i / (turns * 18), a = u * turns * TAU; const fl = Math.min(1, Math.min(u, 1 - u) * turns * 1.0); const y = (u < .5 ? 1 : -1) * 0 + u * len; pts.push(V(Math.cos(a) * r, y * 1 + (1 - fl) * 0, Math.sin(a) * r)); } return K.mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), turns * 18, wire, 8), m); };
  K.gear = (r, teeth, th, depth, m, o = {}) => { const pts = []; for (let i = 0; i < teeth; i++) for (const [f, q] of [[0, 0], [.22, 0], [.34, 1], [.64, 1], [.78, 0]]) { const a = (i + f) / teeth * TAU; const R0 = r + q * th; pts.push([Math.cos(a) * R0, Math.sin(a) * R0]); } return K.extrude(K.shape(pts, o.holes || []), depth, m, { bevel: .006, ...o }); };
  K.instances = (geo, mat, mats) => { const m = new T.InstancedMesh(geo, mat, mats.length); mats.forEach((q, i) => m.setMatrixAt(i, q)); m.castShadow = m.receiveShadow = true; m.instanceMatrix.needsUpdate = true; m.frustumCulled = false; return m; };

  // ---------------------------------------------------------------- glow sprites and particles
  const glowTex = canvasTex(128, (g, s) => { const q = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(.25, 'rgba(255,255,255,.55)'); q.addColorStop(.6, 'rgba(255,255,255,.12)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, s, s); });
  const puffTex = canvasTex(128, (g, s) => { for (let i = 0; i < 60; i++) { const a = rnd() * TAU, d = rnd() * s * .27, r = s * (.08 + rnd() * .14); const x = s / 2 + Math.cos(a) * d, y = s / 2 + Math.sin(a) * d; const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(255,255,255,.16)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, s, s); } });
  K.sprite = (color, size, o = {}) => { const c = new T.Color(color).multiplyScalar(o.gain || 1); const s = new T.Sprite(new T.SpriteMaterial({ map: o.puff ? puffTex : glowTex, color: c, transparent: true, depthWrite: false, depthTest: o.depth !== false, blending: o.normal ? T.NormalBlending : T.AdditiveBlending, opacity: o.opacity == null ? 1 : o.opacity, toneMapped: false })); s.scale.setScalar(size); return s; };
  // point cloud whose particles are set every frame by fn(i, out) -> out = {x,y,z,size,r,g,b,a}
  K.points = (n, o = {}) => {
    const g = new T.BufferGeometry(), P = new Float32Array(n * 3), C = new Float32Array(n * 4), S = new Float32Array(n);
    g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('col', new T.BufferAttribute(C, 4)); g.setAttribute('size', new T.BufferAttribute(S, 1));
    const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: o.normal ? T.NormalBlending : T.AdditiveBlending, uniforms: { map: { value: o.puff ? puffTex : glowTex }, hh: { value: H } },
      vertexShader: 'attribute vec4 col; attribute float size; varying vec4 c; uniform float hh; void main(){ c = col; vec4 q = modelViewMatrix*vec4(position,1.); gl_Position = projectionMatrix*q; gl_PointSize = size*hh*projectionMatrix[1][1]*.5/max(.01,-q.z); }',
      fragmentShader: 'uniform sampler2D map; varying vec4 c; void main(){ float a = texture2D(map, gl_PointCoord).a*c.a; if (a < .003) discard; gl_FragColor = vec4(c.rgb, a); }' });
    const pts = new T.Points(g, m); pts.frustumCulled = false; pts.renderOrder = o.order || 5;
    const q = {};
    pts.userData.set = (fn) => { m.uniforms.hh.value = h; for (let i = 0; i < n; i++) { q.a = 0; q.size = 0; q.x = q.y = q.z = 0; q.r = q.g = q.b = 1; fn(i, q); P[i * 3] = q.x; P[i * 3 + 1] = q.y; P[i * 3 + 2] = q.z; C[i * 4] = q.r; C[i * 4 + 1] = q.g; C[i * 4 + 2] = q.b; C[i * 4 + 3] = q.a; S[i] = q.size; } for (const k of ['position', 'col', 'size']) g.attributes[k].needsUpdate = true; };
    return pts;
  };
  // floating dust that catches the light
  K.dust = (n, box, o = {}) => { const p = K.points(n, {}); p.userData.pose = (t) => p.userData.set((i, q) => { const a = L.hash(i, 1), b = L.hash(i, 2), c = L.hash(i, 3), d = L.hash(i, 4); q.x = (a - .5) * box[0] + Math.sin(t * .4 + d * 9) * .12; q.y = box[3] + ((b + t * (.008 + d * .02)) % 1) * box[1]; q.z = (c - .5) * box[2]; q.size = .012 + d * .03; q.a = (.25 + .5 * d) * (o.a || .5) * (0.6 + 0.4 * Math.sin(t * 2 + d * 30)); q.r = .75; q.g = .88; q.b = 1.1; }); return p; };

  K.resize(1);
})();
