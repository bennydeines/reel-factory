/* regie.js - directing helpers shared by all reels (window.RG): cuts, camera with impact shake, easing, stage. const { at, look, shot, room, when } = RG; */
(function () {
  const T = THREE, K = window.K, P = window.P, LM = window.LM, cl = L.clamp, Q = new URLSearchParams(location.search), N = +(Q.get('n') || 16), W_ = {}, RG = window.RG = {};
  RG.mk = (id, f) => W_[id] || (W_[id] = f());                                                     // scenes are built once per browser
  RG.bp = (x, y, by = 1.0) => [(x + 6.5) * 3072 / 13, (by + 8.2 - y) * 3072 / 13];                 // world x, y -> pixel on the slate board
  RG.when = (sc, word, d = 1) => { const c = sc.tl.captions.find(c => c.start >= sc.start - .3 && c.start < sc.end && c.text.replace(/\*/g, '').includes(word)); if (!c) console.error(`when: no caption with "${word}" in ${sc.id}`); return c ? c.start - sc.start : d; };
  RG.out = (u, p = 3) => 1 - (1 - cl(u)) ** p; RG.drift = (u) => .5 * (1 - (1 - cl(u)) ** 2) + .5 * cl(u);                                      // camera: quick start, but never comes to rest
  RG.inn = (u, p = 3) => cl(u) ** p; RG.io = (u) => { u = cl(u); return u < .5 ? 4 * u ** 3 : 1 - (2 - 2 * u) ** 3 / 2; }; RG.spring = (a, f = 15, d = 3.6) => a <= 0 ? 0 : 1 - Math.exp(-d * a) * Math.cos(f * a);
  RG.at = (lt, cuts, dur) => { let i = cuts.length - 1; while (i > 0 && lt < cuts[i][0] - 1e-4) i--; const e = i + 1 < cuts.length ? cuts[i + 1][0] : dur; cuts[i][1](lt - cuts[i][0], e - cuts[i][0]); };
  // camera with impact shake: hits = [[time, strength], ...]
  RG.look = (c, p, t, o = {}) => { let x = 0, y = 0; for (const [h, A] of o.hits || []) { const a = o.t - h; if (a > 0 && a < .7) { const e = A * Math.exp(-7.5 * a); x += e * Math.sin(58 * a); y += e * Math.cos(47 * a); } } c.up.set(Math.sin(o.roll || 0), Math.cos(o.roll || 0), 0); c.position.set(p[0] + x, p[1] + y, p[2]); c.lookAt(t[0] + x * .6, t[1] + y * .6, t[2]); c.userData.d = c.position.distanceTo(new T.Vector3(...t)); };
  RG.orb = (r, a, y, c = [0, 0, 0]) => [c[0] + Math.sin(a) * r, y, c[2] + Math.cos(a) * r];
  RG.mix = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u);
  RG.shot = (ctx, w, sc, o) => P.shot(ctx, { scene: w.s, camera: w.cam, t: sc.t, n: N, focus: w.cam.userData.d, ap: .045, ...o });
  RG.room = (o, st) => { const s = new T.Scene(); P.studio(s, st); const r = LM.room(s, o); return [s, r]; };
  RG.flagIn = (f, a, y, h = .9, r = 0) => { const k = cl(a / .15); f.visible = a > -.01; f.position.y = y + (1 - k) * h; f.rotation.set(0, .1, r + (a > .15 ? .18 * Math.exp(-5 * (a - .15)) * Math.cos(20 * (a - .15)) : 0)); };
  RG.squash = (a, A = .07) => a > 0 ? A * Math.exp(-8 * a) * Math.cos(24 * a) : 0;
})();
