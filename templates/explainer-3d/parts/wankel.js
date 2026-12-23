/* wankel.js - rotary engine cut open at the front (window.Wankel). Real kinematics: housing = epitrochoid (radius R, eccentricity e), rotor flank =
   numeric inner envelope, internal gear 36 : 24, so the shaft turns 3 times per rotor turn. Units: 1 = 10 cm; long axis upright, axis of rotation z,
   spark plugs on the right (+x), intake bottom left, exhaust top left; everything turns counter-clockwise.
   Wankel.build()
     .pose({th: shaft angle (rad, 0 at Wankel.IGN = chamber 0 fires), t, ex 0..1 (rotor pulled out to the front), gas 0..1, flow 0..1, fire 0..n,
            fuel 0/1 (amber drops in the intake), hl: [k0, k1, k2] brightness per chamber, housing 0/1, oil 0..1, shaft 0/1})
     .chamber(k) -> {phase 0..4 (0-1 power, 1-2 exhaust, 2-3 intake, 3-4 compression), c: [x, y, z] middle}
     .apex(k) -> [x, y] */
(function () {
  const L = window.L, T = K.T, V = K.V, M = K.M, cl = L.clamp, lp = L.lerp, sm = L.smooth, PI = Math.PI, TAU = PI * 2;
  const fr = (x) => ((x % 1) + 1) % 1, R = 1.05, e = .15, D = .8, IGN = TAU * .75;                      // shaft angle (local) at which a chamber is smallest at the spark plugs
  const H = (a, d = 0) => { const x = e * Math.cos(3 * a) + R * Math.cos(a), y = e * Math.sin(3 * a) + R * Math.sin(a); let nx = 0, ny = 0; if (d) { const tx = -3 * e * Math.sin(3 * a) - R * Math.sin(a), ty = 3 * e * Math.cos(3 * a) + R * Math.cos(a), l = Math.hypot(tx, ty); nx = ty / l; ny = -tx / l; } return [-(y + ny * d), x + nx * d]; };
  // rotor flank: distance from the rotor centre over the angle from the apex (0 .. 60 degrees), as envelope of the housing
  const FL = (() => { const n = 120, r = new Float64Array(n + 1).fill(9); for (let i = 0; i < 1080; i++) { const th = i / 1080 * TAU * 3, ps = th / 3, c = Math.cos(-ps), s = Math.sin(-ps); for (let j = 0; j < 1440; j++) { const a = j / 1440 * TAU, x = e * Math.cos(3 * a) + R * Math.cos(a) - e * Math.cos(th), y = e * Math.sin(3 * a) + R * Math.sin(a) - e * Math.sin(th), X = x * c - y * s, Y = x * s + y * c, d = Math.hypot(X, Y); let f = Math.atan2(Y, X); f = ((f % (TAU / 3)) + TAU / 3) % (TAU / 3); if (f > PI / 3) f = TAU / 3 - f; const k = f / (PI / 3) * n, q = Math.round(k); if (Math.abs(k - q) < .3 && d < r[q]) r[q] = d; } } for (let p = 0; p < 3; p++) for (let i = 1; i < n; i++) r[i] = (r[i - 1] + r[i] * 2 + r[i + 1]) / 4; return r; })();
  const flank = (f) => { f = ((f % (TAU / 3)) + TAU / 3) % (TAU / 3); if (f > PI / 3) f = TAU / 3 - f; const k = f / (PI / 3) * 120, i = Math.min(119, Math.floor(k)); return Math.min(lp(FL[i], FL[i + 1], k - i) - .008, R - .028); };
  const cylZ = (r, l, m, p, o = {}) => K.cyl(r, l, m, Object.assign({ r: [PI / 2, 0, 0], p }, o));

  function build() {
    const g = new T.Group(), A = { group: g }, NH = 200, inner = (d) => Array.from({ length: NH }, (_, i) => H(-i / NH * TAU, d)), outer = (d) => Array.from({ length: NH }, (_, i) => H(i / NH * TAU, d));
    const ho = A.housing = new T.Group(); g.add(ho);
    const chrome = new T.MeshStandardMaterial({ color: 0xdfe6f0, metalness: 1, roughness: .13, roughnessMap: K.tex.brushed });
    // ports (left) and spark plugs (right) lie in the section plane z = D/2
    const Z = D / 2, port = [[-1, .20, 1], [-1, -.20, -1]].map(([dx, dy, s]) => { const l = Math.hypot(dx, dy), p = H(PI / 2 + s * -.30); return { p, d: [dx / l, dy / l], s }; });
    const plug = [.17, -.17].map((q) => { const p = H(-PI / 2 + q), y = p[1] * .8; return { p, d: [1, y * .55] }; }); plug.forEach(q => { const l = Math.hypot(...q.d); q.d = q.d.map(v => v / l); });
    const along = (q, r, l0, l1, m, seg = 48) => { const a = Math.atan2(q.d[1], q.d[0]), c = K.cyl(r, l1 - l0, m, { seg }); c.rotation.z = a - PI / 2; c.position.set(q.p[0] + q.d[0] * (l0 + l1) / 2, q.p[1] + q.d[1] * (l0 + l1) / 2, Z); return c; };
    const holes = [], bolts = []; for (let i = 0; i < 30; i++) { const a = (i + .5) / 30 * TAU, p = H(a, .165), nearP = [...port, ...plug].some(q => { const dx = p[0] - q.p[0], dy = p[1] - q.p[1], u = dx * q.d[0] + dy * q.d[1]; return Math.abs(dx * q.d[1] - dy * q.d[0]) < .26 && u > -.2; }); if (nearP) continue; if (i % 5 === 2) bolts.push(p); else holes.push([p, a]); }
    const slot = ([p, a]) => { const n = H(a, .2), an = Math.atan2(n[1] - p[1], n[0] - p[0]) + PI / 2; return Array.from({ length: 28 }, (_, i) => { const b = -i / 28 * TAU, x = Math.cos(b) * .085, y = Math.sin(b) * .055; return [p[0] + x * Math.cos(an) - y * Math.sin(an), p[1] + x * Math.sin(an) + y * Math.cos(an)]; }); };
    const body = K.extrude(K.shape(outer(.33), [inner(.02), ...holes.map(slot)]), D, [M.cut, M.alu], { bevel: 0, curve: 1 });
    const boss = [...port.map(q => along(q, .27, .12, .50, M.alu)), ...plug.map(q => along(q, .17, .12, .42, M.alu))];
    const cut = [...port.map(q => ['sub', along(q, .165, -.12, .9, M.alu)]), ...plug.map(q => ['sub', along(q, .085, -.05, .9, M.alu)])];
    ho.add(K.csg(body, [...boss.map(b => ['add', b]), ['sub', K.box(9, 9, 2, M.cut, { p: [0, 0, Z + 1 + .0005], rad: .001 })], ...cut, ['sub', K.extrude(K.shape(inner(.02)), 3, M.alu, { bevel: 0, curve: 1 })]]));
    // chromed running surface, coolant in the channels, bolts
    { const lin = K.extrude(K.shape(outer(.0215), [inner(0)]), D - .002, chrome, { bevel: 0, curve: 1 }); ho.add(K.csg(lin, [...port.map(q => ['sub', along(q, .165, -.2, .3, chrome)]), ...plug.map(q => ['sub', along(q, .07, -.1, .2, chrome)])])); }
    const wm = new T.MeshPhysicalMaterial({ color: 0x0b5cff, roughness: .2, emissive: 0x0a55ff, emissiveIntensity: .55, clearcoat: 1 }); holes.forEach(([p, a]) => { ho.add(K.mesh(new T.SphereGeometry(.062, 20, 12), wm, { p: [p[0], p[1], Z - .11], s: [1, 1, .5], cast: false })); });
    bolts.forEach(p => { ho.add(cylZ(.075, .07, M.steel, [p[0], p[1], Z + .035], { seg: 6 }), cylZ(.095, .02, M.polished, [p[0], p[1], Z + .01]), cylZ(.045, .05, M.dark, [p[0], p[1], Z + .06], { seg: 24 })); });
    // side plate behind, oil pan ribs, engine mounts
    ho.add(K.extrude(K.shape(outer(.42)), .10, M.alu, { bevel: .02, curve: 1, p: [0, 0, -D / 2 - .052] })); { const m = new T.MeshStandardMaterial({ color: 0x3d4552, metalness: 1, roughness: .36, roughnessMap: K.tex.brushed }); ho.add(K.extrude(K.shape(outer(.0)), .02, m, { bevel: 0, curve: 1, p: [0, 0, -D / 2 + .0] })); }
    ho.add(K.box(2.3, .10, .62, M.alu, { p: [0, -1.56, -.12], rad: .03 })); for (const s of [1, -1]) { const b = K.extrude(K.shape([[.70, -1.56], [1.08, -1.56], [1.08, -1.46], [.98, -1.02], [.86, -.98]].map(([x, y]) => [s * x, y]).sort((a, b) => 0)), .5, M.alu, { bevel: .02, p: [0, 0, -.12] }); ho.add(b, K.cyl(.05, .1, M.steel, { p: [s * 1.02, -1.49, .06], seg: 6 })); }
    // spark plugs
    A.tip = plug.map(q => { const h = new T.Group(); h.position.set(q.p[0], q.p[1], Z); h.rotation.z = Math.atan2(q.d[1], q.d[0]) - PI / 2; const y = (r, a, b, m, o) => h.add(K.cyl(r, b - a, m, Object.assign({ p: [0, (a + b) / 2, 0] }, o))); y(.066, .03, .30, M.steel); for (let i = 0; i < 9; i++) h.add(K.mesh(new T.TorusGeometry(.067, .009, 8, 32), M.steel, { p: [0, .06 + i * .026, 0], r: [PI / 2, 0, 0] })); y(.125, .33, .44, M.polished, { seg: 6 }); y(.085, .44, .50, M.steel); y(.062, .50, .84, M.ceramic); for (let i = 0; i < 4; i++) h.add(K.mesh(new T.TorusGeometry(.062, .012, 10, 32), M.ceramic, { p: [0, .56 + i * .06, 0], r: [PI / 2, 0, 0] })); y(.03, .84, .94, M.brass); y(.014, -.02, .06, M.copper); h.add(K.box(.02, .06, .02, M.steel, { p: [.045, .005, 0] }), K.box(.055, .014, .02, M.steel, { p: [.022, -.03, 0] })); ho.add(h); const L0 = h.localToWorld(V(0, -.03, 0)); return [q.p[0] - q.d[0] * .03, q.p[1] - q.d[1] * .03, Z]; });
    // pipes
    const pip = (q, m, ends) => { const a = q.p, P = (l, y = 0) => [a[0] + q.d[0] * l, a[1] + q.d[1] * l + y, Z]; const c = K.mesh(K.tubeGeo([P(.48), P(.75), P(1.05, ends * .10), P(1.5, ends * .62), P(1.75, ends * 1.3)], .215, 60, 40), m), i = K.mesh(K.tubeGeo([P(.40), P(.75), P(1.05, ends * .10), P(1.5, ends * .62), P(1.80, ends * 1.42)], .165, 60, 40), m); const r = K.csg(c, [['sub', i], ['sub', K.box(9, 9, 2, M.cut, { p: [0, 0, Z + 1 + .001], rad: .001 })]]); ho.add(r); const fl = along(q, .33, .47, .55, M.steel, 48); ho.add(K.csg(fl, [['sub', along(q, .165, .3, .8, M.steel)], ['sub', K.box(9, 9, 2, M.cut, { p: [0, 0, Z + 1 + .002], rad: .001 })]])); return new T.CatmullRomCurve3([P(1.80, ends * 1.42), P(1.5, ends * .62), P(1.05, ends * .10), P(.75), P(.3), P(-.05)].map(v => V(...v))); };
    A.pipeEx = pip(port[0], M.pipe, 1); A.pipeIn = pip(port[1], M.aluMach, -1);
    // flywheel behind
    const fw = A.fly = new T.Group(); fw.position.z = -.78; fw.add(K.gear(1.60, 116, .05, .12, M.steel, { holes: Array.from({ length: 6 }, (_, i) => K.circle(Math.cos(i / 6 * TAU) * 1.05, Math.sin(i / 6 * TAU) * 1.05, .28)) }), cylZ(.5, .3, M.forged, [0, 0, 0])); g.add(fw);

    // ---------------------------------------------------------------- rotor
    const ro = A.rotor = new T.Group(); g.add(ro); const N = 240, prof = (d = 0) => Array.from({ length: N }, (_, i) => { const f = -i / N * TAU, r = flank(f) - d; return [Math.cos(f) * r, Math.sin(f) * r]; });
    const iron = new T.MeshStandardMaterial({ color: 0xaab2bd, metalness: 1, roughness: .40, bumpMap: K.tex.cast, bumpScale: .45 }), face = new T.MeshStandardMaterial({ color: 0xd4dae3, metalness: 1, roughness: .24, roughnessMap: K.tex.brushed });
    const dep = D - .02, rb = K.extrude(K.shape(prof(), [K.circle(0, 0, .385, 64)]), dep, [face, iron], { bevel: 0, curve: 1 }), ops = [['sub', cylZ(.476, .24, iron, [0, 0, dep / 2 - .10], { seg: 72 })]];
    for (let k = 0; k < 3; k++) { const a = PI / 3 + k * TAU / 3, r = flank(PI / 3); ops.push(['sub', K.box(.13, .64, .42, iron, { p: [Math.cos(a) * r, Math.sin(a) * r, 0], r: [0, 0, a], rad: .06 })]);
      // pocket in the face and groove for the apex seal
      const q = [[.60, -.13], [.60, .13], [.86, .035], [.86, -.035]].map(([x, y]) => { const b = k * TAU / 3; return [x * Math.cos(b) - y * Math.sin(b), x * Math.sin(b) + y * Math.cos(b)]; }); const pk = K.extrude(K.shape(q), .16, iron, { bevel: .02 }); pk.position.z = dep / 2; ops.push(['sub', pk]); const b = k * TAU / 3; ops.push(['sub', K.box(.16, .034, 2, iron, { p: [Math.cos(b) * (R - .06), Math.sin(b) * (R - .06), 0], r: [0, 0, b], rad: .002 })]); }
    ro.add(K.csg(rb, ops));
    A.sealM = new T.MeshStandardMaterial({ color: 0xffb648, metalness: 1, roughness: .22, emissive: 0xff8a00, emissiveIntensity: .25 }); for (let k = 0; k < 3; k++) { const b = k * TAU / 3; ro.add(K.box(.105, .028, D - .012, A.sealM, { p: [Math.cos(b) * (R - .055), Math.sin(b) * (R - .055), 0], r: [0, 0, b], rad: .012 }), cylZ(.034, .05, M.brass, [Math.cos(b) * (R - .10), Math.sin(b) * (R - .10), dep / 2 - .012], { seg: 28 })); }
    // side seals and oil rings on the face
    for (let k = 0; k < 3; k++) for (const [d, w] of [[.075, .007]]) { const p = []; for (let i = 0; i <= 40; i++) { const f = k * TAU / 3 + lp(.10, TAU / 3 - .10, i / 40), r = flank(f) - d; p.push(V(Math.cos(f) * r, Math.sin(f) * r, dep / 2 + .001)); } ro.add(K.mesh(new T.TubeGeometry(new T.CatmullRomCurve3(p), 60, w, 8), M.brass)); } for (const r of [.515, .555]) ro.add(K.mesh(new T.TorusGeometry(r, .008, 8, 96), M.dark, { p: [0, 0, dep / 2] }));
    { const n = 36, h = []; for (let i = 0; i < n; i++) for (const [f, r] of [[-.30, .470], [.30, .470], [.42, .424], [.58, .424]]) { const a = -(i + f) / n * TAU; h.push([Math.cos(a) * r, Math.sin(a) * r]); } ro.add(K.extrude(K.shape(K.circle(0, 0, .478, 96).reverse(), [h]), .16, M.steel, { bevel: .004, p: [0, 0, dep / 2 - .09] })); }
    ro.add(K.lathe([[.362, -.30], [.386, -.30], [.386, .12], [.362, .12]], M.copper, { r: [PI / 2, 0, 0], p: [0, 0, -.06], seg: 72 }));
    // fixed gear, eccentric shaft
    const fx = A.fixed = new T.Group(); { const q = K.gear(.268, 24, .058, .15, M.brass, { bevel: .004, holes: [K.circle(0, 0, .185, 48)] }); q.rotation.z = -.49 / 24 * TAU; fx.add(q); fx.position.z = dep / 2 - .085; g.add(fx); }
    const sh = A.shaft = new T.Group(); g.add(sh); sh.add(cylZ(.165, 2.1, M.polished, [0, 0, -.10], { seg: 64 }), cylZ(.36, .40, new T.MeshStandardMaterial({ color: 0x5f7fb0, metalness: .95, roughness: .24, roughnessMap: K.tex.brushed }), [0, e, -.10], { seg: 72 }), cylZ(.12, .16, M.dark, [0, 0, .99], { seg: 6 })); sh.add(K.box(.05, .10, .5, new T.MeshStandardMaterial({ color: 0xff8a0c, roughness: .35, emissive: 0xff6a00, emissiveIntensity: .5 }), { p: [0, .148, .72], rad: .012 }));

    // ---------------------------------------------------------------- gas: three chambers, each a stack of thin glowing sheets
    const NS = 56, LY = [-.32, -.19, -.06, .07, .20, .32], gas = A.gas = [0, 1, 2].map((k) => { const n = LY.length, geo = new T.BufferGeometry(), P = new Float32Array((NS + 1) * 2 * n * 3), uv = [], ix = []; LY.forEach((z, l) => { for (let i = 0; i <= NS; i++) for (const v of [0, 1]) uv.push(i / NS, v); for (let i = 0; i < NS; i++) { const a = l * (NS + 1) * 2 + i * 2; ix.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }); geo.setAttribute('position', new T.BufferAttribute(P, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); geo.setIndex(ix);
      const u = { t: { value: 0 }, ph: { value: 0 }, k: { value: 1 }, hl: { value: 0 }, fire: { value: 1 }, seed: { value: k * 7.3 } };
      const m = new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, toneMapped: false, vertexShader: 'varying vec2 q; varying vec3 p; void main(){ q = uv; p = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: `varying vec2 q; varying vec3 p; uniform float t, ph, k, hl, fire, seed;
          float h3(vec3 a){ a = fract(a*.3183099+vec3(.1,.17,.13)); a *= 17.; return fract(a.x*a.y*a.z*(a.x+a.y+a.z)); }
          float ns(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
          float fb(vec3 x){ return ns(x)*.5+ns(x*2.1+3.1)*.28+ns(x*4.3+7.7)*.15+ns(x*8.9+1.3)*.07; }
          void main(){
            vec3 w = vec3(p.xy*5., p.z*4.+seed); float n = fb(w+vec3(t*1.3,-t*2.,t)), n2 = fb(w*1.7+n*2.+vec3(-t*3.,t*2.,seed));
            float ed = smoothstep(0.,.05,q.x)*smoothstep(1.,.95,q.x)*smoothstep(-.02,.06,q.y)*smoothstep(1.02,.94,q.y);
            vec3 c = vec3(0.);
            float P = ph;
            if (P < 1.) { float s = P*3.4+.05, d = abs(q.x-.5)*2.; float fr = smoothstep(s+.10, s-.18, d+(n2-.5)*.5); float hot = exp(-P*2.1);
              vec3 f = mix(vec3(2.2,.30,.03), vec3(5.,2.0,.32), smoothstep(.25,.62,n2)); f = mix(f, vec3(7.5,5.4,2.6), smoothstep(.55,.80,n2+hot*.22)); float edge = smoothstep(.22,0.,abs(d-s));
              c = f*fr*(.30+1.0*hot)*(.35+1.3*n)*fire + vec3(1.,1.8,4.)*edge*(1.-smoothstep(.2,.45,P))*.6*fire; }
            else if (P < 2.) { float s = P-1.; c = mix(vec3(1.5,.42,.10), vec3(.50,.30,.24), s)*(.12+.85*n2*n2*2.)*(1.-.35*s); }
            else if (P < 3.) { c = vec3(.05,.42,1.6)*(.14+1.05*n2*n2*2.); }
            else { float s = P-3.; c = mix(vec3(.08,.42,1.6), vec3(1.0,.30,1.7), s)*(.18+1.0*n2*n2*2.)*(1.+s*1.1); }
            c *= 1.+hl*1.6;
            gl_FragColor = vec4(c*k*ed*(P < 1. ? .17 : .15), 1.); }` }); const q = new T.Mesh(geo, m); q.frustumCulled = false; q.renderOrder = 6; g.add(q); return { q, u, geo, P }; });
    const li = A.light = new T.PointLight(0xff8a30, 0, 0, 1.7); g.add(li); const pts = A.pts = K.points(420, { order: 8 }); g.add(pts); const flowP = A.flow = K.points(420, { order: 9 }); g.add(flowP); const spk = A.spark = [K.sprite(0xbfd8ff, .5, { gain: 5 }), K.sprite(0xbfd8ff, .5, { gain: 5 })]; g.add(...spk); const oil = A.oil = K.points(420, { order: 10 }); g.add(oil); const smk = A.smoke = K.points(160, { puff: true, normal: true, order: 11 }); g.add(smk);

    const st = { th: 0, C: [0, 0], ps: 0, z: 0 };
    A.apex = (k) => { const a = st.ps + k * TAU / 3; return [st.C[0] - Math.sin(a) * R, st.C[1] + Math.cos(a) * R]; };
    // point in chamber k: u along the flank, v from rotor to housing
    A.inside = (k, u, v) => { const al = st.ps + (k + u) * TAU / 3, h = H(al), f = (k + u) * TAU / 3, r = flank(f), a = st.ps + f, x = st.C[0] - Math.sin(a) * r, y = st.C[1] + Math.cos(a) * r; return [lp(x, h[0], v), lp(y, h[1], v)]; };
    A.phase = (k) => { let f = (st.ps + (k + .5) * TAU / 3) - 1.5 * PI; f = ((f % TAU) + TAU) % TAU; return f / (PI / 2); };   // 0 = smallest volume at the spark plugs
    A.chamber = (k) => { const c = A.inside(k, .5, .55); return { phase: A.phase(k), c: [c[0], c[1], .2] }; };
    A.pose = (o = {}) => { const t = o.t || 0, th = IGN + (o.th || 0), ex = o.ex || 0; st.th = th; st.ps = th / 3 + PI * 2 / 3 * 0; // chamber 0 fires at th = 0: its middle points to the plugs
      st.ps = (1.5 * PI - PI / 3) + (o.th || 0) / 3; const thr = 3 * st.ps; st.C = [-Math.sin(thr) * e, Math.cos(thr) * e]; ro.position.set(st.C[0], st.C[1], ex * 1.5); ro.rotation.set(0, 0, st.ps + PI / 2); sh.rotation.z = thr; fw.rotation.z = thr; sh.position.z = 0; fx.visible = ex < .02 || o.gear === 1; ho.visible = o.housing !== 0; sh.visible = o.shaft !== 0; fw.visible = o.fly !== 0;
      const gk = o.gas == null ? 1 : o.gas, fk = o.fire == null ? 1 : o.fire; let hot = 0, hc = [0, 0];
      gas.forEach((G, k) => { G.q.visible = gk > 0; const ph = A.phase(k); G.u.t.value = t * (o.rate || 1); G.u.ph.value = ph; G.u.k.value = gk; G.u.hl.value = o.hl ? o.hl[k] : 0; G.u.fire.value = fk; let i3 = 0; for (const z of LY) for (let i = 0; i <= NS; i++) { const a = A.inside(k, i / NS, .02), b = A.inside(k, i / NS, .985); G.P[i3++] = a[0]; G.P[i3++] = a[1]; G.P[i3++] = z; G.P[i3++] = b[0]; G.P[i3++] = b[1]; G.P[i3++] = z; } G.geo.attributes.position.needsUpdate = true; if (ph < 1) { const h = Math.exp(-ph * 2.2) * sm(0, .06, ph + .02); if (h > hot) { hot = h; hc = A.inside(k, .5, .6); } } });
      li.position.set(hc[0], hc[1], .34); li.intensity = 3.2 * hot * gk * fk * (.85 + .15 * Math.sin(t * 61));
      spk.forEach((s, i) => { const p = A.tip[i]; let q = 9; for (let k = 0; k < 3; k++) { const h = A.phase(k); q = Math.min(q, h, 4 - h); } const on = Math.exp(-Math.pow(q / .035, 2)) * gk * fk; s.visible = on > .02; s.position.set(p[0], p[1], p[2] + .03); s.scale.setScalar(.16 + .55 * on); s.material.opacity = on; });
      pts.visible = gk > 0; if (gk > 0) pts.userData.set((i, q) => { const k = i % 3, h = (j) => L.hash(i, 10 + j), ph = A.phase(k), u = .5 + .47 * Math.sin(h(1) * TAU + t * (.8 + 1.6 * h(2)) * (i % 2 ? 1 : -1)), v = .5 + .44 * Math.sin(h(3) * TAU + t * (1.5 + 2 * h(4))), p = A.inside(k, u, v); q.x = p[0]; q.y = p[1]; q.z = .1 + .28 * h(5); const f = ph < 1 ? 0 : ph < 2 ? 1 : 2, c = [[5, 2.2, .5], [1.3, .75, .5], [.35, 1.1, 2.8]][f]; q.size = (f === 0 ? .035 : .022) * (.6 + .8 * h(6)); q.a = gk * (f === 0 ? Math.exp(-ph * 1.5) * fk : f === 1 ? .35 : .75) * (1 + (o.hl ? o.hl[k] * .8 : 0)); q.r = c[0]; q.g = c[1]; q.b = c[2]; });
      const fl = o.flow || 0; flowP.visible = fl > 0; if (fl > 0) flowP.userData.set((i, q) => { const h = (j) => L.hash(i, 30 + j), inn = i % 2, u = fr(h(1) + t * (inn ? .85 : 1.15) * (o.rate || 1)), c = inn ? A.pipeIn : A.pipeEx, p = c.getPointAt(inn ? u : 1 - u), a = h(2) * TAU, r = .13 * Math.sqrt(h(3)); q.x = p.x + Math.cos(a) * r; q.y = p.y + Math.sin(a) * r; q.z = p.z - .13 * h(4); q.size = inn ? .035 + .02 * h(5) : .06 + .05 * h(5); q.a = fl * Math.min(1, u * 6, (1 - u) * 8) * (inn ? .85 : .5) * (o.flowK ? o.flowK[inn] : 1); if (inn && o.fuel && i % 4 === 1) { q.r = 4.5; q.g = 2.0; q.b = .12; q.size *= 1.9; q.z = p.z + .02 - .05 * h(4); } else if (inn) { q.r = .3; q.g = 1.2; q.b = 3; } else { const c2 = 1 - u; q.r = 1.0 + 2.2 * c2; q.g = .6 + .5 * c2; q.b = .45; } });
      const ok = o.oil || 0; oil.visible = smk.visible = ok > 0; if (ok > 0) { oil.userData.set((i, q) => { const h = (j) => L.hash(i, 50 + j), k = i % 3, fly = i % 4 === 0, u = fr(h(6) + t * 1.7), al = st.ps + k * TAU / 3 + (h(7) > .8 ? .035 * h(1) : -.012 - .34 * h(1) * h(1)), p = H(al - (fly ? .10 * u : 0), -.008 - .022 * h(2) - (fly ? .26 * u * h(8) : 0)); q.x = p[0]; q.y = p[1]; q.z = .40 - .5 * h(3); q.size = (.034 + .040 * h(4)) * (fly ? 1.2 - .8 * u : 1); const b = Math.sin(t * 12 + h(5) * TAU) * .5 + .5; q.a = ok * (1 - h(1) * .6); q.r = 3.2 + 3 * b; q.g = 1.3 + 1.0 * b; q.b = .12; });
        smk.userData.set((i, q) => { const h = (j) => L.hash(i, 60 + j), k = i % 3, u = fr(h(1) + t * .9), al = st.ps + k * TAU / 3 - .05 - .5 * u, p = H(al, -.05 - .16 * u * h(2)); q.x = p[0]; q.y = p[1] + .10 * u; q.z = .30 + .2 * u; q.size = .08 + .22 * u; q.a = ok * .5 * Math.sin(PI * Math.sqrt(u)); q.r = .55; q.g = .66; q.b = .95; }); }
    };
    A.pose({}); return A;
  }
  window.Wankel = { build, H, flank, R, e, D, IGN };
})();
