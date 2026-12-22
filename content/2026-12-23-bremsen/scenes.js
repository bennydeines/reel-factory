/* scenes.js - "Auto bauen, Teil 2: Bremsen" (3D). The x-ray car from part 1 (parts/car.js) gets a brake (parts/brake.js):
   hydraulics + booster, cooling channels, ABS. Everything is a pure function of t; last frame = first frame. */
(function () {
  const C = L.COL, E = L.E, T = K.T, V = K.V, M = K.M, sm = L.smooth, cl = L.clamp, lp = L.lerp, PI = Math.PI, TAU = PI * 2;
  const { ORANGE, BLUE, RED, GREEN, lab, ap, head, call, chip, plusChip, stamp, follow, hbar, big } = OV;
  Auto.opt = { brakes: 1 };
  const SC = Auto.SC, CAR = Auto.CAR, EX = Auto.EXP;
  const END = () => TL.scenes[TL.scenes.length - 1].end;
  const integ = (f, a, b, n = 160) => { if (b <= a) return 0; let s = 0; const h = (b - a) / n; for (let i = 0; i < n; i++) s += f(a + (i + .5) * h) * h; return s; };
  const pls = (t, t0, k = 9) => t < t0 ? 0 : Math.exp(-(t - t0) * k);
  // word and event times (s)
  const W = { easy: 3.05, disc: 4.12, cal: 4.98, fertig: 5.52, falsch: 6.52, foot: 7.0, hyd: 8.4, clamp: 9.35, boost: 9.95, full: 10.55, brake: 13.05, ps: 14.2, heat: 15.3, cool: 16.88, wet: 19.02, lock: 20.45, slide: 21.12, hit: 22.08, abs: 22.66, stop: 25.35, curve: 26.2, frz: 27.55, teil: 28.05, folg: 30.36, TX: 30.95 };

  // the front corner on the viewer's side is taken apart in the first and the last frame
  Object.assign(EX, { b0: { o: [-1.75, .75, 4.0], r: [0, -.72, 0], s: .8 }, w0: { o: [7.0, 3.1, 5.6], r: [.05, -.75, .1], s: .25 } });
  const car = () => Auto.car();
  const drop = (t, t1, d = .42) => 1 - Math.pow(cl((t - t1 + d) / d), 2.6);
  const VR = 30;                                                       // cruising speed in the first / last seconds (car units per s)
  const CE = [.42, -.30, .55];
  const CAM0 = [[-6.3, 1.55, 5.7], [-2.35, 1.02, 1.55], 43];

  // state for the "brake in pieces beside the running car" look; te = time, 0 = first frame (negative at the end of the reel)
  const s0 = (te, k = 1) => ({ t: te, tf: te, k: { b0: k, w0: k }, wheel: te * VR / CAR.wy, dist: te * VR, speed: VR, gear: 4, deg: 243 + te * 900, bodyK: .85, lamps: 1, beam: .9,
    brake: (i) => i === 0 ? { ex: .95 * k, calEx: CE, padEx: -.12, T: 20 + 640 * k, rot: -te * 1.1 - .4 } : { T: 20 } });

  // ================================================================== S1: how does it stop?  disc on, calliper on, done
  const S1 = { draw(ctx, p, lt, sc) { const t = sc.t;
    if (t < W.easy) {
      const D = (x) => x * VR, lx = (x) => -19 - (D(3.05) - D(x));
      Auto.shoot(ctx, t, [[0, ...CAM0], [1.35, [-6.0, 1.5, 5.2], [-2.5, 1.0, 1.4], 42], [2.2, [2.0, 2.5, 4.9], [-4.2, 1.7, .4], 46], [3.05, [3.6, 2.7, 5.2], [-4.9, 2.2, .1], 46]], (x) => { const k = 1 - Math.pow(cl((x - 1.25) / .75), 1.6), q = s0(x, k); q.noBrake = (i) => x > 1.95; q.lightX = x > 1.5 ? lx(x) : null; q.light = x < 2.2 ? [0, 0, 1] : x < 2.42 ? [0, 1, 0] : [1, 0, 0]; if (x > 1.25) { q.k.b0 = 1 + 3.4 * Math.pow(cl((x - 1.25) / .7), 1.5); q.brake = (i) => i === 0 ? { ex: .95 + 1.2 * (1 - k), calEx: CE, padEx: -.12, T: 660, rot: -x * 1.1 - .4 } : { T: 20 }; q.k.w0 = drop(x, 1.95, .7); } return q; }, { mb: 3, shutter: 1 / 45, bloom: { strength: .2 } });
    } else {
      const jol = (x) => .03 * pls(x, W.disc, 10) * Math.sin((x - W.disc) * 60) + .035 * pls(x, W.cal, 10) * Math.sin((x - W.cal) * 55) + .05 * pls(x, W.fertig, 9) * Math.sin((x - W.fertig) * 50);
      Auto.shoot(ctx, t, [[3.05, [-5.4, 1.5, 5.4], [-2.9, .86, 1.3], 32], [4.1, [-4.7, 1.25, 4.15], [-2.95, .80, 1.35], 32], [5.0, [-2.2, 1.45, 4.1], [-2.95, .82, 1.35], 32], [5.55, [-2.9, 1.35, 4.9], [-3.0, .85, 1.35], 36], [6.27, [-4.2, 1.4, 5.9], [-2.6, .95, 1.2], 40]], (x) => { const w = drop(x, W.fertig, .34);
        return { t: x, k: { w0: x > 5.1 ? w * 1.4 : 1.4, b0: 0 }, wheel: x * .5, road: 0, deg: 243 + x * 700, bodyK: .8, beam: .5, noBrake: (i) => i > 0 && x < W.fertig, y: -Math.abs(jol(x)) * .4, brake: (i) => i ? { T: 20 } : { rot: x * 1.3 * (1 - sm(W.cal - .1, W.cal + .1, x)) + W.cal * 0, disc: 5.5 * drop(x, W.disc, .75), hideDisc: x < W.disc - .8, cal: 0, hideCal: x < W.cal - .5, ex: 0, calFly: drop(x, W.cal, .5), p: sm(W.cal, W.cal + .15, x) },
          bursts: [[W.disc, CAR.fx, 2.1, CAR.wz + .4, .8], [W.cal, CAR.fx + 1, 2.3, CAR.wz + .4, .8], [W.fertig, CAR.fx, .3, CAR.wz, 1.6]] }; }, { mb: 2, cam: (c, x) => { c.position.y += jol(x) * .6; c.updateMatrixWorld(); }, hand: .008 });
      const w = car(); chip(ctx, 80, 1180, '✓ ' + lab(sc, 0), ap(t, W.disc, .22) * (1 - ap(t, 5.4, .12)), GREEN, 50); chip(ctx, 402, 1180, '✓ ' + lab(sc, 1), ap(t, W.cal, .2) * (1 - ap(t, 5.4, .12)), GREEN, 50);
      stamp(ctx, 455, 1090, '✓ FERTIG', ap(t, W.fertig, .16), GREEN, -.09, 112);
    }
    head(ctx, sc.onscreen, 1);
  } };

  // ================================================================== macro worlds
  const world = (make, st) => { let w; return () => { if (w) return w; const s = K.stage(st), b = make(); s.add(b.group); const d = K.dust(110, [8, 5, 7, (st.floorY || 0) + .1]), sp = K.points(300, { order: 14 }), air = K.points(st.air || 1, { order: 15 }); s.add(d, sp, air); return w = { s, b, d, sp, air, cam: K.cam(32) }; }; };
  const wFoot = world(() => Brake.booster(), { floorY: -2.9, shadow: 5, keyPos: [3, 8, 8], glow: 1.5, glowDir: [-.6, .05, -1], rim: 3, front: 1.3, frontPos: [6, 3, 6] });
  const wCal = world(() => Brake.build({ cutCal: 1 }), { floorY: -1.9, shadow: 3, keyPos: [-2, 8, 3], glow: 1.0, glowDir: [.2, -.6, -1], rim: 2.6, front: .55, frontPos: [2, 9, 3] });
  const wDisc = world(() => Brake.build({}), { floorY: -1.65, shadow: 3, keyPos: [-3, 7, 8], glow: 1.2, glowDir: [.2, .05, -1], rim: 3, front: .7, frontPos: [3, 2, 8], floorRough: .3 });
  const wCut = world(() => Brake.build({ cutDisc: 2.3 }), { floorY: -1.65, shadow: 3, keyPos: [-3, 7, 8], glow: 1.4, glowDir: [.2, .05, -1], rim: 3, front: 1.1, frontPos: [3, 2, 8], air: 900 });
  const wAbs = world(() => Brake.build({}), { floorY: -1.65, shadow: 3, keyPos: [-3, 7, -8], glow: 1.5, glowDir: [.2, .05, 1], rim: 2.4, rimA: [-7, 3, 6], rimB: [7, 4, 5], front: 1.4, frontPos: [2, 3, -8] });
  const shoot = (ctx, w, t, keys, pose, o = {}) => K.shot(ctx, { scene: w.s, camera: w.cam, t, mb: o.mb, shutter: o.shutter || 1 / 60, exposure: o.exposure || 1.08, dof: o.dof ? o.dof(t) : null, ca: .0012, bloom: Object.assign({ strength: .16, threshold: 2.6 }, o.bloom), pose: (x) => { pose(x); w.d.userData.pose(x); K.camPath(w.cam, keys, x, { shake: o.shake ? o.shake(x) : 0, hand: o.hand }); if (o.up) { const q = K.camPath(w.cam, keys, x, { hand: 0 }); w.cam.up.set(...o.up); w.cam.lookAt(q.look); w.cam.updateMatrixWorld(); } } });
  // sparks where the lining touches the disc; dir = tangent of the disc at the calliper
  const grind = (w, t, k, z = .12) => w.sp.userData.set((i, q) => { if (k <= 0) return; const a = L.hash(i, 1), life = .28 + .4 * L.hash(i, 2), n = Math.floor(t / life + a), u = (t / life + a) % 1, h = (j) => L.hash(i + 37 * (n % 9), 3 + j); if (h(9) > k) return; const s = u * life, sd = i % 2 ? 1 : -1, v = 3.2 + 3.2 * h(0); q.x = .74 + .30 * h(1) + (h(2) - .5) * 1.6 * s + .5 * s; q.y = -.42 - v * s - 3.2 * s * s; q.z = sd * z + sd * (.4 + 1.6 * h(3)) * s; q.size = .028 + .026 * h(4); q.a = (1 - u) * k; q.r = 6; q.g = 2.6; q.b = .6; });

  // glowing arrow between two points of the 3D scene
  const arrow = (ctx, w, a, b, k, col, wd = 26) => { if (k <= 0) return; const p = K.project(V(...a), w.cam), q0 = K.project(V(...b), w.cam), q = [lp(p[0], q0[0], k), lp(p[1], q0[1], k)], an = Math.atan2(q[1] - p[1], q[0] - p[0]), l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l < 4) return; ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(an); ctx.shadowColor = col; ctx.shadowBlur = 30; ctx.fillStyle = '#fff'; ctx.strokeStyle = col; ctx.lineWidth = 7; ctx.lineJoin = 'round'; const h = wd * 1.9; ctx.beginPath(); ctx.moveTo(0, -wd / 2); ctx.lineTo(l - h, -wd / 2); ctx.lineTo(l - h, -wd * 1.15); ctx.lineTo(l, 0); ctx.lineTo(l - h, wd * 1.15); ctx.lineTo(l - h, wd / 2); ctx.lineTo(0, wd / 2); ctx.closePath(); ctx.globalAlpha = Math.min(1, k * 2); ctx.stroke(); ctx.fill(); ctx.restore(); };

  // ================================================================== S2: wrong. Foot too weak -> hydraulics, booster
  const v2 = (t) => 24, D2 = (t) => (t - 6.26) * 24;
  const S2 = { draw(ctx, p, lt, sc) { const t = sc.t;
    if (t < W.foot) {
      Auto.shoot(ctx, t, [[6.2, [4.4, 2.5, 5.4], [-4.6, 2.2, -.1], 47], [7.05, [2.6, 2.2, 5.9], [-4.2, 2.1, -.2], 48]], (x) => ({ t: x, k: {}, wheel: D2(x) / CAR.wy, dist: D2(x), speed: 40, deg: 243 + x * 1300, bodyK: .85, beam: 1.1, lightX: -24 + D2(x) * 1.15, light: [1, 0, 0], brake: () => ({ p: .1, T: 20 }) }), { mb: 4, shutter: 1 / 40, shake: () => .012 });
      head(ctx, sc.onscreen, .1 + ap(lt, 0, .5));
      stamp(ctx, 455, 1090, '✗ FALSCH', ap(t, W.falsch - .04, .12), RED, .06, 112);
    } else {
      const F = (x) => x < W.boost ? .10 + .34 * sm(9.05, 9.5, x) : lp(.44, 1, sm(W.boost + .2, W.full + .1, x));   // force at the wheel for the bar
      if (t < W.hyd) {
        const w = wFoot(), pu = (x) => .10 * sm(7.15, 7.5, x) + .035 * Math.sin((x - 7.5) * 23) * sm(7.5, 7.7, x);
        shoot(ctx, w, t, [[7.0, [.6, 1.0, 8.6], [1.9, -.55, 0], 40], [8.45, [1.5, .5, 7.6], [2.1, -.75, 0], 38]], (x) => { w.b.pose({ push: pu(x) * 1.6 }); w.sp.userData.set(() => {}); }, { mb: 2, shake: (x) => .008 * sm(7.4, 7.6, x) });
      } else if (t < W.boost) {
        const w = wCal(), pr = (x) => sm(8.75, W.clamp, x);
        shoot(ctx, w, t, [[8.4, [.2, 4.6, 1.2], [.86, 0, 0], 32], [9.25, [.75, 3.7, .35], [.93, 0, 0], 31], [10.0, [.8, 3.3, -.25], [.95, 0, 0], 31]], (x) => { w.b.pose({ rot: -(x < W.clamp ? (x - 8.4) * 9 : (W.clamp - 8.4) * 9 + integ(q => 9 * (1 - .55 * sm(W.clamp, 9.95, q)), W.clamp, x, 40)), p: pr(x), T: 20 + 300 * sm(W.clamp, 10, x) }); grind(w, x, .8 * sm(W.clamp - .02, W.clamp + .05, x)); }, { mb: 3, up: [1, 0, 0], shake: (x) => .012 * pls(x, W.clamp, 6) });
        for (const s of [1, -1]) arrow(ctx, w, [.865, 0, s * (.62 + .03 * Math.sin(t * 14))], [.865, 0, s * .27], ap(t, W.clamp - .12, .22), ORANGE);
        plusChip(ctx, 80, 1200, lab(sc, 2).toUpperCase(), ap(t, 9.2, .3));
      } else {
        const w = wFoot(), bo = (x) => sm(W.boost + .25, W.full + .1, x);
        shoot(ctx, w, t, [[9.95, [3.2, 1.9, 6.6], [-.2, -.05, -.2], 36], [10.55, [1.7, 1.2, 5.6], [-.35, -.05, -.2], 36], [11.2, [1.2, 1.0, 5.4], [-.45, -.05, -.2], 36]], (x) => { w.b.pose({ ex: Math.pow(1 - cl((x - W.boost) / .38), 2), push: .15 + .85 * bo(x), boost: bo(x), p: .25 + .75 * bo(x) }); w.sp.userData.set(() => {}); }, { mb: 3, shake: (x) => .02 * pls(x, W.boost + .36, 12) + .01 * pls(x, W.full, 7) });
        plusChip(ctx, 80, 1200, lab(sc, 1).toUpperCase(), ap(t, 10.25, .3));
      }
      head(ctx, sc.onscreen, 1);
      hbar(ctx, 80, 372, 770, 66, F(t) + (F(t) < .2 ? .02 * Math.sin(t * 20) : 0), lab(sc, 3), ap(t, 7.1, .35));
    }
  } };

  // ================================================================== S3: 567 PS -> heat -> cooling channels
  const v3 = (t) => t < W.brake ? 46 : lp(46, 34, sm(W.brake, 15.6, t));
  const D3 = (t) => integ(v3, 11.1, t, 120);
  const dec = (t) => sm(W.brake, W.brake + .55, t);                      // 0..1 of 10 m/s^2
  const kmh = (t) => 100 - 9 * sm(13.5, 15.4, t);
  const PS = (t) => 1500 * 10 * dec(t) * (kmh(t) / 3.6) / 735.5;
  const T3 = (t) => 160 + 490 * sm(W.heat - .1, 16.15, t);
  const S3 = { draw(ctx, p, lt, sc) { const t = sc.t;
    if (t < W.heat) {
      Auto.shoot(ctx, t, [[11.15, [-10.2, 1.5, 6.2], [-1.6, 1.25, 0], 42], [12.6, [-9.0, 1.1, 5.4], [-1.9, 1.15, .1], 42], [13.3, [-6.9, .95, 4.5], [-2.7, .95, .9], 38], [15.35, [-5.5, .85, 3.9], [-2.95, .86, 1.2], 32]], (x) => ({ t: x, k: {}, wheel: D3(x) / CAR.wy, dist: D3(x), speed: v3(x), gear: 5, deg: 243 + x * 1100, fire: 1 - .8 * dec(x), bodyK: lp(.85, .5, sm(13.0, 13.6, x)), beam: 1, dive: .017 * dec(x) * (1 + .25 * Math.exp(-(x - W.brake) * 3) * Math.sin((x - W.brake) * 14)), press: dec(x), T: 20 + 150 * sm(W.brake + .1, 15.3, x) }), { mb: 3, shutter: 1 / 45, shake: (x) => .008 + .012 * dec(x), dof: (x) => x > 13.2 ? { focus: 3.7, range: 1.1, max: 9 * sm(13.2, 14, x) } : null });
      head(ctx, sc.onscreen, .1 + ap(lt, 0, .5));
      const k1 = ap(t, 11.5, .3) * (1 - ap(t, 13.0, .2)); big(ctx, 80, 650, '100', 'km/h', k1, { size: 150, col: BLUE });
      const k2 = ap(t, W.brake + .1, .25); if (k2 > 0) { const v = Math.round(PS(t)); big(ctx, 80, 660, String(v), 'PS', k2, { size: 190, fix: '567', col: v > 500 ? ORANGE : '#ffd9a0', sub: '1.500 kg · 100 km/h · 10 m/s²' }); }
    } else if (t < W.cool) {
      const w = wDisc();
      shoot(ctx, w, t, [[15.3, [-2.3, 1.2, 4.6], [.15, .05, 0], 34], [16.9, [-.9, .7, 3.5], [.25, .02, 0], 34]], (x) => { w.b.pose({ rot: -(x - 15.3) * 16, p: 1, T: T3(x), fast: 1 }); grind(w, x, .9); }, { mb: 4, shutter: 1 / 40, bloom: { strength: .3, threshold: 1.4 }, shake: () => .006 });
      head(ctx, sc.onscreen, 1);
      big(ctx, 80, 640, String(Math.round(T3(t) / 10) * 10), '°C', ap(t, W.heat + .05, .25), { size: 170, fix: '650', col: '#ff6a2a', sub: lab(sc, 3) });
    } else {
      const w = wCut(), rot = (x) => 1.95 - (x - W.cool) * .42, TT = (x) => lp(650, 330, sm(17.3, 19.0, x));
      shoot(ctx, w, t, [[16.88, [-1.4, .9, 4.5], [.0, .05, 0], 34], [17.7, [-.9, 1.5, 2.5], [.0, .55, 0], 34], [19.05, [.2, 1.75, 1.9], [.05, .66, 0], 34]], (x) => { w.b.pose({ rot: rot(x), T: TT(x), p: 0, hideCal: 1 }); w.b.outer.position.z = 0; w.sp.userData.set(() => {});
        w.air.userData.set((i, q) => { const a = L.hash(i, 1), ch = Math.floor(L.hash(i, 2) * 42), u = (a + x * (.75 + .3 * L.hash(i, 3))) % 1, P = Brake.vaneAir(u, ch, rot(x)), hot = sm(.1, .62, u), on = sm(16.95, 17.4, x); q.x = P[0]; q.y = P[1]; q.z = u < .16 ? lp(-.25, 0, u / .16) + (L.hash(i, 4) - .5) * .05 : (L.hash(i, 4) - .5) * lp(.075, .35, sm(.6, 1, u)); q.size = lp(.024, .036, u) * (.7 + .6 * L.hash(i, 5)); q.a = on * Math.min(1, u * 8) * (1 - sm(.60, .86, u)); q.r = lp(.10, 2.6, hot); q.g = lp(.55, .62, hot); q.b = lp(2.2, .06, hot); }); }, { mb: 2, bloom: { strength: .2, threshold: 1.8 } });
      head(ctx, sc.onscreen, 1);
      plusChip(ctx, 80, 1200, lab(sc, 2).toUpperCase(), ap(t, 17.45, .3));
      big(ctx, 80, 620, String(Math.round(TT(t) / 10) * 10), '°C', 1 - ap(t, 19.4, .1), { size: 110, fix: '650', col: L.rgba(L.mixc('#3aa0ff', '#ff6a2a', cl((TT(t) - 330) / 320)), 1) });
    }
  } };

  // ================================================================== S4: wet road, wheels lock, straight over the line; ABS
  const vR4 = (t) => t < W.lock ? 26 : lp(26, 20, sm(W.lock, 22.6, t));
  const D4 = (t) => integ(vR4, 19.0, t, 100), wh4 = (t) => integ((x) => 26 * (1 - sm(W.lock - .12, W.lock, x)) / CAR.wy, 19.0, t, 160);
  const LX4 = (t) => -14.9 - (D4(W.hit) - D4(t));
  const rainC = { strength: .18, threshold: 2.2 };
  // speed of a wheel under ABS: falls, is released, recovers (about 9 times per second)
  const saw = (t) => { const u = (t * 7) % 1; return u < .62 ? 1 - .42 * sm(0, .62, u) : .58 + .42 * sm(.62, 1, u); };
  const S4 = { draw(ctx, p, lt, sc) { const t = sc.t;
    if (t < W.slide) {
      Auto.shoot(ctx, t, [[19.0, [-6.4, .75, 4.6], [-2.6, .9, .9], 38], [20.4, [-5.3, .62, 4.0], [-2.9, .78, 1.2], 34], [21.15, [-4.9, .6, 3.8], [-2.95, .74, 1.3], 32]], (x) => ({ t: x, k: {}, wheel: wh4(x), dist: D4(x), speed: vR4(x), deg: 243 + x * 800, bodyK: .7, wet: 1, spray: lp(1, .75, sm(W.lock, W.lock + .2, x)), press: sm(20.0, 20.3, x), T: 150, dive: .012 * sm(20.1, 20.5, x), beam: .9 }), { mb: 3, shutter: 1 / 45, bloom: rainC, shake: (x) => .006 + .014 * pls(x, W.lock, 5) });
      head(ctx, sc.onscreen, .1 + ap(lt, 0, .5));
      chip(ctx, 80, 1180, lab(sc, 0), ap(t, W.lock, .2), RED, 58, 'rgba(90,8,6,.9)');
    } else if (t < W.abs) {
      Auto.shoot(ctx, t, [[21.1, [3.2, 2.5, 5.0], [-4.9, 2.0, .1], 52], [22.0, [2.8, 2.2, 5.3], [-4.8, 1.95, 0], 54], [22.7, [2.2, 2.0, 5.8], [-4.6, 1.95, -.1], 54]], (x) => ({ t: x, k: {}, wheel: wh4(21), dist: D4(x), speed: vR4(x), deg: 243 + x * 600, bodyK: .85, wet: 1, spray: .8, press: 1, T: 150, dive: .014, beam: .6, lightX: LX4(x), light: [1, 0, 0], cones: { hit: W.hit, x: (LX4(W.hit) + .4) * SC }, x: [0, 0, .05 * sm(21.3, 22.6, x)] }), { mb: 3, shutter: 1 / 45, bloom: rainC, shake: (x) => .008 + .05 * pls(x, W.hit, 7) });
      head(ctx, sc.onscreen, 1);
      stamp(ctx, 455, 1100, '✗ ' + lab(sc, 1).toUpperCase(), ap(t, W.hit, .14), RED, .05, 92);
    } else {
      const w = wAbs(), P = (x) => { const u = (x * 7) % 1; return u < .58 ? .55 + .45 * sm(0, .5, u) : .55 * (1 - sm(.58, .74, u)) + .55 * sm(.86, 1, u); };
      const ra = (x) => integ((q) => 1.45 * saw(q), W.abs, x, 200);
      shoot(ctx, w, t, [[22.66, [2.4, 1.5, -4.4], [-.05, -.25, 0], 34], [23.6, [.1, 1.3, -3.5], [-.12, -.18, 0], 34], [24.45, [-.5, 1.15, -3.2], [-.14, -.12, 0], 34]], (x) => { w.b.pose({ rot: ra(x), p: P(x), T: 240, tip: .35 + .65 * (Math.sin(ra(x) * 48) > 0 ? 1 : 0) }); w.sp.userData.set(() => {}); }, { mb: 3, shake: (x) => .006 * P(x) });
      head(ctx, sc.onscreen, 1);
      // wheel speed trace
      const k = ap(t, 22.85, .3); if (k > 0) { ctx.save(); ctx.globalAlpha = k; const x0 = 80, y0 = 840, ww = 770, hh = 216; ctx.fillStyle = 'rgba(6,10,18,.86)'; L.rr(ctx, x0, y0, ww, hh, 26); ctx.fill(); ctx.strokeStyle = 'rgba(160,190,230,.5)'; ctx.lineWidth = 3; L.rr(ctx, x0, y0, ww, hh, 26); ctx.stroke(); ctx.beginPath(); L.rr(ctx, x0, y0, ww, hh, 26); ctx.clip(); ctx.lineJoin = 'round'; const span = 1.55, t0 = 22.8, X = (q) => x0 + 26 + (q - t0) / span * (ww - 52), Y = (v) => y0 + hh - 28 - v * (hh - 100);
        const draw = (f, c, lw) => { ctx.strokeStyle = c; ctx.lineWidth = lw; ctx.shadowColor = c; ctx.shadowBlur = 16; ctx.beginPath(); for (let q = t0; q <= Math.min(t, t0 + span); q += .012) ctx.lineTo(X(q), Y(f(q))); ctx.stroke(); }; draw((q) => 1 - sm(t0 + .15, t0 + .42, q), RED, 6); draw((q) => lp(1, saw(q), sm(t0 + .1, t0 + .2, q)), GREEN, 9); ctx.shadowBlur = 0; ctx.font = `800 34px ${L.FONT}`; ctx.textBaseline = 'middle'; ctx.fillStyle = GREEN; ctx.textAlign = 'right'; ctx.fillText(lab(sc, 3), x0 + ww - 24, y0 + 30); ctx.fillStyle = '#ff8078'; ctx.fillText(lab(sc, 2), x0 + ww - 24, y0 + hh - 52); ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(225,235,250,.85)'; ctx.fillText('Raddrehzahl', x0 + 24, y0 + 30); ctx.restore(); }
      plusChip(ctx, 80, 1140, 'ABS', ap(t, 23.75, .3));
    }
  } };

  // ================================================================== S5: it stops, right in front of the line
  const v5 = (t) => 27 * Math.pow(1 - cl((t - 24.3) / (W.stop - 24.3)), .8), D5E = (() => { let x; return () => x == null ? x = integ(v5, 24.3, W.stop, 300) : x; })();
  const LX5 = (t) => -16.7 - (D5E() - integ(v5, 24.3, Math.min(t, W.stop), 200));
  const rock = (t) => t < W.stop ? .015 : -.013 * Math.exp(-(t - W.stop) * 4.5) * Math.cos((t - W.stop) * 11) * (1 - 0) ;
  const S5 = { draw(ctx, p, lt, sc) { const t = sc.t;
    Auto.shoot(ctx, t, [[24.35, [3.0, 2.5, 5.0], [-4.9, 2.1, .1], 52], [25.35, [2.2, 2.0, 5.3], [-4.8, 2.25, 0], 54], [26.2, [1.7, 1.85, 5.5], [-4.8, 2.2, 0], 53]], (x) => ({ t: x, k: {}, wheel: (integ(v5, 24.3, Math.min(x, W.stop), 160)) / CAR.wy, dist: integ(v5, 24.3, Math.min(x, W.stop), 160), speed: v5(x), deg: 243 + x * 500, bodyK: .85, wet: 1, spray: cl(v5(x) / 22), press: 1, T: 250, dive: rock(x), beam: .55, lightX: LX5(x), light: [1, 0, 0], cones: { hit: null } }), { mb: t < W.stop ? 3 : 1, shutter: 1 / 45, bloom: rainC, shake: (x) => .006 * cl(v5(x) / 20) + .015 * pls(x, W.stop, 8) });
    head(ctx, sc.onscreen, .1 + ap(lt, .05, .4));
    [0, 1, 2].forEach(i => chip(ctx, 540, 560 + i * 88, '✓ ' + lab(sc, i), ap(t, W.stop - .05 + i * .12, .18), GREEN, 40));
  } };

  // ================================================================== S6: no steering ... part 3 ... back to the first frame
  let _gh = null; const ghost = () => { if (_gh) return _gh; const w = car(), g = new T.Group(), m = new T.MeshBasicMaterial({ color: new T.Color(0xff2a1c).multiplyScalar(2.4), transparent: true, depthTest: false, toneMapped: false, side: T.DoubleSide }), dash = (a, b, n, r) => { for (let i = 0; i < n; i++) { const u = (i + .25) / n, v = (i + .8) / n, p = a.map((q, j) => lp(q, b[j], (u + v) / 2)), l = Math.hypot(...a.map((q, j) => (b[j] - q) * (v - u))), q = K.mesh(new T.CylinderGeometry(r, r, l, 10), m, { p, cast: false, receive: false }); q.quaternion.setFromUnitVectors(V(0, 1, 0), V(...b.map((x, j) => x - a[j])).normalize()); q.renderOrder = 30; g.add(q); } };
    const x = CAR.fx + 1.5; dash([x, 1.7, -2.9], [x, 1.7, 2.9], 13, .11); for (const s of [1, -1]) dash([x, 1.7, s * 2.9], [CAR.fx + .5, 1.9, s * 3.4], 3, .09); dash([x, 1.8, 1.2], [x + 4.4, 4.4, 1.5], 9, .10); for (let i = 0; i < 18; i++) { const q = K.mesh(new T.TorusGeometry(1.15, .11, 8, 6, TAU / 18 * .6), m, { cast: false, receive: false }); const h = new T.Group(); q.rotation.z = i / 18 * TAU; h.add(q); h.rotation.set(0, PI / 2, 0); h.rotation.x = 0; const o = new T.Group(); o.add(h); o.position.set(x + 4.7, 4.6, 1.5); o.rotation.z = .55; q.renderOrder = 30; g.add(o); } w.g.add(g); return _gh = { g, m }; };
  const v6 = (t) => 26 * sm(26.1, 26.7, t) * (1 - sm(27.3, W.frz + .1, t));
  const s6top = (t) => { const d = integ(v6, 26.1, t, 100) * SC * 1.05 + .9 * sm(26.1, 27.5, t), a = CAR.rx * SC, RC = Auto.RC * SC, OC = Auto.OC; const dir = PI / 2, x0 = OC[0] - RC, z0 = OC[1] - 0 + 2.8 - d; return { t, k: {}, x: [x0, z0 + a * 0, -PI / 2], road: 0, curve: 1, wheel: d / SC / CAR.wy, bodyK: .85, beam: .8, gear: 2, deg: 243 + t * 500, press: sm(27.3, 27.5, t), T: 100, speed: 0 }; };
  const S6 = { draw(ctx, p, lt, sc) { const t = sc.t, T1 = END(), gh = ghost(), w = car(); gh.g.visible = false; w.trail.forEach(q => { q.visible = false; });
    if (t < W.frz + .25) {
      Auto.shoot(ctx, t, [[26, [0, 20, 0], [0, 0, 0], 40], [28, [0, 20, 0], [0, 0, 0], 40]], s6top, { mb: 2, exposure: 1.2, cam: (c, x) => { const u = sm(26.1, 27.7, x), st = s6top(x).x, cx = st[0] + lp(1.6, 1.3, u), cz = st[1] - lp(2.6, 1.6, u); c.position.set(cx - .3, lp(17, 14.5, u), cz + lp(6.5, 4.0, u)); c.up.set(0, 0, -1); c.fov = 42; c.lookAt(cx, 0, cz - .6); c.updateProjectionMatrix(); c.updateMatrixWorld(); } });
      const k = ap(t, 27.42, .15); if (k > 0) stamp(ctx, 455, 1090, '✗ ' + lab(sc, 1).toUpperCase(), k, RED, .05, 78);
    } else if (t < W.TX) {
      Auto.shoot(ctx, t, [[27.8, [-10.4, 5.2, 2.6], [-2.1, 1.0, -.05], 36], [29.2, [-9.4, 4.3, 2.9], [-2.1, 1.0, 0], 34], [30.4, [-8.6, 3.4, 3.8], [-2.3, 1.0, .2], 35], [30.95, [-7.4, 2.0, 4.8], [-2.6, .95, .5], 36]], (x) => { gh.g.visible = true; const pu = .6 + .4 * Math.sin(x * 9); gh.m.opacity = pu * ap(x, 27.85, .35) * (1 - ap(x, 30.6, .3)); return { t: x, k: {}, wheel: x * .4, road: 0, deg: 243 + (x - T1) * 900, bodyK: .55, beam: .4, lamps: .8, T: 20, steer: 0 }; }, { mb: 1 });
      const q = K.project(K.at(w.g, CAR.fx + 1.5, 1.7, 0), w.cam), a = ap(t, 27.95, .3) * (1 - ap(t, 30.5, .25)); if (a > 0) { ctx.save(); ctx.globalAlpha = cl(a * 1.5); ctx.font = `900 ${(230 + 12 * Math.sin(t * 9)) * E.outBack(cl(a))}px ${L.FONT_D}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 16; ctx.strokeStyle = 'rgba(120,8,4,.95)'; ctx.fillStyle = '#fff'; ctx.shadowColor = RED; ctx.shadowBlur = 60; ctx.strokeText('?', q[0], q[1] - 40); ctx.fillText('?', q[0], q[1] - 40); ctx.restore(); chip(ctx, 80, 1190, lab(sc, 2), ap(t, 28.1, .3) * (1 - ap(t, 30.2, .2)), RED, 52, 'rgba(90,8,6,.88)'); }
    } else {
      const f = (x) => { const te = x - T1, u = E.outBack(cl((x - W.TX) / 1.0)), v = sm(W.TX, W.TX + .7, x), q = s0(te, u); q.dist = te * VR; q.speed = VR * v; q.bodyK = lp(.55, .85, v); q.beam = lp(.4, .9, v); q.lamps = 1; q.brake = (i) => i === 0 ? { ex: .95 * u, calEx: CE, padEx: -.12, T: 20 + 640 * sm(0, 1, u), rot: -te * 1.1 - .4 } : { T: 20 }; q.bursts = [[W.TX, CAR.fx, 2, CAR.wz, 1.4]]; return q; };
      Auto.shoot(ctx, t, [[30.95, [-7.4, 2.0, 4.8], [-2.6, .95, .5], 36], [31.7, [-6.9, 1.7, 5.5], [-2.5, 1.0, 1.2], 41], [T1, ...CAM0]], f, { mb: 3, shutter: 1 / 45, bloom: { strength: .2 }, shake: (x) => .03 * pls(x, W.TX, 7) });
    }
    const o1 = ap(t, T1 - .8, .3);
    if (t < W.frz + .25) head(ctx, sc.onscreen, .1 + ap(lt, 0, .45)); else if (t < T1 - .6) { const a = 1 - ap(t, T1 - 1.0, .3); if (a > 0) { ctx.save(); ctx.globalAlpha = a; head(ctx, '*' + lab(sc, 0) + ':* LENKUNG', ap(t, W.teil, .4) + .02, 1); ctx.restore(); } }
    if (o1 > 0) { ctx.save(); ctx.globalAlpha = o1; head(ctx, sc.tl.onscreen.S1, 1, o1); ctx.restore(); }
    follow(ctx, 455, 1120, ap(t, W.folg - .05, .3) * (1 - ap(t, 31.75, .2)), t, 31.1);
  } };

  window.SCENES = { S1, S2, S3, S4, S5, S6 };
  window.SCENE_TRANS = { 'S1>S2': { type: 'flash', color: '#ff2a1c' }, 'S2>S3': { type: 'cut' }, 'S3>S4': { type: 'cut' }, 'S4>S5': { type: 'cut' }, 'S5>S6': { type: 'cut' } };
})();
