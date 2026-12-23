/* car.js - the whole x-ray car as one world (window.Auto), taken from "Du willst ein Auto bauen?" part 1.
   Auto.opt = {brakes: 1}   set this before the first frame
   Auto.car()               builds it once: stage, chassis, engine, clutch, gearbox, shaft, diff, wheels, brakes, road, traffic light
   Auto.pose(w, o)          state for one moment (see poseCar), distances in car units, times in s
   Auto.shoot(ctx, t, camKeys, state(t), o)   renders one frame
   opt.steer: 1 = rack-and-pinion steering (parts/steering.js), opt.dash: 1 = dashboard, opt.track: 1 = road with a bend (parts/track.js)
     then in the state: rack (travel, turns the front wheels with the real geometry), st: {options for Steer.pose}, track: {options for Track.pose}
   Auto.EXP                 offsets of the exploded view, may be changed by a reel before the first frame */
(function () {
  const C = L.COL, E = L.E, T = K.T, V = K.V, M = K.M, sm = L.smooth, cl = L.clamp, lp = L.lerp, PI = Math.PI, TAU = PI * 2;
  const CAR = Drive.CAR, SC = .36, ES = CAR.es, LF = Math.pow(SC * ES, 1.6);
  // ================================================================== the car
  let _car = null;
  // opt.brakes: build a disc brake at every wheel (Brake.build), parts b0..b3; b0 = front, side of the viewer
  const car = (opt = Auto.opt || {}) => { if (_car) return _car;
    const s = K.stage({ floorY: 0, shadow: 9, keyPos: [-4, 10, 7], glow: 1.35, glowDir: [.35, .1, -1], rim: 2.4, rimA: [-5, 9, -8], rimB: [8, 5, -8], rimBI: 1.05, rimBColor: 0xffa060, floorRough: .55, floorMetal: .3, floorColor: 0x0b1424, front: .9, frontPos: [-6, 3, 7] });
    const g = new T.Group(); g.scale.setScalar(SC); s.add(g);
    const P = {}, add = (k, o, x = 0, y = 0, z = 0, sc = 1) => { const w = new T.Group(), a = new T.Group(); a.add(o); a.scale.setScalar(sc); w.add(a); g.add(w); P[k] = { w, base: V(x, y, z) }; return w; };
    const ch = Drive.chassis(), body = Drive.body(), eng = Engine.build({ n: 4, cut: 'z', slices: 2 }), clu = Drive.clutch(), gb = Drive.gearbox(), df = Drive.diff({ half: 3.2, case: false });
    add('chassis', ch); add('body', body.group);
    const ex = CAR.eng, ey = CAR.crankY, fx = ex + 2.41 * ES, gx = fx + 1.32 * ES, sx = gx + 3.56 * ES, dx = CAR.rx - 2.52 * ES;
    add('eng', eng.group, ex, ey, 0, ES); add('clu', clu.group, fx, ey, 0, ES); add('gb', gb.group, gx, ey, 0, ES);
    const L0 = Math.hypot(dx - sx, .15), shaft = Drive.propshaft(L0 / ES), sh = new T.Group(), sp = new T.Group(); sp.add(shaft); sh.add(sp); sp.rotation.set(0, 0, 0); add('sh', sh, sx, ey, 0, ES); sh.rotation.z = Math.atan2(.15, dx - sx);
    df.group.rotation.x = PI; add('df', df.group, CAR.rx, CAR.wy, 0, ES);
    const wheels = []; for (const x of [CAR.fx, CAR.rx]) for (const side of [1, -1]) { const st = new T.Group(), spn = new T.Group(), q = Drive.wheel(); if (side < 0) q.rotation.y = PI; spn.add(q); st.add(spn); const w = add('w' + wheels.length, st, x, CAR.wy, side * CAR.wz); let br = null; if (opt.brakes) { const bs = new T.Group(), bh = new T.Group(), b = Brake.build({ slots: x < 0 }); if (side < 0) bh.rotation.y = PI; bh.position.z = side * -.2; bh.add(b.group); bs.add(bh); add('b' + wheels.length, bs, x, CAR.wy, side * CAR.wz); br = { st: bs, b, bh }; } wheels.push({ st, spn, side, front: x < 0, w, br }); }
    for (const c of eng.cyl) { c.light.distance = 3.2 * SC * ES; }
    let str = null, dsh = null, trk = null; if (opt.steer) { str = Steer.build({ col: 1, cut: opt.steer.cut }); add('st', str.group, CAR.fx, 0, 0); } if (opt.dash) { dsh = Steer.dash(); add('dash', dsh.group); } if (opt.track) { trk = Track.build(); s.add(trk.group); const h = trk.head = new T.SpotLight(0xdfeaff, 0, 60 * SC * 2, .46, .75, 1.1); h.position.set(CAR.fx - 4.2, 3.6, 0); h.target.position.set(CAR.fx - 40, .2, 0); g.add(h, h.target); }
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
    // rain, spray at the tyres, traffic cones on the stop line
    const add2 = (c, o) => new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false });
    const rain = K.instances(new T.BoxGeometry(.007, .34, .007), add2(new T.Color(.55, .75, 1.1), .42), Array.from({ length: 420 }, () => new T.Matrix4())); rain.castShadow = rain.receiveShadow = false; rain.renderOrder = 17; rain.visible = false; s.add(rain);
    const drop = K.points(240, { order: 12 }), spray = K.points(420, { puff: true, normal: true, order: 13 }); s.add(drop, spray); drop.visible = spray.visible = false;
    const cones = Array.from({ length: 5 }, () => { const c = new T.Group(), or = M.paint(0xff5a12), wh = new T.MeshStandardMaterial({ color: 0xffffff, roughness: .35, emissive: 0xffffff, emissiveIntensity: .25 }); c.add(K.box(.30, .03, .30, M.black, { p: [0, .015, 0], rad: .01 }), K.lathe([[0, .03], [.105, .03], [.022, .52], [.016, .53], [0, .53]], or, { seg: 40 }), K.lathe([[.0755, .2], [.0785, .2], [.0615, .3], [.0585, .3]], wh, { seg: 40 }), K.lathe([[.0505, .35], [.0535, .35], [.0395, .43], [.0365, .43]], wh, { seg: 40 })); const h = new T.Group(); c.position.y = -.2; h.add(c); s.add(h); h.visible = false; return h; });
    // missing brake: dashed ghost disc and calliper at the front wheel
    const ghost = new T.Group(), gm = new T.MeshBasicMaterial({ color: new T.Color(0xff2a1c).multiplyScalar(2.6), transparent: true, depthTest: false, toneMapped: false, side: T.DoubleSide });
    const arcs = (r, n, w, f = .58) => { for (let i = 0; i < n; i++) { const m = K.mesh(new T.RingGeometry(r - w, r + w, 8, 1, i / n * TAU, TAU / n * f), gm, { cast: false, receive: false }); m.renderOrder = 30; ghost.add(m); } }; arcs(1.18, 22, .035); arcs(.55, 12, .03); const cal = K.mesh(new T.RingGeometry(.72, 1.34, 14, 1, -.42, .84), new T.MeshBasicMaterial({ color: new T.Color(0xff2a1c).multiplyScalar(1.6), transparent: true, opacity: .4, depthTest: false, toneMapped: false, side: T.DoubleSide }), { cast: false, receive: false }); cal.renderOrder = 29; ghost.add(cal); g.add(ghost); ghost.position.set(CAR.fx, CAR.wy, CAR.wz + .55); ghost.userData = { gm, cm: cal.material };
    _car = { s, g, P, body, eng, clu, gb, sp, df, wheels, road, dash, dash2, post, RL, tl, tg, curve, spark, smoke, flow, dust, streak, rings, ghost, rain, drop, spray, cones, str, dsh, trk, cam: K.cam(34, .05) };
    buildCurve(_car); return _car; };

  // where every part hangs when the car is taken apart: offset and tilt; toss: thrown out of the picture ("Easy")
  const EXP = {
    chassis: { o: [0, .6, 0], r: [0, 0, 0] }, body: { o: [.6, 11.4, -1.0], r: [.0, 0, .02] },
    eng: { o: [1.2, 5.9, 1.0], r: [.0, -.30, 0], s: .34 }, clu: { o: [-9.6, -.2, 3.6], r: [0, -.35, .1], s: .9, t: [-6, 12, 26] }, gb: { o: [3.8, 4.3, 5.2], r: [.0, -.34, .05], s: .45, t: [10, 9, 26] }, sh: { o: [1.4, 7.6, -1.6], r: [0, .0, .16], s: .1, t: [26, 14, 3] }, df: { o: [-9.6, .7, 12.4], r: [.25, .7, 0], s: .55, t: [24, 8, 18] },
    b0: { o: [0, 0, 0], r: [0, 0, 0] }, b1: { o: [0, 0, 0], r: [0, 0, 0] }, b2: { o: [0, 0, 0], r: [0, 0, 0] }, b3: { o: [0, 0, 0], r: [0, 0, 0] },
    w0: { o: [-2.8, 2.0, 5.4], r: [.12, -.42, 0] }, w1: { o: [-4.6, 3.2, -4.8], r: [.1, .4, 0] }, w2: { o: [1.6, 1.0, 5.4], r: [0, -.30, 0] }, w3: { o: [3.2, 3.8, -5.0], r: [0, .3, 0] },
  };
  // k: {part: 0 installed .. 1 taken apart}, toss 0..1, tf: phase for the floating motion
  function placeCar(w, k, toss, tf) {
    let i = 0; for (const n in w.P) { const p = w.P[n], x = EXP[n] || { o: [0, 0, 0], r: [0, 0, 0] }, q = k[n] == null ? 0 : k[n], ph = i++ * 1.7, fl = cl(q) * .22, tt = x.t ? toss : 0; p.w.visible = !(x.t && toss >= 1); p.w.scale.setScalar(1 + (x.s || 0) * cl(q));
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
    if (w.str) { w.sk = Steer.solve(o.rack || 0); w.str.group.visible = o.st !== null; w.str.pose(Object.assign({ s: o.rack || 0 }, o.st)); } if (w.dsh) { w.dsh.group.visible = o.dash !== 0; if (o.kmh != null) w.dsh.set(o.kmh); } if (w.trk) { w.trk.group.visible = !!o.track; w.trk.head.intensity = o.track ? 26 * (o.headl == null ? 1 : o.headl) : 0; if (o.track) w.trk.pose(Object.assign({ t }, o.track)); }
    w.wheels.forEach((q) => { q.spn.rotation.z = th * (o.front && q.front ? o.front[q.side > 0 ? 0 : 1] : 1) + (q.front ? 0 : q.side * (o.delta || 0)) + (q.front ? .4 : 0) + (q.side > 0 ? 0 : .7); const sa = q.front ? (w.str && o.rack != null ? (q.side > 0 ? w.sk.l : w.sk.r) : o.steer || 0) : 0; q.st.rotation.y = sa; if (w.str) q.st.position.set(q.side * .55 * Math.sin(sa), 0, q.side * .55 * (Math.cos(sa) - 1)); if (q.br) { q.br.st.position.copy(q.st.position); q.br.st.rotation.y = q.st.rotation.y; const i = w.wheels.indexOf(q); q.br.b.pose(Object.assign({ rot: q.side * q.spn.rotation.z, T: o.T || 20, p: o.press || 0 }, o.brake ? o.brake(i, q) : null)); q.br.st.visible = !(o.noBrake && o.noBrake(i)); } });
    w.body.pose({ k: o.bodyK == null ? 1 : o.bodyK, scan: o.scan, lamps: o.lamps == null ? 1 : o.lamps, beam: o.beam == null ? 1 : o.beam, t });
    const [gx, gz, yaw] = o.x || [0, 0, 0]; w.g.position.set(gx, o.y || 0, gz); w.g.rotation.set(0, yaw, o.pitch || o.dive || 0);
    if (o.dive) for (const n in w.P) if (/^[wb]\d$/.test(n)) w.P[n].w.position.y -= w.P[n].base.x * o.dive;       // the nose goes down, the wheels stay on the road
    // wet road: mirror-like floor, rain, rings of drops, spray behind the tyres (o.spray 0..1)
    const wet = o.wet || 0, fm = w.s.userData.floor.material; fm.roughness = lp(.55, .16, wet); fm.metalness = lp(.3, .62, wet); fm.color.setHex(0x0b1424).multiplyScalar(lp(1, .8, wet));
    w.rain.visible = w.drop.visible = wet > .02; if (wet > .02) { const m4 = new T.Matrix4(), rot = new T.Matrix4().makeRotationZ(Math.atan2((o.speed || 0) * SC * .9, 9.2)); /* along the path of the drops, so motion blur gives one line */ w.rain.material.opacity = .42 * wet; for (let i = 0; i < 420; i++) { const h = (k) => L.hash(i, 60 + k), u = (h(1) + t * (1.55 + .3 * h(2))) % 1; m4.makeTranslation(((h(3) * 18 + (o.dist || 0) * SC * .9) % 18 + 18) % 18 - 9, (1 - u) * 5.4, h(4) * 14 - 6.5).multiply(rot); w.rain.setMatrixAt(i, m4); } w.rain.instanceMatrix.needsUpdate = true;
      w.drop.userData.set((i, q) => { const a = L.hash(i, 21), u = (a + t * 2.6) % 1, n = Math.floor(a + t * 2.6); q.x = L.hash(i, 22 + n % 7) * 13 - 6.5; q.z = L.hash(i, 31 + n % 5) * 11 - 4.5; q.y = .02 + .16 * Math.sin(PI * Math.min(1, u * 1.6)); q.size = .02 + .02 * L.hash(i, 23); q.a = (1 - u) * .7 * wet; q.r = .8; q.g = 1.1; q.b = 1.6; }); }
    w.spray.visible = (o.spray || 0) > 0; if (w.spray.visible) w.spray.userData.set((i, q) => { const k = i % 4, wh = w.wheels[k], a = L.hash(i, 51), u = (a + t * 1.9) % 1, n = Math.floor(a + t * 1.9), h = (j) => L.hash(i * 3 + n % 11, 52 + j); q.x = wh.w.position.x * SC + .25 + u * (1.1 + 1.5 * h(1)); q.y = .05 + u * (.75 * h(2) + .12) - .25 * u * u; q.z = wh.w.position.z * SC + (h(3) - .5) * (.3 + u * .9); q.size = .10 + u * .5; q.a = .34 * o.spray * Math.sin(PI * Math.pow(u, .5)); q.r = .7; q.g = .86; q.b = 1.1; });
    // cones: o.cones = {hit: time or null}, they stand behind the stop line of the traffic light
    w.cones.forEach((c, i) => { c.visible = !!o.cones; if (!c.visible) return; const X = (o.lightX + .4) * SC, Z = (i - 2) * 2.05 * SC, th = o.cones.hit; let u = th == null ? 0 : Math.max(0, t - th - .02 * Math.abs(i - 2)); const v = 2.2 + 1.8 * L.hash(i, 91), up = 2.6 + 2.0 * L.hash(i, 92), side = (i - 2) * .8 + (L.hash(i, 93) - .5) * 1.2; const x0 = u > 0 ? o.cones.x : X; c.position.set(u > 0 ? x0 - v * u : X, Math.max(.2, .2 + up * u - 4.9 * u * u), Z + side * u); c.rotation.set(u * (3 + 6 * L.hash(i, 94)), 0, u * (6 + 5 * L.hash(i, 95))); });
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

  // ---------------------------------------------------------------- curve (seen from above). 1.5 m track, 5.5 m radius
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

  window.Auto = { car, pose: poseCar, shoot: shootCar, place: placeCar, EXP, T0, SC, RC, OC, CAR };
})();
