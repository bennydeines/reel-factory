/* scenes.js - "Du willst ein Auto bauen?" (3D). One car that is taken apart and put together again (S1, S2, S4a, S5, S6)
   plus three macro worlds: clutch, gearbox, differential, and the open engine. Everything is a pure function of t. */
(function () {
  const C = L.COL, E = L.E, T = K.T, V = K.V, M = K.M, sm = L.smooth, cl = L.clamp, lp = L.lerp, PI = Math.PI, TAU = PI * 2;
  const lab = (sc, i) => String((sc.labels || [])[i] || '').replace(/\*/g, '');
  const ap = (t, t0, d = .5) => cl((t - t0) / d);
  const END = () => TL.scenes[TL.scenes.length - 1].end;
  const ORANGE = '#ffa21a', BLUE = '#3aa0ff', RED = '#ff3b30', GREEN = '#37e07a';
  const CAR = Drive.CAR, SC = .36, ES = CAR.es, LF = Math.pow(SC * ES, 1.6);
  const integ = (f, a, b, n = 160) => { if (b <= a) return 0; let s = 0; const h = (b - a) / n; for (let i = 0; i < n; i++) s += f(a + (i + .5) * h) * h; return s; };

  // word times (s)
  const W = { easy: 2.23, motor: 3.36, wheels: [3.66, 3.76, 3.86, 3.96], fertig: 4.22, falsch: 4.70, stall: 8.25, clutch: 8.95, kupplung: 10.27, kraft: 13.79, gears: 14.25, getriebe: 15.35, weg: 19.9, diff: 20.41, los: 23.55, bremsen: 25.69, teil: 27.62, folg: 28.46 };

  // ================================================================== the car
  let _car = null;
  const car = () => { if (_car) return _car;
    const s = K.stage({ floorY: 0, shadow: 9, keyPos: [-4, 10, 7], glow: 1.35, glowDir: [.35, .1, -1], rim: 2.4, rimA: [-5, 9, -8], rimB: [8, 5, -8], rimBI: 1.05, rimBColor: 0xffa060, floorRough: .55, floorMetal: .3, floorColor: 0x0b1424, front: .9, frontPos: [-6, 3, 7] });
    const g = new T.Group(); g.scale.setScalar(SC); s.add(g);
    const P = {}, add = (k, o, x = 0, y = 0, z = 0, sc = 1) => { const w = new T.Group(), a = new T.Group(); a.add(o); a.scale.setScalar(sc); w.add(a); g.add(w); P[k] = { w, base: V(x, y, z) }; return w; };
    const ch = Drive.chassis(), body = Drive.body(), eng = Engine.build({ n: 4, cut: 'z', slices: 2 }), clu = Drive.clutch(), gb = Drive.gearbox(), df = Drive.diff({ half: 3.2, case: false });
    add('chassis', ch); add('body', body.group);
    const ex = CAR.eng, ey = CAR.crankY, fx = ex + 2.41 * ES, gx = fx + 1.32 * ES, sx = gx + 3.56 * ES, dx = CAR.rx - 2.52 * ES;
    add('eng', eng.group, ex, ey, 0, ES); add('clu', clu.group, fx, ey, 0, ES); add('gb', gb.group, gx, ey, 0, ES);
    const L0 = Math.hypot(dx - sx, .15), shaft = Drive.propshaft(L0 / ES), sh = new T.Group(), sp = new T.Group(); sp.add(shaft); sh.add(sp); sp.rotation.set(0, 0, 0); add('sh', sh, sx, ey, 0, ES); sh.rotation.z = Math.atan2(.15, dx - sx);
    df.group.rotation.x = PI; add('df', df.group, CAR.rx, CAR.wy, 0, ES);
    const wheels = []; for (const x of [CAR.fx, CAR.rx]) for (const side of [1, -1]) { const st = new T.Group(), spn = new T.Group(), q = Drive.wheel(); if (side < 0) q.rotation.y = PI; spn.add(q); st.add(spn); const w = add('w' + wheels.length, st, x, CAR.wy, side * CAR.wz); wheels.push({ st, spn, side, front: x < 0, w }); }
    for (const c of eng.cyl) { c.light.distance = 3.2 * SC * ES; }
    // straight road
    const road = new T.Group(); s.add(road); const RL = 60 * SC;
    const dash = Array.from({ length: 14 }, () => K.box(4.2 * SC, .012, .34 * SC, M.glow(0xffffff, .9), { rad: .003, cast: false })); dash.forEach(d => road.add(d));
    const dash2 = Array.from({ length: 14 }, () => K.box(4.2 * SC, .012, .34 * SC, M.glow(0xffffff, .9), { rad: .003, cast: false })); dash2.forEach(d => road.add(d));
    const post = Array.from({ length: 12 }, (_, i) => { const p = new T.Group(); p.add(K.box(.05, .5, .05, M.dark, { p: [0, .25, 0] }), K.box(.02, .1, .055, M.glow(i % 2 ? 0xffa21a : 0xffffff, 2.2), { p: [.03, .43, 0], rad: .004, cast: false })); road.add(p); return p; });
    // traffic light on a mast
    const tl = Drive.trafficLight(), tg = new T.Group(); tl.group.scale.setScalar(1.45 * SC); tl.group.position.set(0, 11.2 * SC, 0); tl.group.rotation.y = -.42; tg.add(tl.group); tg.add(K.cyl(.055, 17 * SC, M.dark, { p: [-.12, 8.5 * SC, -6.6 * SC] }), K.cyl(.045, 7 * SC, M.dark, { p: [-.12, 16.8 * SC, -3.2 * SC], r: [PI / 2, 0, 0] }), K.cyl(.03, 1.2 * SC, M.dark, { p: [-.12, 16.4 * SC, 0] })); tg.add(K.box(.12, .012, 10 * SC, M.glow(0xffffff, .9), { p: [2.6 * SC, .006, 0], rad: .003, cast: false })); s.add(tg);
    // curve
    const curve = new T.Group(); s.add(curve);
    // particles
    const spark = K.points(260, { order: 14 }), smoke = K.points(170, { puff: true, normal: true, order: 13 }), flow = K.points(150, { order: 15 }), dust = K.dust(130, [13, 7, 11, .05]); s.add(spark, smoke, flow, dust);
    const streak = K.instances(new T.BoxGeometry(1, .011, .011), new T.MeshBasicMaterial({ color: new T.Color(1.2, 1.7, 2.6), transparent: true, opacity: .5, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }), Array.from({ length: 64 }, () => new T.Matrix4())); streak.castShadow = streak.receiveShadow = false; streak.renderOrder = 16; s.add(streak);
    const rings = Array.from({ length: 6 }, () => { const r = K.mesh(new T.RingGeometry(.93, 1, 72), new T.MeshBasicMaterial({ color: 0xffc27a, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, toneMapped: false }), { r: [-PI / 2, 0, 0], cast: false, receive: false }); s.add(r); return r; });
    // missing brake: dashed ghost disc and calliper at the front wheel
    const ghost = new T.Group(), gm = new T.MeshBasicMaterial({ color: new T.Color(0xff2a1c).multiplyScalar(2.6), transparent: true, depthTest: false, toneMapped: false, side: T.DoubleSide });
    const arcs = (r, n, w, f = .58) => { for (let i = 0; i < n; i++) { const m = K.mesh(new T.RingGeometry(r - w, r + w, 8, 1, i / n * TAU, TAU / n * f), gm, { cast: false, receive: false }); m.renderOrder = 30; ghost.add(m); } }; arcs(1.18, 22, .035); arcs(.55, 12, .03); const cal = K.mesh(new T.RingGeometry(.72, 1.34, 14, 1, -.42, .84), new T.MeshBasicMaterial({ color: new T.Color(0xff2a1c).multiplyScalar(1.6), transparent: true, opacity: .4, depthTest: false, toneMapped: false, side: T.DoubleSide }), { cast: false, receive: false }); cal.renderOrder = 29; ghost.add(cal); g.add(ghost); ghost.position.set(CAR.fx, CAR.wy, CAR.wz + .55); ghost.userData = { gm, cm: cal.material };
    _car = { s, g, P, body, eng, clu, gb, sp, df, wheels, road, dash, dash2, post, RL, tl, tg, curve, spark, smoke, flow, dust, streak, rings, ghost, cam: K.cam(34) };
    buildCurve(_car); return _car; };

  // where every part hangs when the car is taken apart: offset and tilt; toss: thrown out of the picture ("Easy")
  const EXP = {
    chassis: { o: [0, .6, 0], r: [0, 0, 0] }, body: { o: [.6, 11.4, -1.0], r: [.0, 0, .02] },
    eng: { o: [1.2, 5.9, 1.0], r: [.0, -.30, 0], s: .34 }, clu: { o: [-9.6, -.2, 3.6], r: [0, -.35, .1], s: .9, t: [-6, 12, 26] }, gb: { o: [3.8, 4.3, 5.2], r: [.0, -.34, .05], s: .45, t: [10, 9, 26] }, sh: { o: [1.4, 7.6, -1.6], r: [0, .0, .16], s: .1, t: [26, 14, 3] }, df: { o: [-9.6, .7, 12.4], r: [.25, .7, 0], s: .55, t: [24, 8, 18] },
    w0: { o: [-2.8, 2.0, 5.4], r: [.12, -.42, 0] }, w1: { o: [-4.6, 3.2, -4.8], r: [.1, .4, 0] }, w2: { o: [1.6, 1.0, 5.4], r: [0, -.30, 0] }, w3: { o: [3.2, 3.8, -5.0], r: [0, .3, 0] },
  };
  // k: {part: 0 installed .. 1 taken apart}, toss 0..1, tf: phase for the floating motion
  function placeCar(w, k, toss, tf) {
    let i = 0; for (const n in w.P) { const p = w.P[n], x = EXP[n], q = k[n] == null ? 0 : k[n], ph = i++ * 1.7, fl = cl(q) * .22, tt = x.t ? toss : 0; p.w.visible = !(x.t && toss >= 1); p.w.scale.setScalar(1 + (x.s || 0) * cl(q));
      p.w.position.set(p.base.x + x.o[0] * q + (x.t ? x.t[0] * tt : 0), p.base.y + x.o[1] * q + Math.sin(tf * 1.5 + ph) * fl + (x.t ? x.t[1] * tt - 14 * tt * tt : 0), p.base.z + x.o[2] * q + (x.t ? x.t[2] * tt : 0));
      p.w.rotation.set(x.r[0] * q + Math.sin(tf * 1.1 + ph) * .03 * cl(q) + tt * 5, x.r[1] * q + Math.sin(tf * .9 + ph) * .05 * cl(q), x.r[2] * q + tt * (i % 2 ? 4 : -4)); }
  }
  const T0 = { chassis: 1, body: 1, eng: 1, clu: 1, gb: 1, sh: 1, df: 1, w0: 1, w1: 1, w2: 1, w3: 1 };

  // o: {t, k, toss, tf, deg, wheel, fire, gear, dist, lightX, light:[r,y,g], lamps, beam, scan, bodyK, steer, bursts, smoke, flowK, ghost, x:[x,z,yaw], road}
  function poseCar(w, o) {
    const t = o.t, th = o.wheel || 0, tp = th * 37 / 11, gear = o.gear || 4, inp = tp * Drive.ratio(gear), dg = o.deg == null ? inp / PI * 180 + 243 : o.deg;
    placeCar(w, o.k || {}, o.toss || 0, o.tf == null ? t : o.tf);
    w.eng.pose(dg, t, { gasSpeed: 1.2, fire: o.fire == null ? 1 : o.fire, mist: o.fire == null ? 1 : o.fire, sparkSize: .2 }); for (const c of w.eng.cyl) c.light.intensity *= LF * 1.6;
    w.clu.pose({ engine: dg * PI / 180, disc: o.disc == null ? inp : o.disc, rel: o.rel || 0 }); w.gb.pose({ input: inp, output: tp, gear }); w.sp.rotation.x = tp; w.df.pose({ pinion: tp, delta: -(o.delta || 0) });
    w.wheels.forEach((q) => { q.spn.rotation.z = th * (o.front && q.front ? o.front[q.side > 0 ? 0 : 1] : 1) + (q.front ? 0 : q.side * (o.delta || 0)) + (q.front ? .4 : 0) + (q.side > 0 ? 0 : .7); q.st.rotation.y = q.front ? (o.steer || 0) : 0; });
    w.body.pose({ k: o.bodyK == null ? 1 : o.bodyK, scan: o.scan, lamps: o.lamps == null ? 1 : o.lamps, beam: o.beam == null ? 1 : o.beam, t });
    const [gx, gz, yaw] = o.x || [0, 0, 0]; w.g.position.set(gx, o.y || 0, gz); w.g.rotation.set(0, yaw, o.pitch || 0);
    // road
    const D = (o.dist || 0) * SC, rk = o.road == null ? 1 : o.road; w.road.visible = rk > 0; w.curve.visible = !!o.curve; w.s.userData.floor.visible = true;
    const pos = (i, n, off) => { const sp = w.RL / n; return ((i * sp + D + off) % w.RL + w.RL) % w.RL - w.RL * .5; };
    w.dash.forEach((d, i) => d.position.set(pos(i, 14, 0), .006, 6.6 * SC)); w.dash2.forEach((d, i) => d.position.set(pos(i, 14, 0), .006, -6.6 * SC)); w.post.forEach((d, i) => { d.position.set(pos(i, 12, .4), 0, -9.6 * SC); });
    w.tg.visible = o.lightX != null; if (w.tg.visible) { w.tg.position.set(o.lightX * SC, 0, 0); w.tl.set(...(o.light || [1, 0, 0])); w.tl.light.intensity = 5 * (o.light ? o.light[0] : 1); }
    // sparks and shock rings at every impact
    const B = o.bursts || []; const per = B.length ? Math.floor(260 / B.length) : 0;
    w.spark.userData.set((i, q) => { const b = B[Math.floor(i / Math.max(1, per))]; if (!b) return; const u = t - b[0]; if (u < 0 || u > .75) return; const a = L.hash(i, 1) * TAU, v = 1.2 + 3.2 * L.hash(i, 2), up = 1.0 + 3.0 * L.hash(i, 3), life = .35 + .4 * L.hash(i, 4); if (u > life) return; q.x = b[1] * SC + Math.cos(a) * v * u; q.z = b[3] * SC + Math.sin(a) * v * u; q.y = Math.max(.02, b[2] * SC + up * u - 4.9 * u * u); q.size = .035 + .03 * L.hash(i, 5); q.a = 1 - u / life; q.r = 5; q.g = 2.3; q.b = .6; });
    w.rings.forEach((r, i) => { const b = B[i], u = b ? (t - b[0]) / .5 : -1; r.visible = u >= 0 && u < 1; if (r.visible) { r.position.set(b[1] * SC, .02, b[3] * SC); r.scale.setScalar(.3 + E.outCubic(u) * (b[4] || 2.2)); r.material.opacity = (1 - u) * .8; } });
    const sk = o.smoke; w.smoke.visible = !!sk; if (sk) w.smoke.userData.set((i, q) => { const u = t - sk - L.hash(i, 1) * 1.2; if (u < 0 || u > 1.5) return; const a = L.hash(i, 2) * TAU + u * 1.6, r = .08 + u * .55 * L.hash(i, 6); q.x = CAR.eng * SC + gx + (L.hash(i, 3) - .5) * .9 + Math.cos(a) * r + u * .25; q.y = 1.55 + u * (.9 + .9 * L.hash(i, 4)); q.z = Math.sin(a) * r * .7 + .1; q.size = .22 + u * .75; q.a = .20 * Math.sin(PI * Math.pow(u / 1.5, .6)); const c = .16 + .22 * L.hash(i, 5); q.r = c; q.g = c; q.b = c * 1.05; });
    // power running from the engine to the rear wheels
    const fk = o.flow || 0; w.flow.visible = fk > 0; if (fk > 0) w.flow.userData.set((i, q) => { const a = L.hash(i, 1), v = (a + t * .85) % 1, xs = CAR.eng, xe = CAR.rx; let X, Y, Z; if (v < .72) { X = lp(xs, xe, v / .72); Y = 2.35; Z = .5; } else { const u = (v - .72) / .28; X = xe; Y = 2.3; Z = (i % 2 ? 1 : -1) * u * 3.4; } const h = (k) => (L.hash(i, k) - .5) * .5; q.x = (X + h(2)) * SC; q.y = (Y + h(3)) * SC; q.z = (Z + h(4)) * SC; q.size = .05 + .05 * L.hash(i, 5); q.a = fk * Math.sin(PI * v) * .9; q.r = 4; q.g = 1.9; q.b = .35; });
    w.ghost.visible = (o.ghost || 0) > 0; if (w.ghost.visible) { w.ghost.scale.setScalar(E.outBack(cl(o.ghost))); w.ghost.rotation.z = t * .7; const pu = .65 + .35 * Math.sin(t * 9); w.ghost.userData.gm.opacity = cl(o.ghost) * pu; w.ghost.userData.cm.opacity = .4 * cl(o.ghost) * pu; }
    // light streaks that rush past: length follows the road speed
    const v = (o.speed || 0) * SC; w.streak.visible = v > .3; if (w.streak.visible) { const m4 = new T.Matrix4(), ln = v * .055; w.streak.material.opacity = Math.min(.55, v * .035); for (let i = 0; i < 64; i++) { const h = (k) => L.hash(i, 40 + k), x = ((h(1) * 26 + D * (1 + .25 * h(4))) % 26 + 26) % 26 - 13, sd = i % 2 ? 1 : -1; m4.makeScale(ln * (.5 + h(5)), 1, 1); m4.setPosition(x, .12 + h(2) * 3.6, sd * (2.1 + h(3) * 2.6)); w.streak.setMatrixAt(i, m4); } w.streak.instanceMatrix.needsUpdate = true; }
    w.dust.userData.pose(t);
  }
  const shootCar = (ctx, t, keys, f, o = {}) => { const w = car(); K.shot(ctx, { scene: w.s, camera: w.cam, t, mb: o.mb, shutter: o.shutter || 1 / 60, exposure: o.exposure || 1.08, aoRadius: .14, dof: o.dof ? o.dof(t) : null, ca: o.ca == null ? .0012 : o.ca, bloom: Object.assign({ strength: .16, threshold: 2.6 }, o.bloom), pose: (x) => { poseCar(w, f(x)); K.camPath(w.cam, keys, x, { shake: o.shake ? o.shake(x) : 0, roll: o.roll ? o.roll(x) : 0, hand: o.hand }); if (o.cam) o.cam(w.cam, x); } }); return w; };

  // ================================================================== curve (seen from above). 1.5 m track, 5.5 m radius
  const RC = CAR.wz * 2 * 5.5 / 1.5, OC = [6.2, 5.2];                     // radius in car units, centre of the bend (world)
  function buildCurve(w) {
    const strip = (r0, r1, a0, a1, m, n = 160, y = .008) => { const p = [], ix = []; for (let i = 0; i <= n; i++) { const a = lp(a0, a1, i / n); for (const r of [r0, r1]) p.push(OC[0] + Math.cos(a) * r * SC, y, OC[1] + Math.sin(a) * r * SC); if (i < n) { const k = i * 2; ix.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); const q = K.mesh(g, m, { cast: false, receive: true }); q.frustumCulled = false; w.curve.add(q); return q; };
    const asph = new T.MeshStandardMaterial({ color: 0x20262f, roughness: .8, metalness: .1, side: T.DoubleSide, roughnessMap: K.tex.smudge });
    strip(RC - 8.2, RC + 8.2, PI - .9, PI * 1.5 + .9, asph, 160, .004);
    const wh = M.glow(0xffffff, .75); wh.side = T.DoubleSide; for (const r of [RC - 7.5, RC + 7.5]) strip(r - .14, r + .14, PI - .9, PI * 1.5 + .9, wh); for (let i = 0; i < 22; i++) { const a = PI - .9 + i * .16; strip(RC - .12, RC + .12, a, a + .07, wh, 6); }
    const mk = (r, c, wd) => { const m = M.glow(c, 1.25); m.side = T.DoubleSide; const q = strip(r - wd, r + wd, PI, PI * 1.5, m, 200, .014); return q; };
    w.trail = [mk(RC + CAR.wz, 0xff8c0a, .42), mk(RC - CAR.wz, 0x1f8bff, .42)];
    const gm = M.glow(0xffffff, .9); gm.side = T.DoubleSide; w.goal = [];
  }
  const curvePhi = (t) => PI + (PI / 2) * (-.16 + 1.16 * (t < 16.9 ? (t - 16.42) * .24 : .1152 + (1 - .1152) * (1 - Math.pow(1 - cl((t - 16.9) / 3.05), 1.7)))) + Math.max(0, t - 19.95) * .02;
  function curvePose(t) { const phi = curvePhi(t), psi = PI / 2 - phi, R = RC * SC, rx = OC[0] + Math.cos(phi) * R, rz = OC[1] + Math.sin(phi) * R, a = CAR.rx * SC; const u = cl((phi - PI) / (PI / 2));
    const arc = (phi - PI) * RC / CAR.wy, dl = (phi - PI) * CAR.wz / CAR.wy;
    return { u, phi, o: { t, x: [rx - Math.cos(psi) * a, rz + Math.sin(psi) * a, psi], wheel: arc, delta: dl, front: [1.2, 1.12], steer: -Math.atan(17 / RC), road: 0, curve: 1, beam: .7, bodyK: .8, gear: 2, deg: 243 + t * 500 } }; }

  // ================================================================== macro worlds
  let _cl = null, _gb = null, _df = null, _en = null;
  const wClutch = () => { if (_cl) return _cl;
    const s = K.stage({ floorY: -1.75, shadow: 4.2, keyPos: [-2, 7, 8], glow: 1.7, glowDir: [-.2, .05, -1], rim: 3.4, front: 1.1, frontPos: [5, 3, 7] }), x = Drive.clutch(); s.add(x.group);
    const fw = new T.Group(); fw.add(K.lathe([[0, -.02], [.5, -.02], [.52, 0], [1.0, 0], [1.04, -.03], [1.04, -.2], [.5, -.2], [.42, -.14], [0, -.14]].map(p => [p[0], p[1]]), M.steel, { r: [0, 0, -PI / 2], seg: 96 })); const rg = K.gear(1.04, 96, .05, .13, M.forged, { bevel: .004 }); rg.rotation.y = PI / 2; rg.position.x = -.12; fw.add(rg); fw.add(K.cyl(.32, .9, M.forged, { r: [0, 0, PI / 2], p: [-.6, 0, 0] })); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; fw.add(K.cyl(.05, .06, M.brass, { p: [-.0, Math.cos(a) * .24, Math.sin(a) * .24], r: [0, 0, PI / 2], seg: 6 })); }
    for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + .5; fw.add(K.mesh(new T.TorusGeometry(1.105, .022, 8, 24, .5), M.glow(0xffa21a, 3), { r: [0, PI / 2, 0], p: [-.12, 0, 0], cast: false }).rotateZ(a)); }
    s.add(fw); const sh = new T.Group(); sh.add(K.cyl(.12, 4.4, M.polished, { r: [0, 0, PI / 2], p: [2.3, 0, 0] })); sh.add(K.instances(new T.BoxGeometry(1.4, .028, .024), M.steel, Array.from({ length: 14 }, (_, i) => new T.Matrix4().makeRotationX(i / 14 * TAU).multiply(new T.Matrix4().makeTranslation(.85, .12, 0))))); for (let i = 0; i < 2; i++) sh.add(K.box(1.5, .03, .05, M.glow(0x2f95ff, 3), { p: [3.1, i ? -.125 : .125, 0], rad: .005, cast: false })); s.add(sh);
    const mk = (n, r, xx, c) => { const g = new T.Group(); for (let i = 0; i < n; i++) g.add(K.mesh(new T.SphereGeometry(.035, 12, 8), M.glow(c, 3.2), { p: [xx, Math.cos(i / n * TAU) * r, Math.sin(i / n * TAU) * r], cast: false })); return g; };
    const dm = mk(3, .845, 0, 0x2f95ff); x.disc.add(dm); const cm = mk(3, 1.0, .03, 0xffa21a); x.cover.add(cm);
    const d = K.dust(110, [8, 5, 7, -1.7]); s.add(d); return _cl = { s, x, fw, sh, d, cam: K.cam(30) }; };
  const wGear = () => { if (_gb) return _gb; const s = K.stage({ floorY: -1.95, shadow: 4.5, keyPos: [-2, 7, 9], glow: 1.5, glowDir: [.1, .1, -1], rim: 3, front: 1.0, frontPos: [3, 2, 9] }), x = Drive.gearbox(); s.add(x.group); const d = K.dust(110, [8, 5, 7, -1.8]); s.add(d); const spark = K.points(200, { order: 14 }); s.add(spark); const hl = {}; for (const k of [1, 2, 3]) { const p = K.sprite(0xffa21a, 1.5, { gain: 1.4, opacity: 0 }); s.add(p); hl[k] = p; } return _gb = { s, x, d, spark, hl, cam: K.cam(30) }; };
  const wDiff = () => { if (_df) return _df; const s = K.stage({ floorY: -1.75, shadow: 4.2, keyPos: [-3, 7, 8], glow: 1.7, glowDir: [.6, .05, -.7], rim: 3.0, rimB: [7, 6, -7], rimBI: .9, floorRough: .6, floorMetal: .15, front: 1.3, frontPos: [-5, 3, 7] }), x = Drive.diff({ case: false, half: 2.4 }); s.add(x.group); const d = K.dust(110, [8, 5, 7, -1.7]); s.add(d); return _df = { s, x, d, cam: K.cam(32) }; };
  const wEng = () => { if (_en) return _en; const s = K.stage({ floorY: -1.24, shadow: 4.2, keyPos: [-3.5, 8, 7], glow: 1.25, glowDir: [.1, .1, -1], rim: 2.2 }), e = Engine.build({ n: 4, cut: 'z', slices: 2 }); s.add(e.group); const d = K.dust(110, [9, 6, 7, -1.1]); s.add(d); return _en = { s, e, d, cam: K.cam(30) }; };
  const shoot = (ctx, w, t, keys, pose, o = {}) => K.shot(ctx, { scene: w.s, camera: w.cam, t, mb: o.mb, shutter: 1 / 60, exposure: o.exposure || 1.08, dof: o.dof ? o.dof(t) : null, ca: .0012, bloom: Object.assign({ strength: .15, threshold: 3 }, o.bloom), pose: (x) => { pose(x); w.d.userData.pose(x); K.camPath(w.cam, keys, x, { shake: o.shake ? o.shake(x) : 0 }); } });

  // ================================================================== overlays
  function head(ctx, title, k, a = 1) { const g = ctx.createLinearGradient(0, 120, 0, 560); g.addColorStop(0, 'rgba(4,7,14,0)'); g.addColorStop(.26, `rgba(4,7,14,${.74 * a})`); g.addColorStop(.62, `rgba(4,7,14,${.62 * a})`); g.addColorStop(1, 'rgba(4,7,14,0)'); ctx.fillStyle = g; ctx.fillRect(0, 120, 1080, 440); L.title(ctx, title, k, { size: 92 }); }
  const call = (ctx, cam, p3, o, k) => { if (k <= 0) return; const p = K.project(p3, cam); L.callout(ctx, { ax: p[0], ay: p[1], size: 40, ...o }, k); };
  function chip(ctx, x, y, text, k, col = C.fluid, size = 40, fill) { if (k <= 0) return; ctx.save(); ctx.font = `800 ${size}px ${L.FONT}`; const w = Math.round(ctx.measureText(text).width + 52), hh = Math.round(size * .85), e = E.outBack(cl(k)); ctx.globalAlpha = cl(k * 2); ctx.translate(x, y); ctx.scale(.8 + .2 * e, .8 + .2 * e); ctx.fillStyle = fill || 'rgba(6,10,18,.86)'; L.rr(ctx, 0, -hh, w, hh * 2, Math.round(size * .5)); ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = 3; L.rr(ctx, 0, -hh, w, hh * 2, Math.round(size * .5)); ctx.stroke(); ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle'; ctx.fillText(text, 26, 2); ctx.restore(); return w; }
  // "needed part" badge: orange plus drawn as a shape (the '+' glyph left a thin raster line across the picture)
  function plusChip(ctx, x, y, text, k) { if (k <= 0) return; const e = E.outBack(cl(k)); ctx.save(); ctx.font = `900 60px ${L.FONT_D}`; const w = Math.round(ctx.measureText(text).width) + 142; ctx.globalAlpha = cl(k * 2); ctx.translate(x, y); if (k < 1) ctx.scale(.7 + .3 * e, .7 + .3 * e); ctx.fillStyle = 'rgba(6,10,18,.9)'; L.rr(ctx, 0, -54, w, 108, 30); ctx.fill(); ctx.strokeStyle = C.fluid; ctx.lineWidth = 4; L.rr(ctx, 0, -54, w, 108, 30); ctx.stroke(); ctx.fillStyle = C.fluid; ctx.beginPath(); ctx.arc(58, 0, 33, 0, TAU); ctx.fill(); ctx.fillStyle = '#0b0f14'; ctx.fillRect(40, -5, 36, 10); ctx.fillRect(53, -18, 10, 36); ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle'; ctx.fillText(text, 108, 4); ctx.restore(); }
  function stamp(ctx, x, y, text, k, col, rot = -.1, size = 118) { if (k <= 0) return; ctx.save(); const s = 1 + 1.4 * Math.pow(1 - cl(k), 3); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s); ctx.globalAlpha = cl(k * 2.5); ctx.font = `900 ${size}px ${L.FONT_D}`; const w = ctx.measureText(text).width + 80, h = size * 1.42; ctx.fillStyle = 'rgba(6,10,18,.72)'; L.rr(ctx, -w / 2, -h / 2, w, h, 26); ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = 11; ctx.shadowColor = col; ctx.shadowBlur = 30; L.rr(ctx, -w / 2, -h / 2, w, h, 26); ctx.stroke(); ctx.fillStyle = col; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, 0, size * .05); ctx.restore(); }
  // rev counter: rpm in 1000/min, band = green range with full pull
  function gauge(ctx, cx, cy, r, rpm, o = {}) {
    const a0 = PI * .78, a1 = PI * 2.22, A = (v) => lp(a0, a1, v / 8), k = o.k == null ? 1 : o.k; if (k <= 0) return; ctx.save(); ctx.globalAlpha = cl(k); ctx.translate(cx, cy); ctx.scale(.85 + .15 * E.outBack(cl(k)), .85 + .15 * E.outBack(cl(k)));
    const bg = ctx.createRadialGradient(0, 0, r * .1, 0, 0, r * 1.12); bg.addColorStop(0, 'rgba(10,16,28,.95)'); bg.addColorStop(.86, 'rgba(6,10,18,.9)'); bg.addColorStop(1, 'rgba(20,30,48,.92)'); ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(0, 0, r * 1.12, 0, TAU); ctx.fill(); ctx.strokeStyle = 'rgba(160,190,230,.55)'; ctx.lineWidth = r * .022; ctx.stroke();
    ctx.lineCap = 'butt'; ctx.lineWidth = r * .1; ctx.strokeStyle = 'rgba(255,255,255,.10)'; ctx.beginPath(); ctx.arc(0, 0, r * .93, a0, a1); ctx.stroke();
    if (o.band) { const [b0, b1] = o.band, bk = o.bandK == null ? 1 : o.bandK, inn = cl(1 - Math.abs(rpm - (b0 + b1) / 2) / ((b1 - b0) * .62)); ctx.strokeStyle = GREEN; ctx.shadowColor = GREEN; ctx.shadowBlur = 14 + 40 * inn; ctx.lineWidth = r * (.1 + .05 * inn); ctx.beginPath(); ctx.arc(0, 0, r * .93, A(b0), lp(A(b0), A(b1), bk)); if (bk > 0) ctx.stroke(); ctx.shadowBlur = 0; }
    ctx.strokeStyle = RED; ctx.lineWidth = r * .05; ctx.beginPath(); ctx.arc(0, 0, r * .955, A(6.8), a1); ctx.stroke();
    for (let i = 0; i <= 40; i++) { const a = A(i / 5), big = i % 5 === 0; ctx.strokeStyle = big ? '#fff' : 'rgba(255,255,255,.5)'; ctx.lineWidth = r * (big ? .022 : .01); ctx.beginPath(); ctx.moveTo(Math.cos(a) * r * .86, Math.sin(a) * r * .86); ctx.lineTo(Math.cos(a) * r * (big ? .75 : .8), Math.sin(a) * r * (big ? .75 : .8)); ctx.stroke(); if (big) { ctx.fillStyle = '#e8f0ff'; ctx.font = `800 ${r * .15}px ${L.FONT_D}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(i / 5), Math.cos(a) * r * .61, Math.sin(a) * r * .61); } }
    ctx.fillStyle = 'rgba(200,215,240,.75)'; ctx.font = `700 ${r * .085}px ${L.FONT}`; ctx.textAlign = 'center'; ctx.fillText('x1000 U/min', 0, r * .36);
    const an = A(cl(rpm, 0, 8)), nc = o.needle || '#ff5a1f'; ctx.save(); ctx.rotate(an); ctx.shadowColor = nc; ctx.shadowBlur = 22; ctx.fillStyle = nc; ctx.beginPath(); ctx.moveTo(-r * .14, -r * .03); ctx.lineTo(r * .84, -r * .008); ctx.lineTo(r * .84, r * .008); ctx.lineTo(-r * .14, r * .03); ctx.closePath(); ctx.fill(); ctx.restore(); ctx.fillStyle = '#20293a'; ctx.beginPath(); ctx.arc(0, 0, r * .1, 0, TAU); ctx.fill(); ctx.strokeStyle = nc; ctx.lineWidth = r * .02; ctx.stroke();
    ctx.restore();
  }
  function follow(ctx, x, y, k, t, tap) { if (k <= 0) return; const e = E.outBack(cl(k)), pr = Math.exp(-Math.pow((t - tap) / .09, 2)), on = t > tap; ctx.save(); ctx.globalAlpha = cl(k * 2); ctx.translate(x, y); const s = (.7 + .3 * e) * (1 - .08 * pr) * (1 + .02 * Math.sin(t * 7)); ctx.scale(s, s); ctx.font = `900 60px ${L.FONT_D}`; const txt = on ? '✓ GEFOLGT' : '+ FOLGEN', w = 440, h = 122; ctx.shadowColor = on ? GREEN : C.fluid; ctx.shadowBlur = 42; ctx.fillStyle = on ? '#12a150' : '#ff8a00'; L.rr(ctx, -w / 2, -h / 2, w, h, h / 2); ctx.fill(); ctx.shadowBlur = 0; ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(txt, 0, 4); if (on) { const u = cl((t - tap) / .45); ctx.strokeStyle = `rgba(255,255,255,${(1 - u) * .9})`; ctx.lineWidth = 6; L.rr(ctx, -w / 2 - 50 * u, -h / 2 - 50 * u, w + 100 * u, h + 100 * u, h / 2 + 50 * u); ctx.stroke(); } ctx.restore(); }

  // ================================================================== S1: taken apart -> "engine in, wheels on, done"
  const CAM0 = [[-12.6, 5.4, 8.4], [-.2, 2.75, .2], 42];
  const drop = (t, t1, d = .42) => 1 - Math.pow(cl((t - t1 + d) / d), 2.6);        // falls in and lands at t1
  const settle = (t, t1, a = .05) => t < t1 ? 0 : -a * Math.exp(-(t - t1) * 9) * Math.cos((t - t1) * 34);
  const FREE = 900;                                                    // crank speed of the loose engine (deg/s)
  const s1State = (t) => { const k = { ...T0 }, w = W.wheels, toss = t < W.easy + .05 ? 0 : Math.pow(ap(t, W.easy + .05, .72), 1.5);
    k.chassis = 1 - sm(2.3, 3.0, t); k.eng = drop(t, W.motor) + settle(t, W.motor, .03) * -1; [0, 1, 2, 3].forEach(i => { const j = [2, 3, 1, 0].indexOf(i); k['w' + i] = drop(t, w[j], .3); }); k.body = drop(t, W.fertig, .4);
    const jol = Math.exp(-Math.max(0, t - W.motor) * 7) * (t >= W.motor ? 1 : 0) * Math.sin((t - W.motor) * 30) * .05;
    return { t, tf: t, k, toss, deg: 243 + t * FREE, wheel: Math.min(t, W.wheels[0]) * 1.1, road: 0, lamps: sm(W.fertig, W.fertig + .12, t) * .9 + (t < 3.9 ? .25 : 0), beam: t < 4 ? 0 : .8, y: -Math.abs(jol), gear: 4,
      bursts: [[W.motor, CAR.eng, 1.5, 0, 2.6], ...w.map((x, i) => { const n = [2, 3, 1, 0][i]; return [x, n < 2 ? CAR.fx : CAR.rx, .3, (n % 2 ? -1 : 1) * CAR.wz, 1.1]; }), [W.fertig, 0, 1.2, 4.5, 3.4]] }; };
  const S1 = { draw(ctx, p, lt, sc) { const t = sc.t;
    const w = shootCar(ctx, t, [[0, ...CAM0], [2.2, [-10.6, 4.6, 9.6], [-.4, 2.55, .2], 42], [3.35, [-9.6, 3.0, 8.0], [-1.5, 1.55, 0], 42], [4.25, [-10.6, 2.5, 6.6], [-.8, 1.25, 0], 43], [4.7, [-10.4, 2.3, 6.4], [-.8, 1.25, 0], 42]], s1State, { mb: t > 2.15 ? 3 : 2, shake: (x) => .035 * Math.exp(-Math.max(0, x - W.motor) * 9) * (x > W.motor ? 1 : 0) + .02 * W.wheels.reduce((a, q) => a + (x > q ? Math.exp(-(x - q) * 16) : 0), 0) + .04 * (x > W.fertig ? Math.exp(-(x - W.fertig) * 9) : 0) });
    head(ctx, sc.onscreen, 1);
    const ek = ap(t, W.motor, .22) * (1 - ap(t, 4.1, .12)); if (ek > 0) chip(ctx, 80, 1180, '✓ ' + lab(sc, 0), ek, GREEN, 50); const wk = ap(t, W.wheels[3], .2) * (1 - ap(t, 4.16, .1)); if (wk > 0) chip(ctx, 330, 1180, '✓ ' + lab(sc, 1), wk, GREEN, 50);
    stamp(ctx, 455, 1090, '✓ FERTIG', ap(t, W.fertig, .16), GREEN, -.09, 112);
  } };

  // ================================================================== S2: traffic light -> engine dies; clutch
  const v2 = (t) => 17 * (1 - sm(5.6, 7.95, t));                       // road speed, car units per s
  const D2 = (t) => integ(v2, 4.6, t), D2E = (() => { let x; return () => x == null ? x = D2(8.2) : x; })();
  const rpm2 = (t) => { const v = v2(t) / 17; return t > W.stall ? 0 : v * 2.6 + (v < .25 ? .28 * Math.max(0, Math.sin(t * 26)) * sm(7.0, 7.6, t) * (1 - sm(8.05, W.stall, t)) : 0); };
  const s2State = (t) => { const jud = sm(7.0, 7.5, t) * (1 - sm(W.stall, W.stall + .12, t)); return { t, k: {}, toss: 1, deg: 243 + integ(x => rpm2(x) * 330, 4.6, t), wheel: D2(t) / CAR.wy, dist: D2(t), speed: v2(t) * .8, lightX: -17 - (D2E() - D2(t)), light: t < 5.35 ? [0, 1, 0] : [1, 0, 0], fire: 1 - sm(7.5, W.stall, t), y: jud * .035 * Math.sin(t * 57), pitch: jud * .008 * Math.sin(t * 43), smoke: 7.6, beam: .55, lamps: 1 - .75 * sm(W.stall, W.stall + .15, t), bodyK: .8 }; };
  const cl2 = (t) => { const ex = 1 - .70 * E.inOutCubic(ap(t, 8.95, 1.0)) ; return ex; };
  const S2 = { draw(ctx, p, lt, sc) { const t = sc.t;
    if (t < W.clutch) {
      const w = shootCar(ctx, t, [[4.6, [6.4, 3.5, 7.0], [-3.4, 2.5, -.2], 46], [6.8, [4.4, 3.0, 6.4], [-4.5, 2.75, -.2], 47], [8.0, [3.4, 2.8, 6.3], [-4.6, 2.7, -.2], 47], [8.95, [3.0, 2.75, 6.1], [-4.6, 2.7, -.2], 46]], s2State, { mb: t < 6.6 ? 3 : 1, shake: (x) => .012 * sm(7.0, 7.5, x) * (1 - sm(W.stall, W.stall + .1, x)) });
      head(ctx, sc.onscreen, .1 + ap(lt, 0, .5));
      stamp(ctx, 455, 1090, '✗ FALSCH', ap(t, W.falsch - .04, .12) * (1 - ap(t, 5.55, .15)), RED, .06, 112);
      gauge(ctx, 236, 1130, 128, rpm2(t) , { k: ap(t, 5.7, .4), needle: t > W.stall ? RED : '#ff5a1f' });
      if (t > W.stall) chip(ctx, 400, 1150, lab(sc, 0), ap(t, W.stall, .25), RED, 56, 'rgba(90,8,6,.9)');
    } else {
      const w = wClutch(), sync = t < 9.9, om = 8.5, ang = (x) => (x - 8.95) * om, dAng = (x) => integ(q => om * (1 - sm(9.95, 10.35, q)), 8.95, x, 60);
      shoot(ctx, w, t, [[8.95, [6.0, 2.6, 6.9], [1.3, -.1, 0], 36], [9.95, [4.6, 1.8, 6.9], [.62, -.2, 0], 34], [10.98, [3.9, 1.35, 7.0], [.66, -.2, 0], 33]], (x) => { w.fw.rotation.x = ang(x); w.sh.rotation.x = dAng(x); w.x.pose({ ex: cl2(x), engine: ang(x), disc: dAng(x), rel: sm(9.95, 10.2, x) }); }, { mb: 3 });
      head(ctx, sc.onscreen, 1);
      call(ctx, w.cam, V(-.1, 1.02, .2), { lx: 70, ly: 560, side: 'left', elbow: 'v', text: lab(sc, 2), color: ORANGE, size: 50 }, ap(t, 9.75, .4)); call(ctx, w.cam, V(2.7, .12, .05), { lx: 840, ly: 660, side: 'right', elbow: 'v', text: lab(sc, 3), color: BLUE, size: 50 }, ap(t, 10.15, .35));
      plusChip(ctx, 80, 1200, lab(sc, 1).toUpperCase(), ap(t, W.kupplung - .1, .3));
    }
  } };

  // ================================================================== S3: narrow rev band; gearbox
  const RP = [[10.9, .9], [11.6, 1.2], [12.45, 2.3], [13.3, 3.9], [13.85, 4.2], [14.25, 6.9]];
  const rpm3 = (t) => { let i = 0; while (i < RP.length - 2 && t >= RP[i + 1][0]) i++; const [a, x] = RP[i], [b, y] = RP[i + 1]; return lp(x, y, sm(a, b, t)) + .04 * Math.sin(t * 31); };
  const power = (r) => Math.exp(-Math.pow((r - 4) / 1.25, 2));
  const gear3 = (t) => t < 15.45 ? 1 : t < 15.95 ? 2 : 3;
  const sl3 = (t) => { const g = (a, b) => sm(a, b, t); return { a: g(15.92, 16.05), b: (1 - g(15.36, 15.46)) * g(15.02, 15.14) - g(15.44, 15.54) * (1 - g(15.86, 15.95)), c: 0 }; };
  const rate3 = (t) => 5.2 * (t < 15.05 ? .0 : 1);
  const S3 = { draw(ctx, p, lt, sc) { const t = sc.t;
    if (t < W.gears) {
      const w = wEng(); shoot(ctx, w, t, [[10.9, [-3.4, 3.2, 9.6], [.1, 2.3, 0], 34], [12.6, [-1.2, 2.7, 9.0], [.1, 2.35, 0], 33], [14.3, [1.6, 2.4, 8.2], [.1, 2.35, 0], 32]], (x) => w.e.pose(243 + integ(q => rpm3(q) * 300, 10.9, x), x, { gasSpeed: 1.3, fire: .35 + .65 * power(rpm3(x)) }), { mb: 2, shake: (x) => .02 * sm(4.6, 6.8, rpm3(x)) });
      head(ctx, sc.onscreen, .1 + ap(lt, 0, .5));
      const r = rpm3(t); gauge(ctx, 300, 690, 205, r, { k: ap(lt, .1, .35), band: [3, 5], bandK: ap(t, 12.1, .5) });
      // pull bar
      const pk = ap(t, 12.2, .35); if (pk > 0) { ctx.save(); ctx.globalAlpha = pk; const x = 590, y0 = 500, h = 380, q = power(r); ctx.fillStyle = 'rgba(6,10,18,.85)'; L.rr(ctx, x, y0, 92, h, 22); ctx.fill(); ctx.strokeStyle = 'rgba(160,190,230,.55)'; ctx.lineWidth = 3; L.rr(ctx, x, y0, 92, h, 22); ctx.stroke(); const n = 10; for (let i = 0; i < n; i++) { const on = cl(q * n - i), c = L.mixc('#ff3b30', '#37e07a', cl(i / 6)); ctx.fillStyle = L.rgba(c, .13 + .87 * on); if (on > .3) { ctx.shadowColor = L.rgba(c, 1); ctx.shadowBlur = 16; } else ctx.shadowBlur = 0; L.rr(ctx, x + 14, y0 + h - 14 - (i + 1) * 35.2, 64, 28, 8); ctx.fill(); } ctx.shadowBlur = 0; ctx.font = `800 42px ${L.FONT}`; const lw = ctx.measureText(lab(sc, 0)).width + 44; ctx.fillStyle = 'rgba(6,10,18,.9)'; L.rr(ctx, x + 46 - lw / 2, y0 + h + 14, lw, 66, 22); ctx.fill(); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(lab(sc, 0), x + 46, y0 + h + 49); ctx.restore(); }
    } else {
      const w = wGear(), land = { in: 14.52, 3: 14.62, 2: 14.72, 1: 14.82, 5: 14.92 }, g = gear3(t), at0 = (x) => integ(rate3, 15.0, x, 80);
      const outA = (x) => { let s = 0; const seg = [[15.05, 15.45, 1], [15.45, 15.95, 2], [15.95, 17, 3]]; for (const [a, b, q] of seg) if (x > a) s += (Math.min(x, b) - a) * 9 / Drive.ratio(q); return s; };
      shoot(ctx, w, t, [[14.25, [-2.4, 1.5, 7.2], [1.3, -.1, 0], 40], [15.05, [-.2, 1.15, 6.4], [1.5, -.3, 0], 37], [15.6, [1.0, .9, 5.4], [1.75, -.3, 0], 36], [16.45, [2.4, .8, 5.2], [1.6, -.3, 0], 35]], (x) => { const inA = x > 15.05 ? (x - 15.05) * 9 : 0; w.x.pose({ input: inA, output: outA(x), gear: gear3(x), sl: sl3(x), fly: (k) => Math.pow(1 - cl((x - land[k] + .42) / .42), 1.0) * 1.0 + (x > land[k] ? Math.exp(-(x - land[k]) * 18) * .02 * Math.sin((x - land[k]) * 60) : 0) });
        const xs = Object.entries(land); w.spark.userData.set((i, q) => { const [k, t1] = xs[i % 5], u = x - t1; if (u < 0 || u > .5) return; const a = L.hash(i, 1) * TAU, v = .8 + 2.4 * L.hash(i, 2), lf = .22 + .25 * L.hash(i, 3); if (u > lf) return; const P = w.x.contact(k); q.x = P.x + (L.hash(i, 4) - .5) * .2; q.y = P.y + Math.cos(a) * v * u - 3 * u * u; q.z = P.z + .2 + Math.abs(Math.sin(a)) * v * u; q.size = .05; q.a = 1 - u / lf; q.r = 5; q.g = 2.4; q.b = .6; });
        for (const k of [1, 2, 3]) { const h = w.hl[k], on = gear3(x) === k && x > 15.05 ? 1 : 0, P = w.x.contact(k); h.position.set(P.x, P.y, P.z + .5); h.material.opacity = on * .22; } }, { mb: 3, shake: (x) => .02 * Object.values(land).reduce((a, q) => a + (x > q ? Math.exp(-(x - q) * 18) : 0), 0) });
      head(ctx, sc.onscreen, 1);
      plusChip(ctx, 80, 1200, lab(sc, 1).toUpperCase(), ap(t, W.getriebe - .1, .3));
      if (t > 15.05) { const t1 = g === 1 ? 15.05 : g === 2 ? 15.45 : 15.95, e = E.outBack(ap(t, t1, .2)); ctx.save(); ctx.translate(730, 585); ctx.scale(.6 + .4 * e, .6 + .4 * e); ctx.fillStyle = 'rgba(6,10,18,.86)'; ctx.beginPath(); ctx.arc(0, 0, 98, 0, TAU); ctx.fill(); ctx.strokeStyle = C.fluid; ctx.lineWidth = 7; ctx.shadowColor = C.fluid; ctx.shadowBlur = 26; ctx.stroke(); ctx.shadowBlur = 0; ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `900 112px ${L.FONT_D}`; ctx.fillText(String(g), 0, -12); ctx.font = `800 32px ${L.FONT}`; ctx.fillStyle = C.fluid; ctx.fillText('GANG', 0, 58); ctx.restore(); }
    }
  } };

  // ================================================================== S4: the bend; differential
  const fmt = (v) => v.toFixed(1).replace('.', ',') + ' m';
  const S4 = { draw(ctx, p, lt, sc) { const t = sc.t;
    if (t < W.diff) {
      let P; const w = shootCar(ctx, t, [[16.2, [0, 20, 0], [0, 0, 0], 40], [20.5, [0, 20, 0], [0, 0, 0], 40]], (x) => { P = curvePose(x); const w0 = car(); w0.trail.forEach(q => q.geometry.setDrawRange(0, Math.max(0, Math.floor(P.u * 200)) * 6)); return P.o; }, { mb: 2, exposure: 1.2, cam: (c, x) => { const u = sm(16.2, 18.2, x), q = Math.SQRT1_2, back = lp(13, 6.5, u), hgt = lp(14, 27.5, u), lead = lp(-1.5, 1.6, sm(16.4, 19.6, x)), cx = OC[0] - RC * SC * .56 + lead * q, cz = OC[1] - RC * SC * .56 - lead * q; c.position.set(cx - back * q, hgt, cz + back * q); c.up.set(q, 0, -q); c.lookAt(cx, 0, cz); c.updateMatrixWorld(); } });
      head(ctx, sc.onscreen, .1 + ap(lt, 0, .5));
      const tag = (r, val, col, txt, dx, dy, k) => { if (k <= 0) return; const q = K.project(V(OC[0] + Math.cos(P.phi - .06) * r * SC, .05, OC[1] + Math.sin(P.phi - .06) * r * SC), w.cam); let x = cl(q[0] + dx, 60, 850 - 250), y = cl(q[1] + dy, 520, 1190); ctx.save(); ctx.globalAlpha = cl(k * 2); ctx.strokeStyle = col; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(q[0], q[1]); ctx.lineTo(x + 125, y); ctx.stroke(); ctx.fillStyle = 'rgba(6,10,18,.9)'; L.rr(ctx, x, y - 70, 250, 140, 26); ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = 5; ctx.shadowColor = col; ctx.shadowBlur = 20; L.rr(ctx, x, y - 70, 250, 140, 26); ctx.stroke(); ctx.shadowBlur = 0; ctx.fillStyle = col; ctx.font = `800 36px ${L.FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(txt, x + 125, y - 38); ctx.fillStyle = '#fff'; ctx.font = `900 74px ${L.FONT_D}`; ctx.fillText(fmt(val), x + 125, y + 22); ctx.restore(); };
      const k = ap(t, 17.15, .3); tag(RC + CAR.wz, 9.82 * P.u, ORANGE, lab(sc, 0), -330, 40, k); tag(RC - CAR.wz, 7.46 * P.u, BLUE, lab(sc, 1), 90, 150, k);
    } else {
      const w = wDiff(), tp = (x) => -(x - 20.4) * 7.5, dl = (x) => integ(q => 1.5 * sm(20.9, 21.4, q), 20.4, x, 50);
      shoot(ctx, w, t, [[20.4, [-5.4, 3.4, 5.6], [-.2, -.1, 0], 40], [21.3, [-4.8, 3.2, 4.9], [-.1, .0, .0], 39], [22.5, [-4.3, 3.1, 5.0], [-.1, .05, .0], 38]], (x) => w.x.pose({ pinion: tp(x), delta: dl(x), ex: 1 - E.inOutCubic(ap(x, 20.41, .75)) }), { mb: 3, shake: (x) => .02 * (x > 21.12 ? Math.exp(-(x - 21.12) * 14) : 0) });
      head(ctx, sc.onscreen, 1);
      call(ctx, w.cam, V(0, .13, 1.25), { lx: 840, ly: 1085, side: 'right', elbow: 'v', text: lab(sc, 0) + ': schneller', color: ORANGE, size: 48 }, ap(t, 21.2, .35)); call(ctx, w.cam, V(0, .13, -2.15), { lx: 70, ly: 560, side: 'left', elbow: 'v', text: lab(sc, 1) + ': langsamer', color: BLUE, size: 48 }, ap(t, 21.45, .35));
      plusChip(ctx, 80, 1200, lab(sc, 2).toUpperCase(), ap(t, 21.4, .3));
    }
  } };

  // ================================================================== S5: everything snaps together and it drives
  const v5 = (t) => 46 * sm(W.los - .1, 24.6, t);
  const D5 = (t) => integ(v5, 23.3, t, 120);
  const JOIN = { clu: 22.62, gb: 22.76, sh: 22.9, df: 23.04 };
  const s5State = (t) => { const k = {}; for (const n in JOIN) k[n] = drop(t, JOIN[n], .34) * 1.5; k.body = 0; const sq = sm(W.los - .05, W.los + .25, t) * (1 - sm(24.1, 24.7, t));
    return { t, k, toss: 0, wheel: D5(t) / CAR.wy, dist: D5(t), speed: v5(t), gear: 3, deg: 243 + D5(t) / CAR.wy * 37 / 11 * Drive.ratio(3) * 57.3 * .55 + (t - 22) * 520, pitch: -.018 * sq, lamps: sm(23.42, 23.52, t), beam: 1.1, scan: t < 23.0 ? -20 : lp(-14.5, 14.5, sm(23.0, 23.5, t)), flow: sm(W.los - .1, W.los + .3, t) * (1 - sm(25.6, 26.0, t)), bodyK: .75, lightX: t > 24.4 ? -23 - (D5(25.99) - D5(t)) : null, light: t < 25.0 ? [0, 0, 1] : t < 25.25 ? [0, 1, 0] : [1, 0, 0],
      bursts: [[JOIN.clu, -4.6, 2, 1, 1.0], [JOIN.gb, -2.6, 2, 1, 1.4], [JOIN.sh, 3, 2, 1, 1.4], [JOIN.df, 8.5, 2, 1, 1.4], [23.42, -12, 3, 3, .1]] }; };
  const S5 = { draw(ctx, p, lt, sc) { const t = sc.t;
    shootCar(ctx, t, [[22.3, [-6.2, 4.4, 9.0], [-.6, 1.1, 0], 43], [23.1, [-8.4, 3.0, 8.0], [-1.0, 1.1, 0], 43], [23.8, [-10.4, 1.8, 6.4], [-1.7, 1.2, 0], 45], [24.75, [-11.0, 1.2, 5.0], [-2.0, 1.3, 0], 49]], s5State, { mb: 4, shutter: 1 / 40, shake: (x) => .025 * Object.values(JOIN).reduce((a, q) => a + (x > q ? Math.exp(-(x - q) * 16) : 0), 0) + .012 * sm(23.6, 24.2, x) });
    head(ctx, sc.onscreen, .1 + ap(t, 22.7, .5));
    [0, 1, 2, 3].forEach(i => chip(ctx, 80, 560 + i * 86, '✓ ' + lab(sc, i), ap(t, [22.5, JOIN.clu, JOIN.gb, JOIN.df][i], .2) * (1 - ap(t, 24.42, .16)), GREEN, 40));
  } };

  // ================================================================== S6: no brakes ... part 2 ... back to frame 0
  const TX = 28.95;                                                     // from here on the car falls apart again
  const slow = (t) => t < 25.75 ? t : 25.75 + (1 - Math.exp(-(t - 25.75) * 4.2)) / 4.2;      // time freezes after "bremsen?"
  const s6State = (t) => { const te = t - END(); if (t < TX) { const q = s5State(Math.max(24.4, slow(t))); q.t = t; q.speed *= t < 25.75 ? 1 : Math.exp(-(t - 25.75) * 4.2); q.bursts = []; q.k = {}; q.ghost = ap(t, 25.95, .35) * (1 - ap(t, 28.6, .25)); q.wheel += Math.max(0, t - 25.75) * .35; return q; }
    const u = ap(t, TX, 1.05), k = {}; let i = 0; for (const n in T0) { const d = i++ * .028; k[n] = E.outBack(cl((u - d) / (1 - .30))); } const q0 = s5State(slow(t)); const mixw = sm(TX, END() - .1, t);
    return { t, tf: te, k, toss: 0, deg: 243 + te * FREE, wheel: lp(q0.wheel, te * 1.1, mixw), road: 0, lamps: lp(1, .25, sm(TX, TX + .5, t)), beam: 1 - sm(TX, TX + .25, t), gear: 4, bodyK: lp(.75, 1, u), bursts: [[TX, 0, 1.5, 0, 4.5]] }; };
  const CAMV = 1 / 2.2;
  const S6 = { draw(ctx, p, lt, sc) { const t = sc.t, T1 = END(), c1 = car();
    const pre = (dt, a, b) => a.map((v, i) => v + (b[i] - v) * dt * CAMV * .0);
    const keys = [[24.4, [7.6, 3.3, 3.7], [-6, 2.3, .3], 47], [25.25, [5.2, 2.8, 4.1], [-6, 2.2, .9], 46], [26.05, [-1.8, 1.3, 5.7], [-3.0, .95, .9], 40], [26.7, [-4.3, 1.0, 5.3], [-3.0, .84, 1.3], 36], [28.3, [-3.5, 1.05, 5.0], [-3.0, .86, 1.3], 36], [29.2, [-6.6, 2.6, 7.6], [-1.6, 1.8, .4], 38], [T1, ...CAM0]];
    shootCar(ctx, t, keys, s6State, { mb: t < 26.1 || t > TX - .1 ? 3 : 1, shutter: t < 26 ? 1 / 40 : 1 / 60, dof: (x) => x > 26.2 && x < 28.6 ? { focus: 3.8, range: .9, max: 11 * sm(26.2, 26.8, x) * (1 - sm(28.2, 28.6, x)) } : null, shake: (x) => .012 * (1 - sm(25.6, 26.0, x)) + (x > TX ? .03 * Math.exp(-(x - TX) * 7) : 0) });
    const o1 = ap(t, T1 - .75, .3);
    if (t < 26.7) head(ctx, sc.onscreen, .1 + ap(lt, 0, .5), 1);
    else if (t < T1 - .6) { const k = ap(t, 26.75, .4), a = 1 - ap(t, 29.55, .3); if (a > 0) { ctx.save(); ctx.globalAlpha = a; const g = ctx.createLinearGradient(0, 120, 0, 640); g.addColorStop(0, 'rgba(4,7,14,0)'); g.addColorStop(.3, 'rgba(4,7,14,.74)'); g.addColorStop(.7, 'rgba(4,7,14,.6)'); g.addColorStop(1, 'rgba(4,7,14,0)'); ctx.fillStyle = g; ctx.fillRect(0, 120, 1080, 520); L.title(ctx, '*' + lab(sc, 0) + ':* BREMSEN', k, { size: 92 }); ctx.restore(); } }
    if (o1 > 0) { ctx.save(); ctx.globalAlpha = o1; head(ctx, sc.tl.onscreen.S1, 1, o1); ctx.restore(); }
    const gk = ap(t, 26.05, .3) * (1 - ap(t, 28.4, .2)); if (gk > 0) { const q = K.project(K.at(c1.g, CAR.fx, CAR.wy, CAR.wz + .6), c1.cam); ctx.save(); ctx.globalAlpha = cl(gk * 1.5); ctx.font = `900 ${(270 + 14 * Math.sin(t * 9)) * E.outBack(cl(gk))}px ${L.FONT_D}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff'; ctx.shadowColor = RED; ctx.shadowBlur = 60; ctx.lineWidth = 16; ctx.strokeStyle = 'rgba(120,8,4,.95)'; ctx.strokeText('?', q[0], q[1] + 8); ctx.fillText('?', q[0], q[1] + 8); ctx.restore(); chip(ctx, 80, 1190, lab(sc, 1), ap(t, 26.2, .3) * (1 - ap(t, 28.3, .2)), RED, 52, 'rgba(90,8,6,.88)'); }
    follow(ctx, 455, 1120, ap(t, W.folg - .05, .3) * (1 - ap(t, 29.75, .2)), t, 29.2);
  } };

  window.SCENES = { S1, S2, S3, S4, S5, S6 };
  window.SCENE_TRANS = { 'S1>S2': { type: 'flash', color: '#ff2a1c' }, 'S2>S3': { type: 'cut' }, 'S3>S4': { type: 'cut' }, 'S4>S5': { type: 'flash', color: '#fff1d8' }, 'S5>S6': { type: 'cut' } };
})();
