/* scenes.js - "100 Zündungen pro Sekunde" (3D). Two worlds: the whole four-cylinder engine (cut along the crank)
   and one cylinder cut across. Everything is a pure function of t. */
(function () {
  const C = L.COL, E = L.E, T = K.T, V = K.V, sm = L.smooth, cl = L.clamp, lp = L.lerp;
  const lab = (sc, i) => String((sc.labels || [])[i] || '').replace(/\*/g, '');
  const ap = (t, t0, d = .6) => cl((t - t0) / d);
  const S = (id) => TL.scenes.find(s => s.id === id);
  const G = Engine.G;

  // ------------------------------------------------------------------ worlds (built once per worker)
  let _a = null, _b = null;
  const four = () => { if (_a) return _a;
    const s = K.stage({ floorY: -1.24, shadow: 4.2, keyPos: [-3.5, 8, 7], glow: 1.25, glowDir: [.1, .1, -1], rim: 2.2 }), e = Engine.build({ n: 4, cut: 'z' }); s.add(e.group);
    const d = K.dust(150, [9, 6, 7, -1.1]); s.add(d); return _a = { s, e, d, cam: K.cam(30) }; };
  const one = () => { if (_b) return _b;
    const s = K.stage({ floor: false, shadow: 3.2, keyPos: [7, 7, 5], glow: 1.5, glowDir: [-1, .08, 0] }), e = Engine.build({ n: 1, cut: 'x', slices: 4 }); s.add(e.group); s.environmentRotation.set(0, Math.PI / 2, 0);
    const air = K.points(420, { order: 11 }), smoke = K.points(320, { puff: true, normal: true, order: 9 }), ember = K.points(120, { order: 12 }), d = K.dust(90, [3, 6, 5, -1.2]); s.add(air, smoke, ember, d);
    const mk = (side) => { const p = Engine.portPath(side); const y = G.deck + .1; const ext = side > 0 ? [[0, y + .43, 1.05], [0, y + .56, 1.5], [0, y + .86, 2.0]] : [[0, y + .42, -1.05], [0, y + .28, -1.45], [0, y - .25, -1.75], [0, y - 1.0, -1.85]]; return new T.CatmullRomCurve3([...p.slice(0, 5), ...ext].map(q => V(...q))); };
    return _b = { s, e, air, smoke, ember, d, inP: mk(1), exP: mk(-1), cam: K.cam(28) }; };

  // ------------------------------------------------------------------ crank angle over time
  // whole engine: 2.5 rev/s, slows down to a crawl on "Wir bremsen die Zeit"
  const RPS = 2.5, T_BR = 3.75;
  const D0 = 243;                                                    // frame 0: cylinder 2 burns
  const degA = (t) => { if (t < T_BR) return D0 + t * RPS * 360; const u = t - T_BR, k = 2.6; return D0 + T_BR * RPS * 360 + RPS * 360 * (1 - Math.exp(-k * u)) / k + 12 * u; };
  // one cylinder: [time, phase]; monotone smooth interpolation
  const key = (t, ks) => { let i = 0; while (i < ks.length - 2 && t >= ks[i + 1][0]) i++; const [t0, a] = ks[i], [t1, b] = ks[i + 1], d = t1 - t0, u = cl((t - t0) / d); const sl = (j) => j <= 0 || j >= ks.length - 1 ? 0 : (() => { const m0 = (ks[j][1] - ks[j - 1][1]) / (ks[j][0] - ks[j - 1][0]), m1 = (ks[j + 1][1] - ks[j][1]) / (ks[j + 1][0] - ks[j][0]); return m0 * m1 <= 0 ? 0 : 2 * m0 * m1 / (m0 + m1); })(); const m0 = sl(i) * d, m1 = sl(i + 1) * d, u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * a + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * b + (u3 - u2) * m1; };
  const T_CUT4 = 20.38;                                             // "Vier Zylinder"
  const degB = (t) => key(t, [[5.3, -14], [6.4, 45], [8.5, 184], [9.2, 205], [11.4, 330], [12.2, 349], [12.55, 356], [13.1, 364], [14.75, 386], [15.6, 420], [17.0, 536], [17.6, 560], [20.4, 712]]);
  const T_SPARK = 12.42;
  // end: whole engine again, slow -> full speed; frame-exact loop back to t = 0
  const END = () => TL.scenes[TL.scenes.length - 1].end;
  const degC = (t) => { const T1 = END(), t0 = T_CUT4, r0 = .30, a = 25.6, r1 = RPS, rate = (x) => r0 + (r1 - r0) * sm(a - 1.6, a + 1.4, x); let s = 0; const n = 240; if (t >= T1) return D0 + (t - T1) * RPS * 360; const h = (T1 - t) / n; for (let i = 0; i < n; i++) s += rate(t + (i + .5) * h) * h; return D0 - s * 360; };

  // ------------------------------------------------------------------ overlays
  function counter(ctx, t, big) {                                    // runs at 100 ignitions per second from the first frame
    const n = Math.floor(t * 100 + 1e-6), txt = String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    const x = lp(80, 80, big), y = lp(410, 424, big), fs = lp(50, 132, big);
    ctx.save(); ctx.textBaseline = 'alphabetic';
    if (big < .98) { ctx.globalAlpha = (1 - big) * .82; ctx.fillStyle = 'rgba(6,10,18,.85)'; L.rr(ctx, x, y - 48, 430, 74, 20); ctx.fill(); ctx.strokeStyle = L.rgba(C.fluid, .55); ctx.lineWidth = 2.5; L.rr(ctx, x, y - 48, 430, 74, 20); ctx.stroke(); }
    ctx.globalAlpha = 1; const pulse = .5 + .5 * Math.abs(Math.sin(t * Math.PI * 5));
    ctx.fillStyle = L.rgba('#ff5a1f', pulse); ctx.shadowColor = '#ff5a1f'; ctx.shadowBlur = 18 * pulse; ctx.beginPath(); ctx.arc(x + lp(32, 16, big), y - lp(12, 128, big), 11, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
    ctx.fillStyle = '#cfe0f5'; ctx.font = `700 ${lp(27, 40, big)}px ${L.FONT}`; ctx.fillText('ZÜNDUNGEN' + (big > .5 ? ' SEIT VIDEOSTART' : ''), x + lp(58, 44, big), y - lp(2, 114, big));
    ctx.font = `900 ${fs}px ${L.FONT_D}`; ctx.fillStyle = C.fluid; ctx.shadowColor = 'rgba(0,0,0,.8)'; ctx.shadowBlur = 20; const x0 = lp(x + 262, x, big); let cx = x0; const dw = ctx.measureText('0').width; for (const ch of txt) { const w = ch === '.' ? ctx.measureText('.').width : dw; ctx.fillText(ch, cx + (w - ctx.measureText(ch).width) / 2, y + lp(6, 14, big)); cx += w; }
    ctx.restore();
  }
  function head(ctx, title, k, a = 1) { const g = ctx.createLinearGradient(0, 120, 0, 560); g.addColorStop(0, 'rgba(4,7,14,0)'); g.addColorStop(.26, `rgba(4,7,14,${.74 * a})`); g.addColorStop(.62, `rgba(4,7,14,${.66 * a})`); g.addColorStop(1, 'rgba(4,7,14,0)'); ctx.fillStyle = g; ctx.fillRect(0, 120, 1080, 440); L.title(ctx, title, k, { size: 92 }); }
  const call = (ctx, cam, p3, o, k) => { const p = K.project(p3, cam); L.callout(ctx, { ax: p[0], ay: p[1], size: 38, ...o }, k); };
  function chip(ctx, x, y, text, k, col = C.fluid, size = 40) { if (k <= 0) return; ctx.save(); ctx.font = `800 ${size}px ${L.FONT}`; const w = ctx.measureText(text).width + 52, e = E.outBack(cl(k)); ctx.globalAlpha = cl(k * 2); ctx.translate(x, y); ctx.scale(.8 + .2 * e, .8 + .2 * e); ctx.fillStyle = 'rgba(6,10,18,.86)'; L.rr(ctx, 0, -size * .85, w, size * 1.7, size * .5); ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = 3; L.rr(ctx, 0, -size * .85, w, size * 1.7, size * .5); ctx.stroke(); ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle'; ctx.fillText(text, 26, 2); ctx.restore(); }

  // ------------------------------------------------------------------ particles
  function flows(w, t, ph) {
    const { e } = w, crown = e.cyl[0].crownY, li = Engine.lift(ph, Engine.PEAK_IN), lx = Engine.lift(ph, Engine.PEAK_EX), q = V(0, 0, 0), seatY = G.deck + .1;
    const inK = sm(.02, .35, li) * (ph < 240 || ph > 700 ? 1 : 0);
    w.air.userData.set((i, o) => { if (inK <= 0) return; const a = L.hash(i, 1), b = L.hash(i, 2), c = L.hash(i, 3), d = L.hash(i, 4), v = (a + t * (.55 + .3 * b)) % 1, an = c * 6.283;
      if (v < .55) { const u = 1 - v / .55; w.inP.getPointAt(cl(u, .015, 1), q); const r = Math.sqrt(d) * .105; o.x = -Math.abs(Math.sin(an)) * r - .012; o.y = q.y + Math.cos(an) * r; o.z = q.z + (b - .5) * .02; }
      else { const u = (v - .55) / .45, s = an, R0 = .17, ex = -Math.abs(Math.cos(s)) * R0, ez = G.seatZ + Math.sin(s) * R0, tx = -Math.sqrt(d) * .34, tz = (b - .5) * .74, ty = lp(crown + .05, G.deck - .05, Math.pow(c, 1.4)); const k = E.outCubic(u); o.x = lp(ex, tx, k); o.z = lp(ez, tz, k) + Math.sin(u * 5 + d * 6) * .03; o.y = lp(seatY - .1 * li, Math.max(crown + .04, ty), k); }
      const fuel = i % 4 === 0; o.size = fuel ? .034 : .02 + .012 * d; o.a = inK * Math.sin(Math.PI * cl(v * 1.04)) * (fuel ? 1 : .75); if (fuel) { o.r = 2.6; o.g = 1.35; o.b = .3; } else { o.r = .5; o.g = 1.3; o.b = 2.6; } });
    const exK = sm(.02, .3, lx) * (ph > 480 ? 1 : 0);
    w.smoke.userData.set((i, o) => { if (exK <= 0) return; const a = L.hash(i, 11), b = L.hash(i, 12), c = L.hash(i, 13), d = L.hash(i, 14), v = (a + t * (.5 + .22 * b)) % 1, an = c * 6.283;
      if (v > .3) { const u = (v - .3) / .7; w.exP.getPointAt(cl(u, .015, 1), q); const r = Math.sqrt(d) * .08; o.x = -Math.abs(Math.sin(an)) * r - .03; o.y = q.y + Math.cos(an) * r; o.z = q.z; o.size = .24 + .16 * u; }
      else { const u = v / .3; o.x = lp(-Math.sqrt(d) * .3, -.12, u); o.z = lp((b - .5) * .7, -G.seatZ - .1, E.inQuad(u)); o.y = lp(crown + .05 + c * Math.max(.05, G.deck - crown), seatY - .08, E.inQuad(u)); o.size = .2; }
      const g = .13 + .10 * d, hot = Math.max(0, 1 - v * 1.2); o.r = g + hot * .22; o.g = g * .97 + hot * .05; o.b = g * .92 + hot * .02; o.a = exK * .34 * Math.sin(Math.PI * cl(v)); });
    w.ember.userData.set((i, o) => { if (exK <= 0) return; const a = L.hash(i, 21), b = L.hash(i, 22), c = L.hash(i, 23), v = (a + t * (.8 + .3 * b)) % 1; w.exP.getPointAt(cl(v, .015, 1), q); const r = .1 * Math.sqrt(c); o.x = -.02 - r * .8; o.y = q.y + Math.cos(b * 40) * r; o.z = q.z; o.size = .018 + .014 * c; o.a = exK * (1 - v) * .9; o.r = 4; o.g = 1.3; o.b = .25; });
  }

  // ------------------------------------------------------------------ shots
  function shotFour(ctx, t, deg, keys, o = {}) { const w = four(); K.shot(ctx, { scene: w.s, camera: w.cam, t, mb: o.mb, shutter: 1 / 62, exposure: o.exposure || 1.05, dof: o.dof ? o.dof(t) : null, ca: .0012, bloom: { strength: .15, threshold: 3.2 }, pose: (x) => { w.e.pose(deg(x), x, { gasSpeed: 1.3 }); w.d.userData.pose(x); const s = o.shake ? o.shake(x) : 0; K.camPath(w.cam, keys, x, { shake: s }); } }); return w; }
  function shotOne(ctx, t, keys, o = {}) { const w = one(); let info; K.shot(ctx, { scene: w.s, camera: w.cam, t, mb: o.mb, shutter: 1 / 60, exposure: o.exposure || 1.05, dof: o.dof ? o.dof(t) : null, ca: .001, bloom: o.bloom ? o.bloom(t) : undefined, pose: (x) => { const d = degB(x); w.e.pose(d, x, { sparkSize: .14, gasSpeed: o.gasSpeed || .6, fire: o.fire ? o.fire(x) : 1 }); flows(w, x, w.e.cyl[0].ph); w.d.userData.pose(x); info = K.camPath(w.cam, keys, x, { shake: o.shake ? o.shake(x) : 0 }); } }); return Object.assign(w, { info }); }

  const CAM0 = [[-5.4, 3.0, 8.9], [.05, 1.72, -.1], 31];
  const S1 = { draw(ctx, p, lt, sc) {
    const t = sc.t; shotFour(ctx, t, degA, [[0, ...CAM0], [1.9, [-1.6, 2.5, 9.0], [-.1, 1.75, 0], 30], [3.75, [1.2, 2.2, 7.4], [-.5, 1.6, 0], 29], [5.0, [-1.3, 2.05, 4.3], [-1.45, 1.75, 0], 27], [5.6, [-1.5, 2.0, 3.1], [-1.5, 1.8, 0], 26]], { mb: t < 4.3 ? 4 : 1, shake: (x) => .012 * (1 - sm(3.7, 4.6, x)) });
    head(ctx, sc.onscreen, 1); counter(ctx, t, 0); chip(ctx, 80, 512, lab(sc, 0), ap(lt, .35, .4) * (1 - ap(lt, 3.6, .3)), C.blue, 34);
    const br = ap(lt, T_BR, .45); if (br > 0) chip(ctx, 80, 512, 'ZEITLUPE', br, C.fluid, 38);
  } };
  const S2 = { draw(ctx, p, lt, sc) {
    const w = shotOne(ctx, sc.t, [[5.3, [4.1, 2.75, 1.5], [0, 2.42, .3], 26], [6.5, [4.6, 2.7, .95], [0, 2.3, .14], 28], [8.8, [7.4, 2.1, .5], [0, 1.72, .05], 29]], { dof: (t) => t < 7.2 ? { focus: 4.2 + sm(6, 7.2, t) * 1.6, range: .5, max: 13 } : null });
    head(ctx, sc.onscreen, .15 + ap(lt, 0, .5)); counter(ctx, sc.t, 0);
    call(ctx, w.cam, V(0, G.deck + .16, G.seatZ + .1), { lx: 90, ly: 1130, side: 'left', elbow: 'v', text: lab(sc, 0), color: C.blue }, ap(lt, .35, .5) * (1 - ap(lt, 1.75, .25)));
    call(ctx, w.cam, V(0, 1.75, -.12), { lx: 830, ly: 1150, side: 'right', elbow: 'v', text: lab(sc, 1), color: C.fluid }, ap(lt, 1.9, .5) * (1 - ap(lt, 2.85, .2)));
  } };
  const S3 = { draw(ctx, p, lt, sc) {
    const w = shotOne(ctx, sc.t, [[8.5, [7.2, 1.7, -.7], [0, 1.7, .1], 29], [10.6, [6.2, 1.9, -1.0], [0, 1.86, .12], 28], [12.1, [4.6, 2.12, -.55], [0, 2.1, .02], 27]]);
    head(ctx, sc.onscreen, .15 + ap(lt, 0, .5)); counter(ctx, sc.t, 0);
    // ten cells = the volume; only one is left at the top
    const y0 = 610, y1 = 1130, c = w.e.cyl[0], vol = cl((G.deck + .087 - c.crownY) / (G.deck + .087 - Engine.crownY(Math.PI))), k = ap(lt, .3, .4) * (1 - ap(lt, 3.15, .2));
    if (k > 0) { ctx.save(); ctx.globalAlpha = k; const h = (y1 - y0) / 10, x = 72, n = vol * 10; for (let i = 0; i < 10; i++) { const on = cl(n - i); ctx.fillStyle = 'rgba(6,10,18,.7)'; L.rr(ctx, x, y0 + i * h + 3, 54, h - 6, 9); ctx.fill(); if (on > 0) { ctx.fillStyle = L.rgba(L.mixc('#4aa3ff', '#ff4fa0', sm(.7, .1, vol) || 1 - vol), .25 + .75 * on); L.rr(ctx, x, y0 + i * h + 3, 54, h - 6, 9); ctx.fill(); } ctx.strokeStyle = 'rgba(200,225,255,.5)'; ctx.lineWidth = 2; L.rr(ctx, x, y0 + i * h + 3, 54, h - 6, 9); ctx.stroke(); } ctx.restore(); }
    chip(ctx, 72, 1190, lab(sc, 1), ap(lt, 1.9, .4) * (1 - ap(lt, 3.15, .2)), '#ff4fa0', 40);
    call(ctx, w.cam, V(0, G.deck + .2, -G.seatZ - .05), { lx: 830, ly: 1160, side: 'right', elbow: 'v', text: lab(sc, 0), color: C.blue }, ap(lt, .5, .5) * (1 - ap(lt, 1.75, .2)));
  } };
  function arc(ctx, cam, t) {                                         // electric arc between the electrodes
    const k = Math.exp(-Math.pow((t - T_SPARK) / .16, 2)); if (k < .05) return; const a = K.project(V(.012, G.deck + .075, 0), cam), b = K.project(V(.012, G.deck + .046, 0), cam), f = Math.floor(t * 60);
    for (let j = 0; j < 4; j++) { const pts = [], n = 7; for (let i = 0; i <= n; i++) { const u = i / n, s = Math.sin(u * Math.PI) * 34; pts.push([lp(a[0], b[0], u) + (L.hash(f * 7 + i, j) - .5) * s * 2, lp(a[1], b[1], u) + (L.hash(f * 5 + i, j + 9) - .5) * s * .5]); } L.glowStroke(ctx, (c) => pts.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])), j ? '#8fc4ff' : '#ffffff', j ? 4 : 8, 34, k); }
    L.glowDot(ctx, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 60 * k, '#a9d2ff', .45 * k);
  }
  const S4 = { draw(ctx, p, lt, sc) {
    const t = sc.t, w = shotOne(ctx, t, [[11.9, [1.55, 2.33, -.18], [0, 2.27, .0], 24], [12.7, [1.75, 2.34, -.1], [0, 2.25, 0], 25], [14.4, [3.3, 2.3, .55], [0, 2.1, 0], 27], [15.4, [5.4, 1.9, .9], [0, 1.72, 0], 29], [17.3, [7.4, 1.35, .7], [0, 1.45, 0], 30]],
      { dof: (x) => x < 14.2 ? { focus: lp(1.6, 3.1, sm(12.6, 14.2, x)), range: .22, max: 16 } : null, gasSpeed: 1.1, fire: (x) => lp(.34, 1, sm(13.8, 15.2, x)), bloom: (x) => ({ strength: lp(.05, .2, sm(13.8, 15.4, x)), threshold: 3 }), shake: (x) => .010 * sm(12.4, 12.6, x) * (1 - sm(13.2, 14.4, x)) + .022 * sm(14.9, 15.2, x) * (1 - sm(16.4, 17, x)), mb: t > 15 && t < 17 ? 2 : 1 });
    arc(ctx, w.cam, t);
    const fl = Math.exp(-Math.pow((t - T_SPARK - .06) / .09, 2)); if (fl > .02) { ctx.fillStyle = `rgba(225,240,255,${.34 * fl})`; ctx.fillRect(0, 0, 1080, 1920); }
    head(ctx, sc.onscreen, .15 + ap(lt, 0, .5)); counter(ctx, t, 0);
    const kt = ap(t, 13.05, .35) * (1 - ap(t, 14.8, .25)); if (kt > 0) { const v = Math.round(lp(500, 2000, E.outCubic(cl((t - 13.05) / 1.0))) / 10) * 10; chip(ctx, 80, 1165, (v >= 2000 ? '> ' : '') + String(v).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' °C', kt, '#ff6a1f', 62); }
    call(ctx, w.cam, V(0, G.deck + .22, 0), { lx: 590, ly: 560, side: 'left', elbow: 'h', text: lab(sc, 0), color: C.blue }, ap(lt, .05, .3) * (1 - ap(t, 12.95, .2)));
    if (t > 14.9) { const c = w.e.cyl[0], a = K.project(V(0, c.crownY + .16, .0), w.cam), k = ap(t, 15.35, .3) * (1 - ap(t, 16.8, .25)); ctx.save(); ctx.globalAlpha = k; for (const dx of [-70, 0, 70]) { const y = a[1] + 30 + ((t * 260) % 60) * .5; ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 14; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(a[0] + dx - 13, y - 60); ctx.lineTo(a[0] + dx + 13, y - 60); ctx.lineTo(a[0] + dx + 13, y); ctx.lineTo(a[0] + dx + 30, y); ctx.lineTo(a[0] + dx, y + 38); ctx.lineTo(a[0] + dx - 30, y); ctx.lineTo(a[0] + dx - 13, y); ctx.closePath(); ctx.fill(); } ctx.restore(); }
  } };
  const ORDER = [0, 2, 3, 1];
  const S5 = { draw(ctx, p, lt, sc) {
    const t = sc.t;
    if (t < T_CUT4) {
      const w = shotOne(ctx, t, [[17.0, [7.0, 1.7, -.1], [0, 1.6, -.1], 30], [18.4, [5.2, 2.7, -1.4], [0, 2.25, -.5], 29], [20.6, [4.7, 2.9, -2.0], [0, 2.35, -.75], 29]]);
      head(ctx, sc.onscreen, .15 + ap(lt, 0, .5)); counter(ctx, t, 0);
      call(ctx, w.cam, V(0, G.deck + .16, -G.seatZ - .1), { lx: 90, ly: 1150, side: 'left', elbow: 'v', text: lab(sc, 0), color: '#ff7a1a' }, ap(lt, .7, .5) * (1 - ap(t, 20.1, .2)));
    } else {
      const w = shotFour(ctx, t, degC, [[20.3, [3.6, 2.9, 14.2], [.12, 1.62, 0], 30], [23.2, [-1.6, 2.6, 14.0], [0, 1.62, 0], 30]], { exposure: 1.05 });
      const fl = Math.pow(1 - cl((t - T_CUT4) / .22), 2); ctx.fillStyle = `rgba(255,240,215,${.7 * fl})`; ctx.fillRect(0, 0, 1080, 1920);
      head(ctx, '*4 ZYLINDER*', .2 + ap(t, T_CUT4, .5)); counter(ctx, t, 0);
      w.e.cyl.forEach((c, i) => { const q = K.project(V(c.x, c.piston.position.y - .1, .44), w.cam), h = cl(c.heat * 1.3), k = ap(t, T_CUT4 + .1 + i * .07, .3); if (k <= 0) return; ctx.save(); ctx.globalAlpha = k; ctx.translate(q[0], q[1]); ctx.scale(1 + .35 * h, 1 + .35 * h); ctx.shadowColor = '#ff6a1f'; ctx.shadowBlur = 40 * h; ctx.fillStyle = h > .12 ? L.rgba(L.mixc('#101a2b', '#ff6a1f', cl(h * 1.6)), 1) : 'rgba(10,16,28,.9)'; ctx.beginPath(); ctx.arc(0, 0, 36, 0, 7); ctx.fill(); ctx.shadowBlur = 0; ctx.strokeStyle = h > .12 ? '#ffd9a8' : 'rgba(160,190,225,.7)'; ctx.lineWidth = 3; ctx.stroke(); ctx.fillStyle = '#fff'; ctx.font = `900 40px ${L.FONT_D}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(i + 1), 0, 2); ctx.restore(); });
      chip(ctx, 532, 399, lab(sc, 1), ap(t, 21.0, .4) * (1 - ap(lt, 5.5, .2)), C.blue, 31);
    }
  } };
  const S6 = { draw(ctx, p, lt, sc) {
    const t = sc.t, T1 = END(), w = shotFour(ctx, t, degC, [[20.3, [3.6, 2.9, 14.2], [.12, 1.62, 0], 30], [23.2, [-1.6, 2.6, 14.0], [0, 1.62, 0], 30], [25.6, [-6.2, 3.0, 9.8], [-.3, 1.75, 0], 31], [28.4, [-7.4, 3.9, 7.6], [-.35, 1.7, 0], 32], [T1, ...CAM0]], { mb: t > 25.4 ? 4 : 1, shake: (x) => .012 * sm(25.2, 26.4, x) });
    const big = sm(23.1, 23.7, t) * (1 - sm(28.1, 28.6, t));
    if (t <= 28.05) head(ctx, '', 0, 1);
    if (t > 28.0) { head(ctx, sc.onscreen, ap(t, 28.05, .6), 1); }
    counter(ctx, t, big);
    const kf = ap(t, 29.3, .4) * (1 - ap(t, T1 - .25, .2)); if (kf > 0) { const e = E.outBack(kf), pr = Math.exp(-Math.pow((t - 30.2) / .1, 2)); ctx.save(); ctx.globalAlpha = cl(kf * 2); ctx.translate(470, 1175); ctx.scale((.7 + .3 * e) * (1 - .07 * pr), (.7 + .3 * e) * (1 - .07 * pr)); ctx.shadowColor = L.rgba(C.fluid, .8); ctx.shadowBlur = 36; ctx.fillStyle = C.fluid; L.rr(ctx, -190, -48, 380, 96, 48); ctx.fill(); ctx.shadowBlur = 0; ctx.fillStyle = '#0b0f14'; ctx.font = `900 44px ${L.FONT_D}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('+  FOLGEN', 0, 3); ctx.restore(); }
  } };

  window.SCENES = { S1, S2, S3, S4, S5, S6 };
  window.SCENE_TRANS = { 'S1>S2': { type: 'flash', color: '#bfe0ff' }, 'S2>S3': { type: 'cut' }, 'S3>S4': { type: 'cut' }, 'S4>S5': { type: 'cut' }, 'S5>S6': { type: 'cut' } };
})();
