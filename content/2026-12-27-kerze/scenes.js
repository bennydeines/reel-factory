/* 2026-12-27 Kerze: light the smoke, the flame jumps back to the wick. Look "Echt". */
(function () {
  const T = THREE, V = K.V, L0 = L.lerp, { mk, out, inn, io, drift, at, look, mix } = RG, S = window.SCENES = {}, SH = 1 / 60, c1 = L.clamp;
  window.SCENES_READY = E.ready; window.CAP_STYLE = 'klar'; window.SCENE_NO_CAP = ['S1']; window.SCENE_CAP_Y = { S2: 1470, S3: 1470, S4: 1470, S5: 1470, S6: 1470 };
  // one room per camera direction; table far below the rim
  const W = (id, turn, o = {}) => mk('W' + id, () => { const s = new T.Scene(); E.studio(s, o.room || 'raum1', { turn, blur: o.blur == null ? 2.2 : o.blur }); const w = KZ.world(s, { H: 4.4, half: o.half }), tb = new T.Mesh(new T.PlaneGeometry(70, 50), E.surface('wood_table_worn', [7, 5])); tb.rotation.x = -Math.PI / 2; tb.position.set(0, -4.4, -6); tb.receiveShadow = true; s.add(tb); w.cam = K.cam(o.fov || 27); return w; });
  const shot = (ctx, w, sc, st, t, d, A, B, o = {}) => { const u = o.u ? o.u(t / d) : drift(t / d); look(w.cam, mix(A[0], B[0], u), mix(A[1], B[1], u), { t, hits: o.hits || [], roll: L0(o.r0 || 0, o.r1 || 0, u) }); w.cam.updateMatrixWorld(true); E.shot(ctx, w, sc, { ap: .06, gap: .35, box: 5, center: V(0, -.3, 0), dim: .36, bg: 1.0, defocus: .010, exposure: 1.05, shutter: SH, lightTurn: .42, ...o.s, pose: (x) => { KZ.play(w, st, x); if (o.pose) o.pose(x, x - sc.t + t); } }); };
  // match that comes in from the right, stays at the smoke, leaves again: [t in, t there, t away]
  const match = (a, b, c, y, x = .30, h = 1.2) => (t) => { if (t < a || t > c + .7) return null; const i = 1 - out((t - a) / (b - a)), e = inn((t - c) / .6); return [x + 4.5 * i + 5 * e, y + .9 * i + .8 * e, .10, .30 - .1 * i, h, .15, -.25 * (i > .02 ? c1(i * 3) : 0) - .3 * c1(e * 3)]; };
  const TITLE = (ctx, sc) => E.title(ctx, ['Kerze anzünden,', '*ohne* den Docht', 'zu berühren'], { y: 300, size: 108, a: sc.t + .4 });

  S.S1 = { draw(ctx, p, lt, sc) { at(lt, [
    [0, (t, d) => shot(ctx, W('a', .635), sc, { id: 'a', seed: 3, smoke: -4, rm: { y0: 2.3, y1: 5.2 },  front: [.46, .80, 2.75], match: match(-.5, .42, .62, 2.62) }, t, d, [[.9, 2.9, 16.2], [.15, 2.15, 0]], [[.3, 2.4, 13.6], [.10, 1.85, 0]], { hits: [[.80, .03]], r0: .02, r1: -.01 })],
    [1.34, (t, d) => shot(ctx, W('b', .675), sc, { id: 'b', seed: 5, smoke: -3, rm: { V: 2.4, y0: 2.6, y1: 5.5 }, front: [1.42, 2.20, 3.3] }, t, d, [[-1.4, 1.7, 9.4], [.10, 1.75, 0]], [[.4, 1.4, 8.2], [.05, .95, 0]], { u: (u) => io(u * 1.15), hits: [[.86, .04]], r0: -.04, r1: .02, s: { bg: 0.43 } })],
    [2.40, (t, d) => shot(ctx, W('b2', .58), sc, { id: 'b2', lit0: 1, smoke: 1e6 }, t, d, [[.5, .2, 4.4], [.09, .75, 0]], [[-.3, .5, 4.9], [.07, .85, 0]], { r0: .05, r1: .01, s: { bg: .30, exposure: .8 } })]], sc.dur); TITLE(ctx, sc); } };

  S.S2 = { draw(ctx, p, lt, sc) { at(lt, [
    [0, (t, d) => shot(ctx, W('c', .665), sc, { id: 'c', seed: 8, lit0: 1, blow: [3.50, 1] }, t, d, [[-.6, 1.9, 9.6], [.1, .62, 0]], [[.2, 1.6, 8.2], [.2, .70, 0]], { r0: -.02, r1: .02, s: { shutter: 1 / 160 } })],
    [1.30, (t, d) => shot(ctx, W('d', .60), sc, { id: 'c', seed: 8, lit0: 1, blow: [3.50, 1] }, t, d, [[1.1, 1.0, 4.6], [.08, .24, 0]], [[.3, 1.1, 5.2], [.10, .66, 0]], { r0: .05, r1: -.01, s: { bg: 0.21, dim: .6, ap: .045 } })],
    [2.20, (t, d) => shot(ctx, W('e', .635), sc, { id: 'e', rm: { y0: 2.3, y1: 5.2 }, seed: 11, smoke: 1.0, match: match(5.0, 5.95, 99, 2.50) }, t, d, [[1.6, 2.7, 12.4], [.4, 1.6, 0]], [[.5, 2.4, 11.2], [.2, 1.55, 0]], { r0: .04, r1: 0 })]], sc.dur); } };

  S.S3 = { draw(ctx, p, lt, sc) { at(lt, [
    [0, (t, d) => shot(ctx, W('f', .70), sc, { id: 'f', seed: 14, smoke: 3.4, rm: { V: 2.6, y0: 2.1, y1: 5 }, front: [6.34, 7.00, 2.5], match: match(5.0, 6.1, 6.62, 2.38) }, t, d, [[.2, 1.6, 8.6], [.2, 1.85, 0]], [[-.5, 1.2, 7.4], [.08, .85, 0]], { u: (u) => io(u * 1.2), hits: [[.80, .05]], r0: .01, r1: -.03, s: { bg: 0.37 } })],
    [1.22, (t, d) => shot(ctx, W('g', .68), sc, { id: 'g', rm: { y0: 2.3, y1: 5.2 }, seed: 17, smoke: 4.6, front: [7.42, 7.72, 2.4] }, t, d, [[1.6, 4.6, 6.6], [.08, .50, 0]], [[.8, 3.9, 6.2], [.06, .55, 0]], { hits: [[.30, .05]], r0: .05, r1: .0, s: { center: V(0, -.4, 0) } })]], sc.dur); } };

  const HF = (t) => KZ.sway([.09, -.02, .01], KZ.HF, t);
  S.S4 = { draw(ctx, p, lt, sc) { const ST = { id: 'h', lit0: 1, smoke: 1e6 }; at(lt, [
    [0, (t, d) => { const w = W('h', .655, { half: 1 }); shot(ctx, w, sc, ST, t, d, [[-2.6, 1.5, 9.8], [0, .10, 0]], [[-.7, .6, 6.4], [0, -.12, 0]], { u: (u) => io(u * .95 + .05), r0: -.05, r1: 0, pose: (x) => w.c.userData.flow(x, .22), s: { bg: 0.43, exposure: .92 } }); }],
    [1.42, (t, d) => { const w = W('h', .655, { half: 1 }); shot(ctx, w, sc, ST, t, d, [[.75, .25, 2.9], [.02, -.40, 0]], [[.25, .10, 2.55], [.02, -.08, 0]], { r0: .05, r1: -.02, pose: (x) => w.c.userData.flow(x, .32), s: { bg: 0.33, exposure: .72, ap: .03 } }); }],
    [2.92, (t, d) => { const w = W('j', .675); shot(ctx, w, sc, { id: 'j', lit0: 1, smoke: 1e6 }, t, d, [[-.35, .55, 2.9], [.08, .30, 0]], [[.25, .75, 3.3], [.09, .62, 0]], { r0: -.04, r1: .01, pose: (x) => vapour(w, x), s: { bg: 0.2, exposure: .50, ap: .03 } }); }],
    [3.98, (t, d) => { const w = W('k', .665); shot(ctx, w, sc, { id: 'k', lit0: 1, smoke: 1e6 }, t, d, [[.9, .9, 6.2], [.08, .95, 0]], [[-.3, 1.5, 8.8], [.05, .80, 0]], { u: (u) => out(u), r0: .03, r1: -.01, s: { exposure: .85 } }); }],
    [4.72, (t, d) => shot(ctx, W('k2', .60), sc, { id: 'k2', lit0: 1, smoke: 1e6 }, t, d, [[-2.6, -.5, 10.6], [0, .35, 0]], [[-1.0, -.2, 11.6], [0, .45, 0]], { r0: .05, r1: .0, s: { bg: .30 } })]], sc.dur); } };
  // hot wax vapour inside the dark zone of the flame
  const vapour = (w, x) => { const v = w.vap || (w.vap = (() => { const q = KZ.smoke({ seed: 2, start: 5, V: 1.5, y0: .1, y1: 1.2, A: .5, r: .05, life: .75, rows: 90 }); w.s.add(q); return q; })()); v.visible = true; v.userData.at(x, { k: 3.2, col: [.75, .62, .50] }); };

  S.S5 = { draw(ctx, p, lt, sc) { at(lt, [
    [0, (t, d) => shot(ctx, W('l', .60), sc, { id: 'l', seed: 21, lit0: 1, blow: [14.12, -1] }, t, d, [[1.2, 2.2, 11.4], [-.1, 1.1, 0]], [[.3, 2.2, 12.4], [0, 1.45, 0]], { r0: .02, r1: -.02, s: { bg: 0.43, shutter: 1 / 160 } })],
    [1.16, (t, d) => shot(ctx, W('m', .665), sc, { id: 'm', seed: 24, smoke: 10, rm: { A: 3.0, y0: .1, y1: 2.6 } }, t, d, [[-1.0, 2.6, 12.4], [.1, 2.2, 0]], [[.7, 4.2, 11.0], [.2, 4.0, 0]], { u: (u) => io(u), r0: -.05, r1: .04, s: { bg: 0.54, dim: .6 } })],
    [2.30, (t, d) => shot(ctx, W('n', .665), sc, { id: 'l', seed: 21, lit0: 1, blow: [14.12, -1] }, t, d, [[-.6, .85, 4.1], [.09, .26, 0]], [[.5, 1.25, 5.4], [.10, .70, 0]], { r0: -.03, r1: .02, s: { bg: 0.21, dim: .6, ap: .045 } })]], sc.dur); } };

  S.S6 = { draw(ctx, p, lt, sc) { const FR = [17.72, 18.52, 5.2]; at(lt, [
    [0, (t, d) => { const y = L0(5.0, .75, io((t - .30) / .92)); look(w0().cam, [.6 - .5 * t, y + .4, 9.2], [.12, y, 0], { t, roll: .02 - .03 * t }); shotAt(ctx, w0(), sc, { id: 'o', seed: 27, smoke: 13, rm: { y0: 1.0, y1: 8, A: 1.3, V: 3.0 }, front: FR, match: match(16.8, 17.55, 17.9, 5.0) }, { bg: .43 }); }],
    [1.30, (t, d) => shot(ctx, W('p', .68), sc, { id: 'p', seed: 30, smoke: 15, front: [18.60, 18.80, 1.9] }, t, d, [[-.9, 1.0, 4.6], [.08, .45, 0]], [[-.2, 1.3, 6.4], [.06, .62, 0]], { hits: [[.16, .04]], r0: -.04, r1: .01, s: { bg: 0.35 } })],
    [2.10, (t, d) => shot(ctx, W('a', .635), sc, { id: 'q', rm: { y0: 2.3, y1: 5.2 }, seed: 3, lit0: 1, blow: [19.52, 1], match: match(19.9, 20.85, 99, 2.62) }, t, d, [[1.4, 3.1, 15.0], [.15, 2.0, 0]], [[.9, 2.9, 16.2], [.15, 2.15, 0]], { r0: 0, r1: .02, s: { shutter: 1 / 160 } })]], sc.dur); } };
  const w0 = () => W('o', .67), shotAt = (ctx, w, sc, st, s) => { w.cam.updateMatrixWorld(true); E.shot(ctx, w, sc, { ap: .06, gap: .35, box: 5, center: V(0, -.3, 0), dim: .36, bg: .5, defocus: .010, exposure: 1.05, shutter: SH, lightTurn: .42, ...s, pose: (x) => KZ.play(w, st, x) }); };
})();
