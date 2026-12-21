/* drivetrain.js - everything behind the engine: clutch, 5-speed gearbox, prop shaft, differential, wheels, chassis,
   x-ray car body, traffic light. Same units and axes as engine.js (1 = 10 cm, crank axis = X, up = Y; the car drives towards -X).
   Drive.clutch()   origin = flywheel face      pose({engine, disc, ex, rel})      ex 0..1 exploded, rel 0..1 pedal pressed
   Drive.gearbox()  origin = front of the case  pose({input, output, gear, ex})    real tooth counts, teeth really mesh
   Drive.diff()     origin = centre             pose({pinion, delta, ex})          delta = extra angle of the +z side gear
   Drive.wheel(), Drive.propshaft(len), Drive.chassis(), Drive.body(), Drive.trafficLight() */
(function () {
  const K = window.K, T = K.T, V = K.V, M = K.M, TAU = Math.PI * 2, PI = Math.PI;
  const AX = [0, 0, PI / 2], LX = [0, 0, -PI / 2];          // cylinder / lathe axis -> X
  const lp = L.lerp, cl = L.clamp, sm = L.smooth;
  const MM = {
    lining: new T.MeshStandardMaterial({ color: 0x6b4a34, metalness: .05, roughness: .85, bumpMap: K.tex.cast, bumpScale: 1.2 }),
    iron: new T.MeshStandardMaterial({ color: 0x6a7078, metalness: .9, roughness: .5, roughnessMap: K.tex.smudge, bumpMap: K.tex.cast, bumpScale: .5 }),
    blue: M.paint(0x2f7dff), orange: M.paint(0xff6a1f), yellow: M.paint(0xffb020), red: M.paint(0xe0261a),
    frame: new T.MeshPhysicalMaterial({ color: 0x2a313c, metalness: .7, roughness: .42, clearcoat: .5, clearcoatRoughness: .3 }),
  };
  const group = (...c) => { const g = new T.Group(); for (const x of c) g.add(x); return g; };
  const ring = (n, f) => Array.from({ length: n }, (_, i) => f(i / n * TAU, i));

  // ---------------------------------------------------------------- gears
  const TC = .49;                                             // tooth centre inside one pitch (see K.gear)
  // angle of gear B so that its gap meets the tooth of gear A; fa / fb = direction of the contact seen from A / B
  const meshAngle = (tA, nA, nB, fa, fb) => { const pA = TAU / nA, pB = TAU / nB; return fb - .99 * pB + pB * ((fa - tA) / pA - TC); };
  // helical spur gear around X; r = pitch radius
  function spur(r, n, depth, m, o = {}) {
    const th = o.th || .1, q = K.gear(r - th * .55, n, th, depth, m, { bevel: .008, holes: o.holes || [] });
    if (o.helix) { const p = q.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const a = p.getZ(i) / depth * o.helix, x = p.getX(i), y = p.getY(i); p.setXY(i, x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)); } q.geometry.computeVertexNormals(); }
    q.rotation.y = PI / 2; const g = group(q); return g;
  }
  // bevel gear, axis +z, cone apex in the origin, big end at z = h; tooth height is measured across the cone
  function bevel(r, h, n, k, m, o = {}) {
    const d = Math.atan2(r, h), th = o.th || .09, pr = [];
    for (let i = 0; i < n; i++) for (const [f, q] of [[0, -.55], [.22, -.55], [.36, .45], [.62, .45], [.78, -.55]]) { const a = (i + f) / n * TAU, rr = r + q * th * Math.cos(d), z = h - q * th * Math.sin(d); pr.push([Math.cos(a) * rr, Math.sin(a) * rr, z]); }
    const N = pr.length, pos = [], tri = (a, b, c) => pos.push(...a, ...b, ...c), inn = pr.map(p => p.map(v => v * k)), c0 = [0, 0, h + .0], c1 = [0, 0, h * k];
    for (let i = 0; i < N; i++) { const j = (i + 1) % N; tri(pr[i], inn[j], inn[i]); tri(pr[i], pr[j], inn[j]); if (o.caps !== false) { tri(c0, pr[j], pr[i]); tri(c1, inn[i], inn[j]); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.computeVertexNormals();
    const mm = m.clone(); mm.side = T.DoubleSide; mm.roughnessMap = mm.bumpMap = null; return K.mesh(g, mm);
  }

  // ---------------------------------------------------------------- clutch
  function clutch() {
    const g = new T.Group(), A = { group: g };
    // friction disc: 18 pads on both sides, 6 damper springs, splined hub
    const D = A.disc = new T.Group();
    D.add(K.lathe([[.40, -.012], [.80, -.012], [.80, .012], [.40, .012]], M.steel, { r: LX, seg: 96 }));
    const pad = (() => { const a0 = 0, a1 = TAU / 18 * .84, p = []; for (let i = 0; i <= 6; i++) { const a = lp(a0, a1, i / 6); p.push([Math.cos(a) * .81, Math.sin(a) * .81]); } for (let i = 6; i >= 0; i--) { const a = lp(a0, a1, i / 6); p.push([Math.cos(a) * .53, Math.sin(a) * .53]); } return K.extrude(K.shape(p), .036, MM.lining, { bevel: .005 }).geometry.rotateY(PI / 2); })();
    const mats = []; for (const s of [-1, 1]) ring(18, a => { const m4 = new T.Matrix4().makeRotationX(a); m4.setPosition(s * .032, 0, 0); mats.push(m4); }); D.add(K.instances(pad, MM.lining, mats));
    const rv = []; for (const s of [-1, 1]) ring(18, a => { for (const [r, d] of [[.6, .08], [.74, .22]]) { const m4 = new T.Matrix4(); m4.setPosition(s * .051, Math.cos(a + d) * r, -Math.sin(a + d) * r * -1); rv.push(m4); } }); D.add(K.instances(new T.CylinderGeometry(.016, .016, .012, 12).rotateZ(PI / 2), M.brass, rv));
    const win = ring(6, a => { const c = [Math.cos(a) * .3, Math.sin(a) * .3], t = [-Math.sin(a), Math.cos(a)], n = [Math.cos(a), Math.sin(a)]; return [[-.115, -.05], [.115, -.05], [.115, .05], [-.115, .05]].map(([u, v]) => [c[0] + t[0] * u + n[0] * v, c[1] + t[1] * u + n[1] * v]).reverse(); });
    for (const s of [-1, 1]) { const pl = K.extrude(K.shape(K.circle(0, 0, .45, 64).slice().reverse(), [...win, K.circle(0, 0, .13, 32), ...ring(6, a => K.circle(Math.cos(a + TAU / 12) * .37, Math.sin(a + TAU / 12) * .37, .03, 14))]), .03, M.steel, { bevel: .005 }); pl.rotation.y = PI / 2; pl.position.x = s * .05; D.add(pl); }
    ring(6, (a, i) => { const s = K.spring(.042, .2, 6, .011, i % 2 ? MM.yellow : MM.blue), w = new T.Group(); s.position.y = -.1; w.add(s); w.position.set(0, Math.sin(a) * .3, -Math.cos(a) * .3); w.rotation.x = -a; D.add(w); });
    D.add(K.lathe([[.125, -.17], [.19, -.17], [.2, -.15], [.2, .15], [.19, .17], [.125, .17]], M.polished, { r: LX }));
    D.add(K.instances(new T.BoxGeometry(.33, .03, .022), M.steel, ring(14, a => { const m4 = new T.Matrix4().makeRotationX(a); return m4.multiply(new T.Matrix4().makeTranslation(0, .122, 0)); })));
    // pressure plate
    const P = A.plate = new T.Group();
    P.add(K.lathe([[.5, 0], [.83, 0], [.84, .01], [.84, .09], [.80, .11], [.72, .11], [.70, .15], [.66, .15], [.64, .10], [.5, .09]], MM.iron, { r: LX, seg: 96 }));
    ring(3, a => P.add(K.box(.07, .14, .2, MM.iron, { p: [.05, Math.cos(a) * .88, Math.sin(a) * .88], r: [-a, 0, 0], rad: .02 })));
    // cover with windows, bolts and the diaphragm spring
    const Cv = A.cover = new T.Group();
    const shell = K.lathe([[.99, 0], [.99, .03], [.93, .035], [.90, .06], [.86, .25], [.80, .33], [.62, .37], [.60, .37], [.60, .34], [.78, .30], [.83, .23], [.87, .04], [.90, 0]], MM.iron, { r: LX, seg: 96 });
    const holes = []; ring(3, a => holes.push(['sub', K.box(.9, .5, .52, M.dark, { p: [.2, Math.cos(a) * .92, Math.sin(a) * .92], r: [-a, 0, 0], rad: .06 })]));
    Cv.add(K.csg(shell, holes));
    ring(9, a => Cv.add(K.cyl(.035, .05, M.brass, { p: [.05, Math.cos(a + .35) * .95, Math.sin(a + .35) * .95], r: AX, seg: 6 })));
    const S = A.dia = new T.Group(); S.position.x = .27; Cv.add(S);
    // the spring as one part: outer ring plus 18 separate fingers, coned towards the bearing
    const one = (() => { const w = TAU / 18, p = [[.72, .02], [.72, .5], [.72, .98], [.60, .96], [.56, .90], [.22, .82], [.205, .5], [.22, .18], [.56, .10], [.60, .04]].map(([r, f]) => [Math.cos((f - .5) * w) * r, Math.sin((f - .5) * w) * r]).reverse(); const e = K.extrude(K.shape(p), .022, M.polished, { bevel: .004 }).geometry; const q = e.attributes.position; for (let i = 0; i < q.count; i++) q.setZ(i, q.getZ(i) + (.72 - Math.hypot(q.getX(i), q.getY(i))) * .42); e.computeVertexNormals(); return e.rotateY(PI / 2); })();
    S.add(K.instances(one, M.polished, ring(18, a => new T.Matrix4().makeRotationX(a))));
    S.add(K.mesh(new T.TorusGeometry(.61, .016, 8, 72), M.dark, { r: [0, PI / 2, 0], p: [.075, 0, 0] }));
    // release bearing (does not spin) and lever
    const B = A.bearing = new T.Group();
    B.add(K.lathe([[.15, 0], [.25, 0], [.265, .015], [.265, .1], [.25, .12], [.22, .12], [.21, .3], [.15, .3]], M.steel, { r: LX })); B.add(K.mesh(new T.TorusGeometry(.215, .022, 10, 48), M.polished, { r: [0, PI / 2, 0], p: [0, 0, 0] }));
    ring(12, a => B.add(K.mesh(new T.SphereGeometry(.024, 14, 10), M.polished, { p: [-.004, Math.cos(a) * .2, Math.sin(a) * .2] })));
    B.add(K.box(.07, 1.0, .12, MM.orange, { p: [.2, -.68, 0], rad: .03 }));
    g.add(D, P, Cv, B);
    A.pose = (q) => { const ex = q.ex || 0, rel = q.rel || 0;
      D.position.x = .075 + ex * .62 + rel * .035; P.position.x = .135 + ex * 1.22 + rel * .075; Cv.position.x = .01 + ex * 1.75; B.position.x = .60 + ex * 2.35 - rel * .07; S.scale.x = 1 - rel * .5;
      P.rotation.x = Cv.rotation.x = q.engine || 0; D.rotation.x = q.disc || 0; };
    A.pose({}); return A;
  }

  // ---------------------------------------------------------------- 5-speed gearbox
  const GB = { C: 1.0, len: 3.35, pairs: { in: [.5, 18, 26], 3: [1.14, 21, 23], 2: [1.58, 26, 18], 1: [2.22, 31, 13], 5: [2.84, 15, 29] }, sleeves: { a: .82, b: 1.90, c: 2.53 } };
  const ratio = (g) => g === 4 ? 1 : 26 / 18 * GB.pairs[g][1] / GB.pairs[g][2];     // 1: 3.44  2: 2.09  3: 1.32  4: 1  5: 0.75
  function gearbox(o = {}) {
    const g = new T.Group(), A = { group: g, ratio }, C = GB.C, u = C / 44, dp = .27, mains = {}, lay = A.lay = new T.Group();
    lay.position.y = -C;
    const lite = (r) => r > .5 ? ring(6, a => K.circle(Math.cos(a) * r * .62, Math.sin(a) * r * .62, r * .15, 20)) : [];
    const cols = { in: M.steel, 1: M.brass, 2: M.polished, 3: M.steel, 5: M.polished };
    for (const [k, [x, nm, nc]] of Object.entries(GB.pairs)) {
      const m = spur(nm * u, nm, dp, k === '1' ? M.steel : cols[k], { helix: .22, holes: lite(nm * u) }), c = spur(nc * u, nc, dp, cols[k] === M.brass ? M.steel : cols[k], { helix: -.22 * nm / nc, holes: lite(nc * u) });
      m.position.x = x; c.position.x = x; m.add(K.cyl(Math.min(.2, nm * u * .5), dp + .07, M.polished, { r: AX })); mains[k] = m; g.add(m); lay.add(c);
      if (k !== 'in') { m.add(K.mesh(new T.CylinderGeometry(.215, .245, .09, 36), M.brass, { r: k === '1' || k === '3' ? AX : LX, p: [(k === '1' || k === '3' ? -1 : 1) * (dp / 2 + .04), 0, 0] })); }
    }
    lay.add(K.cyl(.115, GB.len, M.steel, { r: AX, p: [GB.len / 2, 0, 0] })); for (const x of [.06, 3.27]) lay.add(bearing(.115, .27, .14, x));
    g.add(lay);
    const inp = A.input = new T.Group(); inp.add(K.cyl(.13, 1.75, M.polished, { r: AX, p: [-.42, 0, 0] })); inp.add(K.instances(new T.BoxGeometry(.5, .028, .024), M.steel, ring(14, a => new T.Matrix4().makeRotationX(a).multiply(new T.Matrix4().makeTranslation(-.98, .13, 0))))); inp.add(bearing(.13, .33, .15, .16)); g.add(inp);
    const out = A.output = new T.Group(); out.add(K.cyl(.12, GB.len - .45, M.polished, { r: AX, p: [GB.len / 2 + .3, 0, 0] })); out.add(bearing(.12, .3, .15, 3.25)); out.add(K.lathe([[0, 3.42], [.34, 3.42], [.36, 3.44], [.36, 3.52], [.34, 3.54], [0, 3.54]], M.forged, { r: LX })); ring(6, a => out.add(K.cyl(.035, .06, M.brass, { p: [3.56, Math.cos(a) * .27, Math.sin(a) * .27], r: AX, seg: 6 }))); g.add(out);
    // shift sleeves with fork and rail
    A.sleeves = {};
    for (const [k, x] of Object.entries(GB.sleeves)) {
      const s = new T.Group(), rot = new T.Group(); s.position.x = x;
      rot.add(K.lathe([[.2, -.09], [.33, -.09], [.35, -.07], [.35, -.035], [.30, -.03], [.30, .03], [.35, .035], [.35, .07], [.33, .09], [.2, .09]], M.aluMach, { r: LX, seg: 60 }));
      rot.add(K.instances(new T.BoxGeometry(.19, .03, .03), M.steel, ring(20, a => new T.Matrix4().makeRotationX(a).multiply(new T.Matrix4().makeTranslation(0, .345, 0)))));
      const fk = K.extrude(K.shape([...Array.from({ length: 19 }, (_, i) => { const a = -.25 + (PI + .5) * i / 18; return [Math.cos(a) * .47, Math.sin(a) * .47]; }), ...Array.from({ length: 19 }, (_, i) => { const a = PI + .25 - (PI + .5) * i / 18; return [Math.cos(a) * .315, Math.sin(a) * .315]; })]), .05, MM.orange, { bevel: .008 }); fk.rotation.y = PI / 2;
      s.add(rot, fk, K.box(.05, .36, .14, MM.orange, { p: [0, .62, 0], rad: .015 }), K.cyl(.07, .2, MM.orange, { r: AX, p: [0, .80, 0] })); s.userData.rot = rot; A.sleeves[k] = s; g.add(s);
    }
    g.add(K.cyl(.045, GB.len - .1, M.polished, { r: AX, p: [GB.len / 2, .80, 0] }));
    // case: rear half with painted section, ribs and bell housing
    const cs = A.case = new T.Group(), out2 = [[-1.0, -1.5], [-.75, -1.82], [.75, -1.82], [1.0, -1.5], [1.0, .7], [.72, 1.02], [-.72, 1.02], [-1.0, .7]], inn = out2.map(([z, y]) => [z * .9, (y + .4) * .91 - .4]);
    const body = K.extrude(K.shape(out2), GB.len, M.alu, { bevel: .03 }); body.rotation.y = PI / 2; body.position.x = GB.len / 2;
    const cav = K.extrude(K.shape(inn), GB.len - .22, M.alu, { bevel: 0 }); cav.rotation.y = PI / 2; cav.position.x = GB.len / 2;
    const ops = [['sub', cav], ['sub', K.cyl(.33, 9, M.steel, { r: AX })], ['sub', K.box(9, 9, 4, M.cut, { p: [2, 0, 2.0], rad: .001 })]];
    cs.add(K.csg(body, ops));
    const bell = K.lathe([[1.22, -1.32], [1.32, -1.32], [1.32, -1.22], [1.24, -1.2], [1.2, -.7], [1.06, -.05], [1.06, .02], [.34, .02], [.34, -.06], [.94, -.1], [1.1, -.72], [1.14, -1.2]], M.alu, { r: LX, seg: 96 });
    cs.add(K.csg(bell, [['sub', K.box(9, 9, 4, M.cut, { p: [0, 0, 2.0], rad: .001 })]]));
    for (let i = 0; i < 6; i++) cs.add(K.box(.05, 2.5, .08, M.alu, { p: [.35 + i * .54, -.4, -1.03], rad: .02 }));
    ring(10, a => { if (Math.sin(a) < .1) cs.add(K.cyl(.045, .1, M.steel, { p: [-1.18, Math.cos(a) * 1.27, Math.sin(a) * 1.27], r: AX, seg: 6 })); });
    cs.add(K.box(GB.len - .3, .16, .84, M.oil, { p: [GB.len / 2, -1.62, -.43], rad: .01, cast: false }));
    if (o.case !== false) g.add(cs);
    // where the teeth touch (for sparks / labels): world position of a pair
    A.contact = (k) => K.at(g, GB.pairs[k][0], -GB.pairs[k][1] * u, 0);
    // gear 0 = neutral; q.sl: {a, b, c} overrides sleeve travel (-1..1)
    A.pose = (q) => { const ti = q.input || 0, ex = q.ex || 0, e = (k, s) => ex * s; inp.rotation.x = ti; mains.in.rotation.x = ti;
      const [, n0, c0] = GB.pairs.in, tl = meshAngle(ti, n0, c0, -PI / 2, PI / 2); 
      // lay shaft: every wheel gets its own phase so that all pairs mesh, the shaft itself turns with the first one
      Object.entries(GB.pairs).forEach(([k, [, nm, nc]], i) => { const c = lay.children[i]; c.rotation.x = tl; if (k !== 'in') mains[k].rotation.x = meshAngle(tl, nc, nm, PI / 2, -PI / 2); });
      for (let i = 5; i < lay.children.length; i++) lay.children[i].rotation.x = tl + (lay.children[i].userData.rx || 0);
      out.rotation.x = q.output || 0; const G0 = q.gear || 0, tr = { a: G0 === 3 ? 1 : G0 === 4 ? -1 : 0, b: G0 === 1 ? 1 : G0 === 2 ? -1 : 0, c: G0 === 5 ? 1 : 0 };
      for (const k in A.sleeves) { const s = A.sleeves[k], v = q.sl && q.sl[k] != null ? q.sl[k] : tr[k]; s.position.x = GB.sleeves[k] + v * .085; s.userData.rot.rotation.x = q.output || 0; s.position.y = 0; }
      Object.keys(GB.pairs).forEach((k, i) => { const h = q.fly ? q.fly(k, i) : 0; mains[k].position.y = h * 3.2; mains[k].position.z = h * (i % 2 ? 1.2 : -.6); mains[k].position.x = GB.pairs[k][0]; }); };
    A.mains = mains; A.pose({}); return A;
  }
  function bearing(r0, r1, w, x = 0) { const g = new T.Group(); g.position.x = x; const a = r0 + (r1 - r0) * .3, b = r0 + (r1 - r0) * .7; g.add(K.lathe([[r0, -w / 2], [a, -w / 2], [a, w / 2], [r0, w / 2]], M.polished, { r: LX, seg: 40 }), K.lathe([[b, -w / 2], [r1, -w / 2], [r1, w / 2], [b, w / 2]], M.steel, { r: LX, seg: 40 })); g.add(K.instances(new T.SphereGeometry((b - a) * .72, 14, 10), M.polished, ring(11, q => new T.Matrix4().makeTranslation(0, Math.cos(q) * (a + b) / 2, Math.sin(q) * (a + b) / 2)))); return g; }

  // ---------------------------------------------------------------- differential (ring gear on the far side, teeth towards the viewer)
  const DF = { np: 11, nr: 37, ns: 16, nb: 11 };
  function diff(o = {}) {
    const g = new T.Group(), A = { group: g, i: DF.nr / DF.np };
    const pin = A.pinion = new T.Group(); { const b = bevel(.34, 1.14, DF.np, .66, M.polished, { th: .12 }); b.rotation.y = -PI / 2; pin.add(b); pin.add(K.cyl(.16, 1.3, M.steel, { r: AX, p: [-1.75, 0, 0] })); pin.add(bearing(.16, .4, .2, -1.42), bearing(.16, .36, .18, -2.02)); pin.add(K.lathe([[0, -2.52], [.34, -2.52], [.36, -2.5], [.36, -2.42], [.34, -2.4], [0, -2.4]], M.forged, { r: LX })); }
    const car = A.carrier = new T.Group();
    { const rg = bevel(1.14, .34, DF.nr, .70, M.steel, { th: .12, caps: false }); rg.rotation.y = PI; car.add(rg); car.userData.ring = rg;
      car.add(K.lathe([[.62, -.36], [1.17, -.36], [1.19, -.38], [1.19, -.50], [1.15, -.54], [.62, -.54]], M.forged, { r: [PI / 2, 0, 0], seg: 96 }));
      ring(10, a => car.add(K.cyl(.05, .06, M.brass, { r: [PI / 2, 0, 0], p: [Math.cos(a) * .78, Math.sin(a) * .78, -.33], seg: 6 })));
      const disc = (z, r, ri = .24) => K.lathe([[ri, z - .045], [r - .02, z - .045], [r, z - .025], [r, z + .025], [r - .02, z + .045], [ri, z + .045]], MM.iron, { r: [PI / 2, 0, 0], seg: 64 });
      car.add(disc(-.46, .70), disc(.44, .64, .47)); for (const s of [1, -1]) car.add(K.box(.26, .12, .9, MM.iron, { p: [0, s * .56, 0], rad: .04 }));
      car.add(K.cyl(.075, 1.3, M.polished, {})); }
    A.spiders = [1, -1].map(s => { const w = new T.Group(), b = bevel(.255, .365, DF.nb, .56, M.brass, { th: .085 }); w.add(b); w.add(K.cyl(.15, .06, M.brass, { r: [PI / 2, 0, 0], p: [0, 0, .39] })); w.rotation.x = -s * PI / 2; const h = new T.Group(); h.add(w); car.add(h); w.userData.b = b; return w; });
    A.sides = [1, -1].map(s => { const w = new T.Group(), q = new T.Group(), b = bevel(.365, .255, DF.ns, .56, s > 0 ? M.polished : M.polished, { th: .085 }); q.add(b); q.add(K.cyl(.2, .14, M.steel, { r: [PI / 2, 0, 0], p: [0, 0, .32] })); if (s < 0) q.rotation.y = PI; w.add(q); w.add(K.cyl(.13, o.half || 2.2, M.steel, { r: [PI / 2, 0, 0], p: [0, 0, s * ((o.half || 2.2) / 2 + .3)] })); w.userData.q = q; w.userData.s = s;
      const mark = K.box(.05, .02, (o.half || 2.2) - .5, s > 0 ? M.glow(0xffa21a, 2.4) : M.glow(0x3aa0ff, 2.4), { p: [0, .13, s * ((o.half || 2.2) / 2 + .55)], rad: .005, cast: false }); w.add(mark);
      w.add(boot(s * ((o.half || 2.2) + .1), s)); g.add(w); return w; });
    g.add(pin, car);
    // housing: half shell behind, with the section painted red
    const hs = A.case = new T.Group(); const sph = K.mesh(new T.SphereGeometry(1.52, 64, 40), M.alu), inn = K.mesh(new T.SphereGeometry(1.42, 64, 40), M.alu), nose = K.lathe([[0, -2.35], [.52, -2.35], [.58, -2.2], [.72, -1.2], [0, -1.0]], M.alu, { r: LX }), nin = K.lathe([[0, -2.6], [.42, -2.6], [.46, -2.2], [.60, -1.1], [0, -.9]], M.alu, { r: LX });
    hs.add(K.csg(sph, [['add', nose], ['sub', inn], ['sub', nin], ['sub', K.cyl(.26, 6, M.steel, { r: [PI / 2, 0, 0] })], ['sub', K.box(9, 9, 4, M.cut, { p: [0, 0, 1.98], rad: .001 })]])); ring(12, a => { if (Math.abs(Math.cos(a) + 1) > .2) hs.add(K.cyl(.05, .1, M.steel, { r: [PI / 2, 0, 0], p: [Math.cos(a) * 1.58, Math.sin(a) * 1.58, -.12], seg: 6 }), K.box(.2, .2, .12, M.alu, { p: [Math.cos(a) * 1.56, Math.sin(a) * 1.56, -.2], r: [0, 0, a], rad: .03 })); });
    if (o.case !== false) g.add(hs);
    A.pose = (q) => { const tp = q.pinion || 0, d = q.delta || 0, ex = q.ex || 0; pin.rotation.x = tp;
      // pinion axis -X, ring axis -Z: the ring turns by np/nr of the pinion
      const w = -tp * DF.np / DF.nr; car.rotation.z = w; A.w = w;
      const [sp, sn] = A.sides; sp.rotation.z = w + d; sn.rotation.z = w - d;
      // spiders roll between the side gears (angles in the carrier frame)
      const sA = d; A.spiders.forEach((s, i) => { s.userData.b.rotation.z = meshAngle(sA, DF.ns, DF.nb, i ? -PI / 2 : PI / 2, i ? PI / 2 : -PI / 2) * (i ? 1 : 1); });
      sp.position.z = ex * .9; sn.position.z = -ex * .9; pin.position.x = -ex * 1.0; A.spiders.forEach((s, i) => { s.position.y = (i ? -1 : 1) * ex * .75; }); hs.position.z = -ex * 1.2; };
    A.pose({}); return A;
  }
  function boot(z, s) { const p = [[.12, 0]]; for (let i = 0; i < 6; i++) p.push([.2 + i * .03, i * .075], [.155 + i * .03, i * .075 + .04]); p.push([.36, .5], [.36, .78], [.2, .82], [0, .82]); return K.lathe(p, M.rubber, { r: [s * PI / 2, 0, 0], p: [0, 0, z], seg: 40 }); }

  // ---------------------------------------------------------------- prop shaft with two universal joints (axis X, from 0 to len)
  function propshaft(len) {
    const g = new T.Group(), fork = (m) => { const f = new T.Group(); f.add(K.lathe([[0, 0], [.32, 0], [.32, .07], [.16, .12], [0, .12]], m, { r: LX })); for (const s of [1, -1]) f.add(K.box(.36, .1, .22, m, { p: [.26, s * .23, 0], rad: .03 })); return f; };
    for (const e of [0, 1]) { const j = new T.Group(); j.position.x = e ? len : 0; if (e) j.rotation.y = PI; const a = fork(M.forged), b = fork(M.steel); b.rotation.set(PI / 2, 0, 0); const bb = new T.Group(); bb.add(b); bb.rotation.y = PI; bb.position.x = .74; j.add(a, bb); const x = new T.Group(); x.position.x = .37; x.add(K.cyl(.065, .56, M.polished, {}), K.cyl(.065, .56, M.polished, { r: [PI / 2, 0, 0] }), K.mesh(new T.SphereGeometry(.11, 20, 14), M.steel)); j.add(x); g.add(j); }
    g.add(K.cyl(.2, len - 1.5, M.steel, { r: AX, p: [len / 2, 0, 0] })); for (const x of [.86, len - .86]) g.add(K.lathe([[.0, -.14], [.2, -.14], [.215, -.1], [.215, .1], [.2, .14], [0, .14]], M.forged, { r: LX, p: [x, 0, 0] }));
    g.add(K.box(.5, .05, .1, M.glow(0xffa21a, 1.6), { p: [len / 2, .2, 0], rad: .01, cast: false }));
    return g;
  }

  // ---------------------------------------------------------------- wheel (axis Z, outside = +Z), radius 2.1. No brake disc on purpose (part 2).
  function wheel(o = {}) {
    const g = new T.Group(), R = 2.1, w = .74;
    const pr = [[1.40, -w * .82], [1.52, -w * .98], [1.78, -w * 1.02], [1.98, -w * .92], [2.045, -w * .74]]; for (const z of [-.42, 0, .42]) pr.push([2.055, z - .06], [1.99, z - .045], [1.99, z + .045], [2.055, z + .06]); pr.push([2.045, w * .74], [1.98, w * .92], [1.78, w * 1.02], [1.52, w * .98], [1.40, w * .82]);
    const RZ = [PI / 2, 0, 0], flip = (p) => p.map(([r, z]) => [r, -z]);    // lathe axis y -> z
    g.add(K.lathe(pr, M.rubber, { r: RZ, seg: 96 }));
    const m4 = []; ring(46, (a, i) => { for (const [z, l, s] of [[-.62, .24, 1], [-.21, .27, -1], [.21, .27, 1], [.62, .24, -1]]) { const q = new T.Matrix4().makeRotationZ(a + (Math.abs(z) < .3 ? TAU / 92 : 0)).multiply(new T.Matrix4().makeTranslation(Math.abs(z) > .5 ? 2.03 : 2.05, 0, z)).multiply(new T.Matrix4().makeRotationX(s * .22)); m4.push(q); } });
    g.add(K.instances(new T.BoxGeometry(.06, .2, .3), M.rubber, m4));
    for (const s of [1, -1]) for (const r of [1.62, 1.9]) g.add(K.mesh(new T.TorusGeometry(r, .012, 6, 96), M.rubber, { p: [0, 0, s * w * (r < 1.7 ? 1.005 : .98)] }));
    g.add(K.lathe(flip([[1.30, -.6], [1.44, -.66], [1.48, -.64], [1.48, -.6], [1.38, -.54], [1.36, .54], [1.48, .6], [1.48, .64], [1.44, .67], [1.36, .62], [1.30, .4]]), M.aluMach, { r: RZ, seg: 96 }));
    const sp = K.shape([[.22, -.16], [.62, -.17], [1.34, -.36], [1.39, -.2], [.86, -.03], [.86, .03], [1.39, .2], [1.34, .36], [.62, .17], [.22, .16]]);
    const sg = K.extrude(sp, .17, M.aluMach, { bevel: .03 }).geometry; { const p = sg.attributes.position; for (let i = 0; i < p.count; i++) { const r = Math.hypot(p.getX(i), p.getY(i)); p.setZ(i, p.getZ(i) + .30 + .16 * sm(.3, 1.35, r)); } sg.computeVertexNormals(); }
    g.add(K.instances(sg, M.aluMach, ring(5, a => new T.Matrix4().makeRotationZ(a))));
    g.add(K.lathe(flip([[0, -.2], [.40, -.2], [.43, -.24], [.43, -.38], [.36, -.42], [.2, -.42], [.18, -.4], [0, -.4]]), M.aluMach, { r: RZ })); g.add(K.lathe(flip([[0, -.43], [.13, -.43], [.15, -.40], [0, -.38]]), MM.orange, { r: RZ }));
    ring(5, a => g.add(K.cyl(.045, .1, M.dark, { r: RZ, p: [Math.cos(a + .63) * .29, Math.sin(a + .63) * .29, .42], seg: 6 })));
    g.add(K.cyl(.34, .3, M.forged, { r: RZ, p: [0, 0, .06] }), K.cyl(.22, .5, M.steel, { r: RZ, p: [0, 0, -.25] }));
    g.userData.R = R; return g;
  }

  // ---------------------------------------------------------------- chassis: ladder frame with wishbones and coil springs
  const CAR = { fx: -8.5, rx: 8.5, wz: 3.85, wy: 2.1, crankY: 1.95, eng: -7.0, es: .8 };
  function chassis() {
    const g = new T.Group(), tube = (p, r, m) => K.mesh(K.tubeGeo(p, r, 30, 14), m);
    for (const s of [1, -1]) { const y = 1.35, z = s * 2.35; g.add(K.box(23.2, .5, .36, MM.frame, { p: [-.1, y, z], rad: .06 })); for (let i = 0; i < 14; i++) g.add(K.cyl(.07, .4, M.dark, { r: [PI / 2, 0, 0], p: [-10.6 + i * 1.62, y, z], seg: 20 }));
      g.add(tube([[-11.6, 1.5, s * 2.35], [-10.6, 2.6, s * 2.1], [-8.5, 3.1, s * 2.0], [-6.2, 2.6, s * 2.1], [-5.4, 1.5, s * 2.35]], .13, MM.frame)); g.add(tube([[5.6, 1.5, s * 2.35], [6.6, 2.8, s * 2.1], [8.5, 3.3, s * 2.0], [10.4, 2.8, s * 2.1], [11.2, 1.5, s * 2.35]], .13, MM.frame)); }
    for (const x of [-11.5, -3.6, 0.4, 4.6, 11.3]) g.add(K.box(.4, .34, 4.8, MM.frame, { p: [x, 1.2, 0], rad: .06 }));
    for (const [x, front] of [[CAR.fx, 1], [CAR.rx, 0]]) for (const s of [1, -1]) { const h = CAR.wz - .55;
      for (const [y, yi, r] of [[1.25, 1.35, .085], [2.85, 2.95, .065]]) for (const dx of [-1.0, 1.0]) g.add(tube([[x, y, s * h], [x + dx * .5, (y + yi) / 2, s * (h + 2.2) / 2], [x + dx, yi, s * 2.2]], r, M.steel));
      g.add(K.box(.36, 1.9, .3, M.forged, { p: [x, 2.05, s * (h + .05)], rad: .08 }));
      const c = K.spring(.27, 1.55, 6, .055, MM.orange); c.position.set(x + .05, 1.55, s * 2.75); c.rotation.x = -s * .22; g.add(c); g.add(K.cyl(.1, 2.0, M.polished, { p: [x + .05, 2.35, s * 2.58], r: [-s * .22, 0, 0] })); g.add(K.cyl(.16, .8, M.dark, { p: [x + .05, 1.9, s * 2.68], r: [-s * .22, 0, 0] })); }
    return g;
  }

  // ---------------------------------------------------------------- x-ray body: one loft, drawn as glowing skin plus feature lines
  const TB = {                                                // x, half width, bottom, belt, roof (roof = belt: no cabin)
    x: [-13.3, -12.9, -12.0, -10.4, -8.5, -6.0, -4.2, -2.0, 0.6, 3.0, 5.5, 8.0, 10.2, 11.9, 12.8, 13.15],
    w: [2.9, 3.7, 4.35, 4.72, 4.86, 4.72, 4.64, 4.62, 4.62, 4.64, 4.72, 4.90, 4.80, 4.45, 3.9, 3.3],
    b: [1.7, 1.25, 1.0, .95, .95, .9, .9, .9, .9, .9, .9, .95, 1.1, 1.35, 1.7, 2.2],
    h: [2.9, 3.6, 4.15, 4.7, 5.1, 5.35, 5.5, 5.62, 5.72, 5.82, 5.95, 6.1, 6.15, 6.0, 5.6, 5.1],
    r: [2.9, 3.6, 4.15, 4.7, 5.1, 5.35, 5.55, 6.95, 8.05, 8.35, 8.15, 7.45, 6.55, 6.02, 5.6, 5.1],
  };
  const tab = (k, x) => { const X = TB.x, Y = TB[k], n = X.length; if (x <= X[0]) return Y[0]; if (x >= X[n - 1]) return Y[n - 1]; let i = 0; while (x > X[i + 1]) i++; const d = X[i + 1] - X[i], u = (x - X[i]) / d, m = (j) => j <= 0 || j >= n - 1 ? 0 : (Y[j + 1] - Y[j - 1]) / (X[j + 1] - X[j - 1]) * d, u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * Y[i] + (u3 - 2 * u2 + u) * m(i) + (3 * u2 - 2 * u3) * Y[i + 1] + (u3 - u2) * m(i + 1); };
  function section(x) { const w = tab('w', x), b = tab('b', x), h = tab('h', x), r = tab('r', x), u = cl((r - h) / 1.9); const mix = (a, c) => [lp(a[0], c[0], u), lp(a[1], c[1], u)];
    return [[0, b], [w * .84, b], [w * .975, b + .45], [w, (b + h) * .5], [w * .965, h - .28], [w * .90, h], mix([w * .74, h + .10], [w * .73, r - .50]), mix([w * .42, h + .20], [w * .52, r - .08]), [0, lp(h + .24, r + .04, u)]]; }
  function surf(x, s, side = 1) { const P = section(x), n = P.length - 1, f = cl(s) * n, i = Math.min(n - 1, Math.floor(f)), u = f - i, a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(n, i + 2)], q = (k) => .5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u * u * u); return [x, q(1), side * Math.max(0, q(0))]; }
  function body() {
    const g = new T.Group(), A = { group: g }, NX = 110, NS = 44, pos = [], idx = [];
    const xs = Array.from({ length: NX + 1 }, (_, i) => { const u = i / NX; return lp(-13.3, 13.15, u); });
    for (const side of [1, -1]) { const o = pos.length / 3; for (const x of xs) for (let j = 0; j <= NS; j++) pos.push(...surf(x, j / NS, side)); for (let i = 0; i < NX; i++) for (let j = 0; j < NS; j++) { const a = o + i * (NS + 1) + j, b = a + NS + 1; side > 0 ? idx.push(a, a + 1, b, b, a + 1, b + 1) : idx.push(a, b, a + 1, b, b + 1, a + 1); } }
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    // shared seam vertices: make the normals on the centre line point straight up / down
    { const p = geo.attributes.position, n = geo.attributes.normal; for (let i = 0; i < p.count; i++) if (Math.abs(p.getZ(i)) < 1e-4) { const y = n.getY(i), x = n.getX(i), l = Math.hypot(x, y) || 1; n.setXYZ(i, x / l, y / l, 0); } }
    const u = A.u = { c1: { value: new T.Color(0x1f7bff) }, c2: { value: new T.Color(0x9fe4ff) }, k: { value: 1 }, scan: { value: 99 }, t: { value: 0 }, fx: { value: new T.Vector3(CAR.fx, CAR.rx, CAR.wy) } };
    const skin = K.mesh(geo, new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
      vertexShader: 'varying vec3 n, v, p; varying float ny; void main(){ p = position; ny = normal.y; vec4 q = modelViewMatrix*vec4(position,1.); v = -q.xyz; n = normalMatrix*normal; gl_Position = projectionMatrix*q; }',
      fragmentShader: `varying vec3 n, v, p; varying float ny; uniform vec3 c1, c2, fx; uniform float k, scan, t;
        void main(){ float d1 = length(vec2(p.x-fx.x, p.y-fx.z)), d2 = length(vec2(p.x-fx.y, p.y-fx.z)), dm = min(d1, d2);
          if (abs(p.z) > 2.6 && dm < 2.42) discard;
          if (ny < -.55 && p.y < 1.9) discard;                                            // open underneath
          float f = pow(1.-abs(dot(normalize(n), normalize(v))), 2.6);
          float arch = (abs(p.z) > 2.6) ? smoothstep(.10, 0., dm-2.42) : 0.;
          float gl = smoothstep(.06, 0., abs(fract(p.x*.5)-.5)*2.)*.10;                 // faint section lines
          float s = smoothstep(.9, 0., abs(p.x-scan));                                    // bright scan ring
          float on = smoothstep(scan+.05, scan-.05, p.x);
          vec3 c = mix(c1, c2, f)*(f*.62+.018+gl*.6) + c2*arch*1.4 + vec3(1.6,2.2,2.6)*s*1.1;
          gl_FragColor = vec4(c*k*max(on, s), 1.); }` }), { cast: false, receive: false }); skin.renderOrder = 20; g.add(skin);
    // feature lines
    const lm = A.line = new T.MeshBasicMaterial({ color: new T.Color(0x6fd0ff).multiplyScalar(1.5), transparent: true, opacity: .9, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false });
    const line = (pts, r = .035) => { const m = K.mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => V(...p))), Math.max(12, pts.length * 3), r, 6), lm, { cast: false, receive: false }); m.renderOrder = 21; g.add(m); };
    const along = (x0, x1, f, side, n = 26) => Array.from({ length: n + 1 }, (_, i) => { const x = lp(x0, x1, i / n); return surf(x, typeof f === 'function' ? f(x) : f, side); }), across = (x0, x1, s0, s1, side, n = 14) => Array.from({ length: n + 1 }, (_, i) => surf(lp(x0, x1, i / n), lp(s0, s1, i / n), side));
    for (const s of [1, -1]) {
      line(along(-12.7, 12.7, 5 / 8, s, 40)); line(along(-6, 6, 2.05 / 8, s, 20), .028);          // belt line, sill
      line(along(-2.9, 10.4, 6 / 8, s, 26), .03); line(across(-4.3, -1.6, 5 / 8, 6.3 / 8, s, 8)); // roof edge, A pillar
      line(across(1.7, 1.9, 2.1 / 8, 6 / 8, s)); line(across(-3.7, -3.7, 2.1 / 8, 5 / 8, s, 8)); line(across(6.2, 4.8, 2.4 / 8, 6 / 8, s));   // doors
      line(ring(40, a => a).map(a => [CAR.fx + Math.cos(a) * 2.5, CAR.wy + Math.sin(a) * 2.5, s * 4.78]).filter(p => p[1] > 1.1).sort((p, q) => Math.atan2(p[1] - 0, p[0] - CAR.fx) - Math.atan2(q[1] - 0, q[0] - CAR.fx)), .04);
      line(ring(40, a => a).map(a => [CAR.rx + Math.cos(a) * 2.5, CAR.wy + Math.sin(a) * 2.5, s * 4.84]).filter(p => p[1] > 1.1).sort((p, q) => Math.atan2(p[1] - 0, p[0] - CAR.rx) - Math.atan2(q[1] - 0, q[0] - CAR.rx)), .04);
      line(along(-12.4, -5.0, 6.4 / 8, s, 18), .024);                                              // bonnet crease
    }
    for (const [x, a, b] of [[-4.3, 5 / 8, 1], [-1.2, 6 / 8, 1], [6.9, 6 / 8, 1], [10.6, 5 / 8, 1], [-12.5, 5 / 8, 1]]) { const h = across(x, x, a, b, 1, 10); line([...h, ...across(x, x, a, b, -1, 10).reverse().slice(1)], .032); }
    // lamps
    A.head = [1, -1].map(s => { const w = new T.Group(); w.position.set(-12.55, 3.35, s * 3.25); w.add(K.mesh(new T.SphereGeometry(1, 24, 14), M.glow(0xeaf4ff, 5), { s: [.22, .2, .62], cast: false })); const sp = K.sprite(0xcfe6ff, 4.2, { gain: 1.6 }); w.add(sp); w.userData.sp = sp; g.add(w); return w; });
    A.beam = [1, -1].map(s => { const c = new T.Mesh(new T.CylinderGeometry(.35, 3.4, 15, 40, 1, true).translate(0, -7.5, 0), new T.ShaderMaterial({ uniforms: { k: { value: 1 } }, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, vertexShader: 'varying float u; varying vec3 n, v; void main(){ u = -position.y/15.; vec4 q = modelViewMatrix*vec4(position,1.); v = -q.xyz; n = normalMatrix*normal; gl_Position = projectionMatrix*q; }', fragmentShader: 'varying float u; varying vec3 n, v; uniform float k; void main(){ float f = pow(abs(dot(normalize(n + vec3(1e-5)), normalize(v))) + 1e-4, 2.5); gl_FragColor = vec4(vec3(.55,.75,1.)*f*pow(clamp(1.-u, 0., 1.), 2.2)*.22*k, 1.); }' })); c.rotation.z = -PI / 2 - .05; c.position.set(-12.7, 3.3, s * 3.25); c.renderOrder = 22; g.add(c); return c; });
    const tm = M.glow(0xff1c10, 2.2); A.tail = tm; g.add(K.mesh(new T.TubeGeometry(new T.CatmullRomCurve3(Array.from({ length: 21 }, (_, i) => { const z = lp(-3.6, 3.6, i / 20); return V(13.1 - .06 * z * z * .55, 4.7, z); })), 40, .1, 8), tm, { cast: false }));
    A.pose = (q = {}) => { u.k.value = q.k == null ? 1 : q.k; u.t.value = q.t || 0; u.scan.value = q.scan == null ? 99 : q.scan; const on = q.k == null ? 1 : q.k, sc = q.scan == null || q.scan > 13; lm.opacity = sc ? .9 * on : 0; for (const h of A.head) { h.visible = sc; h.userData.sp.material.opacity = (q.lamps == null ? 1 : q.lamps); h.children[0].visible = (q.lamps == null ? 1 : q.lamps) > .05; } for (const b of A.beam) { b.visible = sc && (q.lamps == null ? 1 : q.lamps) > .02; b.material.uniforms.k.value = (q.beam == null ? 1 : q.beam) * (q.lamps == null ? 1 : q.lamps); } };
    A.surf = surf; A.pose(); return A;
  }

  // ---------------------------------------------------------------- traffic light (front towards +X, the driver comes from there)
  function trafficLight() {
    const g = new T.Group(), A = { group: g }, h = K.box(1.5, 5.2, 2.0, M.black, { p: [0, 0, 0], rad: .2 }); g.add(h); g.add(K.box(.12, 5.8, 2.6, M.dark, { p: [-.4, 0, 0], rad: .05 }));
    A.lamps = [[0xff0a04, 1.6], [0xff9a00, 0], [0x08e04a, -1.6]].map(([c, y]) => { const m = M.glow(c, .05); const l = K.mesh(new T.SphereGeometry(.68, 32, 20), m, { p: [.62, y, 0], s: [.35, 1, 1], cast: false }); g.add(l); { const vg = new T.CylinderGeometry(.78, .78, .95, 40, 1, true, -PI / 2 - .35, PI + .7); vg.rotateX(PI / 2); vg.rotateY(PI / 2); vg.rotateX(0); const vm = K.mesh(vg, new T.MeshStandardMaterial({ color: 0x0a0c10, roughness: .5, side: T.DoubleSide }), { p: [1.2, y, 0] }); g.add(vm); } const s = K.sprite(c, 3.6, { gain: .8, opacity: 0 }); s.position.set(1.3, y, 0); g.add(s); return { m, s, c: new T.Color(c) }; });
    A.light = new T.PointLight(0xff2a14, 0, 0, 1.6); A.light.position.set(2, 1.6, 0); g.add(A.light);
    A.set = (r, y, gr) => [r, y, gr].forEach((v, i) => { const l = A.lamps[i]; l.m.color.copy(l.c).multiplyScalar(.05 + v * .95); l.s.material.opacity = v * .8; }); A.set(1, 0, 0); return A;
  }

  window.Drive = { clutch, gearbox, diff, propshaft, wheel, chassis, body, trafficLight, bearing, spur, bevel, meshAngle, GB, DF, CAR, MM, ratio, surf, section };
})();
