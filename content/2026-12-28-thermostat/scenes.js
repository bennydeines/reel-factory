/* 2026-12-28 Heizung auf 5: does it get warm faster? Radiator, thermostat cut open, 3 against 5. Look "Echt". Times are global seconds from timeline.json -> words. */
(function () {
  const T = THREE, V = K.V, lerp = L.lerp, cl = L.clamp, { mk, out, inn, io, drift, at, look, mix } = RG, S = window.SCENES = {}, SH = 1 / 60;
  window.SCENES_READY = E.ready; window.CAP_STYLE = 'klar'; window.SCENE_NO_CAP = ['S1']; window.SCENE_CAP_Y = { S2: 1500, S3: 1500, S4: 1500, S5: 1500, S6: 1500 };
  const ramp = (t, a, b, f = io) => f(cl((t - a) / (b - a)));
  // ---- worlds
  const room = (id, o = {}) => mk('room' + id, () => { const s = new T.Scene(); E.studio(s, 'hotelw', { turn: o.turn == null ? .625 : o.turn, blur: 2.2 }); const v = HZ.valve(o.v || {}); s.add(v); const r = HZ.room(s, { plant: 1, ...o }); return { s, v, r, cam: K.cam(o.fov || 30, .5, 400) }; });
  const cut = (id, turn = .125) => mk('cut' + id, () => { const s = new T.Scene(); E.studio(s, 'hotel', { turn, blur: 2.2 }); const v = HZ.valve({ cut: 1 }); s.add(v, HZ.radiator()); return { s, v, cam: K.cam(30, .3, 200) }; });
  // pose(x) is called for every exposure with global time x
  const shot = (ctx, w, sc, t, d, A, B, o = {}) => { const u = o.u ? o.u(t / d) : drift(t / d); look(w.cam, mix(A[0], B[0], u), mix(A[1], B[1], u), { t, hits: o.hits || [], roll: lerp(o.r0 || 0, o.r1 || 0, u) }); E.shot(ctx, w, sc, { ap: .06, box: 6, center: V(1.6, 0, 0), exposure: 1.2, shutter: SH, ...o.s, pose: o.pose }); };
  // ---- one clock for temperature and water, so every cut fits the next
  const integ = (f, a, b) => { const n = Math.ceil((b - a) * 240), q = new Float32Array(n + 1); for (let i = 1; i <= n; i++) q[i] = q[i - 1] + f(a + i / 240) / 240; return (t) => { const x = cl((t - a) / (b - a)) * n, i = Math.min(n - 1, x | 0); return q[i] + (q[i + 1] - q[i]) * (x - i); }; };
  const TOUCH = 9.62, SHUT = 11.27, T3 = (t) => t < TOUCH ? lerp(14.6, 16.6, ramp(t, 8.25, TOUCH, (u) => u * u * (3 - 2 * u))) : 16.6 + 3.4 * ramp(t, TOUCH + .25, SHUT, (u) => u ** 1.5), OPEN = 12.62, T4 = (t) => 19.9 - 5.9 * ramp(t, OPEN - .10, OPEN + .62, (u) => out(u, 2)), CL3 = 17.36, T5 = (t) => t < 16.6 ? 14 : t < CL3 ? 14 + 6 * ramp(t, 16.6, CL3, (u) => u * u * (2 - u)) : 20 + 8 * ramp(t, CL3, 18.95, (u) => u);
  const T53 = (t) => Math.min(20, T5(t)), o = (d, f) => (t) => HZ.state(d, f(t)).o, SP = 3.6, F3 = integ(o(3, T3), 5, 12), F4 = integ(o(3, T4), 11, 15), F53 = integ(o(3, T53), 14, 20), F55 = integ(o(5, T5), 14, 20), idle = (f) => (t) => f(t) + .010 * Math.sin(t * 5.3);
  const valve = (w, d, TT, F) => (x) => w.v.userData.set({ d, T: idle(TT)(x), f: SP * F(x), t: x });
  const deg = (ctx, v, a = 9, y = 400) => E.title(ctx, [`*${Math.round(v)} °C*`], { y, size: 190, a });
  const TITLE = (ctx, sc) => E.title(ctx, ['Heizung auf *5:*', 'Wird es jetzt', '*schneller* warm?'], { y: 300, size: 112, a: sc.t + .4 });
  const L1 = [[11.5, 4.4, 20.5], [1.35, 1.75, 0]], L2 = [[9.2, 3.2, 18.0], [1.75, 1.45, 0]];
  const click = (t, h, A = .05) => t < h ? 0 : A * Math.exp(-15 * (t - h)) * Math.cos(48 * (t - h));

  // ---- S1: dial spins to 5, room
  const D1 = (t) => t < .80 ? lerp(3.7, 5, 1 - (1 - t / .80) ** 1.5) : 5 + click(t, .80, .05);
  S.S1 = { draw(ctx, p, lt, sc) { at(lt, [
    [0, (t, d) => { const w = room('a'); shot(ctx, w, sc, t, d, L1, L2, { hits: [[.80, .05]], r0: .03, r1: -.01, pose: (x) => w.v.userData.set({ d: D1(x) }), s: { box: 8, ap: .16 } }); }],
    [1.39, (t, d) => { const w = room('b', { fov: 34 }); shot(ctx, w, sc, t, d, [[-6, 12, 118], [-20, 13.5, 0]], [[-13, 9, 104], [-17, 11.5, 0]], { r0: .012, r1: -.006, pose: (x) => { w.v.userData.set({ d: 5 }); w.r.userData.snow(x); }, s: { box: 56, center: V(-22, 8, 0), ap: .5 } }); }]], sc.dur); TITLE(ctx, sc); } };

  // ---- S2: the hob
  const hob = (id, pot, kx, kz) => mk('hob' + id, () => { const s = new T.Scene(); E.studio(s, 'hotel', { turn: .5, blur: 2.2 }); const h = HZ.hob(s); h.userData.knobAt(kx, kz); let q = null; if (pot) { q = HZ.pot(); s.add(q); } return { s, h, q, cam: K.cam(32, .5, 200) }; });
  S.S2 = { draw(ctx, p, lt, sc) { at(lt, [
    [0, (t, d) => { const w = hob('a', 0, -1.2, 11.5), n = (x) => 1 + 8 * io((x - 2.80) / .85); shot(ctx, w, sc, t, d, [[-7, 13.5, 27], [.2, .8, 4]], [[-3.5, 11, 24], [0, .8, 4.5]], { r0: -.05, r1: .02, hits: [[.99, .04]], pose: (x) => w.h.userData.set(n(x), .12 + .88 * cl((x - 2.95) / 1.0) ** 1.3), s: { box: 14, center: V(0, 0, 5), ap: .20, bg: .6, focus: 19 } }); }],
    [1.35, (t, d) => { const w = hob('b', 1, 40, 40); shot(ctx, w, sc, t, d, [[-17, 10.5, 30], [0, 4.4, 0]], [[-6, 8.0, 27], [0, 4.9, 0]], { r0: .05, r1: -.01, pose: (x) => { const a = x - 4.05, k = cl(a / .5); w.h.userData.set(9, .55 + .30 * cl(a / .9)); const l = w.q.userData.lid; l.position.y = .10 * k * Math.abs(Math.sin(a * 26)); l.rotation.set(.022 * k * Math.sin(a * 41), 0, .026 * k * Math.sin(a * 33 + 1)); }, s: { box: 13, center: V(0, 2, 0), ap: .22, bg: .5, exposure: 1.3 } }); }]], sc.dur); } };

  // ---- S3: open it: bellows, pin, disc
  S.S3 = { draw(ctx, p, lt, sc) { at(lt, [
    [0, (t, d) => { const w = room('c', { v: { cut: 1, front: 1 } }), f = w.v.userData.front, GO = 5.98; shot(ctx, w, sc, t, d, [[5.6, 2.2, 18.5], [2.0, .35, 0]], [[2.4, 1.2, 15.0], [2.3, .1, 0]], { r0: -.03, r1: .01, hits: [[GO - sc.start, .05]], pose: (x) => { valve(w, 3, T3, F3)(x); const a = cl((x - GO) / .62), k = inn(a, 2.2); f.visible = a < 1; f.position.set(2.6 * k, -7.5 * k - .5 * a, 1.0 * out(a) + 9 * k); f.rotation.set(1.2 * k, -.5 * k, -.55 * k); }, s: { box: 8, ap: .13 } }); }],
    [1.42, (t, d) => { const w = cut('a'); shot(ctx, w, sc, t, d, [[5.6, 1.9, 6.6], [3.75, .05, 0]], [[2.6, .9, 6.0], [3.45, .02, 0]], { r0: .10, r1: -.02, pose: valve(w, 3, T3, F3), s: { box: 4, center: V(3, 0, 0), ap: .05, bg: .55 } }); }],
    [2.87, (t, d) => { const w = cut('a'); shot(ctx, w, sc, t, d, [[3.9, .7, 9.6], [3.2, .55, 0]], [[2.3, .55, 8.2], [2.65, .50, 0]], { r0: -.04, r1: .02, pose: valve(w, 3, T3, F3), s: { box: 4, center: V(2.6, 0, 0), ap: .05, bg: .55 } }); deg(ctx, T3(sc.t), t + .1); }],
    [4.57, (t, d) => { const w = cut('b', .25); shot(ctx, w, sc, t, d, [[2.8, 1.3, 5.6], [1.75, .28, 0]], [[1.2, .9, 5.0], [1.55, .24, 0]], { r0: .08, r1: .0, pose: valve(w, 3, T3, F3), s: { box: 4, center: V(1.6, 0, 0), ap: .045, bg: .5 } }); deg(ctx, T3(sc.t)); }],
    [5.40, (t, d) => { const w = cut('a'); shot(ctx, w, sc, t, d, [[-.9, .9, 6.4], [.1, .45, 0]], [[.2, .6, 5.6], [.25, .42, 0]], { r0: -.05, r1: .0, hits: [[SHUT - sc.start - 5.40, .06]], pose: valve(w, 3, T3, F3), s: { box: 4, center: V(.2, 0, 0), ap: .045, bg: .55 } }); deg(ctx, T3(sc.t)); }]], sc.dur); } };

  // ---- S4: cold room, open at 3
  const lab = (ctx, s, y, a = 9, x = 540) => E.title(ctx, [s], { x, y, size: 104, a });
  S.S4 = { draw(ctx, p, lt, sc) { at(lt, [
    [0, (t, d) => { const w = room('d', { turn: .125, fov: 30, out: 1.35 }); shot(ctx, w, sc, t, d, [[-6, 25, 62], [-17, 24, -6]], [[-10, 21, 50], [-15.5, 21.5, -6]], { r0: -.03, r1: .01, pose: (x) => { w.v.userData.set({ d: 3 }); w.r.userData.snow(x * 1.3); }, s: { box: 34, center: V(-16, 20, -5), ap: .14, exposure: 1.0 } }); deg(ctx, 14, t + .1); }],
    [.95, (t, d) => { const w = cut('b', .25); shot(ctx, w, sc, t, d, [[1.7, .7, 5.4], [.35, .50, 0]], [[-.4, 1.0, 7.0], [.1, .55, 0]], { r0: .06, r1: -.02, hits: [[OPEN - sc.start - .95 + .05, .04]], pose: valve(w, 3, T4, F4), s: { box: 4, center: V(.2, 0, 0), ap: .045, bg: .5 } }); }],
    [2.10, (t, d) => { const w = cut('a'); shot(ctx, w, sc, t, d, [[.2, .9, 18.5], [1.35, .55, 0]], [[1.5, .8, 22.5], [1.7, .7, 0]], { u: (u) => out(u, 2), r0: -.03, r1: .0, pose: valve(w, 3, T4, F4), s: { box: 6, ap: .10, bg: .55 } }); lab(ctx, 'Stufe *3:* ganz offen', 480, t + .12); }]], sc.dur); } };

  // ---- S5: 3 against 5
  const split = (ctx, sc, t, d, A, B, o = {}) => { const w = cut('a'), part = (y0, y1, dy, dd, F, r) => { ctx.save(); ctx.beginPath(); ctx.rect(0, y0, 1080, y1 - y0); ctx.clip(); ctx.translate(0, dy); shot(ctx, w, sc, t, d, A, B, { ...o, hits: r, pose: valve(w, dd, dd === 3 ? T53 : T5, F), s: { box: 6, ap: .10, bg: dd === 5 ? .62 : .45 } }); ctx.restore(); }; part(0, 850, -350, 3, F53, o.h3); part(850, 1920, 330, 5, F55, o.h5); ctx.fillStyle = '#0b0c0e'; ctx.fillRect(0, 845, 1080, 10); };
  S.S5 = { draw(ctx, p, lt, sc) { at(lt, [
    [0, (t, d) => { split(ctx, sc, t, d, [[-.4, 1.0, 21], [1.0, .15, 0]], [[2.6, .7, 26], [1.9, .0, 0]], { r0: .02, r1: 0 }); lab(ctx, 'Stufe *3*', 265, t + .1); lab(ctx, 'Stufe *5*', 965, t + .1); }],
    [1.95, (t, d) => { split(ctx, sc, t, d, [[1.0, 1.1, 19], [1.3, .1, 0]], [[.2, .7, 17], [1.0, .05, 0]], { r0: -.02, r1: .01, h3: [[CL3 - sc.start - 1.95, .07]] }); const T_ = (f) => `${Math.round(f(sc.t))} °C`; lab(ctx, `Stufe *3* · ${T_(T53)}`, 265); lab(ctx, `Stufe *5* · ${T_(T5)}`, 965); }],
    [3.17, (t, d) => { const w = cut('b', .25); shot(ctx, w, sc, t, d, [[4.8, 1.0, 9.4], [3.2, .55, 0]], [[2.4, .7, 8.2], [2.7, .50, 0]], { r0: .05, r1: -.02, pose: valve(w, 5, T5, F55), s: { box: 4, center: V(2.6, 0, 0), ap: .05, bg: .55 } }); deg(ctx, T5(sc.t)); }],
    [3.98, (t, d) => { const w = room('e', { fov: 34 }); shot(ctx, w, sc, t, d, [[-2, 30, 84], [-17, 30, -6]], [[-7, 27, 74], [-17, 27, -6]], { r0: .02, r1: -.01, pose: (x) => { const a = x - sc.start - 3.98; w.v.userData.set({ d: 5 }); w.r.userData.snow(x); w.r.userData.tilt(out((a - .16) / .55, 2.4) * 1.15 + .04 * Math.exp(-6 * Math.max(0, a - .5)) * Math.sin(20 * a) * (a > .5), io(a / .22)); }, s: { box: 44, center: V(-18, 26, -5), ap: .35, exposure: 1.3 } }); deg(ctx, T5(sc.t)); }]], sc.dur); } };

  // ---- S6: back to 3, and somebody turns it up again
  const D6 = (x) => x < 20.02 ? lerp(5, 3, ramp(x, 19.52, 20.02, (u) => io(u))) : 3 + click(x, 20.02, .06), C6 = (x) => { let q = 3; for (const [b, a] of [[21.98, .13], [22.42, .13], [23.02, .14]]) q += a * out((x - b) / .16, 2); const e = Math.max(0, x - (24.16 - .246)); return q + 4.96 * e * e; };
  S.S6 = { draw(ctx, p, lt, sc) { const Z = 3.72; at(lt, [
    [0, (t, d) => { const w = room('a'); shot(ctx, w, sc, t, d, [[5.6, .6, 9.6], [2.9, .35, 0]], [[3.0, 1.1, 8.2], [2.8, .30, 0]], { r0: .07, r1: -.02, hits: [[20.02 - sc.start, .035]], pose: (x) => w.v.userData.set({ d: D6(x) }), s: { box: 5, center: V(2.4, 0, 0), ap: .06 } }); }],
    [1.12, (t, d) => { const w = room('b', { fov: 34 }); shot(ctx, w, sc, t, d, [[-30, 14, 92], [-20, 17, 0]], [[-22, 11, 80], [-18, 13, 0]], { r0: -.015, r1: .01, pose: (x) => { w.v.userData.set({ d: 3 }); w.r.userData.snow(x * .7); }, s: { box: 50, center: V(-22, 10, 0), ap: .45, exposure: 1.3 } }); deg(ctx, 20, t + .1); }],
    [2.36, (t, d) => { const w = room('a'); shot(ctx, w, sc, t, d, [[9.5, 2.6, 8.4], [3.6, .4, 0]], [[8.0, 1.4, 9.0], [3.4, .35, 0]], { r0: -.07, r1: -.01, pose: (x) => w.v.userData.set({ d: C6(x) }), s: { box: 5, center: V(3, 0, 0), ap: .06 } }); }],
    [Z, (t, d) => { const w = room('a'); shot(ctx, w, sc, t, d, [[1.0, 1.0, 17], [2.5, 1.0, 0]], L1, { u: (u) => io(u * .5 + .5) * 2 - 1, r0: -.03, r1: .03, pose: (x) => w.v.userData.set({ d: C6(x) }), s: { box: 8, ap: .16 } }); }]], sc.dur); } };
})();
