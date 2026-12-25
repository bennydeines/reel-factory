/* 2026-12-26 Sicherheitsgurt "Klack": buckle, retractor, ball sensor, hill. Look "Echt". */
(function () {
  const T = THREE, V = K.V, cl = L.clamp, lerp = L.lerp, TAU = Math.PI * 2, { mk, out, inn, io, drift, at, look, mix } = RG, S = window.SCENES = {}, M = E.M, SH = 1 / 60;
  window.SCENES_READY = E.ready; window.CAP_STYLE = 'klar'; window.SCENE_NO_CAP = ['S1']; window.SCENE_CAP_Y = { S2: 1470, S3: 1470, S4: 1470, S5: 1470, S6: 1470 };
  const KLACK = 11.16, BRAKE = 6.05, q0 = TAU / 26, END = 52.4 * Math.PI / 180, DX = GU.LOCK;
  // worlds
  const reelW = (id = 'R', room = 'werkstatt', turn = .25) => mk(id, () => { const s = new T.Scene(); E.studio(s, room, { turn, blur: 5 }); const g = new T.Group(), r = GU.reel(); g.add(r); s.add(g); return { s, g, r, cam: K.cam(27) }; });
  const carW = (id, turn, f, fov = 46) => mk(id, () => { const s = new T.Scene(); E.studio(s, 'yaris', { turn, blur: 0 }); return { s, ...f(s), cam: K.cam(fov) }; });
  const buckW = () => carW('D', .42, (s) => { const b = GU.buckle(); s.add(b); b.rotation.set(-.12, .15, 0); return { b }; }, 30), strap = (s) => ({ b: ST.ribbon(s, E.webbing(), 1.0, .028, 90) });
  const trimW = () => mk('TR', () => { const s = new T.Scene(); E.studio(s, 'yaris', { turn: .30, blur: 5 }); const g = new T.Group(), r = GU.reel(), p = GU.trim(); g.add(r, p); s.add(g); return { s, g, r, p, cam: K.cam(27) }; });
  const probe = (w) => () => { const u = w.r.userData; w.s.updateMatrixWorld(true); return [u.ball.getWorldPosition(V(0, 0, 0)), [u.ball], [M.chrom()]]; };
  // time functions (global seconds): ball, spool, everything follows from them
  const v = (t) => t < BRAKE ? 1.6 : 4.2, turnRaw = (t) => t < BRAKE ? 1.6 * t : 1.6 * BRAKE + 4.2 * (t - BRAKE), e0 = turnRaw(KLACK), FIX = Math.round((e0 - END) / q0) * q0 + END - e0;
  const ballAt = (t) => { const a = t - KLACK, idle = t < 6.5 ? .010 * Math.sin(t * 9) : 0; if (a >= 0) return DX - .02 * Math.exp(-9 * a) * Math.abs(Math.sin(38 * a)); return idle + DX * (.34 * io((t - 6.5) / 1.05) + .24 * io((t - 7.65) / 1.0) + .42 * inn((a + .17) / .17)); };
  const spin = (t) => { const a = t - KLACK; return (a < 0 ? turnRaw(t) : e0 + .035 * Math.exp(-11 * a) * Math.sin(46 * a)) + FIX; };
  const mech = (w) => (x) => { const u = spin(x); w.r.userData.set({ turn: u, dx: ballAt(x), run: u * .9, wave: x < KLACK ? .02 * Math.sin(x * 9) : .10 * Math.exp(-5 * (x - KLACK)) * Math.sin(40 * (x - KLACK)) }); };
  const R0 = { ap: .055, box: 3.6, center: V(0, 1.8, -.8), exposure: 1.15, shutter: SH };
  // braking car: interior dives, belt goes tight
  const brake = (w, t, t0, o, ctx, sc) => { const k = t - t0, j = k < 0 ? 0 : Math.exp(-5 * k) * Math.sin(26 * k), dive = k < 0 ? 0 : out(k / .14) - .4 * io((k - .25) / .5); look(w.cam, [0, .05 - .05 * dive, -.12 * dive], [o.x || -.42, (o.y || -.06) - .42 * dive, -2], { t, roll: .02 + .02 * j }); E.shot(ctx, w, sc, { focus: 1.6, ap: .03, defocus: .0018 + .0035 * Math.abs(j), box: 3, center: V(0, 0, -1.6), exposure: 1.5, bg: .46, lightTurn: .45, shutter: SH, ...o.s, pose: (x) => { const y = x - sc.t + t - t0, s = y < 0 ? 0 : out(y / .12), z = y < 0 ? 0 : .05 * Math.exp(-6 * y) * Math.sin(40 * y); w.b.userData.set(o.pts.map(([a, b, c], i) => [a + z * (i === 2), b + s * [0, .06, .14, .1, 0][i], c]), o.dir, Math.min(x, x - y) * 1.1); } }); };
  const PF = [[1.62, 1.5, -1.5], [1.20, .55, -1.75], [.76, -.32, -1.85], [.20, -1.12, -1.75], [-.6, -2.0, -1.4]], DF = [[.6, -.45, .4], [.62, -.45, .42], [.65, -.45, .42], [.62, -.45, .45], [.6, -.4, .5]];
  const TITLE = (ctx, sc) => E.title(ctx, ['Woher weiß dein', 'Gurt, dass du', '*bremst?*'], { y: 330, size: 112, a: sc.t + .4 });
  const buckleShot = (ctx, sc, t, d, f, A, B, o = {}) => { const w = buckW(), u = o.u == null ? drift(t / d) : o.u; look(w.cam, mix(A[0], B[0], u), mix(A[1], B[1], u), { t, hits: o.hits || [], roll: lerp(o.r0 || 0, o.r1 || 0, u) }); E.shot(ctx, w, sc, { ap: .09, defocus: .016, box: 4.6, center: V(0, 1.6, 0), exposure: 1.5, pose: f(w), shutter: SH }); };
  const CA = [[2.9, 3.0, 9.4], [0, 1.35 + .75, 0]], CB = [[1.5, 2.3, 8.0], [0, 1.0 + .75, 0]];   // object sits in the lower half: title above

  S.S1 = { draw(ctx, p, lt, sc) { at(lt, [
    [0, (t, d) => { const IN = .44; buckleShot(ctx, sc, t, d, (w) => (x) => { const k = cl(x / IN), a = x - IN; w.b.userData.set({ out: a < 0 ? 1.45 * (1 - k ** 1.7) : .05 * Math.exp(-16 * a) * Math.sin(60 * a), wave: a < 0 ? .1 * (1 - k) : .10 * Math.exp(-7 * a) * Math.sin(34 * a), press: a < 0 ? .05 * cl((k - .8) / .2) : .05 * Math.exp(-20 * a) }); }, CA, CB, { hits: [[IN, .05]], r0: .07, r1: .02 }); }],
    [1.30, (t) => brake(carW('B', .625, strap, 58), t, .22, { pts: PF, dir: DF }, ctx, sc)]], sc.dur); TITLE(ctx, sc); } };

  S.S2 = { draw(ctx, p, lt, sc) { at(lt, [
    [0, (t, d) => { const w = trimW(), u = drift(t / d), k = inn((t - .62) / .42, 2.4); look(w.cam, mix([4.6, 5.2, 14.0], [2.6, 3.7, 11.6], io(t / d)), mix([-.5, 3.9, 0], [0, 1.30, 0], io((t - .35) / .9)), { t, roll: lerp(-.03, .02, u) }); E.shot(ctx, w, sc, { ...R0, box: 5.5, center: V(0, 2.5, 0), exposure: 1.5, pose: (x) => { const y = x - sc.t + t, q = inn((y - .62) / .42, 2.4); w.p.position.set(-11 * q, -1.2 * q, 1.5 * q); w.p.rotation.set(0, -.5 * q, .22 * q); const uu = spin(x); w.r.userData.set({ turn: uu, dx: ballAt(x), run: uu * .9, trim: 1, wave: .03 * Math.sin(x * 7) }); }, probe: probe(w) }); }],
    [1.32, (t, d) => { const w = reelW(), u = io(t / d * .9 + .1); look(w.cam, mix([3.6, 2.2, 8.0], [1.0, 1.05, 4.3], u), mix([0, .42, 0], [.10, -.02, 0], u), { t, roll: lerp(-.03, .03, u) }); E.shot(ctx, w, sc, { ...R0, pose: mech(w), probe: probe(w) }); }]], sc.dur); } };

  const PS = [[-1.70, 1.45, -1.5], [-1.10, .62, -1.75], [-.55, -.20, -1.85], [.10, -1.05, -1.75], [.9, -1.9, -1.4]], DS = PS.map(() => [.62, .45, .42]);
  S.S3 = { draw(ctx, p, lt, sc) { at(lt, [
    [0, (t) => brake(carW('B2', .20, strap, 60), t, BRAKE - 5.37 - .30, { pts: PS, dir: DS, x: .30, s: { bg: .8, lightTurn: .2 } }, ctx, sc)],
    [1.10, (t, d) => { const w = reelW(), u = drift(t / d); look(w.cam, mix([-1.3, .95, 4.4], [.55, .80, 4.0], u), mix([.02, .18, 0], [.22, .22, 0], u), { t, roll: lerp(-.05, .02, u) }); E.shot(ctx, w, sc, { ...R0, pose: mech(w), probe: probe(w) }); }],
    [2.22, (t, d) => { const w = reelW(), u = drift(t / d); look(w.cam, mix([2.9, .35, 4.6], [2.1, .75, 4.4], u), mix([.15, .50, 0], [.20, .72, 0], u), { t, roll: lerp(.06, .01, u) }); E.shot(ctx, w, sc, { ...R0, pose: mech(w), probe: probe(w) }); }]], sc.dur); } };

  S.S4 = { draw(ctx, p, lt, sc) { at(lt, [
    [0, (t, d) => { const w = reelW(), u = drift(t / d); look(w.cam, mix([2.9, 2.6, 4.2], [1.3, 1.7, 3.6], u), mix([.35, .74, 0], [.42, .62, 0], u), { t, roll: lerp(.10, .03, u) }); E.shot(ctx, w, sc, { ...R0, pose: mech(w), probe: probe(w) }); }],
    [1.45, (t, d) => { const w = reelW(), u = drift(t / d), h = KLACK - 8.98 - 1.45; look(w.cam, mix([-.6, 1.1, 5.4], [.45, 1.0, 4.6], u), mix([.15, .62, 0], [.25, .66, 0], u), { t, hits: [[h, .05]], roll: lerp(-.05, .02, u) }); E.shot(ctx, w, sc, { ...R0, pose: mech(w), probe: probe(w) }); }],
    [2.72, (t, d) => { const w = reelW(), u = drift(t / d); look(w.cam, mix([-3.6, 2.6, 10.4], [-1.6, 2.4, 12.4], u), mix([0, .85, -.5], [-.1, .95, -.5], u), { t, hits: [[.02, .04]], roll: lerp(.05, -.02, u) }); E.shot(ctx, w, sc, { ...R0, pose: (x) => { const a = x - sc.start - 2.72; w.r.userData.set({ turn: e0 + FIX + .03 * Math.exp(-6 * a) * Math.sin(36 * a), dx: DX, run: 3 + .06 * Math.exp(-6 * a) * Math.sin(36 * a), wave: .14 * Math.exp(-4 * a) * Math.sin(34 * a) }); }, probe: probe(w) }); }]], sc.dur); } };

  // S5: stuck belt, car on a hill, tilted sensor
  const hill = () => mk('H', () => { const s = new T.Scene(); E.studio(s, 'hang', { turn: HT, blur: 2.2 }); const g = new T.Group(); s.add(g); g.rotation.z = -.36; const pl = (w, h, m, p, rx) => { const q = new T.Mesh(new T.PlaneGeometry(w, h, 40, 8), m); q.rotation.x = -Math.PI / 2 + (rx || 0); q.position.set(...p); q.receiveShadow = true; g.add(q); return q; };
    pl(80, 19, E.surface('asphalt_02', [20, 5], { color: 0xb9b9b9 }), [0, 0, 5.7]); const gr = E.surface('leafy_grass', [22, 4], { color: 0xa9b88a }); pl(80, 16, gr, [0, .85, -11.7], .10); const kerb = E.mat({ color: 0x9a978f, rough: .9, gr: .002, gk: 3, scr: 0, dust: .2 }); for (let i = -20; i < 21; i++) g.add(K.mesh(new T.RoundedBoxGeometry(.985, .30, .16, 2, .02), kerb, { p: [i, .0, -3.75] }));
    const c = E.model('covered_car'); c.rotation.y = Math.PI / 2; c.position.set(0, 0, -2.3); g.add(c); return { s, g, c, cam: K.cam(30) }; }), HT = +(new URLSearchParams(location.search).get('ht') || .30);
  const TH = 25 * Math.PI / 180, tiltW = () => { const w = reelW('R2', 'werkstatt', .25); return w; }, tiltPose = (w, th) => (x) => { const a = th(x), d = GU.dxOf(Math.abs(a)) * Math.sign(a); w.g.rotation.z = -a; w.g.position.set(.1 - .1 * Math.cos(a) - .9 * Math.sin(a), .9 - .9 * Math.cos(a) + .1 * Math.sin(a), 0); w.r.userData.set({ turn: e0 + FIX, dx: d, run: 3 }); };
  S.S5 = { draw(ctx, p, lt, sc) { at(lt, [
    [0, (t, d) => { const w = trimW(), u = drift(t / d), pull = (y) => { let s = 0; for (const b of [.10, .52, .92]) { const a = y - b; if (a > 0) s += .16 * Math.min(1, a / .05) * Math.exp(-7 * a) * Math.cos(20 * a); } return s; }; w.p.position.set(0, 0, 0); w.p.rotation.set(0, 0, 0); look(w.cam, mix([-3.4, 6.2, 9.4], [-1.6, 5.7, 8.2], u), mix([-.7, 5.0, 1], [-.8, 5.0, 1], u), { t, hits: [[.10, .03], [.52, .03], [.92, .03]], roll: lerp(-.06, .02, u) }); E.shot(ctx, w, sc, { ...R0, box: 5, center: V(-.6, 5, 0), exposure: 1.6, pose: (x) => { const y = x - sc.t + t, s = pull(y); w.r.userData.set({ turn: 0, dx: DX, run: 2 + s, trim: 1, wave: .5 * s }); }, probe: null }); }],
    [1.42, (t, d) => { const w = hill(), u = drift(t / d); look(w.cam, mix([-2.6, 2.0, 13.4], [1.4, 1.8, 11.8], u), mix([.1, .75, -2.3], [.1, .55, -2.3], u), { t, roll: lerp(.02, -.01, u) }); E.shot(ctx, w, sc, { ap: .03, focus: 15.8, box: 8, center: V(0, .5, -2.3), exposure: 1.35, defocus: .0016 }); }],
    [2.62, (t, d) => { const w = tiltW(), u = drift(t / d); look(w.cam, mix([1.6, 1.5, 7.2], [.6, 1.1, 5.8], u), mix([.15, .95, 0], [.22, .72, 0], u), { t, roll: 0 }); E.shot(ctx, w, sc, { ...R0, pose: (x) => tiltPose(w, (y) => TH * out((y - sc.start - 2.62 + .05) / .75))(x), probe: probe(w) }); }]], sc.dur); } };

  S.S6 = { draw(ctx, p, lt, sc) { const Z = 2.38; at(lt, [
    [0, (t, d) => { const w = tiltW(), u = drift(t / d); look(w.cam, mix([-.9, 1.0, 5.4], [.3, .8, 4.6], u), mix([.2, .62, 0], [.12, .35, 0], u), { t }); E.shot(ctx, w, sc, { ...R0, pose: (x) => { const y = x - sc.start; tiltPose(w, (z) => { const a = z - sc.start - .12; return a < 0 ? TH : a < .42 ? TH * (1 - io(a / .42)) : -.10 * Math.exp(-4.5 * (a - .42)) * Math.sin(13 * (a - .42)); })(x); }, probe: probe(w) }); }],
    [1.02, (t, d) => { const w = reelW(), u = drift(t / d); look(w.cam, mix([1.3, .55, 3.4], [-.3, .75, 3.1], u), mix([.10, .24, 0], [.10, .26, 0], u), { t, roll: lerp(.05, -.02, u) }); E.shot(ctx, w, sc, { ...R0, ap: .06, pose: (x) => { const y = x - sc.start - 1.02; w.r.userData.set({ turn: 1.9 * y, dx: .13 * Math.exp(-2.6 * y) * Math.cos(9 * y), run: 1.7 * y }); }, probe: probe(w) }); }],
    [Z, (t, d) => { const k = io(t / d * .92); buckleShot(ctx, sc, t, d, (w) => (x) => { const y = cl((x - sc.start - Z) / (sc.dur - Z)); w.b.userData.set({ out: lerp(3.4, 1.45, out(y, 2)), wave: .1 + .12 * (1 - y) * Math.sin(9 * y) }); }, [[-1.2, 3.4, 11.4], [0, 2.7, 0]], CA, { u: k, r0: -.03, r1: .07 }); }]], sc.dur); } };
})();
