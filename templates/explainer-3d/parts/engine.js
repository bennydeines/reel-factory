/* engine.js - parametric inline petrol engine (DOHC, chain drive) with exact slider-crank kinematics.
   Units: 1 = 10 cm. Crank axis = X, up = Y, intake side = +Z, exhaust side = -Z.
   const eng = Engine.build({n: 4, cut: 'z'});  scene.add(eng.group);  eng.pose(deg, t, opts)   deg = crank angle, 0..720 = one cycle
   cut 'z': museum section along the crank axis (shows all cylinders). cut 'x': section through one cylinder (n = 1). */
(function () {
  const K = window.K, T = K.T, V = K.V, M = K.M, TAU = Math.PI * 2, RAD = Math.PI / 180;
  const G = { bore: .43, R: .43, L: 1.45, crown: .30, pitch: 1.0, deck: 2.20, dome: .13, tilt: .30, seatZ: .215, camLen: 1.21 };
  const wrap = (d, p) => { d %= p; return d < 0 ? d + p : d; };
  const pinY = (th) => G.R * Math.cos(th) + Math.sqrt(G.L * G.L - Math.pow(G.R * Math.sin(th), 2));
  const crownY = (th) => pinY(th) + G.crown;
  const lift = (ph, peak, half = 116) => { let d = wrap(ph - peak + 360, 720) - 360; return Math.abs(d) < half ? Math.pow(Math.cos(d / half * Math.PI / 2), 2) : 0; };
  const PEAK_IN = 105, PEAK_EX = 615, LIFT = .15;
  const FIRE = { 4: [0, 540, 180, 360], 1: [0] };       // cycle offset per cylinder (firing order 1-3-4-2)

  const at = (m, x, y, z) => { m.position.set(x, y, z); return m; };
  const mergeT = (geos) => T.mergeGeometries(geos.map(g => { g = g.index ? g.toNonIndexed() : g; g.clearGroups(); return g; }));

  function piston() {
    const g = new T.Group(), r = G.bore - .006, c = G.crown;
    const prof = [[0, c - .035], [r * .62, c - .035], [r * .72, c], [r - .012, c], [r, c - .012]];
    for (const y of [c - .075, c - .135, c - .2]) prof.push([r, y], [r - .03, y - .001], [r - .03, y - .027], [r, y - .028]);
    prof.push([r, -.26], [r - .012, -.28], [r - .06, -.28], [r - .06, -.02], [0, -.02]);
    const body = K.lathe(prof, M.aluMach, { seg: 72 });
    const cut1 = K.box(.4, .34, 1.2, M.alu, { p: [r + .08, -.17, 0], rad: .04 }), cut2 = K.box(.4, .34, 1.2, M.alu, { p: [-r - .08, -.17, 0], rad: .04 });
    const hole = K.cyl(.1, 1.2, M.steel, { r: [0, 0, Math.PI / 2] });
    g.add(K.csg(body, [['sub', cut1], ['sub', cut2], ['sub', hole]]));
    for (const y of [c - .089, c - .149, c - .214]) g.add(K.mesh(new T.TorusGeometry(r - .012, .0155, 8, 72), y > c - .1 ? M.polished : M.steel, { r: [Math.PI / 2, 0, 0], p: [0, y, 0] }));
    g.add(K.cyl(.098, .60, M.polished, { r: [0, 0, Math.PI / 2] }));
    return g;
  }
  function rod() {
    const g = new T.Group(), Lr = G.L, big = .285, sm = .165, pts = [];
    const arc = (cx, cy, r, a0, a1, n = 18) => { for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } };
    arc(0, 0, big, Math.PI * .68, Math.PI * 2.32, 30); pts.push([.105, .42], [.075, Lr - .3]); arc(0, Lr, sm, -Math.PI * .3, Math.PI * 1.3, 24); pts.push([-.075, Lr - .3], [-.105, .42]);
    const rec = [[.062, .44], [.042, Lr - .28], [-.042, Lr - .28], [-.062, .44]];
    g.add(K.extrude(K.shape(pts, [K.circle(0, 0, .205, 40), K.circle(0, Lr, .1, 32), rec]), .17, M.forged, { bevel: .014 }));
    g.add(K.extrude(K.shape([[.07, .4], [.05, Lr - .26], [-.05, Lr - .26], [-.07, .4]]), .06, M.forged, { bevel: 0 }));
    for (const s of [-1, 1]) { g.add(K.cyl(.045, .5, M.steel, { p: [s * .25, 0, 0], seg: 6 })); g.add(K.box(.12, .34, .15, M.forged, { p: [s * .235, 0, 0], rad: .02 })); }
    g.add(K.box(.62, .008, .175, M.black, { p: [0, 0, 0], rad: .001 }));
    const w = new T.Group(); g.rotation.y = Math.PI / 2; w.add(g); return w;
  }
  function crank(n, flywheel = true) {
    const g = new T.Group(), p = G.pitch, x0 = -(n - 1) / 2 * p, throws = n === 4 ? [0, Math.PI, Math.PI, 0] : Array(n).fill(0);
    const web = (() => { const q = [], arc = (cx, cy, r, a0, a1, k) => { for (let i = 0; i <= k; i++) { const a = a0 + (a1 - a0) * i / k; q.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } }; arc(0, G.R, .27, -.15, Math.PI + .15, 18); q.push([-.33, .06]); arc(0, 0, .7, Math.PI * 1.08, Math.PI * 1.92, 26); q.push([.33, .06]); return K.shape(q); })();
    for (let i = 0; i < n; i++) {
      const t = new T.Group(); t.position.x = x0 + i * p; t.rotation.x = throws[i];
      t.add(K.cyl(.2, .3, M.polished, { p: [0, G.R, 0], r: [0, 0, Math.PI / 2] }));
      for (const s of [-1, 1]) { const w = K.extrude(web, .15, M.forged, { bevel: .02 }); w.rotation.y = Math.PI / 2; w.position.x = s * .2; t.add(w); t.add(K.cyl(.255, .02, M.steel, { p: [s * .118, G.R, 0], r: [0, 0, Math.PI / 2] })); }
      g.add(t);
    }
    for (let i = 0; i <= n; i++) g.add(K.cyl(.21, i === 0 || i === n ? .5 : .46, M.polished, { p: [x0 + (i - .5) * p, 0, 0], r: [0, 0, Math.PI / 2] }));
    const xe = n / 2 * p;
    if (flywheel) {
      const f = new T.Group(); f.position.x = xe + .32;
      const disc = K.lathe([[.0, -.05], [.3, -.05], [.34, -.02], [.62, -.02], [.66, -.09], [.9, -.09], [.9, .09], [.68, .09], [.66, .04], [.3, .04], [.26, .08], [0, .08]], M.forged, { r: [0, 0, -Math.PI / 2], seg: 96 }); f.add(disc);
      f.add((() => { const q = K.gear(.9, 116, .045, .09, M.steel, { bevel: .003, holes: [K.circle(0, 0, .86, 64)] }); q.rotation.y = Math.PI / 2; return q; })());
      for (let i = 0; i < 8; i++) f.add(K.cyl(.035, .05, M.brass, { p: [.09, Math.cos(i / 8 * TAU) * .18, Math.sin(i / 8 * TAU) * .18], r: [0, 0, Math.PI / 2], seg: 6 }));
      for (let i = 0; i < 6; i++) f.add(K.cyl(.05, .05, M.black, { p: [.06, Math.cos(i / 6 * TAU) * .48, Math.sin(i / 6 * TAU) * .48], r: [0, 0, Math.PI / 2] }));
      g.add(f);
    }
    return g;
  }
  function valve(kind) {
    const g = new T.Group(), rv = kind === 'in' ? .165 : .145, m = kind === 'in' ? M.polished : M.steel, mv = new T.Group();
    mv.add(K.lathe([[0, 0], [rv - .012, 0], [rv, .012], [rv, .024], [rv - .03, .05], [.07, .12], [.036, .22], [.026, .34], [.026, 1.0], [0, 1.0]], m, { seg: 40 }));
    mv.add(K.cyl(.12, .04, M.steel, { p: [0, .93, 0], r2: .1 }));
    mv.add(K.lathe([[0, 1.075], [.142, 1.075], [.15, 1.067], [.15, .90], [.14, .90], [.14, 1.05], [0, 1.05]], M.steel, { seg: 40 }));
    g.add(mv);
    const sp = K.spring(.098, 1, 6, .0165, kind === 'in' ? M.paint(0x2f7dff) : M.paint(0xff6a1f)); sp.position.y = .5; g.add(sp);
    g.add(K.cyl(.125, .03, M.steel, { p: [0, .49, 0] })); g.add(K.cyl(.045, .3, M.brass, { p: [0, .42, 0] }));
    g.userData.set = (l) => { mv.position.y = -l; sp.scale.y = .41 - l; };
    g.userData.set(0); return g;
  }
  function camshaft(n, side, off, xs, len) {
    const g = new T.Group(), p = G.pitch, x0 = -(n - 1) / 2 * p, peak = side > 0 ? PEAK_IN : PEAK_EX;
    g.add(K.cyl(.085, len, M.steel, { r: [0, 0, Math.PI / 2] }));
    const pts = []; for (let i = 0; i < 90; i++) { const a = i / 90 * TAU, d = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) / RAD; const r = .13 + (d < 58 ? LIFT * Math.pow(Math.cos(d / 58 * Math.PI / 2), 2) : 0); pts.push([-Math.sin(a) * r, Math.cos(a) * r]); }
    const lobe = K.shape(pts);
    for (let i = 0; i < n; i++) for (const x of xs) {
      const m = K.extrude(lobe, .13, M.polished, { bevel: .008 }), h = new T.Group(); m.rotation.y = Math.PI / 2; h.add(m); h.position.x = x0 + i * p + x;
      h.rotation.x = Math.PI + side * G.tilt - (off[i] + peak) * RAD / 2; g.add(h);
    }
    for (let i = 0; i <= n; i++) g.add(K.cyl(.12, .1, M.polished, { p: [x0 + (i - .5) * p, 0, 0], r: [0, 0, Math.PI / 2] }));
    return g;
  }
  function plug(coil = true) {
    const g = new T.Group();
    g.add(K.lathe([[0, -.02], [.014, -.02], [.014, .03], [0, .03]], M.copper, { seg: 16 }));
    g.add(K.lathe([[.026, 0], [.04, .05], [.04, .08], [.026, .08]], M.ceramic, { seg: 24 }));
    for (let i = 0; i < 9; i++) g.add(K.mesh(new T.TorusGeometry(.066, .009, 6, 32), M.steel, { p: [0, .02 + i * .026, 0], r: [Math.PI / 2, 0, 0] }));
    g.add(K.cyl(.064, .27, M.steel, { p: [0, .135, 0] })); g.add(K.cyl(.1, .1, M.steel, { p: [0, .32, 0], seg: 6 }));
    g.add(K.lathe([[.07, .37], [.07, .42], [.055, .45], [.055, .72], [.04, .74], [0, .74]], M.ceramic, { seg: 32 }));
    const e = K.mesh(K.tubeGeo([[.05, 0, 0], [.052, -.045, 0], [.03, -.062, 0], [-.012, -.062, 0]], .011, 20, 8), M.steel); g.add(e);
    if (coil) { g.add(K.cyl(.075, .55, M.black, { p: [0, .93, 0] })); g.add(K.box(.24, .2, .3, M.black, { p: [0, 1.28, 0], rad: .03 })); g.add(K.box(.1, .1, .12, M.paint(0xff7a1a), { p: [0, 1.28, .19], rad: .015 })); }
    return g;
  }
  // fire / mixture inside the cylinder: slices with animated noise, masked by crown, bore and roof
  const GAS_FS = `varying vec2 q; uniform float t, h, hw, dome, front, heat, dens, seed, flash; uniform vec3 cA, cB;
    float hs(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
    float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hs(i),hs(i+vec2(1,0)),f.x), mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x), f.y); }
    float fbm(vec2 p){ float s = 0., a = .5; for (int i=0;i<5;i++){ s += a*ns(p); p = p*2.03+vec2(17.3,9.1); a *= .5; } return s; }
    void main(){
      float x = q.x*hw, y = q.y*(h+dome), top = h + dome*sqrt(max(0., 1.-x*x/(hw*hw)));
      float edge = smoothstep(hw, hw-.03, abs(x))*smoothstep(top, top-.02, y)*smoothstep(0., .012, y);
      if (edge < .003) discard;
      vec2 p = vec2(x, y)*6.5 + seed*13.7; vec2 w = vec2(fbm(p+vec2(0.,-t*2.6)), fbm(p*1.1+vec2(5.2,t*1.9))); float n = fbm(p*1.25 + w*2.4 + vec2(t*.7,-t*1.5));
      float d = length(vec2(x, y-(h+dome-.05)));
      float fr = smoothstep(front+.08, front-.10, d + (n-.5)*.34);
      float rim = smoothstep(front-.26, front-.02, d+(n-.5)*.3)*fr;
      float v = clamp(n*1.55-.18, 0., 1.);
      vec3 fire = mix(vec3(.9,.07,.01), vec3(1.6,.42,.04), smoothstep(.2,.5,v)); fire = mix(fire, vec3(3.2,1.7,.45), smoothstep(.45,.78,v)); fire = mix(fire, vec3(5.,4.2,2.6), smoothstep(.72,1.,v+rim*.35));
      vec3 mist = mix(cA, cB, v)*(.35+v*.9);
      vec3 c = mix(mist*dens, fire*(heat*(.55+.6*v)+flash), fr*step(.001,front));
      float a = mix(dens*(.28+.55*v), clamp(heat*(.35+v), 0., 1.), fr*step(.001,front));
      gl_FragColor = vec4(c*edge, a*edge);
    }`;
  function gas(cut, slices = 3) {
    const g = new T.Group(), ms = [];
    for (let i = 0; i < slices; i++) {
      const u = { t: { value: 0 }, h: { value: 1 }, hw: { value: .42 }, dome: { value: G.dome }, front: { value: 0 }, heat: { value: 0 }, dens: { value: 0 }, seed: { value: i * 1.7 }, flash: { value: 0 }, cA: { value: new T.Color(0x0b3cff) }, cB: { value: new T.Color(0x7fd0ff) } };
      const m = new T.Mesh(new T.PlaneGeometry(2, 1).translate(0, .5, 0), new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, vertexShader: 'varying vec2 q; void main(){ q = vec2(position.x, position.y); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: GAS_FS }));
      const d = -.015 - i * .125, hw = Math.sqrt(.425 * .425 - d * d); u.hw.value = hw; m.scale.set(hw, 1, 1); m.position.z = d; m.renderOrder = 10 - i; m.frustumCulled = false; g.add(m); ms.push(m);
    }
    if (cut === 'x') g.rotation.y = Math.PI / 2;
    g.userData.set = (o) => { for (const m of ms) { const u = m.material.uniforms, h = Math.max(.001, G.deck - o.y0); m.position.y = o.y0; m.scale.y = h + G.dome; u.h.value = h; for (const k of ['t', 'front', 'heat', 'dens', 'flash']) u[k].value = o[k] || 0; if (o.cA) u.cA.value.set(o.cA); if (o.cB) u.cB.value.set(o.cB); m.visible = (o.heat || 0) + (o.dens || 0) + (o.flash || 0) > .004; } };
    return g;
  }

  function block(n, cut) {
    const p = G.pitch, len = n * p + .14, xc = (i) => (i - (n - 1) / 2) * p;
    const half = [[.74, G.deck], [.74, 1.02], [.80, .92], [1.0, .62], [1.0, -.34], [1.06, -.34], [1.06, -.42]];
    const prof = K.shape([...half, ...half.map(q => [-q[0], q[1]]).reverse()]);
    const body = K.extrude(prof, len, M.alu, { bevel: .015 }); body.rotation.y = Math.PI / 2;
    const cyls = (r, y0, y1, seg = 72) => mergeT(Array.from({ length: n }, (_, i) => new T.CylinderGeometry(r, r, y1 - y0, seg).translate(xc(i), (y0 + y1) / 2, 0)));
    const bores = new T.Mesh(cyls(G.bore, .3, 2.6), M.aluMach);
    // coolant jacket: joined outline of all cylinders minus the liners
    const ro = .6, ri = .49, out = [], am = Math.acos(Math.min(1, p / 2 / ro));
    for (let i = 0; i < n; i++) { const a0 = i === 0 ? Math.PI : Math.PI - am, a1 = i === n - 1 ? 0 : am; for (let k = 0; k <= 20; k++) { const a = a0 + (a1 - a0) * k / 20; out.push([xc(i) + Math.cos(a) * ro, Math.sin(a) * ro]); } }
    const ol = [...out, ...out.map(q => [q[0], -q[1]]).reverse().slice(1, -1)];
    const jk = K.extrude(K.shape(ol, Array.from({ length: n }, (_, i) => K.circle(xc(i), 0, ri, 64))), .95, M.water, { bevel: 0 }); jk.rotation.x = Math.PI / 2; jk.position.y = 1.62;
    const cavG = mergeT(Array.from({ length: n }, (_, i) => new T.CylinderGeometry(.86, .86, p - .14, 72).rotateZ(Math.PI / 2).translate(xc(i), 0, 0)));
    const ops = [['sub', new T.Mesh(cavG, M.alu)], ['sub', bores], ['sub', jk], ['sub', K.cyl(.235, len + 1, M.brass, { r: [0, 0, Math.PI / 2] })]];
    ops.push(['sub', cut === 'z' ? K.box(len + 2, 6, 3, M.cut, { p: [0, 1, 1.5], rad: .001 }) : K.box(2, 6, 4, M.cut, { p: [1, 1, 0], rad: .001 })]);
    const g = new T.Group(); g.add(K.csg(body, ops));
    // liners stay visible as bright sleeves at the section
    const zc = cut === 'z';
    for (let i = 0; i < n; i++) { const s = new T.CylinderGeometry(G.bore + .001, G.bore + .001, 1.62, 64, 1, true, zc ? Math.PI / 2 : Math.PI, Math.PI); g.add(K.mesh(s, new T.MeshStandardMaterial({ color: 0xcfd6de, metalness: 1, roughness: .3, roughnessMap: K.tex.brushed, side: T.BackSide }), { p: [xc(i), G.deck - .81, 0], cast: false })); }
    // oil pan with oil
    const pan = K.box(len, .78, 2.0, M.dark, { p: [0, -.8, 0], rad: .1 }), pin = K.box(len - .14, .8, 1.86, M.dark, { p: [0, -.72, 0], rad: .06 });
    g.add(K.csg(pan, [['sub', pin], ['sub', zc ? K.box(len + 2, 6, 3, M.cut, { p: [0, 1, 1.5], rad: .001 }) : K.box(2, 6, 4, M.cut, { p: [1, 1, 0], rad: .001 })]]));
    g.add(K.box(zc ? len - .15 : len / 2 - .07, .22, zc ? .92 : 1.84, M.oil, { p: zc ? [0, -1.0, -.465] : [-len / 4 + .03, -1.0, 0], rad: .01, cast: false }));
    if (n > 1) for (let i = 0; i < n * 2 + 1; i++) for (const y of [-.38, 2.12]) g.add(K.cyl(.045, .06, M.steel, { p: [-len / 2 + .12 + i * (len - .24) / (n * 2), y, y < 0 ? -1.07 : -.76], r: [Math.PI / 2, 0, 0], seg: 6 }));
    return g;
  }
  const portPath = (side, x = 0) => { const s = side, z = G.seatZ, y = G.deck + .1, sb = Math.sin(G.tilt), cb = Math.cos(G.tilt); return [[x, y - .06 * cb, s * (z - .06 * sb)], [x, y + .12 * cb, s * (z + .12 * sb)], [x, y + .27, s * (z + .15)], [x, y + .36, s * .62], [x, y + .41, s * .95], [x, y + .44, s * 1.35]]; };
  function head(n, cut) {
    const p = G.pitch, len = n * p + .14, xc = (i) => (i - (n - 1) / 2) * p, zc = cut === 'z', y0 = G.deck + .012, H = .74;
    const hs = [[.74, y0], [.78, y0 + .1], [.78, y0 + H - .12], [.70, y0 + H]];
    const body = K.extrude(K.shape([...hs, ...hs.map(q => [-q[0], q[1]]).reverse()]), len, M.alu, { bevel: .015 }); body.rotation.y = Math.PI / 2;
    const dome = mergeT(Array.from({ length: n }, (_, i) => new T.SphereGeometry(1, 64, 32).scale(G.bore, G.dome, G.bore).translate(xc(i), y0 - .004, 0)));
    const wells = mergeT(Array.from({ length: n }, (_, i) => new T.CylinderGeometry(.105, .105, 1.2, 40).translate(xc(i), y0 + .4 + .6, 0)));
    const thr = mergeT(Array.from({ length: n }, (_, i) => new T.CylinderGeometry(.068, .068, .6, 32).translate(xc(i), y0 + .28, 0)));
    const ops = [['sub', new T.Mesh(dome, M.aluMach)], ['sub', new T.Mesh(thr, M.steel)], ['sub', new T.Mesh(wells, M.alu)]];
    if (!zc) for (const s of [1, -1]) {
      ops.push(['sub', K.mesh(K.tubeGeo(portPath(s), (u) => .125 + .03 * u, 48, 28), s > 0 ? M.aluMach : M.dark)]);
      ops.push(['sub', K.cyl(.052, .8, M.brass, { p: [0, G.deck + .1 + Math.cos(G.tilt) * .55, s * (G.seatZ + Math.sin(G.tilt) * .55)], r: [s * G.tilt, 0, 0] })]);
      ops.push(['sub', K.box(3, .16, .13, M.water, { p: [0, y0 + .15, s * .60], rad: .05 })], ['sub', K.box(3, .13, .12, M.water, { p: [0, y0 + .6, s * .2], rad: .05 })]);
    }
    if (zc) ops.push(['sub', new T.Mesh(mergeT(Array.from({ length: n + 1 }, (_, i) => new T.BoxGeometry(i === 0 || i === n ? .12 : .26, .2, .5).translate(xc(i - .5) + (i === 0 ? .14 : i === n ? -.14 : 0), y0 + .28, 0))), M.water)]);
    ops.push(['sub', zc ? K.box(len + 2, 6, 3, M.cut, { p: [0, 2, 1.5], rad: .001 }) : K.box(2, 6, 4, M.cut, { p: [1, 2, 0], rad: .001 })]);
    const g = new T.Group(); g.add(K.csg(body, ops));
    g.add(K.box(zc ? len : len / 2, .022, zc ? .74 : 1.48, M.copper, { p: zc ? [0, G.deck + .002, -.375] : [-len / 4, G.deck + .002, 0], rad: .002 })); // head gasket (hidden inside the bore by the liner)
    g.children[g.children.length - 1].visible = false;
    if (!zc) for (const s of [1, -1]) {              // runner and exhaust pipe, cut open as well
      const y = G.deck + .1, pts = s > 0 ? [[0, y + .405, .775], [0, y + .43, 1.05], [0, y + .56, 1.5], [0, y + .86, 2.0]] : [[0, y + .405, -.775], [0, y + .42, -1.05], [0, y + .28, -1.45], [0, y - .25, -1.75], [0, y - 1.0, -1.85]];
      const e = (k) => { const q = pts.map(v => v.slice()); q[0][2] -= k * s * .02; return q; };
      g.add(K.csg(K.mesh(K.tubeGeo(pts, .20, 48, 32), s > 0 ? M.alu : M.pipe), [['sub', K.mesh(K.tubeGeo([[0, e(1)[0][1] - .004, pts[0][2] - s * .1], ...pts, pts[pts.length - 1].map((v, i) => v + (v - pts[pts.length - 2][i]) * .3)], .155, 60, 32), s > 0 ? M.aluMach : M.dark)], ['sub', K.box(2, 9, 9, M.cut, { p: [1, 2, 0], rad: .001 })]]));
      g.add(K.csg(K.cyl(.27, .06, s > 0 ? M.alu : M.pipe, { r: [Math.PI / 2, 0, 0], p: [0, y + .41, s * .81] }), [['sub', K.cyl(.155, .3, M.dark, { r: [Math.PI / 2, 0, 0], p: [0, y + .41, s * .81] })], ['sub', K.box(2, 9, 9, M.cut, { p: [1, 2, 0], rad: .001 })]]));
    }
    if (!zc) for (const s of [1, -1]) g.add(K.cyl(.05, .34, M.brass, { p: [0, G.deck + .1 + Math.cos(G.tilt) * .46, s * (G.seatZ + Math.sin(G.tilt) * .46)], r: [s * G.tilt, 0, 0] }));
    return g;
  }
  // chain / belt around circles [{y,z,r}] (outer tangents, same direction)
  function belt(cs) {
    const pts = []; const m = cs.length, seg = [];
    for (let i = 0; i < m; i++) { const a = cs[i], b = cs[(i + 1) % m], dx = b.z - a.z, dy = b.y - a.y, d = Math.hypot(dx, dy), th = Math.atan2(dy, dx), off = Math.acos((a.r - b.r) / d); const ang = th - off; seg.push({ a: ang, p: [a.z + Math.cos(ang) * a.r, a.y + Math.sin(ang) * a.r], q: [b.z + Math.cos(ang) * b.r, b.y + Math.sin(ang) * b.r] }); }
    for (let i = 0; i < m; i++) { const s = seg[i], e = seg[(i + 1) % m], c = cs[(i + 1) % m]; pts.push(s.p, s.q); let a0 = s.a, a1 = e.a; while (a1 < a0) a1 += TAU; for (let k = 1; k < 24; k++) { const a = a0 + (a1 - a0) * k / 24; pts.push([c.z + Math.cos(a) * c.r, c.y + Math.sin(a) * c.r]); } }
    return L.mkPath(pts.concat([pts[0]]));
  }

  function build(o = {}) {
    const n = o.n || 4, cut = o.cut || 'z', p = G.pitch, off = FIRE[n], x0 = -(n - 1) / 2 * p, xs = cut === 'z' ? [-.2, .2] : [0];
    const g = new T.Group(), E = { group: g, G, n, cyl: [] };
    E.block = block(n, cut); E.head = head(n, cut); g.add(E.block, E.head);
    E.crank = crank(n, n > 1); g.add(E.crank);
    const seatY = G.deck + .1, cy = seatY + Math.cos(G.tilt) * G.camLen, cz = G.seatZ + Math.sin(G.tilt) * G.camLen;
    E.cams = [1, -1].map(s => { const c = camshaft(n, s, off, xs, n * p + (n > 1 ? .55 : .5)); c.position.set(n > 1 ? 0 : -.0, cy, s * cz); g.add(c); return c; });
    for (let i = 0; i < n; i++) {
      const c = { x: x0 + i * p, off: off[i], valves: [] };
      c.piston = piston(); c.rod = rod(); g.add(c.piston, c.rod); c.piston.position.x = c.rod.position.x = c.x;
      c.plug = plug(o.coil !== false); c.plug.position.set(c.x, G.deck + .095, 0); g.add(c.plug);
      for (const s of [1, -1]) for (const dx of xs) { const v = valve(s > 0 ? 'in' : 'ex'); v.position.set(c.x + dx, seatY, s * G.seatZ); v.rotation.x = s * G.tilt; g.add(v); c.valves.push([v, s]); }
      c.gas = gas(cut, o.slices || 3); c.gas.position.x = c.x; g.add(c.gas);
      c.light = new T.PointLight(0xff8a2a, 0, 3.2, 1.6); c.light.position.set(c.x + (cut === 'x' ? .12 : 0), 2.1, cut === 'z' ? .12 : 0); g.add(c.light);
      c.glow = K.sprite(0xff6a18, 1.6, { gain: .55 }); c.glow.position.set(c.x + (cut === 'x' ? .05 : 0), 2.1, cut === 'z' ? .05 : 0); c.glow.renderOrder = 12; g.add(c.glow);
      c.spark = K.sprite(0xbfe0ff, .3, { gain: 5 }); c.spark.position.set(c.x + (cut === 'x' ? .06 : 0), G.deck + .06, cut === 'z' ? .07 : 0); c.spark.renderOrder = 13; g.add(c.spark);
      E.cyl.push(c);
    }
    if (n > 1) {                                   // chain drive (left), pulley, cam towers
      const xl = -n / 2 * p - .3, r1 = .17, r2 = .34;
      const s1 = K.gear(r1, 20, .035, .07, M.steel, { bevel: .004 }); s1.rotation.y = Math.PI / 2; s1.position.x = xl; E.crank.add(s1);
      for (const c of E.cams) { const q = K.gear(r2, 40, .035, .07, M.steel, { bevel: .004, holes: Array.from({ length: 5 }, (_, i) => K.circle(Math.cos(i / 5 * TAU) * .2, Math.sin(i / 5 * TAU) * .2, .062, 20)) }); q.rotation.y = Math.PI / 2; q.position.x = xl; c.add(q); }
      const P = belt([{ y: 0, z: 0, r: r1 + .03 }, { y: cy, z: cz, r: r2 + .03 }, { y: cy, z: -cz, r: r2 + .03 }]);
      const N = Math.round(P.len / .078 / 2) * 2, geo = K.extrude(K.shape([...K.circle(0, 0, .027, 14).slice(0, 14)]), .1, M.brass, { bevel: .004 }).geometry;
      const link = new T.BoxGeometry(P.len / N * 1.02, .042, .09), mats = Array.from({ length: N }, () => new T.Matrix4());
      E.chain = K.instances(link, M.dark, mats); E.pins = K.instances(new T.CylinderGeometry(.017, .017, .115, 10).rotateX(Math.PI / 2), M.brass, mats); g.add(E.chain, E.pins);
      E.setChain = (th) => { const d0 = wrap(-th * r1 * 1.18, P.len / N * 2), q = new T.Object3D(), e1 = V(0, 0, 0); for (let i = 0; i < N; i++) { const s = (i * P.len / N + d0) % P.len, a = L.pathAt(P, s), b = L.pathAt(P, (s + .02) % P.len), az = a.x == null ? a[0] : a.x, ay = a.y == null ? a[1] : a.y, bz = b.x == null ? b[0] : b.x, by = b.y == null ? b[1] : b.y; q.position.set(xl, ay, az); const an = Math.atan2(by - ay, bz - az); q.quaternion.setFromEuler(new T.Euler(0, 0, 0)); const m1 = new T.Matrix4().makeBasis(V(0, Math.sin(an), Math.cos(an)), V(0, Math.cos(an), -Math.sin(an)), V(-1, 0, 0)); m1.setPosition(xl, ay, az); E.chain.setMatrixAt(i, m1); E.pins.setMatrixAt(i, m1); } E.chain.instanceMatrix.needsUpdate = E.pins.instanceMatrix.needsUpdate = true; };
      const pl = [[0, -.12], [.40, -.12]]; for (let i = 0; i < 6; i++) pl.push([.42, -.1 + i * .034], [.385, -.083 + i * .034]); pl.push([.42, .105], [.40, .12], [.3, .12], [.27, .05], [.13, .05], [.12, .12], [0, .12]);
      E.crank.add(K.lathe(pl, M.dark, { r: [0, 0, Math.PI / 2], p: [xl - .28, 0, 0], seg: 80 })); E.crank.add(K.cyl(.09, .12, M.brass, { p: [xl - .42, 0, 0], r: [0, 0, Math.PI / 2], seg: 6 }));
      E.crank.add(K.cyl(.1, .5, M.steel, { p: [xl - .05, 0, 0], r: [0, 0, Math.PI / 2] }));
      for (let i = 0; i <= n; i++) for (const s of [1, -1]) { if (s > 0 && cut === 'z') { g.add(K.box(.09, .1, .42, M.alu, { p: [x0 + (i - .5) * p, cy, cz], rad: .03 })); } else g.add(K.box(.09, cy - G.deck - .6, .36, M.alu, { p: [x0 + (i - .5) * p, (cy + G.deck + .7) / 2, s * cz], rad: .03 })); }
    } else E.setChain = () => { };

    // deg: crank angle; opts: {fire: 0..1 brightness, mist: 0..1, slow: true -> physically timed burn for slow motion}
    E.pose = (deg, t, q = {}) => {
      const th = deg * RAD; E.crank.rotation.x = th; for (const c of E.cams) c.rotation.x = th / 2; E.setChain(th);
      const fire = q.fire == null ? 1 : q.fire, mist = q.mist == null ? 1 : q.mist;
      for (const c of E.cyl) {
        const ph = wrap(deg - c.off, 720), a = ph * RAD, y = pinY(a); c.ph = ph; c.crownY = y + G.crown;
        c.piston.position.y = y; c.rod.position.set(c.x, G.R * Math.cos(a), G.R * Math.sin(a)); c.rod.rotation.x = Math.atan2(-G.R * Math.sin(a), y - G.R * Math.cos(a));
        for (const [v, s] of c.valves) v.userData.set(LIFT * lift(ph, s > 0 ? PEAK_IN : PEAK_EX));
        const b = (ph - 352) , burn = b >= 0 && b < 190 ? b : -1;
        const o2 = { y0: c.crownY, t: t * (q.gasSpeed || 1) + c.off };
        if (burn >= 0) { o2.front = .04 + burn / 46 * .95; o2.heat = fire * Math.min(1, burn / 10) * Math.pow(1 - burn / 190, 1.1); o2.flash = fire * 1.1 * Math.exp(-Math.pow((burn - 16) / 15, 2)); o2.dens = burn < 50 ? .5 * mist * (1 - burn / 50) : 0; o2.cA = 0x4a2cff; o2.cB = 0xff7ad0; }
        else if (ph < 352) { const cmp = L.smooth(200, 350, ph); o2.dens = mist * (.12 + .5 * L.smooth(0, 150, ph)) * (1 + cmp * 1.2); o2.cA = '#' + new T.Color(0x0a3cff).lerp(new T.Color(0x7a1cff), cmp).getHexString(); o2.cB = '#' + new T.Color(0x86d4ff).lerp(new T.Color(0xff5ea8), cmp).getHexString(); }
        else { o2.dens = mist * .42 * (1 - L.smooth(560, 716, ph) * .8); o2.cA = 0x1c1a1a; o2.cB = 0x8a6a55; }
        c.gas.userData.set(o2);
        const e = (o2.heat || 0) * .7 + (o2.flash || 0), my = (c.crownY + G.deck + .1) / 2;
        c.light.intensity = e * 9 * (1 + .12 * Math.sin(t * 60 + c.off)); c.light.position.y = Math.min(2.15, my + .1);
        c.glow.position.y = my; c.glow.scale.setScalar(.9 + 1.3 * e); c.glow.material.opacity = Math.min(1, e * .55);
        const sp = Math.exp(-Math.pow((ph - 353) / 5, 2)) * fire; c.spark.material.opacity = Math.min(1, sp * 1.4); c.spark.scale.setScalar(.05 + (q.sparkSize || .45) * sp * (.8 + .4 * L.hash(Math.floor(t * 90), 3)));
        c.heat = e;
      }
    };
    return E;
  }
  window.Engine = { build, G, pinY, crownY, lift, portPath, PEAK_IN, PEAK_EX, LIFT, piston, rod, crank, valve, plug, gas, belt };
})();
