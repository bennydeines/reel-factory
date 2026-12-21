/* scenes.js - Notbremsassistent (AEB). S1..S6. draw(ctx, p, lt, sc): p = scene progress, lt = seconds since scene start.
   Texts come from the timeline (onscreen, labels, ui).
   S1 the car brakes by itself before a pedestrian -> S2 radar + camera measure the gap -> S3 a computer counts down
   the time to impact -> S4 warning, partial braking, full braking -> S5 1 s reaction = 14 m at 50 km/h
   -> S6 camera view detects pedestrian + cyclist, mandatory since July, CTA, loop. */
(function () {
  const C = L.COL, E = L.E, TAU = L.TAU, PI = L.PI;

  // ---------- car (side view), from the brake/airbag reels ----------
  // ---------- car (side view), shared with the brake reel ----------
  function wheelSide(ctx, cx, cy, R, ang, o = {}) {
    const ga = ctx.globalAlpha;
    const blur = o.blur || 0;
    ctx.save();
    ctx.translate(cx, cy);
    // tire
    ctx.fillStyle = '#0a0d12';
    ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#2f3b4a'; ctx.lineWidth = Math.max(2, R * 0.03);
    ctx.beginPath(); ctx.arc(0, 0, R - ctx.lineWidth / 2, 0, TAU); ctx.stroke();
    // tread marks
    const nT = 32;
    ctx.strokeStyle = L.rgba('#3a4756', 0.9 * (1 - L.clamp(blur * 3)));
    ctx.lineWidth = Math.max(1.5, R * 0.025);
    for (let i = 0; i < nT; i++) {
      const a = ang + i * TAU / nT;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * R * 0.86, Math.sin(a) * R * 0.86); ctx.lineTo(Math.cos(a) * R * 0.95, Math.sin(a) * R * 0.95); ctx.stroke();
    }
    // sidewall
    ctx.strokeStyle = '#1c242e'; ctx.lineWidth = R * 0.04;
    ctx.beginPath(); ctx.arc(0, 0, R * 0.78, 0, TAU); ctx.stroke();
    // rim well
    const rimR = R * 0.70;
    ctx.fillStyle = '#141b23';
    ctx.beginPath(); ctx.arc(0, 0, rimR, 0, TAU); ctx.fill();
    // disc behind spokes (rotates)
    const dR = R * 0.58;
    const dg = ctx.createRadialGradient(-dR * 0.3, -dR * 0.3, 0, 0, 0, dR);
    dg.addColorStop(0, '#8d9aa8'); dg.addColorStop(1, '#55616d');
    ctx.fillStyle = dg;
    ctx.beginPath(); ctx.arc(0, 0, dR, 0, TAU); ctx.fill();
    if (o.discHeat > 0) {
      const hc = L.heatRGB(o.discHeat);
      ctx.fillStyle = L.rgba(hc, 0.75 * L.clamp(o.discHeat * 1.5));
      ctx.beginPath(); ctx.arc(0, 0, dR, 0, TAU); ctx.arc(0, 0, dR * 0.6, 0, TAU, true); ctx.fill();
    }
    ctx.fillStyle = '#2a333d';
    for (let i = 0; i < 12; i++) {
      const a = ang + i * TAU / 12;
      ctx.beginPath(); ctx.arc(Math.cos(a) * dR * 0.8, Math.sin(a) * dR * 0.8, R * 0.025, 0, TAU); ctx.fill();
    }
    // caliper (fixed, straddles the disc edge)
    const ca = o.caliperAng == null ? -PI * 0.75 : o.caliperAng;
    ctx.save();
    ctx.rotate(ca);
    const cg = ctx.createLinearGradient(R * 0.4, -R * 0.2, R * 0.66, R * 0.2);
    cg.addColorStop(0, '#2f6db5'); cg.addColorStop(1, '#5aa9ff');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.64, -0.42, 0.42); ctx.arc(0, 0, R * 0.42, 0.42, -0.42, true); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#9fd0ff'; ctx.lineWidth = Math.max(1.5, R * 0.015); ctx.stroke();
    if (o.caliperGlow > 0) {
      ctx.shadowColor = L.rgba(C.fluid, 1); ctx.shadowBlur = R * 0.25 * o.caliperGlow;
      ctx.strokeStyle = L.rgba(C.fluid, 0.9 * o.caliperGlow); ctx.lineWidth = Math.max(2, R * 0.03);
      ctx.stroke(); ctx.shadowBlur = 0;
    }
    ctx.restore();
    // spokes
    const drawSpokes = (a0, alpha) => {
      ctx.globalAlpha = ga * alpha;
      for (let i = 0; i < 5; i++) {
        const a = a0 + i * TAU / 5;
        ctx.save(); ctx.rotate(a);
        const sg = ctx.createLinearGradient(0, -R * 0.08, 0, R * 0.08);
        sg.addColorStop(0, '#dfe8f1'); sg.addColorStop(1, '#7c8b9a');
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.moveTo(R * 0.12, -R * 0.06); ctx.lineTo(rimR * 0.97, -R * 0.1);
        ctx.lineTo(rimR * 0.97, R * 0.1); ctx.lineTo(R * 0.12, R * 0.06); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#141b23';
        ctx.beginPath();
        ctx.moveTo(R * 0.3, -R * 0.012); ctx.lineTo(rimR * 0.9, -R * 0.03); ctx.lineTo(rimR * 0.9, R * 0.03); ctx.lineTo(R * 0.3, R * 0.012); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      ctx.globalAlpha = ga;
    };
    if (blur > 0.02) {
      const n = 6;
      for (let j = n; j >= 1; j--) drawSpokes(ang - blur * j / n, 0.16);
      drawSpokes(ang, 0.55);
    } else drawSpokes(ang, 1);
    // rim lip
    ctx.strokeStyle = '#b8c7d6'; ctx.lineWidth = Math.max(2, R * 0.035);
    ctx.beginPath(); ctx.arc(0, 0, rimR, 0, TAU); ctx.stroke();
    // hub
    const hg = ctx.createRadialGradient(-R * 0.04, -R * 0.04, 0, 0, 0, R * 0.13);
    hg.addColorStop(0, '#e8eef5'); hg.addColorStop(1, '#6d7b89');
    ctx.fillStyle = hg;
    ctx.beginPath(); ctx.arc(0, 0, R * 0.13, 0, TAU); ctx.fill();
    ctx.fillStyle = '#0d1117';
    ctx.beginPath(); ctx.arc(0, 0, R * 0.04, 0, TAU); ctx.fill();
    // static sheen
    const sh = ctx.createLinearGradient(-R, -R, R, R);
    sh.addColorStop(0, 'rgba(255,255,255,0.10)'); sh.addColorStop(0.5, 'rgba(255,255,255,0)');
    ctx.fillStyle = sh; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
    ctx.restore();
  }

  function carBody() {
    const body = new Path2D();
    body.moveTo(-300, -30);
    body.bezierCurveTo(-318, -34, -322, -60, -320, -80);
    body.bezierCurveTo(-318, -105, -312, -122, -296, -130);
    body.bezierCurveTo(-270, -140, -235, -178, -190, -192);
    body.bezierCurveTo(-120, -206, -10, -208, 40, -198);
    body.bezierCurveTo(80, -190, 118, -152, 150, -136);
    body.bezierCurveTo(200, -126, 270, -120, 300, -108);
    body.bezierCurveTo(318, -100, 327, -82, 327, -62);
    body.bezierCurveTo(327, -44, 318, -32, 300, -30);
    body.lineTo(271, -30);
    body.arc(200, -62, 78, 0.4224, PI - 0.4224, true);
    body.lineTo(-129, -30);
    body.arc(-200, -62, 78, 0.4224, PI - 0.4224, true);
    body.closePath();
    return body;
  }
  function carWin() {
    const win = new Path2D();
    win.moveTo(-262, -134);
    win.bezierCurveTo(-238, -160, -210, -178, -180, -185);
    win.bezierCurveTo(-120, -196, -20, -197, 30, -189);
    win.bezierCurveTo(60, -183, 96, -158, 122, -138);
    win.lineTo(-262, -134);
    return win;
  }
  function carSide(ctx, o) {
    // local coords: origin = ground center, car faces +x, ~650 long
    const { brake = 0, pitch = 0, wheelAng = 0, blur = 0, sheen = -1, discGlow = 0, crumple = 0, inside = null,
      paint = ['#4a607a', '#2b3a4d', '#151d27'], beam = 0 } = o;
    ctx.save();
    const shg = ctx.createRadialGradient(0, 0, 10, 0, 0, 360);
    shg.addColorStop(0, 'rgba(0,0,0,0.6)'); shg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = shg; ctx.scale(1, 0.09); ctx.beginPath(); ctx.arc(0, 0, 360, 0, TAU); ctx.fill();
    ctx.restore();
    wheelSide(ctx, -200, -62, 62, wheelAng, { blur, caliperGlow: discGlow, discHeat: discGlow * 0.5, caliperAng: -PI * 0.8 });
    wheelSide(ctx, 200, -62, 62, wheelAng, { blur, caliperGlow: discGlow, discHeat: discGlow * 0.6, caliperAng: -PI * 0.8 });
    ctx.save();
    ctx.translate(0, -80); ctx.rotate(pitch); ctx.translate(0, 80 + Math.abs(pitch) * 60);
    const body = carBody();
    const bg = ctx.createLinearGradient(0, -210, 0, -25);
    bg.addColorStop(0, paint[0]); bg.addColorStop(0.45, paint[1]); bg.addColorStop(1, paint[2]);
    ctx.fillStyle = bg; ctx.fill(body);
    if (sheen > -0.5 && sheen < 1.5) {
      ctx.save(); ctx.clip(body);
      const sx = L.lerp(-500, 500, sheen);
      const sg = ctx.createLinearGradient(sx - 120, 0, sx + 120, 0);
      sg.addColorStop(0, 'rgba(160,210,255,0)'); sg.addColorStop(0.5, 'rgba(160,210,255,0.22)'); sg.addColorStop(1, 'rgba(160,210,255,0)');
      ctx.fillStyle = sg; ctx.fillRect(-400, -260, 800, 260);
      ctx.restore();
    }
    ctx.strokeStyle = '#9fb3c8'; ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.stroke(body);
    const win = carWin();
    const wg = ctx.createLinearGradient(-200, -200, 0, -130);
    wg.addColorStop(0, '#2c4562'); wg.addColorStop(1, '#0e1722');
    ctx.fillStyle = wg; ctx.fill(win);
    if (inside) { ctx.save(); ctx.clip(win); inside(ctx); ctx.restore(); }
    ctx.save(); ctx.clip(win);
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.beginPath(); ctx.moveTo(-120, -210); ctx.lineTo(-70, -210); ctx.lineTo(-150, -120); ctx.lineTo(-200, -120); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = '#6f8297'; ctx.lineWidth = 2.5; ctx.stroke(win);
    ctx.fillStyle = '#1a2330'; ctx.fillRect(-72, -192, 14, 60);
    ctx.strokeStyle = 'rgba(159,179,200,0.45)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-66, -132); ctx.lineTo(-62, -34); ctx.moveTo(126, -136); ctx.bezierCurveTo(130, -100, 128, -60, 118, -34); ctx.stroke();
    ctx.fillStyle = '#8fa3b8'; L.rr(ctx, -40, -116, 34, 8, 4); ctx.fill(); L.rr(ctx, 70, -118, 34, 8, 4); ctx.fill();
    ctx.strokeStyle = 'rgba(90,169,255,0.55)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(-306, -108); ctx.bezierCurveTo(-150, -124, 150, -122, 312, -92); ctx.stroke();
    ctx.fillStyle = '#e8f4ff';
    ctx.beginPath(); ctx.moveTo(292, -104); ctx.lineTo(320, -94); ctx.lineTo(318, -84); ctx.lineTo(286, -92); ctx.closePath(); ctx.fill();
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const hl = ctx.createRadialGradient(315, -92, 0, 315, -92, 90);
    hl.addColorStop(0, `rgba(200,230,255,${0.55 * (1 - crumple) * (1 - beam)})`); hl.addColorStop(1, 'rgba(200,230,255,0)');
    ctx.fillStyle = hl; ctx.beginPath(); ctx.arc(315, -92, 90, 0, TAU); ctx.fill();
    ctx.restore();
    ctx.fillStyle = L.rgba(L.mixc('#5a1010', '#ff3b2f', 0.35 + 0.65 * brake), 1);
    ctx.beginPath(); ctx.moveTo(-322, -118); ctx.lineTo(-300, -124); ctx.lineTo(-298, -104); ctx.lineTo(-321, -98); ctx.closePath(); ctx.fill();
    if (brake > 0.01) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const tg = ctx.createRadialGradient(-315, -110, 0, -315, -110, 150 * (0.6 + 0.4 * brake));
      tg.addColorStop(0, `rgba(255,70,50,${0.85 * brake})`); tg.addColorStop(0.3, `rgba(255,40,30,${0.35 * brake})`); tg.addColorStop(1, 'rgba(255,40,30,0)');
      ctx.fillStyle = tg; ctx.beginPath(); ctx.arc(-315, -110, 160, 0, TAU); ctx.fill();
      ctx.restore();
    }
    ctx.strokeStyle = 'rgba(159,179,200,0.25)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-122, -40); ctx.lineTo(122, -40); ctx.stroke();
    ctx.restore();
  }


  // ======================= shared helpers =======================
  const RED = '#ff4d4d', GREEN = '#3ddc84', CYAN = '#7fd6ff', AMBER = C.fluid, ORANGE = '#ff8a1f';
  const UI = () => (window.TL && window.TL.ui) || {};
  const lab = (sc, i, keep) => {
    const a = Array.isArray(sc.labels) ? sc.labels : [];
    const v = a[i];
    if (!v) return '';
    return keep ? String(v) : String(v).replace(/\*/g, '');
  };
  const ttl = (sc) => sc.onscreen || '';
  const ap = (lt, t0, d = 0.6) => L.clamp((lt - t0) / d);
  const de = (x, n = 1) => x.toFixed(n).replace('.', ',');       // German decimal comma

  // status chip with blinking dot
  function chip(ctx, text, x, y, col, k, lt) {
    if (!text || k <= 0) return;
    ctx.save();
    ctx.globalAlpha = L.clamp(k * 1.6);
    ctx.font = `800 32px ${L.FONT}`;
    const tw = ctx.measureText(text).width, w = tw + 74, h = 58;
    const s = 0.75 + 0.25 * E.outBack(L.clamp(k));
    ctx.translate(x, y); ctx.scale(s, s);
    ctx.fillStyle = 'rgba(10,14,20,0.84)'; L.rr(ctx, 0, -h / 2, w, h, h / 2); ctx.fill();
    ctx.strokeStyle = L.rgba(col, 0.9); ctx.lineWidth = 2.5; L.rr(ctx, 0, -h / 2, w, h, h / 2); ctx.stroke();
    const blink = 0.35 + 0.65 * (Math.sin(lt * 9) > -0.2 ? 1 : 0);
    ctx.fillStyle = L.rgba(col, blink); ctx.shadowColor = L.rgba(col, 0.9); ctx.shadowBlur = 12;
    ctx.beginPath(); ctx.arc(30, 0, 10, 0, TAU); ctx.fill(); ctx.shadowBlur = 0;
    ctx.fillStyle = C.white; ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.fillText(text, 52, 1);
    ctx.restore();
  }

  // pill with a check icon, pops in
  function badge(ctx, text, x, y, col, k) {
    if (!text || k <= 0) return;
    ctx.save();
    ctx.font = `800 40px ${L.FONT}`;
    const tw = ctx.measureText(text).width, h = 72, w = tw + h + 34;
    const s = E.outBackS(L.clamp(k));
    ctx.translate(x, y); ctx.scale(s, s);
    ctx.globalAlpha = L.clamp(k * 2);
    ctx.fillStyle = 'rgba(10,14,20,0.9)'; ctx.shadowColor = L.rgba(col, 0.5); ctx.shadowBlur = 24;
    L.rr(ctx, 0, -h / 2, w, h, h / 2); ctx.fill(); ctx.shadowBlur = 0;
    ctx.strokeStyle = col; ctx.lineWidth = 3; L.rr(ctx, 0, -h / 2, w, h, h / 2); ctx.stroke();
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(h / 2, 0, h / 2 - 10, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#0d1117'; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(h / 2 - 12, 1); ctx.lineTo(h / 2 - 3, 10); ctx.lineTo(h / 2 + 13, -9); ctx.stroke();
    ctx.fillStyle = C.white; ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.fillText(text, h + 12, 2);
    ctx.restore();
  }

  // pictogram pedestrian. face: 1 = looks right, -1 = left. arms: 0 swing .. 1 raised (startled)
  function walker(ctx, x, gy, s, ph, o = {}) {
    const col = o.col || '#e8eef5', face = o.face || 1, arms = o.arms || 0;
    ctx.save(); ctx.translate(x, gy); ctx.scale(s * face, s);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = col; ctx.fillStyle = col;
    if (o.glow) { ctx.shadowColor = L.rgba(o.glow, 0.9); ctx.shadowBlur = 22; }
    const sw = Math.sin(ph), hipY = -80, shY = -142;
    ctx.lineWidth = 16;
    const leg = (a) => { ctx.beginPath(); ctx.moveTo(0, hipY); ctx.lineTo(Math.sin(a) * 82, hipY + Math.cos(a) * 82); ctx.stroke(); };
    leg(0.42 * sw); leg(-0.42 * sw);
    ctx.lineWidth = 24; ctx.beginPath(); ctx.moveTo(0, shY); ctx.lineTo(0, hipY); ctx.stroke();
    ctx.lineWidth = 14;
    const arm = (b0, b1) => { const b = L.lerp(b0, b1, arms); ctx.beginPath(); ctx.moveTo(0, shY + 6); ctx.lineTo(Math.sin(b) * 64, shY + 6 + Math.cos(b) * 64); ctx.stroke(); };
    arm(-0.5 * sw, 2.45); arm(0.5 * sw, 3.6);
    ctx.beginPath(); ctx.arc(4, shY - 34, 19, 0, TAU); ctx.fill();
    ctx.restore();
  }

  function kneeIK(h, f, l1, l2) {
    const dx = f[0] - h[0], dy = f[1] - h[1];
    const d = Math.min(Math.hypot(dx, dy), l1 + l2 - 0.01);
    const a = Math.atan2(dy, dx);
    const b = Math.acos(L.clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
    return [h[0] + Math.cos(a - b) * l1, h[1] + Math.sin(a - b) * l1];
  }
  // pictogram cyclist, rides toward +x (face -1 flips)
  function cyclist(ctx, x, gy, s, ph, o = {}) {
    const col = o.col || '#e8eef5', face = o.face || 1;
    ctx.save(); ctx.translate(x, gy); ctx.scale(s * face, s);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = col; ctx.fillStyle = col;
    if (o.glow) { ctx.shadowColor = L.rgba(o.glow, 0.9); ctx.shadowBlur = 22; }
    const R = 36, rw = [-56, -R], fw = [56, -R], cr = [0, -R];
    ctx.lineWidth = 8;
    for (const w of [rw, fw]) { ctx.beginPath(); ctx.arc(w[0], w[1], R, 0, TAU); ctx.stroke(); }
    ctx.lineWidth = 3;
    for (const w of [rw, fw]) for (let i = 0; i < 3; i++) {
      const a = ph + i * PI / 3;
      ctx.beginPath(); ctx.moveTo(w[0] + Math.cos(a) * R, w[1] + Math.sin(a) * R); ctx.lineTo(w[0] - Math.cos(a) * R, w[1] - Math.sin(a) * R); ctx.stroke();
    }
    const seat = [-16, -98], bar = [42, -110];
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(rw[0], rw[1]); ctx.lineTo(cr[0], cr[1]); ctx.lineTo(seat[0], seat[1] + 6); ctx.closePath();
    ctx.moveTo(cr[0], cr[1]); ctx.lineTo(bar[0] - 6, bar[1] + 18); ctx.lineTo(seat[0], seat[1] + 6);
    ctx.moveTo(fw[0], fw[1]); ctx.lineTo(bar[0], bar[1]); ctx.lineTo(bar[0] - 14, bar[1] - 4);
    ctx.stroke();
    const hip = [-12, -112], sh = [26, -170], hd = [44, -200];
    const p1 = [cr[0] + Math.cos(ph * 1.3) * 20, cr[1] + Math.sin(ph * 1.3) * 20];
    const p2 = [cr[0] - Math.cos(ph * 1.3) * 20, cr[1] - Math.sin(ph * 1.3) * 20];
    ctx.lineWidth = 15;
    for (const p of [p2, p1]) {
      const k = kneeIK(hip, p, 50, 50);
      ctx.beginPath(); ctx.moveTo(hip[0], hip[1]); ctx.lineTo(k[0], k[1]); ctx.lineTo(p[0], p[1]); ctx.stroke();
    }
    ctx.lineWidth = 24; ctx.beginPath(); ctx.moveTo(hip[0], hip[1]); ctx.lineTo(sh[0], sh[1]); ctx.stroke();
    ctx.lineWidth = 13; ctx.beginPath(); ctx.moveTo(sh[0], sh[1]); ctx.lineTo(bar[0] - 12, bar[1] - 4); ctx.stroke();
    ctx.beginPath(); ctx.arc(hd[0], hd[1], 19, 0, TAU); ctx.fill();
    ctx.restore();
  }

  // camera-style detection brackets around a box; k pops in, text tag on top
  function bracket(ctx, x, y, w, h, col, k, text, lt = 0) {
    if (k <= 0) return;
    const e = E.outBack(L.clamp(k)), pad = (1 - e) * 46;
    const x0 = x - pad, y0 = y - pad, x1 = x + w + pad, y1 = y + h + pad, c = Math.min(w, h) * 0.24;
    ctx.save();
    ctx.globalAlpha = L.clamp(k * 2);
    ctx.strokeStyle = col; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.shadowColor = L.rgba(col, 0.85); ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.moveTo(x0, y0 + c); ctx.lineTo(x0, y0); ctx.lineTo(x0 + c, y0);
    ctx.moveTo(x1 - c, y0); ctx.lineTo(x1, y0); ctx.lineTo(x1, y0 + c);
    ctx.moveTo(x1, y1 - c); ctx.lineTo(x1, y1); ctx.lineTo(x1 - c, y1);
    ctx.moveTo(x0 + c, y1); ctx.lineTo(x0, y1); ctx.lineTo(x0, y1 - c);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = L.rgba(col, 0.07 + 0.05 * Math.sin(lt * 8)); ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    if (text) {
      ctx.font = `800 34px ${L.FONT}`;
      const tw = ctx.measureText(text).width, th = 50;
      const tx = L.clamp(x0, 60, 850 - tw - 28), ty = y0 - th - 10;
      ctx.fillStyle = col; L.rr(ctx, tx, ty, tw + 28, th, 12); ctx.fill();
      ctx.fillStyle = '#0d1117'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.fillText(text, tx + 14, ty + th / 2 + 1);
    }
    ctx.restore();
  }

  // radar pulses: arcs leave (x, y) every `every` s from t0 until stop, opening angle +-ang, direction dir
  function radarArcs(ctx, x, y, lt, o = {}) {
    const t0 = o.t0 || 0, every = o.every || 0.2, v = o.v || 950, max = o.max || 600, ang = o.ang || 0.3;
    const col = o.col || CYAN, dir = o.dir || 1, stop = o.stop == null ? 1e9 : o.stop;
    if (lt < t0) return;
    const n = Math.floor((Math.min(lt, stop) - t0) / every);
    ctx.save(); ctx.lineCap = 'round';
    for (let i = Math.max(0, n - 8); i <= n; i++) {
      const age = lt - t0 - i * every, r = 16 + age * v;
      if (r > max || age < 0) continue;
      const a = (1 - r / max) * (o.alpha || 0.9);
      ctx.strokeStyle = L.rgba(col, a); ctx.lineWidth = o.w || 5;
      ctx.shadowColor = L.rgba(col, a); ctx.shadowBlur = 10;
      const c = dir > 0 ? 0 : PI;
      ctx.beginPath(); ctx.arc(x, y, r, c - ang, c + ang); ctx.stroke();
    }
    ctx.restore();
  }

  // side-view road: asphalt band + scrolling lane dashes
  function roadSide(ctx, gy, scroll, a = 1) {
    ctx.save(); ctx.globalAlpha = a;
    const g = ctx.createLinearGradient(0, gy, 0, gy + 170);
    g.addColorStop(0, '#1a2129'); g.addColorStop(1, 'rgba(22,27,34,0)');
    ctx.fillStyle = g; ctx.fillRect(0, gy - 2, 1080, 170);
    ctx.strokeStyle = 'rgba(159,179,200,0.35)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(1080, gy); ctx.stroke();
    ctx.fillStyle = 'rgba(232,238,245,0.45)';
    const per = 170, off = ((scroll % per) + per) % per;
    for (let x = -per - off; x < 1080 + per; x += per) { L.rr(ctx, x, gy + 40, 86, 9, 4.5); ctx.fill(); }
    ctx.restore();
  }

  function warnTri(ctx, x, y, s, col, k) {
    if (k <= 0) return;
    ctx.save(); ctx.translate(x, y); const e = E.outBackS(L.clamp(k)); ctx.scale(s * e, s * e);
    ctx.fillStyle = col; ctx.shadowColor = L.rgba(col, 0.9); ctx.shadowBlur = 24;
    ctx.beginPath(); ctx.moveTo(0, -50); ctx.lineTo(48, 34); ctx.lineTo(-48, 34); ctx.closePath();
    ctx.lineJoin = 'round'; ctx.lineWidth = 14; ctx.strokeStyle = col; ctx.stroke(); ctx.fill();
    ctx.shadowBlur = 0; ctx.fillStyle = '#0d1117';
    L.rr(ctx, -6, -24, 12, 34, 6); ctx.fill();
    ctx.beginPath(); ctx.arc(0, 22, 7, 0, TAU); ctx.fill();
    ctx.restore();
  }

  // ======================= S1: the car brakes by itself =======================
  const GY1 = 1070, CS1 = 0.92;
  const TB = 1.2, TS = 2.3;                  // S1 scene time: brake starts, car stands
  const X0 = -90, XS = 470, PX = 880;       // car center start / stop, pedestrian x
  const V1 = (XS - X0) / (TB + (TS - TB) / 2);
  function s1x(lt) {
    if (lt <= TB) return X0 + V1 * lt;
    const u = Math.min(lt, TS) - TB, d = TS - TB;
    return X0 + V1 * TB + V1 * (u - u * u / (2 * d));
  }
  function s1speed(lt) { return lt <= TB ? 1 : L.clamp(1 - (lt - TB) / (TS - TB)); }
  function s1pitch(lt) {
    if (lt < TB) return 0;
    if (lt < TS) return 0.032 * E.outCubic(L.clamp((lt - TB) / 0.2));
    return 0.032 * L.wobble(lt - TS, 1.5, 3.2);
  }
  const S1 = {
    draw(ctx, p, lt, sc) {
      const zoom = 1 + 0.1 * E.inOutCubic(L.inv(2.95, 4.3, lt));
      const fx = XS + 301, fy = GY1 - 58;               // front sensor at the stop position
      ctx.save();
      ctx.translate(fx, fy); ctx.scale(zoom, zoom); ctx.translate(-fx, -fy);
      roadSide(ctx, GY1, 0);
      const x = s1x(lt), spd = s1speed(lt);
      // skid marks
      if (lt > TB) {
        const xb = s1x(TB);
        ctx.fillStyle = 'rgba(5,7,10,0.75)';
        for (const wx of [-200, 200]) {
          const a = xb + wx * CS1, b = x + wx * CS1;
          ctx.fillRect(a, GY1 - 3, b - a, 7);
        }
      }
      // speed streaks behind the car
      if (spd > 0.02) {
        ctx.save(); ctx.lineCap = 'round';
        for (let i = 0; i < 7; i++) {
          const y = GY1 - 40 - i * 24 - (i % 2) * 8, len = (110 + 80 * L.hash(i, 3)) * spd;
          const x1 = x - 320 * CS1 - 20 - 30 * L.hash(i, 5);
          ctx.strokeStyle = `rgba(159,179,200,${0.32 * spd})`; ctx.lineWidth = 4;
          ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(x1 - len, y); ctx.stroke();
        }
        ctx.restore();
      }
      // tyre smoke while braking
      if (lt > TB) {
        for (let i = 0; i < 14; i++) {
          const t0 = TB + i * 0.08, age = lt - t0;
          if (age < 0 || age > 1.3 || t0 > TS) continue;
          const sx = s1x(t0) + (i % 2 ? 200 : -200) * CS1 - 30, r = 16 + age * 60;
          ctx.fillStyle = `rgba(200,210,222,${0.22 * (1 - age / 1.3)})`;
          ctx.beginPath(); ctx.arc(sx - age * 40, GY1 - 10 - age * 50, r, 0, TAU); ctx.fill();
        }
      }
      // radar pulses from the front
      ctx.save(); ctx.translate(0, 0);
      radarArcs(ctx, x + 301, fy, lt, { t0: 0.25, stop: TS + 0.2, every: 0.2, v: 1000, max: Math.max(60, PX - x - 260), ang: 0.32 });
      ctx.restore();
      // pedestrian steps out, startles when the car brakes
      const walk = L.clamp((lt - 0.1) / 0.95);
      const px = L.lerp(1040, PX, E.outQuad(walk));
      const startle = E.outBack(L.clamp((lt - TB - 0.05) / 0.3));
      walker(ctx, px, GY1, 1.05, 0.36 + 9 * (Math.min(lt, 1.05) - 1.05), { face: -1, arms: startle });
      // car
      ctx.save(); ctx.translate(x, GY1); ctx.scale(CS1, CS1);
      carSide(ctx, { brake: lt > TB ? E.outCubic(L.clamp((lt - TB) / 0.1)) : 0, pitch: s1pitch(lt), wheelAng: (x - X0) / CS1 / 62,
        blur: 0.35 * spd, sheen: L.inv(0.1, 1.8, lt) * 1.4 - 0.2 });
      ctx.restore();
      // detection: amber when seen, red when braking
      const seen = L.clamp((lt - 0.7) / 0.3), danger = L.clamp((lt - TB) / 0.15);
      const bcol = L.mixc(AMBER, RED, danger);
      bracket(ctx, px - 70, GY1 - 222, 140, 222, `rgb(${bcol.map(v => v | 0).join(',')})`, seen, '', lt);
      if (lt > TB) warnTri(ctx, px, GY1 - 300, 0.9, RED, (lt - TB) / 0.35);
      // sensor ping ring on "Wie geht das?"
      const q = L.clamp((lt - 3.15) / 0.9);
      if (q > 0) {
        for (let i = 0; i < 2; i++) {
          const u = L.clamp(q * 1.4 - i * 0.35);
          if (u <= 0 || u >= 1) continue;
          ctx.strokeStyle = L.rgba(CYAN, 0.9 * (1 - u)); ctx.lineWidth = 5;
          ctx.beginPath(); ctx.arc(x + 301, fy, 14 + 90 * E.outCubic(u), 0, TAU); ctx.stroke();
        }
        L.glowDot(ctx, x + 301, fy, 10, CYAN, L.clamp(q * 3));
      }
      ctx.restore();
      // big speed readout: 50 -> 0 while braking
      const kmh = Math.round(50 * spd), sk = ap(lt, 0.0, 0.35);
      if (sk > 0) {
        const hot = L.clamp((lt - TB) / 0.2), stopPop = lt > TS ? 1 + 0.1 * L.wobble(lt - TS, 2, 5) : 1;
        ctx.save(); ctx.translate(540, 760); ctx.scale(stopPop, stopPop);
        ctx.globalAlpha = L.clamp(sk * 2) * (1 - 0.6 * L.clamp((lt - 3.2) / 0.6));
        ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
        const col = L.mixc('#f2f6fb', RED, hot);
        ctx.fillStyle = `rgb(${col.map(v => v | 0).join(',')})`;
        ctx.shadowColor = hot > 0 ? L.rgba(RED, 0.6 * hot) : 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 30;
        ctx.font = `900 200px ${L.FONT_D}`; ctx.fillText(String(kmh), 0, 40);
        ctx.shadowBlur = 0; ctx.font = `800 44px ${L.FONT}`; ctx.fillStyle = C.dim; ctx.fillText('km/h', 0, 104);
        ctx.restore();
      }
      chip(ctx, lab(sc, 0), 80, 520, RED, ap(lt, TB + 0.05, 0.35), lt);
      L.title(ctx, ttl(sc), ap(lt, 0.08, 0.7));
    },
  };

  // ======================= S2: radar + camera measure the gap =======================
  const GY2 = 1090, CS2 = 1.45, OX = 10;
  const SENS2 = [OX + 322 * CS2, GY2 - 62 * CS2], CAM2 = [OX + 72 * CS2, GY2 - 170 * CS2];
  const LEAD = ['#8a4d45', '#5a2c28', '#2a1513'];
  const S2 = {
    draw(ctx, p, lt, sc) {
      const scroll = lt * 760;
      roadSide(ctx, GY2, scroll);
      const lx = L.lerp(1300, 1250, L.clamp(lt / 4.3));          // lead car centre (only its rear is visible)
      const rear = lx - 322 * CS2;
      // camera view cone
      const camK = ap(lt, 1.55, 0.5);
      if (camK > 0) {
        ctx.save();
        const g = ctx.createLinearGradient(CAM2[0], 0, rear, 0);
        g.addColorStop(0, L.rgba(C.blue, 0.32 * camK)); g.addColorStop(1, L.rgba(C.blue, 0.05 * camK));
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.moveTo(CAM2[0], CAM2[1]);
        ctx.lineTo(rear + 40, CAM2[1] - 150 * camK); ctx.lineTo(rear + 40, GY2 - 10); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = L.rgba(C.blue, 0.55 * camK); ctx.lineWidth = 2.5; ctx.setLineDash([10, 10]);
        ctx.beginPath(); ctx.moveTo(CAM2[0], CAM2[1]); ctx.lineTo(rear + 40, CAM2[1] - 150 * camK);
        ctx.moveTo(CAM2[0], CAM2[1]); ctx.lineTo(rear + 40, GY2 - 10); ctx.stroke(); ctx.setLineDash([]);
        // scan line
        const su = (lt * 1.3) % 1;
        const sy = L.lerp(CAM2[1] - 150, GY2 - 10, su);
        ctx.strokeStyle = L.rgba(CYAN, 0.5 * camK); ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(rear - 10, sy); ctx.lineTo(rear + 60, sy); ctx.stroke();
        ctx.restore();
      }
      // lead car
      ctx.save(); ctx.translate(lx, GY2); ctx.scale(CS2, CS2);
      carSide(ctx, { wheelAng: lt * 11, blur: 0.25, paint: LEAD });
      ctx.restore();
      // radar: out (cyan) and echo (amber)
      const gap = rear - SENS2[0] - 6;
      radarArcs(ctx, SENS2[0], SENS2[1], lt, { t0: 0.85, every: 0.24, v: 820, max: gap, ang: 0.26 });
      radarArcs(ctx, rear, SENS2[1], lt, { t0: 0.85 + gap / 820, every: 0.24, v: 820, max: gap, ang: 0.22, dir: -1, col: AMBER, alpha: 0.7, w: 4 });
      // own car (front part)
      ctx.save(); ctx.translate(OX, GY2); ctx.scale(CS2, CS2);
      carSide(ctx, { wheelAng: lt * 11, blur: 0.25 });
      ctx.restore();
      // sensors glow
      const rk = ap(lt, 0.9, 0.3);
      if (rk > 0) L.glowDot(ctx, SENS2[0], SENS2[1], 11, CYAN, rk * (0.75 + 0.25 * Math.sin(lt * 10)));
      if (camK > 0) {
        ctx.save(); ctx.fillStyle = '#0b0f14'; ctx.strokeStyle = L.rgba(C.blue, camK); ctx.lineWidth = 3;
        L.rr(ctx, CAM2[0] - 20, CAM2[1] - 13, 40, 26, 7); ctx.fill(); ctx.stroke();
        L.glowDot(ctx, CAM2[0] + 6, CAM2[1], 7, C.blue, camK);
        ctx.restore();
      }
      bracket(ctx, rear - 8, GY2 - 230 * CS2, 130, 230 * CS2 - 8, C.blue, ap(lt, 1.9, 0.4), '', lt);
      // gap dimension
      const dk = ap(lt, 2.9, 0.5);
      if (dk > 0) {
        const y = GY2 + 96, x0 = SENS2[0] + 4, x1 = L.lerp(x0, rear, E.outCubic(dk));
        ctx.save();
        ctx.strokeStyle = AMBER; ctx.fillStyle = AMBER; ctx.lineWidth = 4; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x0, y - 22); ctx.lineTo(x0, y + 22); ctx.moveTo(x1, y - 22); ctx.lineTo(x1, y + 22);
        ctx.moveTo(x0 + 4, y); ctx.lineTo(x1 - 4, y); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x0 + 4, y); ctx.lineTo(x0 + 22, y - 11); ctx.lineTo(x0 + 22, y + 11); ctx.fill();
        ctx.beginPath(); ctx.moveTo(x1 - 4, y); ctx.lineTo(x1 - 22, y - 11); ctx.lineTo(x1 - 22, y + 11); ctx.fill();
        const m = L.lerp(34, 29, L.clamp((lt - 2.9) / 1.4));
        const txt = `${lab(sc, 2)}  ${Math.round(m)} m`;
        ctx.font = `800 38px ${L.FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        const tw = ctx.measureText(txt).width;
        ctx.globalAlpha = L.clamp(dk * 2);
        ctx.fillStyle = 'rgba(10,14,20,0.9)'; L.rr(ctx, (x0 + rear) / 2 - tw / 2 - 20, y - 30, tw + 40, 60, 30); ctx.fill();
        ctx.fillStyle = C.white; ctx.fillText(txt, (x0 + rear) / 2, y + 2);
        ctx.restore();
      }
      chip(ctx, `${lab(sc, 3)}  50 km/h`, 80, 440, C.blue, ap(lt, 3.5, 0.35), lt);
      L.callout(ctx, { text: lab(sc, 0), ax: SENS2[0], ay: SENS2[1], lx: 520, ly: 700, side: 'left', elbow: 'v', color: CYAN }, ap(lt, 1.0, 0.6));
      L.callout(ctx, { text: lab(sc, 1), ax: CAM2[0], ay: CAM2[1] - 14, lx: 150, ly: 580, side: 'left', elbow: 'v', color: C.blue }, ap(lt, 1.65, 0.6));
      L.title(ctx, ttl(sc), ap(lt, 0.08, 0.7));
    },
  };

  // ======================= S3: the computer computes the time to impact =======================
  const CHIP = [370, 640], GAUGE = [590, 935], GR3 = 175;
  const T_BANG = 2.3;
  function ecu(ctx, x, y, k, lt) {
    if (k <= 0) return;
    ctx.save(); ctx.translate(x, y);
    const e = E.outBackS(L.clamp(k)); ctx.scale(e, e);
    const s = 170;
    ctx.strokeStyle = '#7d8b99'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    for (let i = 0; i < 5; i++) {
      const o = -s * 0.36 + i * s * 0.18;
      ctx.beginPath();
      ctx.moveTo(o, -s / 2); ctx.lineTo(o, -s / 2 - 22); ctx.moveTo(o, s / 2); ctx.lineTo(o, s / 2 + 22);
      ctx.moveTo(-s / 2, o); ctx.lineTo(-s / 2 - 22, o); ctx.moveTo(s / 2, o); ctx.lineTo(s / 2 + 22, o);
      ctx.stroke();
    }
    const g = ctx.createLinearGradient(-s / 2, -s / 2, s / 2, s / 2);
    g.addColorStop(0, '#2a3a4d'); g.addColorStop(1, '#141c26');
    ctx.fillStyle = g; L.rr(ctx, -s / 2, -s / 2, s, s, 22); ctx.fill();
    ctx.strokeStyle = '#9fb3c8'; ctx.lineWidth = 3; L.rr(ctx, -s / 2, -s / 2, s, s, 22); ctx.stroke();
    // busy core
    const busy = 0.6 + 0.4 * Math.sin(lt * 22);
    ctx.fillStyle = L.rgba(AMBER, 0.25 + 0.35 * busy); ctx.shadowColor = L.rgba(AMBER, 0.9); ctx.shadowBlur = 30 * busy;
    L.rr(ctx, -46, -46, 92, 92, 14); ctx.fill(); ctx.shadowBlur = 0;
    ctx.strokeStyle = AMBER; ctx.lineWidth = 3; L.rr(ctx, -46, -46, 92, 92, 14); ctx.stroke();
    ctx.save(); ctx.rotate(lt * 3);
    ctx.strokeStyle = L.rgba(C.white, 0.8); ctx.lineWidth = 4; ctx.setLineDash([10, 12]);
    ctx.beginPath(); ctx.arc(0, 0, 30, 0, TAU); ctx.stroke(); ctx.restore();
    ctx.restore();
  }
  function iconRadar(ctx, x, y, k, lt) {
    if (k <= 0) return;
    ctx.save(); ctx.globalAlpha = L.clamp(k * 2); ctx.translate(x, y);
    ctx.fillStyle = 'rgba(10,14,20,0.9)'; ctx.strokeStyle = CYAN; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, 52, 0, TAU); ctx.fill(); ctx.stroke();
    L.glowDot(ctx, -18, 0, 8, CYAN, 1);
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const u = ((lt * 1.6 + i / 3) % 1);
      ctx.strokeStyle = L.rgba(CYAN, 1 - u); ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(-18, 0, 10 + u * 40, -0.6, 0.6); ctx.stroke();
    }
    ctx.restore();
  }
  function iconCam(ctx, x, y, k) {
    if (k <= 0) return;
    ctx.save(); ctx.globalAlpha = L.clamp(k * 2); ctx.translate(x, y);
    ctx.fillStyle = 'rgba(10,14,20,0.9)'; ctx.strokeStyle = C.blue; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, 52, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#2a3a4d'; L.rr(ctx, -28, -17, 46, 34, 7); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(18, -8); ctx.lineTo(32, -16); ctx.lineTo(32, 16); ctx.lineTo(18, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
    L.glowDot(ctx, -5, 0, 7, C.blue, 1);
    ctx.restore();
  }
  function flowDots(ctx, P, lt, col, k, speed = 1.1, n = 5) {
    if (k <= 0) return;
    ctx.save(); ctx.strokeStyle = L.rgba(col, 0.35 * k); ctx.lineWidth = 4;
    ctx.beginPath(); L.tracePath(ctx, P, 0, P.len * L.clamp(k)); ctx.stroke();
    for (let i = 0; i < n; i++) {
      const u = (lt * speed + i / n) % 1;
      if (u > k) continue;
      const pt = L.pathAt(P, P.len * u);
      L.glowDot(ctx, pt.x, pt.y, 7, col, 0.9);
    }
    ctx.restore();
  }
  const P_RAD = L.mkPath(L.roundPoly([[140, 550], [220, 550], [220, 600], [CHIP[0] - 110, 650]], 24));
  const P_CAM = L.mkPath(L.roundPoly([[140, 770], [220, 770], [220, 680], [CHIP[0] - 110, 730]], 24));
  const P_OUT = L.mkPath(L.roundPoly([[CHIP[0] + 110, CHIP[1]], [GAUGE[0] + 40, CHIP[1]], [GAUGE[0] + 40, GAUGE[1] - GR3 - 18]], 30));
  const S3 = {
    draw(ctx, p, lt, sc) {
      iconRadar(ctx, 140, 550, ap(lt, 0.0, 0.3), lt);
      iconCam(ctx, 140, 770, ap(lt, 0.1, 0.3));
      flowDots(ctx, P_RAD, lt, CYAN, ap(lt, 0.15, 0.5));
      flowDots(ctx, P_CAM, lt + 0.3, C.blue, ap(lt, 0.25, 0.5));
      ecu(ctx, CHIP[0], CHIP[1], ap(lt, 0.15, 0.45), lt);
      const ok = ap(lt, 0.75, 0.5);
      flowDots(ctx, P_OUT, lt, AMBER, ok, 1.4, 4);
      // time-to-impact gauge
      const gk = ap(lt, 0.8, 0.5);
      if (gk > 0) {
        const ttc = Math.max(1.2, 3.0 - 0.62 * Math.max(0, lt - 0.9));
        const col = ttc > 2.2 ? GREEN : ttc > 1.6 ? AMBER : RED;
        const colRGB = ttc > 2.2 ? L.mixc(AMBER, GREEN, L.clamp((ttc - 2.2) / 0.3)) : L.mixc(RED, AMBER, L.clamp((ttc - 1.6) / 0.3));
        const cstr = `rgb(${colRGB.map(v => v | 0).join(',')})`;
        const bang = lt > T_BANG ? 1 + 0.12 * L.wobble(lt - T_BANG, 2.2, 5) : 1;
        ctx.save(); ctx.translate(GAUGE[0], GAUGE[1]);
        const e = E.outBackS(gk); ctx.scale(e * bang, e * bang);
        ctx.fillStyle = 'rgba(10,14,20,0.92)'; ctx.beginPath(); ctx.arc(0, 0, GR3 + 24, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#26303c'; ctx.lineWidth = 22; ctx.beginPath(); ctx.arc(0, 0, GR3, 0, TAU); ctx.stroke();
        ctx.strokeStyle = cstr; ctx.lineCap = 'round'; ctx.shadowColor = cstr; ctx.shadowBlur = 24;
        ctx.beginPath(); ctx.arc(0, 0, GR3, -PI / 2, -PI / 2 + TAU * (ttc / 3.0)); ctx.stroke();
        ctx.shadowBlur = 0;
        for (let i = 0; i < 30; i++) {
          const a = -PI / 2 + i * TAU / 30;
          ctx.strokeStyle = 'rgba(159,179,200,0.35)'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(Math.cos(a) * (GR3 - 30), Math.sin(a) * (GR3 - 30)); ctx.lineTo(Math.cos(a) * (GR3 - 40), Math.sin(a) * (GR3 - 40)); ctx.stroke();
        }
        ctx.fillStyle = cstr; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
        ctx.font = `900 112px ${L.FONT_D}`;
        ctx.fillText(de(ttc), -14, 34);
        ctx.font = `800 52px ${L.FONT}`; ctx.fillStyle = C.white;
        ctx.fillText(lab(sc, 1) || 's', 98, 34);
        ctx.restore();
        if (lt > T_BANG) warnTri(ctx, GAUGE[0] + GR3 + 10, GAUGE[1] - GR3 + 10, 0.8, RED, (lt - T_BANG) / 0.3);
        void col;
      }
      // label under the gauge
      const tk = ap(lt, 1.0, 0.5);
      if (tk > 0) {
        ctx.save(); ctx.globalAlpha = tk; ctx.font = `800 42px ${L.FONT}`; ctx.textAlign = 'center';
        ctx.fillStyle = C.white; ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 14;
        ctx.fillText(lab(sc, 0), GAUGE[0], GAUGE[1] + GR3 + 74);
        ctx.restore();
      }
      L.title(ctx, ttl(sc), ap(lt, 0.08, 0.7));
    },
  };

  // ======================= S4: warn -> partial braking -> full braking =======================
  const T_WARN = 1.2, T_PART = 3.55, T_FULL = 5.6, T_WAIT0 = 1.9;
  const CARDS = [560, 745, 930];
  function discIcon(ctx, x, y, col, k, lt, heat) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(lt * (heat > 0.5 ? 2 : 6));
    ctx.fillStyle = '#7f8c99'; ctx.beginPath(); ctx.arc(0, 0, 34, 0, TAU); ctx.fill();
    if (heat > 0) { ctx.fillStyle = L.rgba(L.heatRGB(heat), 0.85 * heat); ctx.beginPath(); ctx.arc(0, 0, 34, 0, TAU); ctx.arc(0, 0, 20, 0, TAU, true); ctx.fill(); }
    ctx.fillStyle = '#26303c'; ctx.beginPath(); ctx.arc(0, 0, 13, 0, TAU); ctx.fill();
    for (let i = 0; i < 6; i++) { const a = i * TAU / 6; ctx.beginPath(); ctx.arc(Math.cos(a) * 25, Math.sin(a) * 25, 3, 0, TAU); ctx.fill(); }
    ctx.restore();
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = col; ctx.shadowColor = L.rgba(col, 0.9); ctx.shadowBlur = 14 * k;
    ctx.beginPath(); ctx.arc(0, 0, 44, -1.0, -0.15); ctx.arc(0, 0, 24, -0.15, -1.0, true); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  function card(ctx, i, y, text, col, on, past, lt, sc, fill) {
    const show = ap(lt, 0.1 + i * 0.12, 0.45);
    if (show <= 0) return;
    const x = 80, w = 740, h = 150;
    const act = L.clamp(on);
    ctx.save();
    ctx.globalAlpha = L.clamp(show * 2) * (0.38 + 0.62 * Math.max(act, past * 0.85));
    ctx.translate((1 - E.outCubic(show)) * -60, 0);
    const pop = act > 0 && act < 1 ? 1 + 0.05 * Math.sin(act * PI) : 1;
    ctx.translate(x + w / 2, y); ctx.scale(pop, pop); ctx.translate(-(x + w / 2), -y);
    ctx.fillStyle = 'rgba(12,17,24,0.9)'; L.rr(ctx, x, y - h / 2, w, h, 28); ctx.fill();
    ctx.strokeStyle = act > 0 ? L.rgba(col, 0.4 + 0.6 * act) : 'rgba(159,179,200,0.25)'; ctx.lineWidth = 3 + 2 * act;
    if (act > 0) { ctx.shadowColor = L.rgba(col, 0.6 * act); ctx.shadowBlur = 26 * act; }
    L.rr(ctx, x, y - h / 2, w, h, 28); ctx.stroke(); ctx.shadowBlur = 0;
    // step number
    ctx.fillStyle = act > 0 ? col : '#3a4656'; ctx.beginPath(); ctx.arc(x + 80, y, 50, 0, TAU); ctx.fill();
    if (i === 0) warnTri(ctx, x + 80, y + 4, 0.62, '#0d1117', 1);
    else discIcon(ctx, x + 80, y, '#0d1117', act, act > 0 ? lt : 0, 0);
    ctx.font = `800 46px ${L.FONT}`; ctx.fillStyle = C.white; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    ctx.fillText(text, x + 158, y - 16);
    // brake force bar
    const bx = x + 158, by = y + 34, bw = 520;
    ctx.fillStyle = '#26303c'; L.rr(ctx, bx, by - 9, bw, 18, 9); ctx.fill();
    if (fill > 0) {
      ctx.fillStyle = col; ctx.shadowColor = L.rgba(col, 0.8); ctx.shadowBlur = 16;
      L.rr(ctx, bx, by - 9, Math.max(18, bw * fill), 18, 9); ctx.fill(); ctx.shadowBlur = 0;
    }
    if (i === 0 && act > 0) {          // beep waves instead of a bar fill
      for (let j = 0; j < 3; j++) {
        const u = (lt * 1.8 + j / 3) % 1;
        ctx.strokeStyle = L.rgba(col, (1 - u) * act); ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(x + 640, y - 16, 12 + u * 36, -0.7, 0.7); ctx.stroke();
      }
    }
    ctx.restore();
  }
  const S4 = {
    draw(ctx, p, lt, sc) {
      const warn = ap(lt, T_WARN, 0.25), part = ap(lt, T_PART, 0.25), full = ap(lt, T_FULL, 0.2);
      const blink = lt > T_WARN && lt < T_PART ? (Math.sin((lt - T_WARN) * 14) > -0.3 ? 1 : 0.55) : 1;
      card(ctx, 0, CARDS[0], lab(sc, 0), AMBER, warn * blink * (1 - part * 0.6), part, lt, sc, 0);
      const pf = 0.42 * E.outCubic(L.inv(T_PART, T_PART + 1.0, lt));
      card(ctx, 1, CARDS[1], lab(sc, 1), ORANGE, part * (1 - full * 0.6), full, lt, sc, pf);
      card(ctx, 2, CARDS[2], lab(sc, 2), RED, full, 0, lt, sc, E.outCubic(L.inv(T_FULL, T_FULL + 0.3, lt)));
      // reaction wait ring around step 1
      const wk = L.inv(T_WAIT0, T_PART, lt);
      if (wk > 0 && wk < 1) {
        ctx.save(); ctx.strokeStyle = L.rgba(C.white, 0.85); ctx.lineWidth = 7; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(160, CARDS[0], 62, -PI / 2, -PI / 2 + TAU * (1 - wk)); ctx.stroke(); ctx.restore();
      }
      // small car below: brake light + nose dive follow the stage
      const brake = Math.max(part * 0.5, full);
      const decel = lt < T_PART ? 0 : lt < T_FULL ? 0.35 : 1;
      const v = Math.max(0, 1 - 0.18 * Math.max(0, lt - T_PART) - 0.55 * Math.max(0, lt - T_FULL));
      const scroll = 760 * (lt - 0.09 * Math.max(0, lt - T_PART) ** 2 - 0.27 * Math.max(0, lt - T_FULL) ** 2);
      ctx.save(); ctx.globalAlpha = ap(lt, 0.2, 0.5);
      const gy = 1218;
      ctx.save(); ctx.beginPath(); ctx.rect(0, gy - 150, 1080, 200); ctx.clip();
      roadSide(ctx, gy, scroll);
      ctx.restore();
      const pitch = lt < T_PART ? 0 : 0.012 * part + 0.022 * full * (lt < T_FULL + 0.6 ? 1 : 1 + 0.4 * L.wobble(lt - T_FULL - 0.6, 1.5, 3));
      ctx.save(); ctx.translate(430, gy); ctx.scale(0.5, 0.5);
      carSide(ctx, { brake, pitch, wheelAng: scroll / 31, blur: 0.3 * v });
      ctx.restore();
      radarArcs(ctx, 430 + 163, gy - 31, lt, { t0: 0, every: 0.25, v: 600, max: 260, ang: 0.3, w: 4 });
      ctx.restore();
      void decel;
      L.title(ctx, ttl(sc), ap(lt, 0.08, 0.7));
    },
  };

  // ======================= S5: 1 second reaction = 14 m at 50 km/h =======================
  const GY5 = 1020, RX0 = 120, PXM = 50;          // ruler: x of 0 m, px per metre
  const T_SEE = 1.2, T_REACT = 3.0, T_14 = 5.35, T_BW = 6.0;
  const CS5 = 0.55, FRONT5 = 327 * CS5;
  function s5front(lt) {                          // front bumper x; constant speed until the freeze
    const v = (14 * PXM) / (T_REACT - T_SEE);
    return RX0 + v * (Math.min(lt, T_REACT) - T_SEE);
  }
  function stopwatch(ctx, x, y, r, val, k, lt, run) {
    if (k <= 0) return;
    ctx.save(); ctx.translate(x, y); const e = E.outBackS(L.clamp(k)); ctx.scale(e, e);
    ctx.fillStyle = '#9fb3c8'; L.rr(ctx, -18, -r - 34, 36, 26, 6); ctx.fill();
    ctx.save(); ctx.rotate(0.7); L.rr(ctx, -10, -r - 20, 20, 18, 5); ctx.fill(); ctx.restore();
    ctx.fillStyle = 'rgba(10,14,20,0.94)'; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#9fb3c8'; ctx.lineWidth = 6; ctx.stroke();
    ctx.strokeStyle = AMBER; ctx.lineWidth = 12; ctx.lineCap = 'round'; ctx.shadowColor = L.rgba(AMBER, 0.8); ctx.shadowBlur = run ? 20 : 8;
    ctx.beginPath(); ctx.arc(0, 0, r - 16, -PI / 2, -PI / 2 + TAU * L.clamp(val)); ctx.stroke(); ctx.shadowBlur = 0;
    ctx.fillStyle = C.white; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `900 58px ${L.FONT_D}`; ctx.fillText(de(val, 2), 0, -6);
    ctx.font = `800 30px ${L.FONT}`; ctx.fillStyle = C.dim; ctx.fillText('s', 0, 40);
    ctx.restore();
    void lt;
  }
  const S5 = {
    draw(ctx, p, lt, sc) {
      const frozen = lt > T_REACT;
      const fr = s5front(lt);
      roadSide(ctx, GY5, frozen ? s5front(T_REACT) * 0.3 : fr * 0.3, 1);
      // ruler
      const rk = ap(lt, 0.2, 0.6);
      if (rk > 0) {
        ctx.save(); ctx.globalAlpha = rk;
        const y = GY5 + 78;
        ctx.strokeStyle = 'rgba(159,179,200,0.7)'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(RX0, y); ctx.lineTo(RX0 + 14 * PXM, y); ctx.stroke();
        ctx.font = `700 28px ${L.FONT}`; ctx.fillStyle = C.dim; ctx.textAlign = 'center';
        for (let m = 0; m <= 14; m++) {
          const x = RX0 + m * PXM, big = m % 5 === 0 || m === 14;
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + (big ? 24 : 12)); ctx.stroke();
          if (big) ctx.fillText(m + (m === 14 ? ' m' : ''), x, y + 56);
        }
        // reaction band
        const bx1 = L.clamp(fr, RX0, RX0 + 14 * PXM);
        if (bx1 > RX0) {
          const pulse = frozen ? 0.8 + 0.2 * Math.sin(lt * 5) : 1;
          ctx.fillStyle = L.rgba(AMBER, 0.85 * pulse); ctx.shadowColor = L.rgba(AMBER, 0.7); ctx.shadowBlur = 18;
          L.rr(ctx, RX0, y - 30, bx1 - RX0, 22, 8); ctx.fill(); ctx.shadowBlur = 0;
        }
        // braking distance (dashed, beyond)
        const bw = ap(lt, T_BW, 0.6);
        if (bw > 0) {
          ctx.strokeStyle = L.rgba(RED, 0.85 * bw); ctx.lineWidth = 6; ctx.setLineDash([16, 12]);
          ctx.beginPath(); ctx.moveTo(RX0 + 14 * PXM + 8, y - 19); ctx.lineTo(RX0 + 14 * PXM + 8 + 260 * E.outCubic(bw), y - 19); ctx.stroke();
          ctx.setLineDash([]);
        }
        ctx.restore();
        ctx.save(); ctx.font = `800 36px ${L.FONT}`; ctx.textBaseline = 'middle';
        ctx.globalAlpha = ap(lt, 1.6, 0.4); ctx.fillStyle = AMBER; ctx.textAlign = 'left';
        ctx.fillText(lab(sc, 0), RX0, GY5 + 178);
        ctx.globalAlpha = ap(lt, T_BW + 0.1, 0.4); ctx.fillStyle = RED; ctx.textAlign = 'right';
        ctx.fillText(lab(sc, 2), 850, GY5 + 178);
        ctx.restore();
      }
      // hazard ahead
      const hz = ap(lt, T_SEE - 0.25, 0.3);
      if (hz > 0) {
        ctx.save(); ctx.globalAlpha = hz;
        walker(ctx, 975, GY5, 0.78, 0, { face: -1 });
        ctx.restore();
        bracket(ctx, 922, GY5 - 168, 106, 168, RED, hz, '', lt);
      }
      // car
      const cx = fr - FRONT5;
      ctx.save(); ctx.translate(cx, GY5); ctx.scale(CS5, CS5);
      carSide(ctx, { brake: frozen ? E.outCubic(L.clamp((lt - T_REACT) / 0.15)) : 0, wheelAng: fr / (62 * CS5), blur: frozen ? 0 : 0.3,
        pitch: frozen ? 0.02 * L.clamp((lt - T_REACT) / 0.2) : 0 });
      ctx.restore();
      // freeze flash ring
      if (frozen && lt < T_REACT + 0.6) {
        const u = (lt - T_REACT) / 0.6;
        ctx.strokeStyle = L.rgba(AMBER, 1 - u); ctx.lineWidth = 6;
        ctx.beginPath(); ctx.arc(fr, GY5 - 40, 30 + 140 * E.outCubic(u), 0, TAU); ctx.stroke();
      }
      // stopwatch + chips
      const val = L.clamp((lt - T_SEE) / (T_REACT - T_SEE));
      stopwatch(ctx, 240, 640, 124, val, ap(lt, 0.25, 0.5), lt, lt > T_SEE && !frozen);
      chip(ctx, UI().slowmo || 'ZEITLUPE', 400, 590, AMBER, ap(lt, T_SEE, 0.3) * (1 - ap(lt, T_REACT + 0.3, 0.3)), lt);
      chip(ctx, lab(sc, 1), 400, 690, C.blue, ap(lt, 3.75, 0.35), lt);
      // 14 m dimension above the car
      const dk = ap(lt, T_14, 0.45);
      if (dk > 0) {
        const y = 830, x0 = RX0, x1 = L.lerp(RX0, RX0 + 14 * PXM, E.outCubic(dk));
        ctx.save();
        ctx.strokeStyle = AMBER; ctx.fillStyle = AMBER; ctx.lineWidth = 5; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x0, y - 20); ctx.lineTo(x0, y + 20); ctx.moveTo(x1, y - 20); ctx.lineTo(x1, y + 20);
        ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke();
        const pop = 1 + 0.15 * L.wobble(lt - T_14 - 0.3, 2, 5) * L.clamp((lt - T_14 - 0.3) * 8);
        ctx.translate((x0 + RX0 + 14 * PXM) / 2, y - 52); ctx.scale(pop, pop);
        ctx.globalAlpha = L.clamp(dk * 2);
        ctx.font = `900 84px ${L.FONT_D}`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
        ctx.shadowColor = L.rgba(AMBER, 0.6); ctx.shadowBlur = 26;
        ctx.fillText('14 m', 0, 20);
        ctx.restore();
      }
      L.title(ctx, ttl(sc), ap(lt, 0.08, 0.7));
    },
  };

  // ======================= S6: camera view, pedestrian + cyclist, CTA, loop =======================
  const HY = 790, RB = 1310;                       // horizon, road bottom
  const depth = (u) => HY + (RB - HY) * u * u;     // u 0 (far) .. 1 (near) -> screen y
  const halfW = (y) => 60 + (y - HY) * 1.25;       // half road width at screen y
  const T_PED = 2.2, T_BIKE = 3.0, T_BADGE = 1.4, T_CTA = 4.55;
  function roadPersp(ctx, travel, lt) {
    const g = ctx.createLinearGradient(0, HY, 0, RB);
    g.addColorStop(0, '#1a2129'); g.addColorStop(1, '#232c37');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(540 - halfW(HY), HY); ctx.lineTo(540 + halfW(HY), HY); ctx.lineTo(540 + halfW(RB), RB); ctx.lineTo(540 - halfW(RB), RB); ctx.closePath(); ctx.fill();
    // horizon glow
    const hg = ctx.createLinearGradient(0, HY - 120, 0, HY + 10);
    hg.addColorStop(0, 'rgba(90,169,255,0)'); hg.addColorStop(1, 'rgba(90,169,255,0.12)');
    ctx.fillStyle = hg; ctx.fillRect(0, HY - 120, 1080, 130);
    ctx.strokeStyle = 'rgba(232,238,245,0.55)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(540 - halfW(HY) + 8, HY); ctx.lineTo(540 - halfW(RB) + 40, RB);
    ctx.moveTo(540 + halfW(HY) - 8, HY); ctx.lineTo(540 + halfW(RB) - 40, RB); ctx.stroke();
    // centre dashes moving toward the viewer
    ctx.fillStyle = 'rgba(232,238,245,0.5)';
    for (let i = 0; i < 6; i++) {
      const u0 = ((i / 6 + travel) % 1), u1 = Math.min(1, u0 + 0.07);
      const y0 = depth(u0), y1 = depth(u1), w0 = 2 + halfW(y0) * 0.02, w1 = 2 + halfW(y1) * 0.02;
      ctx.beginPath(); ctx.moveTo(540 - w0, y0); ctx.lineTo(540 + w0, y0); ctx.lineTo(540 + w1, y1); ctx.lineTo(540 - w1, y1); ctx.closePath(); ctx.fill();
    }
    void lt;
  }
  function zebra(ctx, uz) {
    const y0 = depth(uz), y1 = depth(uz + 0.09);
    ctx.fillStyle = 'rgba(232,238,245,0.42)';
    const n = 9;
    for (let i = 0; i < n; i++) {
      const a = -1 + (i + 0.15) * 2 / n, b = -1 + (i + 0.75) * 2 / n;
      ctx.beginPath();
      ctx.moveTo(540 + a * halfW(y0), y0); ctx.lineTo(540 + b * halfW(y0), y0);
      ctx.lineTo(540 + b * halfW(y1), y1); ctx.lineTo(540 + a * halfW(y1), y1); ctx.closePath(); ctx.fill();
    }
  }
  function ctaIcon(ctx, x, y, s, lt) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.fillStyle = '#26303c'; ctx.beginPath(); ctx.arc(0, 0, 70, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#3a4656'; ctx.lineWidth = 6; ctx.stroke();
    L.glowDot(ctx, -26, 0, 11, CYAN, 1);
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const u = (lt * 1.2 + i / 3) % 1;
      ctx.strokeStyle = L.rgba(CYAN, 1 - u); ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(-26, 0, 14 + u * 62, -0.62, 0.62); ctx.stroke();
    }
    ctx.restore();
  }
  const S6 = {
    draw(ctx, p, lt, sc) {
      const D = sc.dur;
      const cta = L.clamp((lt - T_CTA) / 0.4);
      const loopK = L.clamp((lt - (D - 0.45)) / 0.45);
      const lk = 1 - cta;
      // ego car slows and stops before the crossing
      const stopT = 3.6;
      const travel = 0.55 * (Math.min(lt, stopT) - Math.min(lt, stopT) ** 2 / (2 * stopT));
      const crossU = 0.62 + 0.25 * (travel / (0.55 * stopT / 2));   // crossing comes closer while driving
      ctx.save();
      ctx.globalAlpha = 0.35 + 0.65 * lk;
      roadPersp(ctx, travel, lt);
      zebra(ctx, crossU - 0.2);
      // cyclist (far, right -> left)
      const by = depth(0.36 + 0.12 * (travel / (0.55 * stopT / 2))), bs = 0.45 + 0.4 * (by - HY) / (RB - HY);
      const bx = L.lerp(980, 700, L.clamp((lt + 0.4) / 7.5));
      cyclist(ctx, bx, by, bs, lt * 5, { face: -1 });
      // pedestrian on the crossing (near, left -> right)
      const py = depth(crossU - 0.2 + 0.045), ps = 0.55 + 0.7 * (py - HY) / (RB - HY);
      const px = L.lerp(230, 480, L.clamp((lt + 0.2) / 6.5));
      walker(ctx, px, py, ps, lt * 7, { face: 1 });
      bracket(ctx, px - 75 * ps, py - 235 * ps, 150 * ps, 235 * ps, GREEN, ap(lt, T_PED, 0.35), lab(sc, 0), lt);
      bracket(ctx, bx - 100 * bs, by - 228 * bs, 200 * bs, 228 * bs, AMBER, ap(lt, T_BIKE, 0.35), lab(sc, 1), lt);
      // viewfinder corners + scan line
      ctx.save();
      ctx.strokeStyle = 'rgba(159,179,200,0.55)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      const vx0 = 70, vy0 = 610, vx1 = 1010, vy1 = 1260, c = 50;
      ctx.beginPath();
      ctx.moveTo(vx0, vy0 + c); ctx.lineTo(vx0, vy0); ctx.lineTo(vx0 + c, vy0);
      ctx.moveTo(vx1 - c, vy0); ctx.lineTo(vx1, vy0); ctx.lineTo(vx1, vy0 + c);
      ctx.moveTo(vx1, vy1 - c); ctx.lineTo(vx1, vy1); ctx.lineTo(vx1 - c, vy1);
      ctx.moveTo(vx0 + c, vy1); ctx.lineTo(vx0, vy1); ctx.lineTo(vx0, vy1 - c);
      ctx.stroke();
      const sy = L.lerp(vy0, vy1, (lt * 0.6) % 1);
      const sg = ctx.createLinearGradient(0, sy - 40, 0, sy);
      sg.addColorStop(0, 'rgba(127,214,255,0)'); sg.addColorStop(1, 'rgba(127,214,255,0.18)');
      ctx.fillStyle = sg; ctx.fillRect(vx0, sy - 40, vx1 - vx0, 40);
      ctx.restore();
      badge(ctx, lab(sc, 2), 80, 530, GREEN, ap(lt, T_BADGE, 0.45));
      L.title(ctx, ttl(sc), ap(lt, 0.08, 0.7));
      ctx.restore();
      if (cta > 0) {
        const cardOut = 1 - E.inCubic(loopK);
        ctx.fillStyle = `rgba(13,17,23,${0.62 * cta * cardOut})`; ctx.fillRect(0, 0, 1080, 1920);
        const ck = E.outBack(L.clamp((lt - T_CTA - 0.05) / 0.5));
        const ccx = 470, ccy = 820, cw = 720, chh = 330;
        ctx.save();
        ctx.globalAlpha = L.clamp(ck * 2) * cardOut;
        const cs = 0.9 + 0.1 * ck - 0.15 * E.inCubic(loopK);
        ctx.translate(ccx, ccy + (1 - ck) * 120); ctx.scale(cs, cs);
        ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 50; ctx.shadowOffsetY = 16;
        const cg = ctx.createLinearGradient(0, -chh / 2, 0, chh / 2);
        cg.addColorStop(0, '#1d2733'); cg.addColorStop(1, '#121922');
        ctx.fillStyle = cg; L.rr(ctx, -cw / 2, -chh / 2, cw, chh, 34); ctx.fill();
        ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
        ctx.strokeStyle = L.rgba(C.fluid, 0.9); ctx.lineWidth = 3; L.rr(ctx, -cw / 2, -chh / 2, cw, chh, 34); ctx.stroke();
        ctaIcon(ctx, -cw / 2 + 120, -30, 1, lt);
        const fit = L.fitText(ctx, UI().cta || 'Folge für mehr *Technik*', 900, L.FONT_D, 64, 40, 420, 2);
        ctx.font = fit.font; ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
        const lh = fit.size * 1.1, ty0 = -30 - (fit.lines.length * lh) / 2 + fit.size * 0.8;
        fit.lines.forEach((ln, i) => L.drawLine(ctx, ln, -cw / 2 + 230, ty0 + i * lh, C.white, C.fluid, fit.lines.sp));
        const bp2 = 1 + 0.04 * Math.sin(lt * 7);
        ctx.save(); ctx.translate(0, 100); ctx.scale(bp2, bp2);
        ctx.fillStyle = C.fluid; ctx.shadowColor = L.rgba(C.fluid, 0.8); ctx.shadowBlur = 26;
        L.rr(ctx, -150, -34, 300, 68, 34); ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#0d1117'; ctx.font = `900 34px ${L.FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(UI().follow || '+  FOLGEN', 0, 2);
        ctx.restore();
        ctx.restore();
      }
      if (loopK > 0 && window.SCENES.S1) {
        ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalCompositeOperation = 'destination-out';
        ctx.fillStyle = `rgba(0,0,0,${E.inOutSine(loopK)})`; ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
        ctx.restore();
        const s1 = sc.scene('S1'), D1 = s1 ? s1.end - s1.start : 3, t1 = lt - D;
        ctx.save(); ctx.globalAlpha = E.inOutSine(loopK);
        window.SCENES.S1.draw(ctx, t1 / D1, t1, Object.assign({}, sc, { id: 'S1', dur: D1, onscreen: '', labels: [] }));
        ctx.restore();
      }
    },
  };

  // ---------- global effects ----------
  const st0 = (id) => { const s = window.TL && window.TL.scenes && window.TL.scenes.find(x => x.id === id); return s ? s.start : -99; };
  window.SCENE_FX = {
    shake(t) {
      const hits = [[st0('S1') + TS, 22, 6], [st0('S1') + TB, 8, 9], [st0('S3') + T_BANG, 12, 7], [st0('S4') + T_FULL, 20, 6],
        [st0('S5') + T_REACT, 7, 10], [st0('S5') + T_14 + 0.3, 6, 10]];
      let dx = 0, dy = 0, r = 0;
      for (const [t0, A, damp] of hits) {
        const u = t - t0;
        if (u < 0 || u > 1.4) continue;
        const a = A * Math.exp(-damp * u);
        dx += a * (L.noise1(u * 30 + t0, 3) - 0.5) * 2;
        dy += a * (L.noise1(u * 27 + t0, 7) - 0.5) * 2;
        r += a * 0.0012 * (L.noise1(u * 19 + t0, 11) - 0.5);
      }
      return (Math.abs(dx) + Math.abs(dy) > 0.05) ? [dx, dy, r, 1 + Math.min(0.05, (Math.abs(dx) + Math.abs(dy)) * 0.0012)] : null;
    },
    flash(t) {
      const fl = [[st0('S1') + TB, 0.16, 10, '#ff4d4d'], [st0('S4') + T_FULL, 0.18, 9, '#ff4d4d'], [st0('S3') + T_BANG, 0.1, 9, '#ff4d4d'],
        [st0('S5') + T_REACT, 0.14, 9, '#ffb020']];
      let best = null;
      for (const [t0, A, damp, col] of fl) {
        const u = t - t0;
        if (u < 0 || u > 1) continue;
        const a = A * Math.exp(-damp * u);
        if (!best || a > best[0]) best = [a, col];
      }
      return best;
    },
  };

  window.SCENE_TRANS = {
    'S1>S2': { type: 'zoom', ca: [XS + 301, GY1 - 58], cb: [SENS2[0], SENS2[1]] },
    'S2>S3': { type: 'wipe' },
    'S3>S4': { type: 'zoom', ca: [GAUGE[0], GAUGE[1]], cb: [160, CARDS[0]] },
    'S4>S5': { type: 'wipe' },
    'S5>S6': { type: 'zoomout', ca: [540, 900], cb: [540, 900] },
  };
  window.SCENES = { S1, S2, S3, S4, S5, S6 };
})();
