/* scenes.js - "Auto bauen, Teil 3: Lenkung" (3D). The x-ray car (parts/car.js) has no steering and misses the bend (parts/track.js); it gets a
   steering wheel, rack and pinion, steering trapezoid and an electric motor (parts/steering.js, real tie-rod geometry).
   Everything is a pure function of t; last frame = first frame. */
(function () {
  const E = L.E, T = K.T, V = K.V, M = K.M, sm = L.smooth, cl = L.clamp, lp = L.lerp, PI = Math.PI, TAU = PI * 2;
  const { ORANGE, BLUE, RED, GREEN, lab, ap, head, call, chip, plusChip, stamp, hbar } = OV;
  Auto.opt = { brakes: 1, steer: { cut: 1 }, dash: 1, track: 1 };
  const SC = Auto.SC, CAR = Auto.CAR, EX = Auto.EXP, G = Steer.G;
  const END = () => TL.scenes[TL.scenes.length - 1].end;
  const pls = (t, t0, k = 9) => t < t0 ? 0 : Math.exp(-(t - t0) * k);
  const drop = (t, t1, d = .42) => 1 - Math.pow(cl((t - t1 + d) / d), 2.6);
  // word and event times (s)
  const W = { hit0: .11, out: .86, brake: 1.62, curve: 2.6, hit1: 4.02, easy: 4.72, land: 5.86, fertig: 6.4, falsch: 7.2, hit2: 7.62, swing: 8.0, rack: 9.92, mesh: 10.42, wide: 11.2,
    circ: 12.07, trap: 14.86, ang: 16.72, stand: 18.43, scrub: 19.95, motor: 21.6, dock: 22.28, easyT: 23.3, go: 24.26, out5: 25.55, next: 26.79, com: 28.5, back: 30.42 };
  const car = () => Auto.car(), VX = 62;                               // approach speed (car units per s)
  Object.assign(EX, { st: { o: [-4.6, 2.2, 5.6], r: [.0, -.5, .12], s: .25 }, dash: { o: [.8, 7.6, -1.5], r: [0, 0, 0] } });

  // straight at the boards; u = seconds after the impact (negative before); slow > 0: slow motion after the impact
  const straight = (u, o = {}) => { const hx = car().trk.hitX, v = o.v || VX, d = u < 0 ? u : u * (o.after || 1); return Object.assign({ k: {}, wheel: d * v / CAR.wy, road: 0, rack: 0, deg: 243 + u * 1100, bodyK: .9, beam: 1, speed: v * .75, dist: d * v, kmh: 48, track: { x: hx - d * v, z: 0, yaw: 0, hit: 0, t: d, v } }, o.s); };
  // the place where the steering wheel is missing
  let _gh; const ghost = () => { if (_gh) return _gh; const g = new T.Group(), m = new T.MeshBasicMaterial({ color: new T.Color(0xff2a1c).multiplyScalar(2.4), transparent: true, depthTest: false, toneMapped: false, side: T.DoubleSide }); for (let i = 0; i < 16; i++) { const q = K.mesh(new T.TorusGeometry(.94, .05, 8, 8, TAU / 16 * .58), m, { cast: false, receive: false }); q.rotation.z = i / 16 * TAU; q.renderOrder = 30; g.add(q); } const h = new T.Group(); h.position.copy(Steer.SW.p); h.position.x += CAR.fx; h.quaternion.copy(car().str.stalk.quaternion); h.add(g); car().g.add(h); return _gh = { h, g, m }; };
  const noWheel = { hideWheel: 1, mot: 0, sensor: 0 };
  const POV = [1.55, 2.60, .50], POVL = [-4, 1.72, .26];

  // ================================================================== S1: crash first; it drives, it brakes - and goes straight on
  const s0 = (te) => straight(slow(te - W.hit0), { s: { t: te, st: noWheel } });
  const slow = (u) => u < .02 ? u : .02 + (u - .02) * .30;
  const S1 = { draw(ctx, p, lt, sc) { const t = sc.t; ghost().h.visible = false;
    if (t < W.out) {
      Auto.shoot(ctx, t, [[0, POV, POVL, 58], [.4, [1.35, 2.64, .48], [-4, 1.85, .22], 60], [W.out, [1.1, 2.7, .44], [-4, 2.1, .14], 61]], s0, { mb: t < .25 ? 4 : 2, shutter: 1 / 45, bloom: { strength: .2 }, shake: (x) => .004 + .05 * pls(x, W.hit0, 6) });
      const f = pls(t, W.hit0, 14) * (t >= W.hit0 ? .55 : 0); if (f > .01) { ctx.fillStyle = `rgba(255,240,220,${f})`; ctx.fillRect(0, 0, 1080, 1920); }
    } else if (t < W.curve) {
      const d = (x) => { const u = x - W.out, b = Math.max(0, x - W.brake); return 34 * u - 13 * b * b; }, br = (x) => sm(W.brake, W.brake + .12, x);
      Auto.shoot(ctx, t, [[W.out, [-7.4, .75, 4.3], [-3.0, 1.0, .5], 44], [1.6, [-6.2, .62, 3.6], [-3.0, .85, .9], 40], [W.curve, [-5.3, .7, 3.1], [-3.0, .8, 1.1], 36]], (x) => ({ t: x, k: {}, wheel: d(x) / CAR.wy, dist: d(x), speed: 34 * (1 - .6 * br(x)), road: 0, rack: 0, st: noWheel, deg: 243 + x * 900, bodyK: .8, beam: 1, press: br(x), T: 20 + 560 * sm(W.brake, W.curve, x), dive: .016 * br(x), track: { x: 60 - d(x), z: 0, yaw: 0 } }), { mb: 3, shutter: 1 / 45, shake: (x) => .005 + .012 * pls(x, W.brake, 5) });
      const o = 1 - ap(t, W.curve - .08, .08); chip(ctx, 80, 1185, '✓ ' + lab(sc, 1).toUpperCase(), ap(t, .95, .18) * o, GREEN, 54); chip(ctx, 392, 1185, '✓ ' + lab(sc, 2).toUpperCase(), ap(t, W.brake + .02, .18) * o, GREEN, 54);
    } else if (t < 3.8) {
      const gh = ghost(); Auto.shoot(ctx, t, [[W.curve, [2.7, 2.62, .66], [-4, 1.55, .40], 56], [3.8, [1.8, 2.55, .68], [-4, 1.42, .5], 58]], (x) => { gh.h.visible = true; gh.g.rotation.z = x * 1.3; gh.m.opacity = (.55 + .45 * Math.sin(x * 11)) * ap(x, W.curve + .1, .2); return straight(x - W.hit1, { v: 52, s: { t: x, st: noWheel } }); }, { mb: 3, shutter: 1 / 45, shake: () => .005 });
      const w = car(), q = K.project(gh.h.getWorldPosition(V(0, 0, 0)), w.cam), a = ap(t, 2.78, .25); if (a > 0) { ctx.save(); ctx.globalAlpha = cl(a * 1.5); ctx.font = `900 ${(190 + 12 * Math.sin(t * 9)) * E.outBack(cl(a))}px ${L.FONT_D}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 14; ctx.strokeStyle = 'rgba(120,8,4,.95)'; ctx.fillStyle = '#fff'; ctx.shadowColor = RED; ctx.shadowBlur = 50; ctx.strokeText('?', q[0], Math.min(q[1] + 8, 1190)); ctx.fillText('?', q[0], Math.min(q[1] + 8, 1190)); ctx.restore(); }
    } else {
      Auto.shoot(ctx, t, [[3.8, [4.6, 3.3, 3.7], [-4.6, 1.2, -.5], 50], [4.1, [4.2, 3.0, 3.7], [-4.8, 1.5, -.5], 51], [4.8, [3.4, 2.5, 3.7], [-4.9, 2.0, -.6], 52]], (x) => { const u = x - W.hit1; return straight(u < .02 ? u : .02 + (u - .02) * .42, { v: 52, s: { t: x, st: noWheel, bodyK: .85 } }); }, { mb: 3, shutter: 1 / 45, bloom: { strength: .2 }, shake: (x) => .006 + .06 * pls(x, W.hit1, 6) });
      stamp(ctx, 455, 1110, '✗ ' + lab(sc, 0).toUpperCase(), ap(t, W.hit1, .13), RED, -.06, 92);
    }
    head(ctx, sc.onscreen, 1);
  } };

  // ================================================================== macro world: only the steering with the front wheels
  let _st; const wSt = () => { if (_st) return _st; const s = K.stage({ floorY: 0, shadow: 6, keyPos: [3, 10, 5], glow: 1.35, glowDir: [-.5, -.15, -.4], rim: 2.6, front: 1.0, frontPos: [6, 5, 3], floorRough: .42 }), b = Steer.build({ col: 1, cut: 1, wheels: 1 }), d = K.dust(110, [9, 6, 10, .1]), sp = K.points(240, { order: 14 }); s.add(b.group, d, sp); return _st = { s, b, d, sp, cam: K.cam(32, .05) }; };
  const shootS = (ctx, t, keys, pose, o = {}) => { const w = wSt(); K.shot(ctx, { scene: w.s, camera: w.cam, t, mb: o.mb, shutter: o.shutter || 1 / 60, exposure: o.exposure || 1.1, dof: o.dof ? o.dof(t) : null, ca: .0012, bloom: Object.assign({ strength: .16, threshold: 2.6 }, o.bloom), pose: (x) => { const q = pose(x), fm = w.s.userData.floor.material; fm.color.setHex(0x10151f).multiplyScalar(o.floor || 1); w.b.pose(q); w.b.pinion.position.x = q.pin ? -q.pin : 0; w.b.side.forEach(S => { S.wh.visible = q.noWh !== 1; }); w.d.userData.pose(x); const B = o.burst; w.sp.visible = !!B; if (B) { const P = w.b.group.localToWorld(V(...B[1])); w.sp.userData.set((i, q) => { const u = x - B[0], h = (k) => L.hash(i, 10 + k), life = .3 + .4 * h(1); if (u < 0 || u > life) return; const a = h(2) * TAU, v = (1.2 + 3 * h(3)) * (B[2] || 1); q.x = P.x + Math.cos(a) * v * u; q.z = P.z + Math.sin(a) * v * u; q.y = Math.max(.02, P.y + (1 + 2.6 * h(4)) * (B[2] || 1) * u - 5 * u * u); q.size = (.035 + .035 * h(5)) * (B[2] || 1); q.a = 1 - u / life; q.r = 6; q.g = 2.7; q.b = .7; }); }
    if (o.up) { const c = K.camPath(w.cam, keys, x, { hand: 0 }); w.cam.up.set(...o.up); w.cam.lookAt(c.look); w.cam.updateMatrixWorld(); } else K.camPath(w.cam, keys, x, { shake: o.shake ? o.shake(x) : 0, hand: o.hand }); } }); return w; };
  const PC = Steer.PC, U0 = Steer.U0;
  // two-headed arrows on the ground around the front wheels
  let _ar; const arrows = () => { if (_ar) return _ar; const m = new T.MeshBasicMaterial({ color: new T.Color(0xff8a12).multiplyScalar(1.9), transparent: true, toneMapped: false, side: T.DoubleSide }), g = new T.Group(); for (const s of [1, -1]) { const h = new T.Group(), r = 3.0, a = .62; h.position.set(CAR.fx, .2, s * CAR.wz); const t = K.mesh(new T.RingGeometry(r - .14, r + .14, 48, 1, PI - a, a * 2), m, { cast: false, receive: false }); t.rotation.x = -PI / 2; h.add(t); for (const e of [1, -1]) { const c = K.mesh(new T.ShapeGeometry(K.shape([[-.48, 0], [.48, 0], [0, .95]])), m, { cast: false, receive: false }), an = PI + e * a; c.position.set(Math.cos(an) * r, 0, -Math.sin(an) * r); c.rotation.set(-PI / 2, 0, an + (e > 0 ? 0 : PI)); h.add(c); } g.add(h); } car().g.add(g); return _ar = { g, m }; };

  // ================================================================== S2: steering wheel on, done?  wrong -> rack and pinion
  const rk2 = (t) => .52 * Math.sin((t - W.swing) * 5.2) * sm(W.swing, W.swing + .25, t);
  const S2 = { draw(ctx, p, lt, sc) { const t = sc.t; ghost().h.visible = false; arrows().g.visible = false;
    if (t < W.falsch) {
      const spin = (x) => 22 * Math.pow(Math.max(0, x - 6.78), 1.7);
      Auto.shoot(ctx, t, [[4.72, [1.75, 2.55, 1.7], [-.6, 1.80, .55], 44], [5.8, [1.15, 2.35, 1.15], [-.5, 1.82, .60], 42], [6.5, [1.35, 2.4, .86], [-.8, 1.80, .60], 46], [7.25, [1.7, 2.5, .70], [-1.4, 1.75, .52], 52]], (x) => { const f = drop(x, W.land, .62); return { t: x, k: {}, wheel: x * 9, dist: x * 19, speed: 22, road: 0, rack: 0, deg: 243 + x * 800, bodyK: .85, beam: 1, kmh: 48, st: { mot: 0, sensor: 0, free: 1, wheel: x < W.land ? -f * 7 : spin(x), wheelFly: [f * 3.6, f * 2.0, f * 3.0, -f * 1.5], hideWheel: x < W.land - .62 }, track: { x: 110 - (x - 4.7) * 30, z: 0, yaw: 0 }, bursts: [[W.land, CAR.fx + 7.6, 5.15, 1.9, .5]] }; }, { mb: 3, shutter: 1 / 45, shake: (x) => .004 + .03 * pls(x, W.land, 9), dof: (x) => ({ focus: 2.0, range: 1.4, max: 7 }) });
      stamp(ctx, 455, 640, '✓ ' + lab(sc, 3).toUpperCase(), ap(t, W.fertig, .16), GREEN, -.07, 112);
      head(ctx, sc.onscreen, .1 + ap(lt, 0, .4));
    } else if (t < W.swing) {
      Auto.shoot(ctx, t, [[7.2, [2.0, 2.6, .66], [-4, 1.6, .4], 58], [8.0, [1.5, 2.66, .56], [-4, 1.85, .25], 60]], (x) => { const u = x - W.hit2; return straight(u < .02 ? u : .02 + (u - .02) * .34, { v: 56, s: { t: x, st: { mot: 0, sensor: 0, free: 1, wheel: 22 * Math.pow(x - 6.78, 1.7) } } }); }, { mb: 4, shutter: 1 / 45, bloom: { strength: .2 }, shake: (x) => .005 + .05 * pls(x, W.hit2, 6) });
      stamp(ctx, 455, 640, '✗ ' + lab(sc, 0).toUpperCase(), ap(t, W.falsch, .13), RED, .06, 112); head(ctx, sc.onscreen, 1);
    } else if (t < W.rack) {
      const ar = arrows(); ar.g.visible = true;
      Auto.shoot(ctx, t, [[8.0, [-9.0, 3.0, 2.6], [-3.3, .55, .05], 44], [9.0, [-9.3, 4.6, .9], [-3.4, .45, 0], 43], [9.95, [-8.3, 5.2, -.6], [-3.4, .40, .05], 43]], (x) => { ar.m.opacity = .7 + .3 * Math.sin(x * 10.4); return { t: x, k: {}, wheel: 0, road: 0, rack: rk2(x), st: null, deg: 243 + x * 500, bodyK: .42, beam: .15, lamps: .6, dash: 0, track: { x: 60, z: 0, yaw: 0 }, headl: .35 }; }, { mb: 2 });
      head(ctx, sc.onscreen, 1);
    } else {
      const s = (x) => x < W.mesh + .1 ? .34 : .34 - .74 * E.inOutSine(cl((x - W.mesh - .1) / .62)) + .92 * E.inOutSine(cl((x - 11.2) / .72)), fly = (x) => 2.2 * drop(x, W.mesh, .38);
      const w = shootS(ctx, t, [[9.9, [1.15, 4.1, 2.35], [-1.0, 2.02, 1.18], 30], [10.5, [.75, 3.85, 2.0], [-1.08, 2.0, 1.2], 28], [11.1, [1.0, 4.1, 2.3], [-1.05, 2.0, 1.1], 31], [12.1, [10.2, 9.6, 6.2], [-.6, 1.2, .1], 47]], (x) => ({ s: s(x), mot: 0, sensor: 0, hideCol: x < 11.45, hideWheel: 1, pin: fly(x), noWh: x < 11.0 ? 1 : 0 }), { mb: 3, burst: [W.mesh, [PC.x, PC.y, PC.z], .55], shake: (x) => .02 * pls(x, W.mesh, 9), dof: (x) => x < 11.2 ? { focus: 2.75, range: .55, max: 9 * (1 - sm(10.95, 11.2, x)) } : null });
      call(ctx, w.cam, w.b.group.localToWorld(V(PC.x + .1, PC.y + .05, PC.z + .1)), { lx: 70, ly: 560, side: 'left', elbow: 'v', text: lab(sc, 1), color: ORANGE, size: 52 }, ap(t, 10.5, .22) * (1 - ap(t, 10.95, .1)));
      plusChip(ctx, 80, 1205, lab(sc, 2).toUpperCase(), ap(t, 11.0, .28)); head(ctx, sc.onscreen, 1);
    }
  } };

  // ================================================================== S3: inner wheel = tighter circle -> steering trapezoid
  const RB = 28.2, RS = Steer.forR(RB), RI = Math.hypot(RB - CAR.wz, G.WB), RO = Math.hypot(RB + CAR.wz, G.WB);
  let _pad; const pad = () => { if (_pad) return _pad; const g = new T.Group(), sp = new T.Group(), z = new T.Group(); g.position.set(CAR.rx, 0, RB); g.add(sp, z); const ring = (r, wd, m, y) => { const p = [], ix = [], n = 360; for (let i = 0; i <= n; i++) { const a = i / n * TAU; for (const q of [r - wd, r + wd]) p.push(-Math.sin(a) * q, y, -Math.cos(a) * q); if (i < n) { const k = i * 2; ix.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); } } const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(p, 3)); q.setIndex(ix); q.computeVertexNormals(); const e = K.mesh(q, m, { cast: false, receive: false }); e.frustumCulled = false; g.add(e); return e; };
    const gm = (c, k, o) => new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), transparent: true, opacity: o, depthWrite: false, side: T.DoubleSide, toneMapped: false });
    const f = [ring(RI, .10, gm(0x3aa0ff, 1.4, .55), .03), ring(RO, .10, gm(0xff8c0a, 1.4, .55), .03)], tr = [ring(RI, .52, gm(0x2b8dff, 1.7, .95), .05), ring(RO, .52, gm(0xff8c0a, 1.7, .95), .05)];
    // test area: radial marks and cones that turn below the car
    const lm = gm(0x9fc4ff, .8, .22); for (let i = 0; i < 48; i++) { const a = i / 48 * TAU, m = K.mesh(new T.PlaneGeometry(.10, 9), lm, { cast: false, receive: false }); m.rotation.set(-PI / 2, 0, 0); const h = new T.Group(); h.rotation.y = a; m.position.set(0, .02, -47); h.add(m); sp.add(h); } for (const r of [14, 21, 44, 52]) ring(r, .05, gm(0x9fc4ff, .7, .28), .02);
    const or = M.paint(0xff5a12), wh = new T.MeshStandardMaterial({ color: 0xffffff, roughness: .35, emissive: 0xffffff, emissiveIntensity: .25 }); for (let i = 0; i < 40; i++) { const a = i / 40 * TAU, r = i % 2 ? 20.5 : 43, h = new T.Group(); h.position.set(-Math.sin(a) * r, 0, -Math.cos(a) * r); h.scale.setScalar(3.1); h.add(K.box(.30, .03, .30, M.black, { p: [0, .015, 0], rad: .01 }), K.lathe([[0, .03], [.105, .03], [.022, .52], [.016, .53], [0, .53]], or, { seg: 28 }), K.lathe([[.0755, .2], [.0785, .2], [.0615, .3], [.0585, .3]], wh, { seg: 28 })); sp.add(h); }
    car().g.add(g); const N = 360;
    const set = (psi, len) => { sp.rotation.y = -psi; tr.forEach((q, i) => { const n = Math.round(cl(len, 0, 5.6) / TAU * N); q.rotation.y = a0[i]; q.geometry.setDrawRange(0, n * 6); q.visible = n > 0; }); };
    return _pad = { g, set, f, tr, sp }; };
  const a0 = [Math.atan2(G.WB, RB - CAR.wz), Math.atan2(G.WB, RB + CAR.wz)];
  const S3car = (x, psi, len, o = {}) => { const q = pad(); q.g.visible = true; q.set(psi, len); return Object.assign({ t: x, k: {}, wheel: psi * RB / CAR.wy, road: 0, rack: RS, dash: 0, st: { mot: 0, sensor: 0 }, deg: 243 + x * 700, bodyK: .55, beam: .8, dist: 0 }, o); };
  const deg = (a) => Math.round(a * 180 / PI);
  const S3 = { draw(ctx, p, lt, sc) { const t = sc.t; pad().g.visible = false;
    if (t < W.trap) {
      const psi = (x) => .62 * (x - W.circ), len = (x) => 1.75 * E.inOutSine(cl((x - 12.3) / 1.7));
      const w = Auto.shoot(ctx, t, [[W.circ, [6.8, 8.0, -1.2], [-1.6, 0, .5], 44], [13.2, [2.6, 16.2, 1.6], [-3.3, 0, 1.75], 43], [14.9, [.6, 18.6, 2.1], [-3.9, 0, 2.05], 43]], (x) => S3car(x, psi(x), len(x)), { mb: 3, shutter: 1 / 45, exposure: 1.15 });
      head(ctx, sc.onscreen, .1 + ap(lt, 0, .5));
      const P = (R, a) => K.project(w.g.localToWorld(V(CAR.rx - Math.sin(a) * R, .1, RB - Math.cos(a) * R)), w.cam), a = P(RI - 2.6, a0[0] + .42), b = P(RO + 2.4, a0[1] + .30); chip(ctx, cl(a[0] - 150, 60, 600), a[1] + 20, lab(sc, 0).toUpperCase(), ap(t, 12.75, .25), BLUE, 56); chip(ctx, cl(b[0] - 90, 60, 560), b[1] - 20, lab(sc, 1).toUpperCase(), ap(t, 13.1, .25), ORANGE, 56);
    } else if (t < W.ang) {
      const s = (x) => .62 * E.inOutSine(cl((x - 15.35) / .8)) - .0, w = shootS(ctx, t, [[14.86, [2.4, 18.4, 2.0], [-.3, 1.6, 1.15], 44], [15.6, [.8, 22.4, 1.5], [-.3, 1.6, 1.3], 41], [16.75, [-.1, 21.8, 1.3], [-.3, 1.6, 1.3], 41]], (x) => ({ s: s(x), mot: 0, sensor: 0, hideCol: 1, hideWheel: 1 }), { mb: 2, exposure: 1.5, floor: 9, up: [0, 0, -1] });
      // the trapezoid between the two pivots and the two joints
      const k = w.b.k, pr = (v) => K.project(w.b.group.localToWorld(V(...v)), w.cam), q = [[0, G.Y + .7, G.KZ], k.J[0], k.J[1], [0, G.Y + .7, -G.KZ]].map(pr), a = ap(t, 15.0, .35); if (a > 0) { ctx.save(); ctx.globalAlpha = a; ctx.beginPath(); q.forEach((u, i) => i ? ctx.lineTo(u[0], u[1]) : ctx.moveTo(u[0], u[1])); ctx.closePath(); ctx.fillStyle = 'rgba(255,150,20,.26)'; ctx.fill(); ctx.lineJoin = 'round'; ctx.strokeStyle = ORANGE; ctx.lineWidth = 12; ctx.shadowColor = ORANGE; ctx.shadowBlur = 34; ctx.stroke(); ctx.shadowBlur = 0; q.forEach((u) => { ctx.beginPath(); ctx.arc(u[0], u[1], 19, 0, TAU); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 7; ctx.stroke(); }); ctx.restore(); }
      plusChip(ctx, 80, 1205, lab(sc, 2).toUpperCase(), ap(t, 15.5, .28)); head(ctx, sc.onscreen, 1);
    } else {
      const f = (x) => RS * E.inOutCubic(cl((x - 16.78) / .95)), w = Auto.shoot(ctx, t, [[16, [0, 20, 0], [0, 0, 0], 40], [19, [0, 20, 0], [0, 0, 0], 40]], (x) => S3car(x, 0, 0, { rack: f(x), wheel: 0, bodyK: .5, beam: .3 }), { mb: 2, exposure: 1.2, cam: (c, x) => { const u = sm(16.7, 18.4, x); c.position.set(-.55, lp(27, 25.2, u), lp(4.6, 4.42, u)); c.up.set(0, 0, -1); c.fov = 48; c.lookAt(-.55, 0, lp(4.6, 4.42, u)); c.updateProjectionMatrix(); c.updateMatrixWorld(); } });
      const q = pad(); q.f.forEach(e => { e.visible = true; });
      // axis lines of all wheels: they meet in one point
      const pr = (x, z) => K.project(w.g.localToWorld(V(x, 2.1, z)), w.cam), k = Steer.solve(f(t)), a = ap(t, 16.8, .25), line = (p0, p1, c, wd) => { ctx.strokeStyle = c; ctx.lineWidth = wd; ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.stroke(); }; ctx.save(); ctx.globalAlpha = a; ctx.lineCap = 'round'; ctx.shadowBlur = 24; const far = 60; [[k.l, 1, '#4db0ff'], [k.r, -1, ORANGE]].forEach(([an, sd, c]) => { const z0 = sd * G.KZ, h = Math.min(far, an > .02 ? (RB - z0) / Math.cos(an) * 1.0 : far), A = pr(CAR.fx, z0), B = pr(CAR.fx + Math.sin(an) * h, z0 + Math.cos(an) * h); ctx.shadowColor = c; line(A, B, c, 9); }); ctx.shadowColor = '#fff'; line(pr(CAR.rx, 0), pr(CAR.rx, RB), 'rgba(235,242,255,.9)', 6);
      const on = ap(t, 17.72, .2); if (on > 0) { const C = pr(CAR.rx, RB), u = cl((t - 17.72) / .5); ctx.fillStyle = '#fff'; ctx.shadowColor = '#fff'; ctx.shadowBlur = 50; ctx.beginPath(); ctx.arc(C[0], C[1], 20 * E.outBack(on), 0, TAU); ctx.fill(); ctx.strokeStyle = `rgba(255,255,255,${1 - u})`; ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(C[0], C[1], 20 + 110 * u, 0, TAU); ctx.stroke(); } ctx.restore();
      head(ctx, sc.onscreen, 1);
      const A = pr(CAR.fx, CAR.wz), B = pr(CAR.fx, -CAR.wz), num = (x, y, txt, c, sz) => { ctx.save(); ctx.globalAlpha = a; ctx.font = `900 ${sz}px ${L.FONT_D}`; const wd = ctx.measureText('34°').width + 44; ctx.fillStyle = 'rgba(6,10,18,.88)'; L.rr(ctx, x, y - sz * .62, wd, sz * 1.24, 24); ctx.fill(); ctx.strokeStyle = c; ctx.lineWidth = 5; ctx.shadowColor = c; ctx.shadowBlur = 22; L.rr(ctx, x, y - sz * .62, wd, sz * 1.24, 24); ctx.stroke(); ctx.shadowBlur = 0; ctx.fillStyle = c; ctx.textBaseline = 'middle'; ctx.textAlign = 'center'; ctx.fillText(txt, x + wd / 2, y + 5); ctx.restore(); }; num(60, B[1] - 8, deg(k.r) + '°', ORANGE, 76); num(60, A[1] + 62, deg(k.l) + '°', '#6fc0ff', 108);
    }
  } };

  // ================================================================== S4: standing still it is hard -> electric motor
  let _sc; const scrub = () => { if (_sc) return _sc; const p = K.points(150, { puff: true, normal: true, order: 13 }); car().s.add(p); return _sc = p; };
  const jit = (t) => .10 + .05 * sm(18.6, 21.4, t) + .010 * Math.sin(t * 47) + .008 * Math.sin(t * 71 + 1), kraft = (t) => t < W.dock ? .90 + .07 * Math.sin(t * 31) * sm(18.6, 18.9, t) : lp(.94, .14, sm(W.dock + .15, W.dock + .7, t));
  const S4 = { draw(ctx, p, lt, sc) { const t = sc.t; pad().g.visible = false; scrub().visible = false;
    if (t < W.scrub) {
      Auto.shoot(ctx, t, [[18.43, [1.35, 2.5, 1.05], [-1.0, 1.78, .60], 46], [19.95, [.85, 2.32, .92], [-1.0, 1.80, .62], 44]], (x) => ({ t: x, k: {}, wheel: 0, road: 0, rack: jit(x), kmh: 0, st: { mot: 0, sensor: 0, wheel: .035 * Math.sin(x * 47) }, deg: 243 + x * 420, bodyK: .85, beam: .7, track: { x: 46, z: 0, yaw: 0 } }), { mb: 3, shutter: 1 / 40, shake: () => .007, dof: () => ({ focus: 1.9, range: 1.0, max: 8 }) });
    } else if (t < W.motor) {
      const sq = scrub(); sq.visible = true; Auto.shoot(ctx, t, [[19.95, [-5.4, .62, 3.5], [-3.05, .52, 1.35], 36], [21.6, [-4.7, .48, 3.15], [-3.05, .42, 1.35], 33]], (x) => { sq.userData.set((i, q) => { const h = (k) => L.hash(i, 30 + k), life = .9, a = h(1), u = (x / life + a) % 1; q.x = CAR.fx * SC + (h(2) - .5) * .5; q.z = CAR.wz * SC + (h(3) - .5) * .42 + (h(4) - .2) * .4 * u; q.y = .03 + .30 * u * h(5); q.x += (h(6) - .5) * .7 * u; q.size = .07 + .28 * u; q.a = .30 * Math.sin(PI * Math.sqrt(u)); q.r = q.g = q.b = .62; }); return { t: x, k: {}, wheel: 0, road: 0, rack: jit(x) * 1.2, kmh: 0, st: { mot: 0, sensor: 0 }, deg: 243 + x * 420, bodyK: .7, beam: .8, track: { x: 46, z: 0, yaw: 0 }, headl: .5 }; }, { mb: 3, shutter: 1 / 40, shake: () => .006 });
    } else {
      const s = (x) => .15 + (x < W.dock + .2 ? 0 : .45 * Math.sin((x - W.dock - .2) * 4.6)), mo = (x) => 1 - drop(x, W.dock, .74), w = shootS(ctx, t, [[21.6, [2.2, 5.6, -2.6], [-1.7, 2.5, -.5], 44], [22.3, [.9, 5.0, -2.2], [-1.6, 2.4, -.65], 38], [23.1, [.7, 4.9, -1.7], [-1.5, 2.3, -.6], 37], [24.3, [9.4, 9.0, 5.6], [-.6, 1.2, .1], 47]], (x) => ({ s: s(x), mot: mo(x), sensor: ap(x, W.dock + .35, .3), sense: .5 + .5 * Math.sin(x * 9.2), spin: (s(x) - .15) / G.RP * 14, coil: ap(x, W.dock + .1, .2), hideCol: x < 23.35, hideWheel: 1, noWh: x < 23.0 ? 1 : 0 }), { mb: 3, burst: [W.dock, [-1.55, 2.45, -.6], .6], shake: (x) => .025 * pls(x, W.dock, 8), bloom: { strength: .2, threshold: 2.2 } });
      call(ctx, w.cam, w.b.sensor.getWorldPosition(V(0, 0, 0)), { lx: 70, ly: 960, side: 'left', elbow: 'v', text: lab(sc, 0), color: BLUE, size: 48 }, ap(t, 23.72, .25)); plusChip(ctx, 80, 1205, lab(sc, 1).toUpperCase(), ap(t, 22.55, .28));
    }
    head(ctx, sc.onscreen, .1 + ap(lt, 0, .5));
    const k1 = ap(t, 18.75, .3), kk = kraft(t); hbar(ctx, 80, 372, 770, 62, kk, lab(sc, 2), k1, { lo: '#37e07a', hi: '#ff3b30' }); hbar(ctx, 80, 500, 770, 62, .92 * sm(W.dock + .15, W.dock + .75, t), lab(sc, 3), ap(t, W.dock + .05, .25), { lo: '#1f6fff', hi: '#57d0ff' });
  } };

  // ================================================================== S5: round the bend
  const sA = (t) => -4 + (t - W.go) * 34;
  const S5 = { draw(ctx, p, lt, sc) { const t = sc.t; pad().g.visible = false; scrub().visible = false; const st = (x) => { const q = Track.drive(sA(x)); return { t: x, k: {}, wheel: sA(x) / CAR.wy, dist: sA(x), road: 0, rack: q.rack, kmh: 32, st: { mot: 1, coil: 1, sense: 1 }, deg: 243 + x * 1000, bodyK: .9, beam: 1, track: { x: q.x, z: q.z, yaw: q.yaw } }; };
    if (t < W.out5) Auto.shoot(ctx, t, [[W.go, [2.2, 2.62, .66], [-4, 1.6, .55], 58], [W.out5, [1.7, 2.6, .70], [-4, 1.62, 1.1], 58]], st, { mb: 4, shutter: 1 / 40, shake: () => .005, roll: (x) => -.05 * sm(24.4, 25.1, x) });
    else { Auto.shoot(ctx, t, [[W.out5, [-8.6, 1.1, 4.9], [-2.5, 1.25, -.5], 48], [26.79, [-9.3, 1.9, 3.0], [-2.5, 1.2, -.3], 47]], st, { mb: 4, shutter: 1 / 40, shake: () => .006 });
      stamp(ctx, 455, 1140, '✓ ' + lab(sc, 3).toUpperCase(), ap(t, 25.8, .14), GREEN, -.05, 104); }
    head(ctx, sc.onscreen, .1 + ap(lt, .0, .4));
    [0, 1, 2].forEach(i => chip(ctx, 80, 470 + i * 86, '✓ ' + lab(sc, i), ap(t, 24.95 + i * .16, .18), GREEN, 40));
  } };

  // ================================================================== S6: what next?  then back to the first frame
  const S6 = { draw(ctx, p, lt, sc) { const t = sc.t, T1 = END(); pad().g.visible = false; scrub().visible = false; ghost().h.visible = false;
    if (t < W.back) {
      const e = (x) => E.outBack(cl((x - 26.85) / .9)) * (1 - E.inCubic(cl((x - 30.0) / .42)));
      Auto.shoot(ctx, t, [[26.79, [-9.6, 3.4, 8.6], [-.3, 2.3, .4], 46], [28.6, [-11.2, 4.6, 9.6], [-.2, 2.6, .5], 46], [30.42, [-9.4, 3.4, 9.0], [-.4, 2.0, .3], 46]], (x) => { const k = {}; for (const n in Auto.T0) k[n] = e(x) * (n === 'body' ? .62 : .8); k.st = e(x); k.dash = e(x) * .62; return { t: x, tf: x, k, wheel: x * 1.2, road: 1, dist: x * 4, deg: 243 + x * 700, rack: .4 * Math.sin(x * 3) * cl(e(x)), st: { mot: 1, coil: 1 }, bodyK: .85, beam: .5, bursts: [[26.86, 0, 1, 0, 3]] }; }, { mb: 2, bloom: { strength: .2 } });
      head(ctx, sc.onscreen, .1 + ap(lt, 0, .45));
      const o = 1 - ap(t, 30.15, .2); [[90, 520], [520, 610], [150, 700]].forEach(([x, y], i) => chip(ctx, x, y + 6 * Math.sin(t * 4 + i * 2), lab(sc, 1 + i), ap(t, 27.35 + i * .3, .22) * o, ORANGE, 50));
      // comment field with a blinking cursor
      const k = ap(t, W.com, .3) * o; if (k > 0) { const b = E.outBack(cl(k)), txt = lab(sc, 0) + ' …', n = Math.round(txt.length * cl((t - 28.85) / .6)); ctx.save(); ctx.globalAlpha = cl(k * 2); ctx.translate(455, 1130); ctx.scale(.7 + .3 * b, .7 + .3 * b); ctx.shadowColor = BLUE; ctx.shadowBlur = 40; ctx.fillStyle = '#fff'; L.rr(ctx, -375, -66, 750, 132, 66); ctx.fill(); ctx.shadowBlur = 0; ctx.fillStyle = '#10151f'; ctx.font = `800 56px ${L.FONT}`; ctx.textBaseline = 'middle'; ctx.fillText(txt.slice(0, n), -325, 4); const cw = ctx.measureText(txt.slice(0, n)).width; if (t * 2.4 % 1 < .6) ctx.fillRect(-321 + cw, -34, 6, 68); const pr = Math.exp(-Math.pow((t - 29.75) / .09, 2)); ctx.fillStyle = t > 29.75 ? '#12a150' : '#0a6cff'; ctx.beginPath(); ctx.arc(306, 0, 50 * (1 - .12 * pr), 0, TAU); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 11; ctx.lineCap = ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(306, 22); ctx.lineTo(306, -20); ctx.moveTo(286, -2); ctx.lineTo(306, -22); ctx.lineTo(326, -2); ctx.stroke(); ctx.restore(); }
    } else {
      const f = (x) => { const te = x - T1; return s0(te); };
      Auto.shoot(ctx, t, [[W.back, [3.4, 2.9, .9], [-4, 1.5, .4], 62], [T1, POV, POVL, 58]], f, { mb: 4, shutter: 1 / 45, bloom: { strength: .2 }, shake: () => .004 });
      ctx.save(); const o1 = ap(t, W.back + .1, .3); ctx.globalAlpha = o1; head(ctx, sc.tl.onscreen.S1, 1, o1); ctx.restore();
    }
  } };

  window.SCENES = { S1, S2, S3, S4, S5, S6 };
  window.SCENE_TRANS = { 'S1>S2': { type: 'cut' }, 'S2>S3': { type: 'cut' }, 'S3>S4': { type: 'cut' }, 'S4>S5': { type: 'cut' }, 'S5>S6': { type: 'flash', color: '#ffffff' } };
})();
