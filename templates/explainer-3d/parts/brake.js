/* brake.js - disc brake with everything that belongs to it (window.Brake). Same units as drivetrain.js (1 = 10 cm).
   Brake.build(o)     axis = Z, outside of the car = +Z, origin = middle of the disc; calliper sits at angle 0 (+X = behind the axle)
                      o.cutDisc  radians of the outer friction ring that are cut away (vanes become visible)
                      o.cutCal   calliper cut open through the middle piston pair (look from +Y)
                      pose({rot, p, T, ex, disc, cal}) p = pressure 0..1, T = disc temperature in deg C, ex = 0..1 exploded along Z,
                      calEx [x,y,z] = direction of the calliper when exploded, calFly 1..0 = calliper flies in, fast = hide slots and holes (fast disc, no strobing)
                      disc / cal = extra travel for "slides onto the wheel"
   Brake.booster()    vacuum booster + tandem master cylinder + reservoir + pedal with shoe, axis X, pedal at +X
                      pose({push, boost, p, ex})  push = pedal travel 0..1, boost 0..1 = diaphragm helps, p = pressure glow
   Brake.vaneAir(...) helper: air path through the cooling channels (for particles) */
(function () {
  const K = window.K, T = K.T, V = K.V, M = K.M, TAU = Math.PI * 2, PI = Math.PI, MM = Drive.MM;
  const lp = L.lerp, cl = L.clamp, sm = L.smooth, RZ = [PI / 2, 0, 0], LX = [0, 0, -PI / 2];
  const group = (...c) => { const g = new T.Group(); for (const x of c) g.add(x); return g; };
  const ringOf = (n, f) => Array.from({ length: n }, (_, i) => f(i / n * TAU, i));
  const DR = 1.08, DI = .60;                                          // friction ring outer / inner radius

  // solid of revolution over a part of the circle, axis Z. pts = closed profile [[r, z], ...]; caps get capM (painted section)
  function sector(pts, a0, a1, m, capM, seg = 48) {
    let A = 0; pts.forEach((q, i) => { const n = pts[(i + 1) % pts.length]; A += q[0] * n[1] - n[0] * q[1]; }); if (A < 0) pts = pts.slice().reverse();
    const pos = [], nor = [], uv = [], idx = [], N = pts.length, full = Math.abs(a1 - a0) > TAU - 1e-6; let len = 0;
    for (let e = 0; e < N; e++) { const p = pts[e], q = pts[(e + 1) % N], dr = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dr, dz) || 1, nr = dz / l, nz = -dr / l, o = pos.length / 3;
      for (let i = 0; i <= seg; i++) { const a = lp(a0, a1, i / seg), c = Math.cos(a), s = Math.sin(a); for (const r of [p, q]) { pos.push(c * r[0], s * r[0], r[1]); nor.push(c * nr, s * nr, nz); uv.push(a * 1.2, Math.abs(dr) > Math.abs(dz) ? (r[0] - DI) / (DR - DI) : len + (r === q ? l : 0)); } }
      for (let i = 0; i < seg; i++) { const k = o + i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } len += l; }
    const g = new T.BufferGeometry(), nSide = idx.length;
    if (!full) { const tri = T.ShapeUtils.triangulateShape(pts.map(p => new T.Vector2(p[0], p[1])), []); for (const [a, flip] of [[a0, 0], [a1, 1]]) { const o = pos.length / 3, c = Math.cos(a), s = Math.sin(a), sg = flip ? 1 : -1; for (const p of pts) { pos.push(c * p[0], s * p[0], p[1]); nor.push(-s * sg, c * sg, 0); uv.push(p[0], p[1]); } for (const t of tri) flip ? idx.push(o + t[0], o + t[2], o + t[1]) : idx.push(o + t[0], o + t[1], o + t[2]); } }
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    if (!full && capM) { g.addGroup(0, nSide, 0); g.addGroup(nSide, idx.length - nSide, 1); return K.mesh(g, [m, capM]); } return K.mesh(g, m);
  }

  // glowing iron: colour by temperature (visible from about 500 deg C)
  function heat(Tc) { const S = [[470, 0, 0, 0], [540, .10, .004, 0], [600, .42, .022, 0], [660, 1.0, .085, .002], [720, 1.9, .24, .01], [800, 3.6, .8, .05], [900, 6, 2.2, .25]]; if (Tc <= S[0][0]) return [0, 0, 0]; let i = 0; while (i < S.length - 2 && Tc > S[i + 1][0]) i++; const u = cl((Tc - S[i][0]) / (S[i + 1][0] - S[i][0])); return [1, 2, 3].map(k => lp(S[i][k], S[i + 1][k], u)); }
  const heatTex = K.canvasTex(512, (g, s) => { const q = g.createLinearGradient(0, 0, 0, s); q.addColorStop(0, '#777'); q.addColorStop(.25, '#eee'); q.addColorStop(.6, '#fff'); q.addColorStop(.92, '#ccc'); q.addColorStop(1, '#888'); g.fillStyle = q; g.fillRect(0, 0, s, s); for (let i = 0; i < 260; i++) { const y = L.hash(i, 71) * s, v = L.hash(i, 72) > .5 ? 255 : 90; g.fillStyle = `rgba(${v},${v},${v},${.04 + .10 * L.hash(i, 73)})`; g.fillRect(0, y, s, .8 + 2.4 * L.hash(i, 74)); } for (let i = 0; i < 26; i++) { const x = L.hash(i, 75) * s, y = s * (.2 + .6 * L.hash(i, 76)), r = 20 + 60 * L.hash(i, 77), w = g.createRadialGradient(x, y, 0, x, y, r); w.addColorStop(0, `rgba(${i % 2 ? '255,255,255' : '60,60,60'},.28)`); w.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = w; g.fillRect(x - r, y - r, 2 * r, 2 * r); } });
  const faceTex = K.canvasTex(512, (g, s) => { g.fillStyle = '#7d7d7d'; g.fillRect(0, 0, s, s); for (let i = 0; i < 900; i++) { const v = 60 + 150 * L.hash(i, 81) | 0; g.fillStyle = `rgba(${v},${v},${v},.22)`; g.fillRect(0, L.hash(i, 82) * s, s, .6 + 1.8 * L.hash(i, 83)); } });

  function build(o = {}) {
    const A = { group: new T.Group() }, g = A.group, S = o.seg || 128;
    const mFace = new T.MeshStandardMaterial({ color: 0xd3d7dd, metalness: .82, roughness: .42, roughnessMap: faceTex, bumpMap: faceTex, bumpScale: .5, emissive: 0xffffff, emissiveMap: heatTex, emissiveIntensity: 1 }); mFace.emissive.setRGB(0, 0, 0);
    const mVane = new T.MeshStandardMaterial({ color: 0x737a83, metalness: .85, roughness: .55, bumpMap: K.tex.cast, bumpScale: .4, emissive: 0x000000 });
    A.mats = { mFace, mVane }; const cp0 = new T.Plane(V(0, -1, 0), 0), CL = (m) => { if (!o.cutCal) return m; const q = m.clone(); q.clippingPlanes = [cp0]; q.clipShadows = true; q.side = T.DoubleSide; return q; }; if (o.cutCal) for (const m of [mFace, mVane]) { m.clippingPlanes = [cp0]; m.clipShadows = true; m.side = T.DoubleSide; }
    const IR = CL(MM.iron), DK = CL(M.dark), FO = CL(M.forged), PO = CL(M.polished), ST = CL(M.steel);
    // ---- rotor
    const D = A.disc = new T.Group(); g.add(D); const A1 = o.cutDisc ? o.cutDisc : 0;
    const face = (s) => [[DI, s * .045], [DR, s * .045], [DR, s * .107], [DR - .008, s * .115], [DI + .01, s * .115], [DI, s * .105]];
    D.add(sector(face(-1), 0, TAU, mFace, null, S));
    A.outer = new T.Group(); D.add(A.outer); A.outer.add(A1 ? sector(face(1), A1 / 2, TAU - A1 / 2, mFace, M.cut, S) : sector(face(1), 0, TAU, mFace, null, S));
    const nV = 42, SW = .42, vs = [], vi = []; for (let i = 0; i <= 8; i++) { const u = i / 8, r = lp(DI + .02, DR - .03, u), a = u * SW, w = .017 / r * (1 - .35 * Math.abs(2 * u - 1)); vs.push([Math.cos(a + w) * r, Math.sin(a + w) * r]); vi.push([Math.cos(a - w) * r, Math.sin(a - w) * r]); }
    const vane = K.extrude(K.shape([...vi, ...vs.reverse()]), .092, mVane, { bevel: 0 }).geometry; D.add(K.instances(vane, mVane, ringOf(nV, a => new T.Matrix4().makeRotationZ(a)))); A.nV = nV; A.sweep = SW;
    // hat with ventilation holes and wheel studs
    D.add(sector([[DI + .01, .02], [DI + .01, .11], [.55, .115], [.53, .13], [.50, .215], [.47, .235], [.20, .235], [.20, .19], [.45, .19], [.47, .13], [.50, .07], [.54, .02]], 0, TAU, IR, null, 96));
    D.add(K.instances(new T.CylinderGeometry(.034, .034, .012, 16).rotateX(PI / 2), DK, ringOf(5, a => { const m = new T.Matrix4(); m.setPosition(Math.cos(a) * .36, Math.sin(a) * .36, .234); return m; })));
    const SL = o.slots === false ? [] : ringOf(10, a => a), okA = (a) => { const q = ((a % TAU) + TAU) % TAU; return !A1 || (q > A1 / 2 + .16 && q < TAU - A1 / 2 - .10); };
    const slotG = (() => { const p = [], q = []; for (let i = 0; i <= 8; i++) { const u = i / 8, r = lp(.68, 1.02, u), a = -.34 * u, w = .013 / r; p.push([Math.cos(a - w) * r, Math.sin(a - w) * r]); q.push([Math.cos(a + w) * r, Math.sin(a + w) * r]); } return K.extrude(K.shape([...p, ...q.reverse()]), .004, DK, { bevel: 0 }).geometry; })();
    const sm4 = []; for (const s of [1, -1]) for (const a of SL) if (s < 0 || okA(a)) { const m = new T.Matrix4().makeRotationZ(a); m.setPosition(0, 0, s * .1155); sm4.push(m); } A.marks = []; if (sm4.length) { const q = K.instances(slotG, DK, sm4); D.add(q); A.marks.push(q); }
    const hm = []; for (const s of [1, -1]) for (let i = 0; i < 40; i++) { const a = i / 40 * TAU + .09, r = [.74, .86, .97][i % 3]; if (s > 0 && !okA(a)) continue; const m = new T.Matrix4(); m.setPosition(Math.cos(a) * r, Math.sin(a) * r, s * .1152); hm.push(m); } { const q = K.instances(new T.CylinderGeometry(.021, .021, .004, 14).rotateX(PI / 2), DK, hm); D.add(q); A.marks.push(q); }
    // ---- ABS tone ring + sensor
    const B = A.tone = new T.Group(); g.add(B); { const q = K.gear(.47, 48, .05, .1, ST, { bevel: .004, holes: [K.circle(0, 0, .36, 48)] }); q.position.z = -.24; B.add(q); }
    const Z = A.sensor = new T.Group(); g.add(Z); { const a = 2.3, c = Math.cos(a), s = Math.sin(a), rd = [0, 0, a - PI / 2]; Z.add(K.cyl(.06, .3, M.black, { p: [c * .72, s * .72, -.24], r: rd }), K.cyl(.036, .05, M.brass, { p: [c * .552, s * .552, -.24], r: rd }), K.box(.2, .12, .1, M.black, { p: [c * .88, s * .88, -.24], r: [0, 0, a], rad: .03 })); Z.add(K.mesh(K.tubeGeo([[c * .95, s * .95, -.24], [c * 1.12, s * 1.12, -.34], [c * 1.3, s * 1.15, -.62], [c * 1.35, s * .95, -1.0]], .024, 30, 10), M.rubber)); A.tip = K.sprite(0x4fd0ff, .3, { gain: 2, opacity: 0 }); A.tip.position.set(c * .55, s * .55, -.24); Z.add(A.tip); }
    // ---- hub with bearing and studs
    const H = A.hub = new T.Group(); g.add(H); H.add(sector([[0, -.42], [.13, -.42], [.14, -.4], [.14, -.18], [.30, -.16], [.33, -.13], [.33, .15], [.45, .15], [.455, .16], [.455, .18], [.45, .185], [.17, .185], [.16, .30], [0, .30]], 0, TAU, FO, null, 64)); H.add(K.instances(new T.CylinderGeometry(.03, .03, .34, 14).rotateX(PI / 2), PO, ringOf(5, a => { const m = new T.Matrix4(); m.setPosition(Math.cos(a) * .29, Math.sin(a) * .29, .36); return m; })));
    // ---- calliper: fixed, two piston pairs; o.cutCal: section through the pair at angle 0
    const PA = o.cutCal ? [0, -.42] : [-.21, .21], Q = A.cal = new T.Group(); g.add(Q);
    const prof = [[.66, -.36], [.71, -.42], [1.13, -.42], [1.22, -.35], [1.235, -.32], [1.235, .32], [1.22, .35], [1.13, .42], [.71, .42], [.66, .36], [.66, .235], [1.125, .235], [1.125, -.235], [.66, -.235]];
    const ca0 = o.cutCal ? -.68 : -.5, ca1 = o.cutCal ? .26 : .5, shell = sector(prof, ca0, ca1, MM.red, MM.red, 40), PR = .865, bore = .15;
    const ops = [['sub', K.box(.4, o.cutCal ? .34 : .5, .37, M.dark, { p: [1.2 * Math.cos(o.cutCal ? -.42 : 0), 1.2 * Math.sin(o.cutCal ? -.42 : 0), 0], r: [0, 0, o.cutCal ? -.42 : 0], rad: .04 })]];
    if (o.cutCal) for (const s of [1, -1]) { ops.push(['sub', K.cyl(bore, .3, M.dark, { p: [PR, 0, s * .245], r: RZ })]); ops.push(['sub', K.cyl(.035, .5, M.dark, { p: [1.0, 0, s * .37], r: [0, 0, PI / 2] })]); } if (o.cutCal) { ops.push(['sub', K.cyl(.035, .78, M.dark, { p: [1.178, 0, 0], r: RZ })]); ops.push(['sub', K.box(3, 3, 3, M.cut, { p: [1, 1.5, 0], rad: .001 })]); }
    Q.add(K.csg(shell, ops));
    for (const s of [1, -1]) { for (let i = 0; i < 6; i++) { const a = lp(ca0 + .1, (o.cutCal ? -.09 : ca1 - .1), i / 5); Q.add(K.box(.36, .026, .034, MM.red, { p: [Math.cos(a) * .95, Math.sin(a) * .95, s * .432], r: [0, 0, a], rad: .01 })); }
      if (!o.cutCal) for (const a of PA) Q.add(K.cyl(.115, .03, M.aluMach, { p: [Math.cos(a) * PR, Math.sin(a) * PR, s * .428], r: RZ, seg: 24 }), K.cyl(.05, .05, M.dark, { p: [Math.cos(a) * PR, Math.sin(a) * PR, s * .436], r: RZ, seg: 6 })); }
    if (!o.cutCal) { for (const a of [-.4, .4]) for (const z of [-.12, .12]) Q.add(K.cyl(.045, .07, M.steel, { p: [Math.cos(a) * 1.235, Math.sin(a) * 1.235, z], r: [0, 0, a - PI / 2], seg: 6 })); Q.add(K.cyl(.028, .16, M.steel, { p: [Math.cos(.46) * 1.27, Math.sin(.46) * 1.27, .3], r: [0, 0, .46 - PI / 2], seg: 6 }), K.cyl(.034, .06, M.rubber, { p: [Math.cos(.46) * 1.37, Math.sin(.46) * 1.37, .3], r: [0, 0, .46 - PI / 2] })); for (const a of [-.62, .62]) { const c = Math.cos(a), s = Math.sin(a); Q.add(K.box(.24, .26, .12, MM.red, { p: [c * .86, s * .86, -.34], r: [0, 0, a], rad: .04 }), K.cyl(.055, .06, M.steel, { p: [c * .86, s * .86, -.42], r: RZ, seg: 6 })); } }
    // brake hose with banjo fitting
    Q.add(K.cyl(.05, .1, M.brass, { p: [1.02, -.12, -.46], r: RZ, seg: 6 })); Q.add(K.mesh(K.tubeGeo([[1.02, -.12, -.5], [1.04, .0, -.72], [.95, .45, -.95], [.7, .8, -1.3]], .034, 40, 10), M.rubber));
    // pads: steel plate + lining with a groove; pistons with seals; fluid behind them
    A.pads = []; A.pist = []; A.fluid = []; const mF = A.mats.fluid = new T.MeshPhysicalMaterial({ color: 0xc9780e, roughness: .12, metalness: 0, transparent: true, opacity: .94, emissive: 0xff7a00, emissiveIntensity: .1, clearcoat: 1 });
    const c0 = o.cutCal ? -.60 : -.40, c1 = o.cutCal ? 0 : .40;
    for (const s of [1, -1]) { const P = new T.Group(); Q.add(P); A.pads.push(P); const mid = (c0 + c1) / 2, zz = (a, b) => [[.70, s * a], [1.06, s * a], [1.06, s * b], [.70, s * b]], capL = o.cutCal ? new T.MeshStandardMaterial({ color: 0x4a3324, roughness: .9 }) : MM.lining;
      P.add(sector(zz(.115, .185), c0, mid - .012, MM.lining, capL, 16), sector(zz(.115, .185), mid + .012, c1, MM.lining, capL, 16), sector([[.68, s * .185], [1.10, s * .185], [1.10, s * .22], [.68, s * .22]], c0 - (o.cutCal ? .03 : .03), c1 + (o.cutCal ? 0 : .03), M.steel, M.steel, 20));
      for (const a of PA) { const pi = new T.Group(); Q.add(pi); pi.position.set(Math.cos(a) * PR, Math.sin(a) * PR, 0); pi.userData.s = s; A.pist.push(pi); const cup = K.lathe([[0, .225], [.13, .225], [.14, .235], [.14, .365], [.11, .365], [.105, .27], [0, .27]].map(q => [q[0], q[1]]), M.polished, { r: [PI / 2, 0, 0], seg: 40 }); const q = o.cutCal && a === 0 ? K.csg(cup, [['sub', K.box(1, 1, 1, new T.MeshStandardMaterial({ color: 0xaeb6c2, metalness: .6, roughness: .35 }), { p: [0, .5, .3], rad: .001 })]]) : cup; const w = group(q); if (s < 0) w.rotation.y = PI; pi.add(w);
        if (o.cutCal && a === 0) { for (const z of [.30, .345]) { const r = K.mesh(new T.TorusGeometry(.147, .011, 10, 40, PI), M.rubber, { p: [PR, 0, s * z], r: [0, 0, PI] }); Q.add(r); } const f = K.mesh(new T.CylinderGeometry(.143, .143, 1, 40, 1, false, PI / 2, PI), mF, { cast: false }); const h = group(f); f.rotation.x = PI / 2; f.rotation.y = 0; h.position.set(PR, 0, 0); Q.add(h); const cp = K.mesh(new T.PlaneGeometry(.286, 1), mF, { cast: false, r: [-PI / 2, 0, 0] }); h.add(cp); A.fluid.push({ h, s }); } } }
    if (o.cutCal) { const ch = (x0, x1, z0, z1) => Q.add(K.mesh(new T.PlaneGeometry(Math.max(.06, x1 - x0), Math.max(.06, z1 - z0)), mF, { p: [(x0 + x1) / 2, -.003, (z0 + z1) / 2], r: [-PI / 2, 0, 0], cast: false })); for (const s of [1, -1]) ch(PR, 1.21, s * .37 - .03, s * .37 + .03); ch(1.148, 1.208, -.4, .4); }

    // painted section faces of the disc (they stand still, the disc turns through them)
    const mC = A.mats.mC = new T.MeshPhysicalMaterial({ color: 0xa3130d, roughness: .45, clearcoat: .5, emissive: 0x000000 });
    if (o.cutCal) { const SC2 = A.sec = new T.Group(); g.add(SC2); for (const sx of [1, -1]) { const sh = (pts) => { const q = new T.Mesh(new T.ShapeGeometry(K.shape(pts.map(([r, z]) => [sx * r, -z]))), mC); q.rotation.x = -PI / 2; q.position.y = -.0005; mC.side = T.DoubleSide; SC2.add(q); }; for (const k of [1, -1]) sh([[DI, k * .045], [DR, k * .045], [DR, k * .108], [DR - .01, k * .115], [DI, k * .115]]); sh([[DI + .01, .02], [DI + .01, .11], [.55, .115], [.53, .13], [.50, .215], [.47, .235], [.20, .235], [.20, .19], [.45, .19], [.47, .13], [.50, .07], [.54, .02]]); sh([[0, -.42], [.13, -.42], [.14, -.4], [.14, -.18], [.30, -.16], [.33, -.13], [.33, .15], [.45, .15], [.455, .18], [.17, .185], [.16, .30], [0, .30]]); } }

    A.pose = (q) => {
      const ex = q.ex || 0, p = cl(q.p || 0), gap = (1 - p) * .016, d = q.disc || 0, c = q.cal || 0, TT = q.T == null ? 20 : q.T, h = heat(TT);
      D.rotation.z = q.rot || 0; B.rotation.z = q.rot || 0; H.rotation.z = q.rot || 0;
      mFace.emissive.setRGB(...h); mVane.emissive.setRGB(h[0] * .8, h[1] * .8, h[2] * .8); mVane.color.setHex(0x737a83).multiplyScalar(1 - .8 * sm(330, 640, TT)); mC.emissive.setRGB(h[0] * .5, h[1] * .5, h[2] * .5); mFace.color.setHex(0xd3d7dd).multiplyScalar(1 - .86 * sm(330, 640, TT));
      H.position.z = -ex * .15; B.position.z = -ex * 1.15; Z.position.set(-ex * .2, ex * .15, -ex * 1.15); D.position.z = ex * 1.1 + d;
      const cf = q.calFly || 0; A.marks.forEach(m => { m.visible = !q.fast; }); const ce = q.calEx || [1.0, .15, 1.75]; Q.position.set(ex * ce[0] + c + cf * 2.6, ex * ce[1] + cf * 1.6, ex * ce[2]); Q.rotation.z = cf * .7; Q.visible = q.hideCal ? false : true; D.visible = !q.hideDisc;
      A.pads.forEach((P, i) => { const s = i ? -1 : 1; P.position.set(ex * (q.padEx == null ? -.9 : q.padEx), ex * -.05, s * (gap + ex * .55)); }); A.pist.forEach(P => { P.position.z = P.userData.s * (gap + ex * .25); });
      A.fluid.forEach(({ h: k, s }) => { const z0 = .28 + gap, z1 = .395; k.position.z = s * (z0 + z1) / 2; k.scale.z = z1 - z0; }); mF.emissiveIntensity = .04 + 1.3 * p; A.tip.material.opacity = q.tip || 0; };
    A.pose({}); return A;
  }
  // position of an air particle inside the channels: u 0..1 from the inner to the outer edge, channel i, disc angle rot
  const vaneAir = (u, i, rot, n = 42, sweep = .42) => { const r = lp(DI - .12, DR + .55, u), k = cl((r - DI) / (DR - DI), 0, 1.6), a = rot + (i + .5) / n * TAU + sweep * Math.min(1, k) + Math.max(0, k - 1) * .5; return [Math.cos(a) * r, Math.sin(a) * r]; };

  // ---------------------------------------------------------------- booster, master cylinder, pedal
  function booster() {
    const A = { group: new T.Group() }, g = A.group, half = () => ['sub', K.box(6, 6, 3, M.cut, { p: [0, 0, 1.5], rad: .001 })];
    const can = new T.MeshPhysicalMaterial({ color: 0x1b2027, metalness: .6, roughness: .35, clearcoat: .8, clearcoatRoughness: .2 });
    const F = A.front = new T.Group(), Bk = A.back = new T.Group(); g.add(F, Bk);      // front half (-X, engine side), back half (+X, pedal side)
    F.add(K.csg(K.lathe([[.22, -.52], [.62, -.52], [.92, -.40], [1.10, -.12], [1.16, 0], [1.22, 0], [1.22, .05], [1.13, .05], [1.05, -.10], [.88, -.35], [.60, -.46], [.22, -.46]].map(q => [q[0], q[1]]), can, { r: LX, seg: 96 }), [half()]));
    Bk.add(K.csg(K.lathe([[1.13, .05], [1.22, .05], [1.22, .10], [1.14, .10], [1.06, .30], [.80, .46], [.34, .50], [.34, .66], [.28, .66], [.28, .44], [.78, .40], [1.00, .26], [1.08, .07]], can, { r: LX, seg: 96 }), [half()]));
    for (let i = 0; i < 24; i++) { const a = PI / 2 + (i + .5) / 24 * PI; const y = Math.sin(a) * 1.23, z = -Math.abs(Math.cos(a)) * 1.23; if (z < -.05) F.add(K.box(.14, .05, .05, M.steel, { p: [.05, y, z], r: [Math.atan2(z, y) * -1, 0, 0], rad: .01 })); }
    // diaphragm with support plate; moves towards -X
    const Dp = A.dia = new T.Group(); g.add(Dp); const rub = new T.MeshStandardMaterial({ color: 0x2f7dff, roughness: .55, metalness: 0, emissive: 0x0a2c80, emissiveIntensity: .4, side: T.DoubleSide });
    Dp.add(K.csg(K.lathe([[.24, .0], [.88, .0], [.94, .05], [.94, .10], [.88, .04], [.24, .04]], M.steel, { r: LX, seg: 96 }), [half()]));
    A.rub = K.mesh(new T.BufferGeometry(), rub); g.add(A.rub);
    Dp.add(K.csg(K.cyl(.24, .62, M.aluMach, { r: LX, p: [.14, 0, 0] }), [half()])); Dp.add(K.cyl(.07, 1.05, M.polished, { r: LX, p: [-.60, 0, 0] })); Dp.add(K.cyl(.12, .06, M.brass, { r: LX, p: [.36, 0, 0] }));
    const rubGeo = (x) => { const R1 = 1.13, X1 = .06, n = 12, m = 40, pos = [], ix = []; for (let i = 0; i <= n; i++) { const u = i / n, r = lp(.9, R1, u), b = Math.sin(u * PI) * .13, xx = lp(x + .06, X1, u) + b; for (let j = 0; j <= m; j++) { const a = j / m * PI; pos.push(xx, Math.cos(a) * r, -Math.sin(a) * r); } } for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); } A.rub.geometry.dispose(); const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); q.setIndex(ix); q.computeVertexNormals(); A.rub.geometry = q; };
    // return spring (rebuilt by scaling)
    const sp = A.spring = new T.Group(); const s0 = K.spring(.42, 1, 5, .028, MM.yellow); s0.rotation.z = PI / 2; sp.add(s0); g.add(sp);
    // master cylinder: two pistons, two springs, two fluid chambers, fluid tank on top
    const Mc = A.master = new T.Group(); g.add(Mc); const body = K.csg(K.box(1.75, .56, .56, M.alu, { p: [-1.45, 0, 0], rad: .08 }), [['sub', K.cyl(.17, 1.68, M.aluMach, { r: LX, p: [-1.38, 0, 0] })], ['sub', K.cyl(.05, .4, M.dark, { p: [-1.05, .28, 0] })], ['sub', K.cyl(.05, .4, M.dark, { p: [-1.75, .28, 0] })], half()]); Mc.add(body); Mc.add(K.csg(K.cyl(.40, .08, M.alu, { r: LX, p: [-.56, 0, 0] }), [half()]));
    const mF = A.mF = new T.MeshPhysicalMaterial({ color: 0xc9780e, roughness: .12, transparent: true, opacity: .92, emissive: 0xff7a00, emissiveIntensity: .1, clearcoat: 1 });
    A.pi = [0, 1].map(() => { const p = new T.Group(); p.add(K.csg(K.lathe([[0, -.13], [.16, -.13], [.16, -.06], [.09, -.05], [.09, .05], [.16, .06], [.16, .13], [0, .13]], M.brass, { r: LX, seg: 48 }), [half()])); for (const x of [-.095, .095]) p.add(K.mesh(new T.TorusGeometry(.16, .014, 8, 40), M.rubber, { r: [0, PI / 2, 0], p: [x, 0, -.004] })); Mc.add(p); return p; });
    A.ch = [0, 1].map(() => { const f = K.csg(K.cyl(.158, 1, mF, { r: LX }), [half()]); f.castShadow = false; Mc.add(f); return f; }); A.ms = [0, 1].map(() => { const q = new T.Group(), s = K.spring(.09, 1, 6, .013, M.steel); s.rotation.z = PI / 2; q.add(s); q.position.z = .01; Mc.add(q); return q; });
    const tank = new T.Group(); Mc.add(tank); tank.add(K.box(1.15, .42, .6, new T.MeshPhysicalMaterial({ color: 0xf2ead6, roughness: .25, transparent: true, opacity: .34, clearcoat: 1, depthWrite: false }), { p: [-1.4, .62, -.05], rad: .1, cast: false }), K.box(1.05, .24, .5, mF, { p: [-1.4, .54, -.05], rad: .06, cast: false }), K.cyl(.17, .12, M.black, { p: [-1.62, .88, -.05] }), K.cyl(.19, .05, MM.yellow, { p: [-1.62, .95, -.05] }), K.cyl(.07, .14, M.black, { p: [-1.05, .36, 0] }), K.cyl(.07, .14, M.black, { p: [-1.75, .36, 0] }));
    // outlets
    A.lines = [[-1.0, 1], [-1.72, -1]].map(([x, s], i) => { const q = K.mesh(K.tubeGeo([[x, -.26, -.02], [x, -.55, -.02], [x - .2, -.75, .0], [x - 1.0, -.85 - .12 * i, .1 * i], [x - 3.6, -.95 - .16 * i, .2 * i]], .045, 60, 12), new T.MeshPhysicalMaterial({ color: 0xb8c0cc, metalness: .9, roughness: .3, emissive: 0xff8a1a, emissiveIntensity: 0 })); Mc.add(q); Mc.add(K.cyl(.08, .1, M.brass, { p: [x, -.3, 0], seg: 6 })); return q; });
    // pedal, pivot top; shoe
    const Pd = A.pedal = new T.Group(); Pd.position.set(1.75, 1.75, 0); g.add(Pd); Pd.add(K.cyl(.12, .5, M.steel, { r: RZ })); { const arm = K.shape([[-.10, .06], [.10, .06], [.12, -1.2], [.34, -2.35], [.36, -2.75], [.22, -2.8], [.16, -2.4], [-.06, -1.2]]); Pd.add(K.extrude(arm, .12, MM.frame, { bevel: .02 })); const pad = K.box(.12, .62, .78, M.rubber, { p: [.40, -2.68, 0], r: [0, 0, -.28], rad: .05 }); Pd.add(pad); for (let i = 0; i < 5; i++) Pd.add(K.box(.04, .05, .7, M.black, { p: [.475 - (i - 2) * .031 * -1, -2.68 + (i - 2) * .115, 0], r: [0, 0, -.28], rad: .01 })); }
    A.rod = K.cyl(.06, 1, M.steel, { r: LX }); g.add(A.rod);
    const Sh = A.shoe = new T.Group(); Pd.add(Sh); {                      // sneaker, toe at 0, heel at 2.6, sole down
      const sp2 = (p, n = 90) => new T.CatmullRomCurve3(p.map(q => V(q[0], q[1], 0)), true, 'centripetal').getPoints(n).slice(0, -1).map(q => [q.x, q.y]);
      const out = (p, d, m, b = .05) => K.extrude(K.shape(sp2(p)), d, m, { bevel: b, seg: 5 });
      const white = new T.MeshPhysicalMaterial({ color: 0xf4f5f7, roughness: .5, clearcoat: .2 }), upper = new T.MeshPhysicalMaterial({ color: 0x1b62f0, roughness: .62, bumpMap: K.tex.cast, bumpScale: .25, sheen: 1, sheenColor: 0x6fa0ff }), dark = new T.MeshStandardMaterial({ color: 0x10264f, roughness: .7 }), jeans = new T.MeshStandardMaterial({ color: 0x2a3b5c, roughness: .95, bumpMap: K.tex.cast, bumpScale: .9 });
      Sh.add(out([[-.04, .10], [.35, .0], [1.3, .02], [2.45, .0], [2.70, .12], [2.70, .30], [2.3, .34], [1.3, .27], [.4, .26], [.02, .27]], .84, white, .07));
      Sh.add(out([[-.05, .16], [2.70, .20], [2.71, .235], [-.05, .20]], .99, MM.red, .008));
      Sh.add(out([[.03, .30], [.08, .50], [.42, .62], [.95, .74], [1.45, 1.02], [1.85, 1.34], [2.2, 1.42], [2.52, 1.40], [2.60, 1.0], [2.66, .60], [2.62, .30], [1.3, .26]], .62, upper, .16));
      Sh.add(out([[.0, .28], [.04, .44], [.34, .56], [.52, .50], [.50, .28]], .70, white, .13), out([[2.28, .30], [2.36, 1.0], [2.44, 1.36], [2.58, 1.36], [2.66, .9], [2.70, .30]], .66, dark, .16));
      for (const z of [-.49, .49]) Sh.add(K.mesh(K.tubeGeo([[1.05, .40, z], [1.5, .46, z], [1.95, .66, z], [2.3, .92, z * .96]], .035, 40, 8), white), K.mesh(K.tubeGeo([[1.25, .36, z], [1.7, .43, z], [2.1, .58, z], [2.36, .78, z * .97]], .022, 40, 8), white));
      for (let i = 0; i < 6; i++) { const u = i / 5, x = lp(.74, 1.66, u), y = lp(.83, 1.34, u) + .02 * Math.sin(u * 3); Sh.add(K.mesh(K.tubeGeo([[x, y - .13, -.34], [x - .03, y + .02, -.24], [x - .04, y + .05, 0], [x - .03, y + .02, .24], [x, y - .13, .34]], .028, 24, 8), white)); }
      for (const z of [-.13, .13]) Sh.add(K.mesh(K.tubeGeo([[1.60, 1.42, 0], [1.50, 1.56, z * 1.4], [1.36, 1.46, z * 2.6], [1.5, 1.38, z * .6]], .026, 24, 8), white));
      Sh.add(out([[1.92, 1.30], [2.5, 1.28], [2.62, 1.9], [2.74, 3.0], [1.72, 3.0], [1.80, 1.9]], .56, jeans, .16));
      for (let i = 0; i < 11; i++) Sh.add(K.box(.13, .07, .86, M.black, { p: [.16 + i * .235, -.055, 0], rad: .018 })); }
    Sh.position.set(.68, -2.06, 0); Sh.rotation.z = -PI / 2 - .28; Sh.scale.setScalar(.92);
    A.pose = (q) => { const pu = q.push || 0, bo = q.boost || 0, ex = q.ex || 0, x = .10 - pu * .34; Pd.rotation.z = -pu * .20; Dp.position.x = x; rubGeo(x); F.position.set(-ex * 0, 0, 0); Bk.position.x = ex * 1.4; Dp.position.x += ex * .55; A.rub.visible = ex < .02; sp.position.x = x; const sl = x + .46; sp.scale.x = sl; sp.position.x = x;
      const b = Pd.localToWorld(V(.02, -1.72, 0)); g.worldToLocal(b); const xa = x + .42 + ex * .55; A.rod.position.set((xa + b.x) / 2, b.y * .5, 0); A.rod.scale.y = Math.max(.05, Math.hypot(b.x - xa, b.y)); A.rod.rotation.z = -PI / 2 + Math.atan2(b.y, b.x - xa);
      const x1 = -.98 - pu * .30, x2 = -1.62 - pu * .24, end = -2.2; A.pi[0].position.x = x1; A.pi[1].position.x = x2; const seg = [[x2 + .13, x1 - .13], [end, x2 - .13]]; seg.forEach(([a, c], i) => { A.ch[i].position.x = (a + c) / 2; A.ch[i].scale.x = c - a; A.ms[i].position.x = c; A.ms[i].scale.x = c - a; });
      const pr = q.p || 0; mF.emissiveIntensity = .05 + 1.3 * pr; A.lines.forEach(l => { l.material.emissiveIntensity = 1.6 * pr; }); rub.emissiveIntensity = .35 + 1.3 * bo; };
    A.pose({}); return A;
  }

  window.Brake = { build, booster, sector, heat, vaneAir, DR, DI };
})();
