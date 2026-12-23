/* scenes.js - rotary engine, short reel (3D): parts/wankel.js (real kinematics), a piston engine as the contrast (parts/engine.js) and the
   x-ray car (parts/car.js) with the rotary engine under the bonnet. Everything is a pure function of t; last frame = first frame. */
(function () {
  const E = L.E, T = K.T, V = K.V, M = K.M, sm = L.smooth, cl = L.clamp, lp = L.lerp, PI = Math.PI, TAU = PI * 2;
  const { ORANGE, BLUE, RED, GREEN, lab, ap, head, call, chip, stamp, hbar, flush } = OV;
  const END = () => TL.scenes[TL.scenes.length - 1].end;
  const pls = (t, t0, k = 9) => t < t0 ? 0 : Math.exp(-(t - t0) * k);
  Auto.opt = {};
  // word and event times (s)
  const W = { pist: 1.05, noCyl: 1.75, valve: 3.0, noVal: 3.36, tri: 4.12, in: 4.95, suck: 5.55, fire: 7.36, out: 8.15, same: 9.45, turn: 10.56, car: 13.26, fuel: 16.0, oil: 17.72, vote: 19.18, back: 21.1 };
  let _w; const wk = () => { if (_w) return _w; const s = K.stage({ floorY: -1.62, shadow: 3.4, keyPos: [-3, 6, 7], glow: 1.3, front: 1.3, frontPos: [3, 3, 8], rim: 3, floorRough: .4 }), b = Wankel.build(), d = K.dust(110, [7, 5, 6, -1.6]), sp = K.points(220, { order: 14 }); s.add(b.group, d, sp); return _w = { s, b, d, sp, cam: K.cam(32, .05) }; };
  const shoot = (ctx, t, keys, pose, o = {}) => { const w = wk(); K.shot(ctx, { scene: w.s, camera: w.cam, t, mb: o.mb, shutter: o.shutter || 1 / 60, exposure: o.exposure || 1.08, dof: o.dof ? o.dof(t) : null, ca: .0012, bloom: Object.assign({ strength: .2, threshold: 2.3 }, o.bloom), pose: (x) => { const q = pose(x); w.b.pose(Object.assign({ t: x, flow: .8 }, q)); w.d.userData.pose(x); const B = o.burst; w.sp.visible = !!B; if (B) w.sp.userData.set((i, q) => { const u = x - B[0], h = (k) => L.hash(i, 10 + k), life = .3 + .4 * h(1); if (u < 0 || u > life) return; const a = h(2) * TAU, v = 1.4 + 3 * h(3), r = 1.0 + .2 * h(6); q.x = Math.cos(a) * (r + v * u); q.y = Math.sin(a) * (r + v * u) - 4 * u * u; q.z = .45 + 1.6 * h(4) * u; q.size = .03 + .035 * h(5); q.a = 1 - u / life; q.r = 6; q.g = 2.7; q.b = .7; }); K.camPath(w.cam, typeof keys === 'function' ? keys(x, w.b) : keys, typeof keys === 'function' ? 0 : x, { shake: o.shake ? o.shake(x) : 0, hand: o.hand }); } }); return w; };
  const TH0 = 2.75, VR = 11.5;                                            // first frame: the flame has just spread
  const CAM0 = [[-1.9, .95, 4.7], [.02, .10, 0], 34];
  // screws up a big cross over the thing that is missing
  const cross = (ctx, x, y, r, k) => { if (k <= 0) return; ctx.save(); ctx.lineCap = 'round'; const a = cl(k * 2), b = cl(k * 2 - 1); for (const [w, c] of [[104, 'rgba(255,40,30,.10)'], [82, 'rgba(255,40,30,.16)'], [62, 'rgba(255,40,30,.30)'], [44, '#ff3b30'], [14, '#ff9a90']]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x - r, y - r); ctx.lineTo(x - r + 2 * r * a, y - r + 2 * r * a); if (b > 0) { ctx.moveTo(x + r, y - r); ctx.lineTo(x + r - 2 * r * b, y - r + 2 * r * b); } ctx.stroke(); } ctx.restore(); };

  // ================================================================== S1: fire first; no cylinder, no valve, only a triangle
  let _p; const pist = () => { if (_p) return _p; const s = K.stage({ floorY: -1.24, shadow: 4.2, keyPos: [-3.5, 8, 7], glow: 1.25, glowDir: [.1, .1, -1], rim: 2.4 }), e = Engine.build({ n: 4, cut: 'z' }), d = K.dust(90, [8, 5, 6, -1.2]); s.add(e.group, d); return _p = { s, e, d, cam: K.cam(30, .05) }; };
  const S1 = { draw(ctx, p, lt, sc) { const t = sc.t;
    if (t < W.pist) shoot(ctx, t, [[0, ...CAM0], [W.pist, [-1.0, .75, 3.5], [.12, .16, 0], 34]], (x) => ({ th: TH0 + x * VR, flow: 1 }), { mb: 4, shutter: 1 / 45, shake: () => .005 });
    else if (t < W.tri) {
      const w = pist(), fall = (x) => 6.5 * Math.pow(Math.max(0, x - 2.72), 2);
      K.shot(ctx, { scene: w.s, camera: w.cam, t, mb: 3, shutter: 1 / 55, exposure: 1.05, ca: .0012, bloom: { strength: .15, threshold: 3.2 }, dof: t > W.valve ? { focus: 2.3, range: .5, max: 10 } : null, pose: (x) => { const v = x > W.valve; w.e.pose(243 + x * (v ? 620 : 1500), x, { gasSpeed: 1.3 }); w.e.group.position.y = v ? 0 : -fall(x) * .0; w.d.userData.pose(x); K.camPath(w.cam, v ? [[W.valve, [-.55, 3.35, 2.35], [-.45, 2.72, 0], 30], [W.tri, [.35, 3.2, 2.0], [-.35, 2.70, 0], 30]] : [[W.pist, [-2.6, 2.2, 7.4], [0, 1.25, 0], 34], [2.0, [-1.2, 2.0, 5.6], [-.1, 1.35, 0], 33], [W.valve, [.2, 1.9, 4.9], [-.1, 1.4, 0], 33]], x, { shake: .003 + .03 * pls(x, v ? W.noVal : W.noCyl, 10) }); } });
      const v = t > W.valve, t0 = v ? W.noVal : W.noCyl; cross(ctx, 470, v ? 800 : 790, v ? 210 : 290, ap(t, t0 - .06, .2)); stamp(ctx, 455, 1160, '✗ ' + lab(sc, v ? 1 : 0).toUpperCase(), ap(t, t0, .14), RED, -.04, 78); flush(ctx);
    } else shoot(ctx, t, [[W.tri, [2.9, 1.0, 5.4], [.1, .05, 1.2], 38], [4.9, [1.6, .8, 4.7], [0, .05, .5], 36], [5.6, [.2, .3, 5.6], [-.05, .02, 0], 36]], (x) => { const u = E.inOutCubic(cl((x - 4.35) / .6)); return { th: -4.4 * (1 - u) + (x < W.in ? 0 : (x - W.in) * 1.0), ex: 1 - u, gas: ap(x, W.in - .02, .25), flow: ap(x, W.in, .3), gear: 1 }; }, { mb: 3, shutter: 1 / 50, burst: [W.in, 1], shake: (x) => .03 * pls(x, W.in, 8) });
    head(ctx, sc.onscreen, 1);
  } };

  // ================================================================== S2: three chambers, three jobs, at the same time
  // slow around the ignition, then one quick jump to the next one
  const th2 = (t) => t < 9.1 ? (t - W.fire) * 1.02 : t < W.same ? lp((9.1 - W.fire) * 1.02, TAU, E.inOutCubic((t - 9.1) / (W.same - 9.1))) : TAU + (t - W.same) * 1.0;
  const S2 = { draw(ctx, p, lt, sc) { const t = sc.t, all = pls(t, W.same, 1.6) * (t >= W.same ? 1 : 0), on = [ap(t, W.fire - .15, .2) * (1 - .75 * ap(t, W.out - .1, .2)), ap(t, W.out - .1, .2) * (1 - .6 * ap(t, 9.05, .2)), ap(t, 5.62, .3) * (1 - .75 * ap(t, W.fire - .2, .2))];
    // chamber index by job at this moment
    const job = (b) => { const r = {}; for (let k = 0; k < 3; k++) { const f = b.phase(k); r[f < 1 ? 'fire' : f < 2 ? 'out' : f < 3 ? 'suck' : 'press'] = k; if (f >= 3) { if (f > 3.6) r.fire = r.fire == null ? k : r.fire; else r.suck = r.suck == null ? k : r.suck; } } return r; };
    const w = shoot(ctx, t, [[5.5, [-.9, -.3, 6.3], [-.22, -.10, 0], 33], [7.3, [.7, .1, 5.7], [-.10, 0, 0], 33], [8.3, [-.6, .5, 5.8], [-.16, .02, 0], 33], [9.3, [0, .1, 6.6], [-.14, 0, 0], 33], [10.6, [0, .1, 6.2], [-.14, 0, 0], 33]], (x) => { const b = wk().b; b.pose({ th: th2(x), t: x, gas: 0 }); const j = job(b), hl = [0, 0, 0]; if (j.suck != null) hl[j.suck] += 1.6 * on[2] + 1.4 * all; if (j.fire != null) hl[j.fire] += .8 * on[0] + .5 * all; if (j.out != null) hl[j.out] += 2.2 * on[1] + 1.8 * all; return { th: th2(x), hl, flow: 1, flowK: [.6 + 1.4 * on[1], .6 + 1.2 * on[2]], fire: 1.0 }; }, { mb: 2, shake: (x) => .02 * pls(x, W.fire, 9) + .03 * pls(x, W.same, 8) });
    head(ctx, sc.onscreen, .1 + ap(lt, 0, .5));
    const sc1 = (k) => 1 + .14 * all * Math.sin(t * 22) * (k ? 1 : 1), pl = (x, y, i, k, col) => { if (k <= 0) return; ctx.save(); ctx.translate(x, y); ctx.scale(sc1(i), sc1(i)); chip(ctx, 0, 0, lab(sc, i).toUpperCase(), k, col, 54); ctx.restore(); };
    pl(70, 1150, 0, ap(t, 5.8, .25), BLUE); pl(575, 640, 1, ap(t, W.fire - .1, .2), ORANGE); pl(70, 560, 2, ap(t, W.out, .2), '#c9d2e0');
    if (t > W.same) { const f = pls(t, W.same, 9) * .35; ctx.fillStyle = `rgba(255,235,205,${f})`; ctx.fillRect(0, 0, 1080, 1920); }
  } };

  // ================================================================== S3: one turn of the rotor = three ignitions
  const F3 = [10.92, 11.72, 12.52], th3 = (t) => (t - F3[0]) / .8 * TAU;
  const S3 = { draw(ctx, p, lt, sc) { const t = sc.t, n = F3.filter(f => t >= f).length, lst = n ? F3[n - 1] : -9;
    const w = shoot(ctx, t, [[10.5, [.9, .5, 5.9], [-.08, .16, 0], 33], [12.0, [-.4, .3, 5.4], [-.08, .16, 0], 33], [13.3, [-1.3, .6, 5.2], [-.08, .16, 0], 33]], (x) => ({ th: th3(x), flow: 1, rate: 1.4, fire: 1.0 }), { mb: 4, shutter: 1 / 50, shake: (x) => F3.reduce((a, f) => a + .022 * pls(x, f, 9), 0) });
    // glowing trail of one corner of the rotor
    const b = w.b, P = (q) => K.project(V(q[0], q[1], .41), w.cam), tr = []; const k0 = Math.max(F3[0] - .3, t - .62); b.pose({ th: th3(t), t }); ctx.save(); ctx.lineCap = 'round'; for (let i = 0; i < 40; i++) { const u0 = lp(k0, t, i / 40), u1 = lp(k0, t, (i + 1) / 40), q = (x) => { const a = 1.5 * PI - PI / 3 + th3(x) / 3; return P(Wankel.H(a, -.03)); }, A = q(u0), B = q(u1); ctx.strokeStyle = `rgba(255,240,205,${.85 * Math.pow(i / 40, 1.6)})`; ctx.lineWidth = 4 + 20 * i / 40; ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.stroke(); if (i === 39) { ctx.shadowColor = '#ffd27a'; ctx.shadowBlur = 50; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(B[0], B[1], 21, 0, TAU); ctx.fill(); } } ctx.restore();
    head(ctx, sc.onscreen, .1 + ap(lt, 0, .45));
    // three flame lamps
    for (let i = 0; i < 3; i++) { const on = t >= F3[i], k = ap(t, 10.62 + i * .06, .2), x = 145 + i * 178, y = 1185, s = on ? 1 + .5 * pls(t, F3[i], 8) : 1; ctx.save(); ctx.globalAlpha = k; ctx.translate(x, y); ctx.scale(s, s); ctx.fillStyle = on ? '#ff7a10' : 'rgba(6,10,18,.88)'; ctx.strokeStyle = on ? '#ffd27a' : 'rgba(160,190,230,.6)'; ctx.lineWidth = 6; ctx.shadowColor = '#ff8a20'; ctx.shadowBlur = on ? 50 : 0; ctx.beginPath(); ctx.arc(0, 0, 66, 0, TAU); ctx.fill(); ctx.stroke(); ctx.shadowBlur = 0; ctx.fillStyle = on ? '#fff' : 'rgba(200,215,240,.6)'; ctx.font = `900 76px ${L.FONT_D}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(i + 1), 0, 5); ctx.restore(); }
    if (n) { const f = pls(t, lst, 12) * .22; ctx.fillStyle = `rgba(255,220,170,${f})`; ctx.fillRect(0, 0, 1080, 1920); }
  } };

  // ================================================================== S4: why so rare?  thirsty, burns oil.  Brilliant or nonsense?
  let _c; const inCar = () => { if (_c) return _c; const w = Auto.car(), b = Wankel.build(), h = new T.Group(), CAR = Auto.CAR; h.add(b.group); h.rotation.y = -PI / 2; h.position.set(CAR.eng - 1.0, 3.0, 0); h.scale.setScalar(1.45); w.g.add(h); w.s.add(_l = new T.PointLight(0xff9a40, 0, 0, 1.6)); return _c = { w, b, h }; }; let _l;
  const thE = (t) => TH0 + (t - END()) * VR + TAU * 3 * Math.ceil((END() - 16) * VR / (TAU * 3));   // S4 runs into the first frame
  const S4 = { draw(ctx, p, lt, sc) { const t = sc.t, T1 = END();
    const vt = t > W.vote ? lab(sc, 3).toUpperCase() + ' ODER *' + lab(sc, 4).toUpperCase() + '?*' : sc.onscreen, title = () => { const o1 = ap(t, W.back + .15, .3); if (o1 < 1) { ctx.save(); ctx.globalAlpha = 1 - o1; head(ctx, vt, .1 + ap(t, t > W.vote ? W.vote : W.car, .5), 1 - o1); ctx.restore(); } if (o1 > 0) { ctx.save(); ctx.globalAlpha = o1; head(ctx, sc.tl.onscreen.S1, 1, o1); ctx.restore(); } };
    if (t < W.fuel) {
      const c = inCar(); Auto.shoot(ctx, t, [[W.car, [-6.3, 2.0, .9], [-2.8, 1.12, 0], 32], [14.4, [-7.9, 2.9, 2.4], [-2.4, 1.15, 0], 38], [W.fuel, [-8.8, 3.3, 4.2], [-1.7, 1.05, 0], 42]], (x) => { c.b.pose({ th: x * 9, t: x, flow: 0, fly: 1 }); return { t: x, k: {}, wheel: x * 14, dist: x * 29, speed: 26, road: 1, deg: 0, bodyK: lp(.5, .85, sm(W.car, 14.4, x)), beam: .06, lamps: .16, fire: 0 }; }, { mb: 3, shutter: 1 / 50, cam: () => { c.w.P.eng.w.visible = false; } });
      title(); const q = K.project(c.w.g.localToWorld(V(Auto.CAR.eng - 1, 6.4, 0)), c.w.cam), a = ap(t, 14.25, .25) * (1 - ap(t, 15.75, .2)); if (a > 0) { ctx.save(); ctx.globalAlpha = cl(a * 1.5); ctx.font = `900 ${(210 + 12 * Math.sin(t * 9)) * E.outBack(cl(a))}px ${L.FONT_D}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 14; ctx.strokeStyle = 'rgba(120,60,4,.95)'; ctx.fillStyle = '#fff'; ctx.shadowColor = ORANGE; ctx.shadowBlur = 50; const qx = cl(q[0], 170, 800); const qy = Math.max(q[1] - 50, 560); ctx.strokeText('?', qx, qy); ctx.fillText('?', qx, qy); ctx.restore(); }
    } else if (t < W.oil) {
      shoot(ctx, t, [[W.fuel, [-2.9, -1.1, 3.9], [-1.25, -.75, .25], 36], [16.9, [-2.2, -.7, 4.1], [-.95, -.55, .2], 35], [W.oil, [-1.2, -.5, 3.7], [-.6, -.45, .2], 34]], (x) => ({ th: x * 8, flow: 1, flowK: [.7, 1.6], fuel: 1, rate: 1.5, hl: [.6, .6, .6] }), { mb: 3, shutter: 1 / 50 });
      title(); hbar(ctx, 80, 372, 770, 74, lp(.18, 1, E.outCubic(cl((t - 16.45) / 1.0))), lab(sc, 0), ap(t, 16.2, .25), { lo: '#37e07a', hi: '#ff3b30' });
    } else if (t < W.vote) {
      const th = (x) => 1.0 + (x - W.oil) * 1.9, w = shoot(ctx, t, (x, b) => { const a = b.apex(1), u = sm(W.oil, W.vote, x); return [[0, [a[0] * .72 + .12, a[1] * .80 + lp(.30, .05, u), lp(2.7, 2.15, u)], [a[0] * .97 + .02, a[1] * .97 - .10, .3], 31], [1, [0, 0, 5], [0, 0, 0], 30]]; }, (x) => ({ th: th(x), oil: ap(x, W.oil + .05, .3), flow: .4, fire: .8, gas: .55 }), { mb: 2, bloom: { strength: .22, threshold: 2.0 }, dof: () => ({ focus: 2.05, range: .6, max: 8 }) });
      title(); const a = w.b.apex(1); call(ctx, w.cam, V(a[0] * .955, a[1] * .955, .40), { lx: 70, ly: 1010, side: 'left', elbow: 'v', text: lab(sc, 2), color: ORANGE, size: 52 }, ap(t, 17.95, .3)); chip(ctx, 80, 1185, lab(sc, 1).toUpperCase(), ap(t, 18.35, .22), RED, 62, 'rgba(90,8,6,.9)');
    } else {
      shoot(ctx, t, [[W.vote, [1.9, .7, 6.6], [-.1, -.1, 0], 36], [20.4, [.2, .5, 6.9], [-.1, -.1, 0], 36], [W.back, [-1.2, .8, 6.0], [-.05, 0, 0], 35], [T1, ...CAM0]], (x) => ({ th: thE(x), flow: 1 }), { mb: 4, shutter: 1 / 45, shake: () => .004 });
      title(); const o = 1 - ap(t, W.back, .25), btn = (x, y, w, txt, col, k, tap) => { if (k <= 0) return; const b = E.outBack(cl(k)), pr = Math.exp(-Math.pow((t - tap) / .1, 2)); ctx.save(); ctx.globalAlpha = cl(k * 2) * o; ctx.translate(x, y); ctx.scale((.7 + .3 * b) * (1 - .08 * pr), (.7 + .3 * b) * (1 - .08 * pr)); ctx.shadowColor = col; ctx.shadowBlur = 46; ctx.fillStyle = col; L.rr(ctx, -w / 2, -68, w, 136, 40); ctx.fill(); ctx.shadowBlur = 0; ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 5; L.rr(ctx, -w / 2, -68, w, 136, 40); ctx.stroke(); ctx.fillStyle = '#fff'; ctx.font = `900 66px ${L.FONT_D}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(txt, 0, 5); ctx.restore(); };
      btn(260, 1165, 370, lab(sc, 3).toUpperCase(), '#12a150', ap(t, 19.35, .22), 19.7); btn(670, 1165, 400, lab(sc, 4).toUpperCase(), '#e0241b', ap(t, 20.35, .22), 20.8);
    }
  } };

  window.SCENES = { S1, S2, S3, S4 };
  window.SCENE_TRANS = { 'S1>S2': { type: 'cut' }, 'S2>S3': { type: 'cut' }, 'S3>S4': { type: 'cut' } };
})();
