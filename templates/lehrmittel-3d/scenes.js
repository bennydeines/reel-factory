/* scenes.js - proof frames "Lehrmittelsammlung": brain, 2 % of the weight, 20 % of the energy */
(function () {
  const T = THREE, V = K.V, cl = L.clamp, Q = new URLSearchParams(location.search), N = +(Q.get('n') || 48); let W_ = {};
  const chalk = (g, txt, x, y, s, o = {}) => { g.save(); g.translate(x, y); g.rotate(o.rot || 0); g.font = `${s}px "Reenie Beanie"`; g.textAlign = o.align || 'center'; g.fillStyle = g.strokeStyle = o.col || '#fbf9f1'; g.lineWidth = s * .042; g.lineJoin = 'round'; g.fillText(txt, 0, 0); g.strokeText(txt, 0, 0); g.restore(); };
  const line = (g, pts, w, col = '#fbf9f1') => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(...pts[0]); for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i]; g.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); } g.lineTo(...pts[pts.length - 1]); g.stroke(); };
  const mk = (id, f) => W_[id] || (W_[id] = f());
  const cap = (ctx, sc, y) => { const c = (sc.onscreen || '').split('|'); P.label(ctx, c[0], { act: c[1] ? +c[1] : -1, y }); };
  const S = window.SCENES = {};
  // S1 brain on the kitchen scale, statement in chalk
  S.S1 = { draw(ctx, p, lt, sc) { const w = mk('S1', () => { const s = new T.Scene(); P.studio(s, { winAt: [.35, 2.5, -.6], win: [5.0, 6.6], patch: [-.15, 3.95, -4.6, 5.3, 2.0] }); LM.room(s, { by: 1.0, draw: (g) => { const cx = 1536; chalk(g, '2% vom Gewicht,', cx - 62, 1172, 166, { rot: -.02 }); chalk(g, '20% der Energie', cx - 56, 1322, 176, { rot: -.012, col: '#ffd07a' }); line(g, [[cx - 400, 1354], [cx - 90, 1343], [cx + 100, 1355], [cx + 300, 1338]], 11, '#ffd07a'); } });
      const sca = LM.scale(); s.add(sca); sca.rotation.y = -.10; const b = LM.brain(); sca.add(b); b.position.set(0, 2.565, -.14); b.rotation.set(.05, .95, .03); sca.userData.set(1.4); return { s, b, cam: K.cam(27) }; });
    w.cam.position.set(1.0, 3.1, 14.4); w.cam.lookAt(.20, 1.68, 0); P.shot(ctx, { scene: w.s, camera: w.cam, t: sc.t, n: N, focus: 14.9, ap: .042, center: V(0, 2.2, -1.8), box: 6.4, exposure: 1.62 }); cap(ctx, sc, 1420); } };
  // S2 five sugar cubes, one of them for the brain
  S.S2 = { draw(ctx, p, lt, sc) { const w = mk('S2', () => { const s = new T.Scene(); P.studio(s, { winAt: [.8, 1.2, 0] }); LM.room(s, { by: 1.3 }); const b = LM.brain(); b.position.set(.35, .72, -2.5); b.rotation.set(0, .9, 0); s.add(b);
      [[-.60, -.16, .14], [-.23, -.10, -.10], [.14, -.17, .22], [.52, -.12, -.16]].forEach(([x, z, r], i) => { const c = LM.sugar(11 * i + 3); c.position.set(x, .168, z); c.rotation.y = r; s.add(c); }); const c = LM.sugar(91, 0x7d1d10); c.position.set(-.22, .168, .46); c.rotation.y = .5; s.add(c); const f = LM.flag('fürs Gehirn', { h: .58, fh: .165 }); f.position.set(-.24, .30, .46); f.rotation.set(0, .1, -.05); s.add(f);
      const gm = P.std({ color: 0xece9e0, roughness: .4 }); for (let i = 0; i < 160; i++) { const r = .3 + .7 * L.hash(i, 5); s.add(K.box(.010 * r, .008 * r, .010 * r, gm, { p: [.05 + (L.hash(i, 1) - .5) * 1.8 * L.hash(i, 6), .004, .25 + (L.hash(i, 2) - .5) * 1.3], r: [0, i, 0], rad: .0015 })); } return { s, cam: K.cam(26) }; });
    w.cam.position.set(-.55, 1.45, 6.2); w.cam.lookAt(.02, .36, 0); P.shot(ctx, { scene: w.s, camera: w.cam, t: sc.t, n: N, focus: 5.85, ap: .060, center: V(0, .8, -1.4), box: 4.4, exposure: 1.4 }); cap(ctx, sc, 1384); } };
  // S3 back of the head: visual cortex with a paper flag
  S.S3 = { draw(ctx, p, lt, sc) { const w = mk('S3', () => { const s = new T.Scene(); P.studio(s, { winAt: [.4, 1.2, 0] }); LM.room(s, { by: 1.3 }); const b = LM.brain(); b.position.set(0, .73, 0); b.rotation.set(0, 2.5, 0); s.add(b); const f = LM.flag('Sehen', { h: .5, fh: .2 }); s.add(f); return { s, b, f, cam: K.cam(26) }; });
    w.s.updateMatrixWorld(true); const q = w.b.localToWorld(V(-.22, .08, -.80)); w.f.position.copy(q).add(V(.01, -.03, .02)); w.f.rotation.set(.45, .15, -.25);
    w.cam.position.set(-1.3, 1.75, 4.3); w.cam.lookAt(q.x + .08, q.y - .05, q.z); P.shot(ctx, { scene: w.s, camera: w.cam, t: sc.t, n: N, focus: w.cam.position.distanceTo(q), ap: .055, center: V(0, .7, 0), box: 3.0, exposure: 1.3 }); cap(ctx, sc, 1384); } };
  // S4 cut in half on a stand
  S.S4 = { draw(ctx, p, lt, sc) { const w = mk('S4', () => { const s = new T.Scene(); P.studio(s, { winAt: [.8, 1.6, -1] }); LM.room(s, { by: 1.0 }); const f = LM.foot(1.6); f.position.set(.10, 0, -.42); s.add(f); const fl = LM.flag('der Balken', { h: .62, fh: .19 }); fl.rotation.set(.5, .12, .10); s.add(fl); const b = LM.brain({ half: 1, only: (k, side) => side === 'L' && k !== 'nerve' }); b.position.set(0, 1.70, 0); b.rotation.set(0, -Math.PI / 2 + .22, 0); s.add(b); b.updateMatrixWorld(true); fl.position.copy(b.localToWorld(V(.03, .268, .10))); return { s, b, cam: K.cam(27) }; });
    w.cam.position.set(.4, 2.1, 6.9); w.cam.lookAt(0, 1.25, 0); P.shot(ctx, { scene: w.s, camera: w.cam, t: sc.t, n: N, focus: 6.9, ap: .06, center: V(0, 1.4, -1), box: 4.6, exposure: 1.32 }); cap(ctx, sc, 1384); } };
  window.SCENE_TRANS = {};
})();
