/* scenes.js - Airbag. S1..S6. draw(ctx, p, lt, sc): p = scene progress, lt = seconds since scene start.
   Texts come from the timeline (onscreen, labels, ui); nothing here is language-specific except fallbacks.
   S1 crash (slow motion) -> S2 x-ray: sensor, control unit, decision -> S3 gas generator ignition ->
   S4 30 ms inflation -> S5 venting, soft catch -> S6 seat belt, CTA, loop. */
(function () {
  const C = L.COL, E = L.E, TAU = L.TAU, PI = L.PI;

  // ---------- car (side view), shared with the brake reel ----------
  function wheelSide(ctx, cx, cy, R, ang, o = {}) {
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
      ctx.globalAlpha = alpha;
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
      ctx.globalAlpha = 1;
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
    const { brake = 0, pitch = 0, wheelAng = 0, blur = 0, sheen = -1, discGlow = 0, crumple = 0, inside = null } = o;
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
    bg.addColorStop(0, '#4a607a'); bg.addColorStop(0.45, '#2b3a4d'); bg.addColorStop(1, '#151d27');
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
    hl.addColorStop(0, `rgba(200,230,255,${0.55 * (1 - crumple)})`); hl.addColorStop(1, 'rgba(200,230,255,0)');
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
    if (crumple > 0) crumpleFront(ctx, body, crumple, false);
    ctx.restore();
  }

  // ======================= shared helpers =======================
  const RED = '#ff4d4d', GREEN = '#3ddc84', BLUE = '#5aa9ff', CYAN = '#7fd6ff', FIRE = '#ff7a1a';
  const GAS = '#d8efff', DUMMY = '#f2b632', DUMMY_D = '#9a6a10', BAGC = '#eef2f6';
  const UI = () => (window.TL && window.TL.ui) || {};
  const lab = (sc, i, keep) => {
    const a = Array.isArray(sc.labels) ? sc.labels : [];
    const v = a[i];
    if (!v) return '';
    return keep ? String(v) : String(v).replace(/\*/g, '');
  };
  const ttl = (sc) => sc.onscreen || '';
  const ap = (lt, t0, d = 0.6) => L.clamp((lt - t0) / d);
  const H = (i, s) => L.hash(i, s);
  const T_IMPACT = 0.7;                       // S1: moment of the crash (scene time)
  const T_IGNITE = 0.8, T_BURST = 3.4;        // S3
  const T_DECIDE = 7.75;                      // S2: switch lands on JA
  const T_CLICK = 3.05;                       // S6: buckle clicks

  // status chip with blinking dot ("ZEITLUPE")
  function chip(ctx, text, x, y, col, k, lt) {
    if (!text || k <= 0) return;
    ctx.save();
    ctx.globalAlpha = L.clamp(k * 1.6);
    ctx.font = `800 30px ${L.FONT}`;
    const tw = ctx.measureText(text).width, w = tw + 72, h = 54;
    const s = 0.75 + 0.25 * E.outBack(L.clamp(k));
    ctx.translate(x, y); ctx.scale(s, s);
    ctx.fillStyle = 'rgba(10,14,20,0.82)'; L.rr(ctx, 0, -h / 2, w, h, h / 2); ctx.fill();
    ctx.strokeStyle = L.rgba(col, 0.85); ctx.lineWidth = 2.5; L.rr(ctx, 0, -h / 2, w, h, h / 2); ctx.stroke();
    const blink = 0.35 + 0.65 * (Math.sin(lt * 7) > -0.2 ? 1 : 0);
    ctx.fillStyle = L.rgba(col, blink); ctx.shadowColor = L.rgba(col, 0.9); ctx.shadowBlur = 12;
    ctx.beginPath(); ctx.arc(29, 0, 9, 0, TAU); ctx.fill(); ctx.shadowBlur = 0;
    ctx.fillStyle = C.white; ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.fillText(text, 50, 1);
    ctx.restore();
  }

  // pill with a check icon, pops in (k 0..1)
  function badge(ctx, text, x, y, col, k) {
    if (!text || k <= 0) return;
    ctx.save();
    ctx.font = `800 40px ${L.FONT}`;
    const tw = ctx.measureText(text).width, h = 72, w = tw + h + 34;
    const s = E.outBackS(L.clamp(k));
    ctx.translate(x, y); ctx.scale(s, s);
    ctx.globalAlpha = L.clamp(k * 2);
    ctx.fillStyle = 'rgba(10,14,20,0.88)'; ctx.shadowColor = L.rgba(col, 0.5); ctx.shadowBlur = 24;
    L.rr(ctx, 0, -h / 2, w, h, h / 2); ctx.fill(); ctx.shadowBlur = 0;
    ctx.strokeStyle = col; ctx.lineWidth = 3; L.rr(ctx, 0, -h / 2, w, h, h / 2); ctx.stroke();
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(h / 2, 0, h / 2 - 10, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#0d1117'; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(h / 2 - 12, 1); ctx.lineTo(h / 2 - 3, 10); ctx.lineTo(h / 2 + 13, -9); ctx.stroke();
    ctx.fillStyle = C.white; ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.fillText(text, h + 12, 2);
    ctx.restore();
  }

  // deterministic particle burst. t = seconds since the burst
  function burst(ctx, x, y, t, o) {
    const n = o.n || 40, seed = o.seed || 1, g = o.g == null ? 1400 : o.g, life = o.life || 1.2, drag = o.drag || 1.5;
    if (t < 0) return;
    for (let i = 0; i < n; i++) {
      const li = life * (0.45 + 0.55 * H(i, seed + 2));
      if (t > li) continue;
      const a = L.lerp(o.a0, o.a1, H(i, seed)), sp = L.lerp(o.v0, o.v1, H(i, seed + 1));
      const k = (1 - Math.exp(-drag * t)) / drag;
      const px = x + Math.cos(a) * sp * k, py = y + Math.sin(a) * sp * k + 0.5 * g * t * t;
      const vx = Math.cos(a) * sp * Math.exp(-drag * t), vy = Math.sin(a) * sp * Math.exp(-drag * t) + g * t;
      o.draw(ctx, px, py, 1 - t / li, i, vx, vy, t);
    }
  }
  const sparkDraw = (ctx, x, y, f, i, vx, vy) => {
    const v = Math.hypot(vx, vy) || 1, len = L.clamp(v * 0.035, 6, 70);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = L.rgba(L.heatRGB(0.55 + 0.45 * f), Math.min(1, f * 1.4)); ctx.lineWidth = 3 + 2 * f; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - vx / v * len, y - vy / v * len); ctx.stroke();
    ctx.restore();
  };
  const shardDraw = (ctx, x, y, f, i, vx, vy, t) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(t * (4 + 8 * H(i, 91)) + i);
    const s = 5 + 9 * H(i, 92);
    ctx.fillStyle = `rgba(190,225,255,${0.75 * Math.min(1, f * 2)})`;
    ctx.beginPath(); ctx.moveTo(-s, -s * 0.4); ctx.lineTo(s * 0.8, -s * 0.7); ctx.lineTo(s * 0.4, s * 0.8); ctx.closePath(); ctx.fill();
    ctx.restore();
  };
  const dustDraw = (ctx, x, y, f, i, vx, vy, t) => {
    const r = 18 + 60 * (1 - f) + 20 * H(i, 93);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(170,185,200,${0.22 * f})`); g.addColorStop(1, 'rgba(170,185,200,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  };

  // soft gas puff
  function puff(ctx, x, y, r, a, col = GAS) {
    if (a <= 0.004) return;
    const c = L.hex(col);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, L.rgba(c, a)); g.addColorStop(0.5, L.rgba(c, a * 0.45)); g.addColorStop(1, L.rgba(c, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  }

  // crash-test marker (yellow / black quadrants)
  function marker(ctx, x, y, r) {
    ctx.save(); ctx.translate(x, y);
    for (let q = 0; q < 4; q++) {
      ctx.fillStyle = q % 2 ? '#111418' : '#ffd21f';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, r, q * PI / 2, (q + 1) * PI / 2); ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = '#111418'; ctx.lineWidth = Math.max(1.2, r * 0.14);
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke();
    ctx.restore();
  }

  function limb(ctx, a, b, w, col) {
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#0b0f14'; ctx.lineWidth = w + Math.max(3, w * 0.16);
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    ctx.strokeStyle = col; ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
  }
  function joint(ctx, p, r) {
    ctx.fillStyle = '#3a4350'; ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#0b0f14'; ctx.lineWidth = Math.max(1.5, r * 0.25); ctx.stroke();
  }
  function ik(S, T, l1, l2) {
    const dx = T[0] - S[0], dy = T[1] - S[1];
    const d = Math.min(Math.hypot(dx, dy), l1 + l2 - 0.01);
    const a = Math.atan2(dy, dx);
    const A = Math.acos(L.clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
    const ea = a + A;                     // elbow bends downward
    const E1 = [S[0] + Math.cos(ea) * l1, S[1] + Math.sin(ea) * l1];
    return { elbow: E1, hand: [S[0] + Math.cos(a) * d, S[1] + Math.sin(a) * d] };
  }

  // ---------- interior geometry (one rig, any scale) ----------
  // hip = (hx, hy), s = scale. Car faces +x. Wheel plane tilted so the top is further forward.
  const WTH = 0.52;                                  // steering wheel tilt
  const U = [-Math.cos(WTH), -Math.sin(WTH)];        // from the hub toward the driver (airbag direction)
  const VT = [Math.sin(WTH), -Math.cos(WTH)];        // along the wheel plane, toward its top
  function rig(hx, hy, s, lean) {
    const base = -0.22 + lean;
    const torso = 250 * s;
    const sh = [hx + Math.sin(base) * torso, hy - Math.cos(base) * torso];
    const ha = base + 0.6 * lean;
    const hr = 58 * s, nk = 38 * s + hr;
    const head = [sh[0] + Math.sin(ha) * nk, sh[1] - Math.cos(ha) * nk];
    const hub = [hx + 257 * s, hy - 233 * s];
    const chest = [hx + Math.sin(base) * torso * 0.62 + Math.cos(base) * 40 * s, hy - Math.cos(base) * torso * 0.62 + Math.sin(base) * 40 * s];
    return { s, hip: [hx, hy], base, sh, ha, hr, head, hub, chest };
  }
  function seat(ctx, R) {
    const s = R.s;
    ctx.save(); ctx.translate(R.hip[0], R.hip[1]);
    ctx.fillStyle = '#1d2632'; ctx.strokeStyle = '#3d4b5c'; ctx.lineWidth = 3 * Math.max(0.5, s);
    ctx.save(); ctx.rotate(-0.26);
    L.rr(ctx, -128 * s, -330 * s, 78 * s, 360 * s, 34 * s); ctx.fill(); ctx.stroke();
    L.rr(ctx, -120 * s, -420 * s, 62 * s, 92 * s, 24 * s); ctx.fill(); ctx.stroke();   // headrest
    ctx.restore();
    L.rr(ctx, -110 * s, 18 * s, 330 * s, 64 * s, 26 * s); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#141b24'; ctx.fillRect(-30 * s, 80 * s, 26 * s, 120 * s);
    ctx.restore();
  }
  function wheelPt(R, along, out) {          // point on the steering wheel: along plane (+ = top), out = toward driver
    return [R.hub[0] + VT[0] * along + U[0] * out, R.hub[1] + VT[1] * along + U[1] * out];
  }
  function steering(ctx, R, flap) {
    const s = R.s;
    ctx.save();
    ctx.lineCap = 'round';
    // column into the dashboard
    ctx.strokeStyle = '#2b3542'; ctx.lineWidth = 26 * s;
    ctx.beginPath(); ctx.moveTo(R.hub[0], R.hub[1]); ctx.lineTo(R.hub[0] + 150 * s, R.hub[1] + 90 * s); ctx.stroke();
    ctx.strokeStyle = '#3f4c5c'; ctx.lineWidth = 3 * s; ctx.stroke();
    // rim (seen almost edge-on)
    ctx.translate(R.hub[0], R.hub[1]); ctx.rotate(WTH);
    ctx.strokeStyle = '#0b0f14'; ctx.lineWidth = 22 * s;
    ctx.beginPath(); ctx.ellipse(0, 0, 14 * s, 92 * s, 0, 0, TAU); ctx.stroke();
    ctx.strokeStyle = '#3a4656'; ctx.lineWidth = 15 * s; ctx.stroke();
    // hub + airbag cover (opens as two flaps)
    ctx.fillStyle = '#26303c';
    L.rr(ctx, -10 * s, -34 * s, 30 * s, 68 * s, 10 * s); ctx.fill();
    const fl = L.clamp(flap || 0);
    ctx.fillStyle = '#323e4c'; ctx.strokeStyle = '#4b5a6c'; ctx.lineWidth = 2 * s;
    for (const sg of [-1, 1]) {
      ctx.save(); ctx.translate(-12 * s, sg * 32 * s); ctx.rotate(-sg * fl * 1.3);
      L.rr(ctx, -8 * s, sg > 0 ? -32 * s : 0, 14 * s, 32 * s, 5 * s); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }
  function hand(R) { return wheelPt(R, -70 * R.s, 6 * R.s); }

  function dummy(ctx, R, o = {}) {
    const s = R.s;
    const knee = [R.hip[0] + 228 * s, R.hip[1] - 22 * s], foot = [R.hip[0] + 300 * s, R.hip[1] + 190 * s];
    ctx.save();
    ctx.lineJoin = 'round';
    // far arm (darker) + legs
    const arm = ik(R.sh, hand(R), 150 * s, 150 * s);
    limb(ctx, [R.hip[0], R.hip[1]], knee, 66 * s, DUMMY);
    joint(ctx, knee, 18 * s);
    limb(ctx, knee, foot, 50 * s, DUMMY);
    ctx.fillStyle = '#2d3642'; L.rr(ctx, foot[0] - 22 * s, foot[1] - 8 * s, 74 * s, 30 * s, 12 * s); ctx.fill();
    // torso
    ctx.save(); ctx.translate(R.hip[0], R.hip[1]); ctx.rotate(R.base);
    const tg = ctx.createLinearGradient(-60 * s, 0, 70 * s, 0);
    tg.addColorStop(0, DUMMY_D); tg.addColorStop(0.45, DUMMY); tg.addColorStop(1, '#ffd36a');
    ctx.fillStyle = tg; ctx.strokeStyle = '#0b0f14'; ctx.lineWidth = 4 * Math.max(0.5, s);
    L.rr(ctx, -62 * s, -268 * s, 128 * s, 300 * s, 52 * s); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(11,15,20,0.45)'; ctx.lineWidth = 3 * Math.max(0.4, s);
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-40 * s, (-200 + i * 34) * s); ctx.quadraticCurveTo(10 * s, (-190 + i * 34) * s, 52 * s, (-204 + i * 34) * s); ctx.stroke(); }
    marker(ctx, 16 * s, -96 * s, 17 * s);
    ctx.restore();
    joint(ctx, [R.hip[0], R.hip[1]], 20 * s);
    // neck + head
    limb(ctx, R.sh, R.head, 34 * s, '#c99a2a');
    ctx.save(); ctx.translate(R.head[0], R.head[1]); ctx.rotate(R.ha);
    const hg = ctx.createRadialGradient(-14 * s, -18 * s, 6 * s, 0, 0, R.hr * 1.1);
    hg.addColorStop(0, '#ffe08a'); hg.addColorStop(0.6, DUMMY); hg.addColorStop(1, DUMMY_D);
    ctx.fillStyle = hg; ctx.strokeStyle = '#0b0f14'; ctx.lineWidth = 4 * Math.max(0.5, s);
    ctx.beginPath(); ctx.ellipse(4 * s, 0, R.hr * 1.02, R.hr, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(R.hr * 0.98, -6 * s); ctx.quadraticCurveTo(R.hr * 1.22, 10 * s, R.hr * 0.9, 22 * s); ctx.fill(); ctx.stroke();
    marker(ctx, -4 * s, -2 * s, 19 * s);
    ctx.restore();
    if (o.mid) o.mid();
    // near arm
    joint(ctx, R.sh, 22 * s);
    limb(ctx, R.sh, arm.elbow, 44 * s, DUMMY);
    joint(ctx, arm.elbow, 15 * s);
    limb(ctx, arm.elbow, arm.hand, 38 * s, DUMMY);
    ctx.fillStyle = '#2d3642'; ctx.beginPath(); ctx.arc(arm.hand[0], arm.hand[1], 20 * s, 0, TAU); ctx.fill();
    ctx.restore();
    return { knee, foot };
  }

  // airbag outline points: k = inflation 0..1, d = deflation 0..1, R gives the head (and chest) to dent around
  function bagPoints(R, k, d, wob, n = 96) {
    const s = R.s;
    if (k <= 0.001) return null;
    const ke = E.outCubic(L.clamp(k));
    const ra = (10 + 95 * ke) * s * (1 - 0.28 * d), rb = (12 + 140 * E.outCubic(L.clamp(k * 1.12))) * s * (1 - 0.18 * d);
    const off = (12 + 118 * ke) * s - 14 * s * d;
    const c = [R.hub[0] + U[0] * off, R.hub[1] + U[1] * off];
    const pts = [];
    const wrinkle = 0.02 + 0.09 * d + 0.06 * (1 - ke);
    for (let i = 0; i < n; i++) {
      const ph = i / n * TAU;
      const w = 1 + wrinkle * (Math.sin(ph * 7 + 1.3) * 0.6 + Math.sin(ph * 13 + 0.4) * 0.4) + (wob || 0) * Math.sin(ph * 2 + 0.7);
      let x = c[0] + (U[0] * Math.cos(ph) * ra + VT[0] * Math.sin(ph) * rb) * w;
      let y = c[1] + (U[1] * Math.cos(ph) * ra + VT[1] * Math.sin(ph) * rb) * w;
      for (const [cx, cy, cr] of [[R.head[0], R.head[1], R.hr * 1.06], [R.chest[0], R.chest[1], 62 * s]]) {
        const dx = x - cx, dy = y - cy, dd = Math.hypot(dx, dy);
        if (dd < cr) { x = cx + dx / (dd || 1) * cr; y = cy + dy / (dd || 1) * cr; }
      }
      pts.push([x, y]);
    }
    pts.c = c; pts.ra = ra; pts.rb = rb;
    return pts;
  }
  function drawBag(ctx, P, k, glow) {
    if (!P) return;
    const s = 1;
    ctx.save();
    const path = new Path2D();
    P.forEach((p, i) => (i ? path.lineTo(p[0], p[1]) : path.moveTo(p[0], p[1])));
    path.closePath();
    const g = ctx.createRadialGradient(P.c[0] - P.ra * 0.3, P.c[1] - P.rb * 0.35, 4, P.c[0], P.c[1], Math.max(P.ra, P.rb) * 1.15);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.55, BAGC); g.addColorStop(1, '#a9b6c4');
    if (glow) { ctx.shadowColor = `rgba(220,240,255,${0.5 * glow})`; ctx.shadowBlur = 40 * glow; }
    ctx.fillStyle = g; ctx.fill(path);
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#7f8e9e'; ctx.lineWidth = 3; ctx.stroke(path);
    // fabric folds
    ctx.save(); ctx.clip(path);
    ctx.strokeStyle = 'rgba(110,128,148,0.35)'; ctx.lineWidth = 2.5;
    for (let i = 0; i < 4; i++) {
      const a = -0.9 + i * 0.6;
      ctx.beginPath();
      ctx.moveTo(P.c[0] + Math.cos(a) * P.ra * 0.2, P.c[1] + Math.sin(a) * P.rb * 0.2);
      ctx.quadraticCurveTo(P.c[0] + Math.cos(a + 0.4) * P.ra * 0.7, P.c[1] + Math.sin(a + 0.4) * P.rb * 0.6,
        P.c[0] + Math.cos(a + 0.2) * P.ra * 1.1, P.c[1] + Math.sin(a + 0.2) * P.rb * 1.1);
      ctx.stroke();
    }
    ctx.restore();
    ctx.restore();
  }
  function ventPts(P) {                       // two vents on the hub-facing side
    if (!P) return [];
    const n = P.length;
    return [Math.round(n * 0.5 - n * 0.17), Math.round(n * 0.5 + n * 0.17)].map(i => {
      const p = P[(i + n) % n], q = P[(i + 1) % n], r = P[(i - 1 + n) % n];
      const tx = q[0] - r[0], ty = q[1] - r[1], tl = Math.hypot(tx, ty) || 1;
      let nx = ty / tl, ny = -tx / tl;
      if ((p[0] - P.c[0]) * nx + (p[1] - P.c[1]) * ny < 0) { nx = -nx; ny = -ny; }
      return { x: p[0], y: p[1], nx, ny };
    });
  }

  // full interior (big view or inside the car window)
  function interior(ctx, R, st) {
    seat(ctx, R);
    if (st.belt) belt(ctx, R, st.belt, st.click || 0, st.lt || 0);
    dummy(ctx, R, { mid: st.belt ? () => beltFront(ctx, R, st.belt, st.click || 0) : null });
    steering(ctx, R, L.clamp((st.k || 0) * 6));
    const P = bagPoints(R, st.k || 0, st.d || 0, st.wob || 0);
    drawBag(ctx, P, st.k, st.glow || 0);
    return P;
  }

  // seat belt: path from the B-pillar anchor over the shoulder to the buckle
  function beltPath(R) {
    const s = R.s, b = R.base;
    const rot = (x, y) => [R.hip[0] + x * Math.cos(b) - y * Math.sin(b), R.hip[1] + x * Math.sin(b) + y * Math.cos(b)];
    const anchor = [R.hip[0] - 150 * s, R.hip[1] - 340 * s];
    return L.mkPath([anchor, rot(-40 * s, -262 * s), rot(6 * s, -250 * s), rot(40 * s, -180 * s), rot(62 * s, -100 * s), rot(70 * s, -30 * s), [R.hip[0] + 64 * s, R.hip[1] - 4 * s]]);
  }
  function belt(ctx, R, k, click, lt) {
    const s = R.s, a = [R.hip[0] - 150 * s, R.hip[1] - 340 * s];
    ctx.save();
    ctx.fillStyle = '#56606c'; ctx.beginPath(); ctx.arc(a[0], a[1], 16 * s, 0, TAU); ctx.fill();
    ctx.restore();
  }
  function beltFront(ctx, R, k, click) {
    const s = R.s, P = beltPath(R), d = P.len * E.inOutCubic(L.clamp(k));
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = '#0b0f14'; ctx.lineWidth = 34 * s;
    ctx.beginPath(); L.tracePath(ctx, P, 0, d); ctx.stroke();
    ctx.strokeStyle = '#3b4756'; ctx.lineWidth = 26 * s;
    ctx.beginPath(); L.tracePath(ctx, P, 0, d); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,176,32,0.9)'; ctx.lineWidth = 4 * s; ctx.setLineDash([16 * s, 12 * s]);
    ctx.beginPath(); L.tracePath(ctx, P, 0, d); ctx.stroke(); ctx.setLineDash([]);
    if (k > 0 && k < 1) { const h = L.pathAt(P, d); L.glowDot(ctx, h.x, h.y, 40 * s, C.fluid, 0.9); }
    // buckle: tongue slides into the latch at the click
    const end = L.pathAt(P, P.len), latch = [R.hip[0] + 92 * s, R.hip[1] + 8 * s];
    const ck = E.outBack(L.clamp(click));
    ctx.fillStyle = '#1b222b'; L.rr(ctx, latch[0] - 8 * s, latch[1] - 22 * s, 58 * s, 44 * s, 10 * s); ctx.fill();
    ctx.fillStyle = click >= 1 ? GREEN : RED; L.rr(ctx, latch[0] + 30 * s, latch[1] - 8 * s, 14 * s, 16 * s, 4 * s); ctx.fill();
    if (k >= 1) {
      const tx = L.lerp(end.x - 10 * s, latch[0] + 4 * s, ck), ty = L.lerp(end.y - 6 * s, latch[1], ck);
      ctx.fillStyle = '#c9d6e3'; L.rr(ctx, tx - 22 * s, ty - 12 * s, 40 * s, 24 * s, 6 * s); ctx.fill();
    }
    ctx.restore();
  }

  // ---------- X-ray car (blueprint look) ----------
  function carXray(ctx, o) {
    const crumple = o.crumple || 0, a = o.alpha == null ? 1 : o.alpha;
    ctx.save();
    ctx.globalAlpha *= a;
    const body = carBody(), win = carWin();
    ctx.fillStyle = 'rgba(90,169,255,0.07)'; ctx.fill(body);
    ctx.save(); ctx.clip(body);
    ctx.strokeStyle = 'rgba(127,214,255,0.10)'; ctx.lineWidth = 1.5;
    for (let x = -340; x < 340; x += 22) { ctx.beginPath(); ctx.moveTo(x, -220); ctx.lineTo(x, 0); ctx.stroke(); }
    ctx.restore();
    if (o.inside) o.inside(ctx);
    ctx.save(); ctx.shadowColor = L.rgba(CYAN, 0.9); ctx.shadowBlur = 16; ctx.strokeStyle = L.rgba(CYAN, 0.5); ctx.lineWidth = 7; ctx.stroke(body); ctx.restore();
    ctx.strokeStyle = L.rgba(CYAN, 0.95); ctx.lineWidth = 3; ctx.stroke(body);
    ctx.strokeStyle = L.rgba(CYAN, 0.5); ctx.lineWidth = 2; ctx.stroke(win);
    for (const wx of [-200, 200]) {
      ctx.strokeStyle = L.rgba(CYAN, 0.8); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(wx, -62, 62, 0, TAU); ctx.stroke();
      ctx.strokeStyle = L.rgba(CYAN, 0.4); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(wx, -62, 42, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.arc(wx, -62, 8, 0, TAU); ctx.stroke();
    }
    ctx.strokeStyle = L.rgba(CYAN, 0.3); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-300, -40); ctx.lineTo(300, -40); ctx.stroke();
    if (crumple > 0) crumpleFront(ctx, body, crumple, true);
    ctx.restore();
  }
  function crumpleFront(ctx, body, k, xray) {
    ctx.save(); ctx.clip(body);
    if (!xray) { ctx.fillStyle = `rgba(0,0,0,${0.4 * k})`; ctx.fillRect(262, -230, 90, 240); }
    ctx.strokeStyle = xray ? L.rgba(CYAN, 0.75 * k) : `rgba(200,215,230,${0.65 * k})`; ctx.lineWidth = 2.5;
    for (let j = 0; j < 3; j++) {
      ctx.beginPath();
      const x0 = 250 + j * 24;
      for (let i = 0; i <= 8; i++) {
        const y = -140 + i * 14, x = x0 + (i % 2 ? 12 : -6) * k;
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  // crash barrier block (side view), face at x
  function barrier(ctx, x, gy, o = {}) {
    const w = 320, h = 330, dent = o.dent || 0;
    ctx.save();
    if (o.xray) {
      ctx.fillStyle = 'rgba(90,169,255,0.05)'; ctx.fillRect(x, gy - h, w, h);
      ctx.strokeStyle = L.rgba(CYAN, 0.45); ctx.lineWidth = 2.5; ctx.strokeRect(x, gy - h, w, h);
      ctx.restore(); return;
    }
    const g = ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, '#3b4552'); g.addColorStop(1, '#232b35');
    ctx.fillStyle = g; ctx.fillRect(x, gy - h, w, h);
    ctx.save(); ctx.beginPath(); ctx.rect(x, gy - h + 40, w, h - 80); ctx.clip();
    for (let i = -6; i < 14; i++) {
      ctx.fillStyle = i % 2 ? '#141a21' : '#f4c20d';
      const sx = x + i * 46;
      ctx.beginPath(); ctx.moveTo(sx, gy); ctx.lineTo(sx + 46, gy); ctx.lineTo(sx + 46 + 160, gy - h); ctx.lineTo(sx + 160, gy - h); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = '#4d5967'; ctx.fillRect(x, gy - h, w, 10);
    ctx.strokeStyle = '#0b0f14'; ctx.lineWidth = 4; ctx.strokeRect(x, gy - h, w, h);
    if (dent > 0) {
      ctx.strokeStyle = `rgba(11,15,20,${0.8 * dent})`; ctx.lineWidth = 3;
      const cx = x + 4, cy = gy - 110;
      for (let i = 0; i < 6; i++) { const a = -PI / 2 + i * PI / 5 - 0.1; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * 70 * dent + 30, cy + Math.sin(a) * 90 * dent); ctx.stroke(); }
    }
    ctx.restore();
  }

  // stylized eye; lid 0 = open .. 1 = closed
  function eye(ctx, x, y, w, lid, k) {
    if (k <= 0) return;
    const h = w * 0.42;
    ctx.save();
    ctx.translate(x, y); const s = 0.6 + 0.4 * E.outBack(L.clamp(k)); ctx.scale(s, s);
    ctx.globalAlpha = L.clamp(k * 1.5);
    const upper = (c) => { c.moveTo(-w / 2, 0); c.bezierCurveTo(-w * 0.25, -h * (1 - 2 * lid), w * 0.25, -h * (1 - 2 * lid), w / 2, 0); };
    const lower = (c) => { c.moveTo(-w / 2, 0); c.bezierCurveTo(-w * 0.25, h * 0.85, w * 0.25, h * 0.85, w / 2, 0); };
    const open = new Path2D();
    open.moveTo(-w / 2, 0);
    open.bezierCurveTo(-w * 0.25, -h * (1 - 2 * lid), w * 0.25, -h * (1 - 2 * lid), w / 2, 0);
    open.bezierCurveTo(w * 0.25, h * 0.85, -w * 0.25, h * 0.85, -w / 2, 0);
    ctx.save(); ctx.clip(open);
    ctx.fillStyle = '#e9eef4'; ctx.fillRect(-w / 2, -h, w, h * 2);
    const ir = h * 0.62;
    const ig = ctx.createRadialGradient(0, 0, ir * 0.2, 0, 0, ir);
    ig.addColorStop(0, '#9fe0ff'); ig.addColorStop(0.7, '#2f7fd0'); ig.addColorStop(1, '#173a66');
    ctx.fillStyle = ig; ctx.beginPath(); ctx.arc(0, h * 0.05, ir, 0, TAU); ctx.fill();
    ctx.fillStyle = '#05080c'; ctx.beginPath(); ctx.arc(0, h * 0.05, ir * 0.45, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.beginPath(); ctx.arc(-ir * 0.3, -ir * 0.25, ir * 0.16, 0, TAU); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = C.white; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.shadowColor = 'rgba(127,214,255,0.6)'; ctx.shadowBlur = 18;
    ctx.beginPath(); upper(ctx); ctx.stroke();
    ctx.beginPath(); lower(ctx); ctx.stroke();
    ctx.shadowBlur = 0; ctx.lineWidth = 5;
    for (let i = 0; i < 5; i++) {         // lashes follow the upper lid
      const u = 0.2 + i * 0.15, bx = L.lerp(-w / 2, w / 2, u);
      const by = -h * (1 - 2 * lid) * 0.75 * Math.sin(u * PI);
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + (u - 0.5) * 30, by - 26); ctx.stroke();
    }
    ctx.restore();
  }

  // ======================= S1: crash hook =======================
  const GY = 1010, CS = 1.3;                       // ground line, car scale (S1 + S2 share the layout)
  const HIP_L = [-20, -58], DS = 0.3;              // driver hip in car-local coords, driver scale
  const slow = (u) => u <= 0 ? u : 0.12 * u + 0.088 * (1 - Math.exp(-u / 0.1));   // slow motion after impact
  function s1State(lt) {
    const u = lt - T_IMPACT;
    const tp = T_IMPACT + slow(u);                 // physical time
    const carX = u < 0 ? 400 - 70 * (-u / T_IMPACT) : 400 - 12 * E.outCubic(L.clamp(u / 0.3)) + 4 * E.inOutCubic(L.inv(0.3, 1.2, u));
    const barX = u < 0 ? 825 + 185 * (-u / T_IMPACT) : 825 - 6 * E.outCubic(L.clamp(u / 0.2));
    const k = E.outCubic(L.inv(T_IMPACT + 0.004, T_IMPACT + 0.05, tp));
    const lean = 0.3 * E.inOutCubic(L.inv(T_IMPACT + 0.03, T_IMPACT + 0.24, tp));
    return { u, tp, carX, barX, k, lean, crumple: E.outCubic(L.clamp(u / 0.08)) };
  }
  function carInside(st, xray) {
    return (c) => {
      const R = rig(HIP_L[0], HIP_L[1], DS, st.lean);
      interior(c, R, { k: st.k, d: 0, wob: 0.03 * L.wobble(st.u - 0.2, 3, 4) * (st.u > 0 ? 1 : 0) });
    };
  }
  const S1 = {
    draw(ctx, p, lt, sc) {
      const D = sc.dur;
      const st = s1State(lt);
      const speedK = st.u < 0 ? 1 : Math.max(0, 1 - st.u / 0.12);
      // camera: push in to the window, back out, then x-ray scan
      const zIn = E.inOutCubic(L.inv(1.0, 2.0, lt)) - E.inOutCubic(L.inv(3.4, 4.3, lt));
      const z = 1 + 0.55 * zIn;
      const F = [st.carX + 20 * CS, GY - 160 * CS];
      const scanX = L.lerp(-120, 1200, E.inOutCubic(L.inv(3.9, 5.15, lt)));
      ctx.save();
      ctx.translate(F[0], F[1]); ctx.scale(z, z); ctx.translate(-F[0], -F[1]);
      // ground + speed lines
      ctx.strokeStyle = 'rgba(159,179,200,0.35)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-200, GY); ctx.lineTo(1300, GY); ctx.stroke();
      const roll = st.u < 0 ? lt * 1100 : T_IMPACT * 1100;
      ctx.strokeStyle = 'rgba(159,179,200,0.22)'; ctx.lineWidth = 6;
      for (let i = -2; i < 14; i++) { const x = ((i * 140 - roll) % 1960 + 1960) % 1960 - 200; ctx.beginPath(); ctx.moveTo(x, GY + 40); ctx.lineTo(x + 70, GY + 40); ctx.stroke(); }
      if (speedK > 0) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 16; i++) {
          const y = 640 + H(i, 5) * 380, len = 120 + 260 * H(i, 6);
          const x = ((H(i, 7) * 1600 - lt * 2400) % 1600 + 1600) % 1600 - 300;
          ctx.strokeStyle = `rgba(160,200,255,${0.25 * speedK * (0.4 + 0.6 * H(i, 8))})`; ctx.lineWidth = 2 + 3 * H(i, 9);
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + len, y); ctx.stroke();
        }
        ctx.restore();
      }
      const drawWorld = (xray) => {
        barrier(ctx, st.barX, GY, { dent: st.crumple, xray });
        ctx.save(); ctx.translate(st.carX, GY); ctx.scale(CS, CS);
        if (xray) carXray(ctx, { crumple: st.crumple, inside: carInside(st, true) });
        else carSide(ctx, { pitch: st.u > 0 ? 0.035 * L.wobble(st.u, 1.6, 3) * L.clamp(st.u * 20) : 0, wheelAng: (st.u < 0 ? lt : T_IMPACT) * 9, blur: speedK, crumple: st.crumple, inside: carInside(st, false), sheen: -1 });
        ctx.restore();
      };
      ctx.save(); ctx.beginPath(); ctx.rect(scanX, -400, 3000, 3000); ctx.clip(); drawWorld(false); ctx.restore();
      if (scanX > -100) {
        ctx.save(); ctx.beginPath(); ctx.rect(-1000, -400, scanX + 1000, 3000); ctx.clip(); drawWorld(true); ctx.restore();
        if (scanX < 1150) L.glowStroke(ctx, (c) => { c.moveTo(scanX, 560); c.lineTo(scanX, 1060); }, CYAN, 5, 30, 1);
      }
      // debris (slow motion)
      const tb = st.tp - T_IMPACT, cx0 = 825, cy0 = GY - 120;
      const debA = 1 - ap(lt, 3.9, 0.9);
      if (tb > 0 && debA > 0) {
        ctx.save(); ctx.globalAlpha *= debA;
        burst(ctx, cx0, cy0, tb, { n: 26, seed: 11, a0: -PI * 0.95, a1: -PI * 0.45, v0: 300, v1: 1300, g: 900, life: 0.9, draw: dustDraw });
        burst(ctx, cx0 - 10, cy0 - 40, tb, { n: 46, seed: 3, a0: -PI * 1.02, a1: -PI * 0.35, v0: 700, v1: 2600, g: 1600, life: 0.8, draw: sparkDraw });
        burst(ctx, cx0 - 30, cy0 - 60, tb, { n: 34, seed: 7, a0: -PI * 0.98, a1: -PI * 0.5, v0: 500, v1: 1800, g: 1800, life: 1.1, draw: shardDraw });
        const ring = L.clamp(tb / 0.12);
        if (ring < 1) { ctx.strokeStyle = `rgba(255,240,220,${0.8 * (1 - ring)})`; ctx.lineWidth = 10 * (1 - ring) + 2; ctx.beginPath(); ctx.arc(cx0, cy0, 40 + 380 * E.outCubic(ring), 0, TAU); ctx.stroke(); }
        ctx.restore();
      }
      ctx.restore();
      // screen-space overlays
      chip(ctx, UI().slowmo || 'ZEITLUPE', 80, 478, RED, ap(lt, T_IMPACT + 0.25, 0.3) * (1 - ap(lt, 3.6, 0.4)), lt);
      const bagScr = [F[0] + (st.carX + 23 * CS - F[0]) * z, F[1] + (GY - 147 * CS - F[1]) * z];
      L.callout(ctx, { text: lab(sc, 0), ax: bagScr[0], ay: bagScr[1] - 45, lx: bagScr[0] - 10, ly: 600, side: 'right', elbow: 'v', color: CYAN }, ap(lt, 1.6, 0.6) * (1 - ap(lt, 3.4, 0.3)));
      const ek = ap(lt, 2.05, 0.45) * (1 - ap(lt, 3.5, 0.35));
      const lid = 0.08 + 0.42 * E.inOutSine(L.inv(2.4, 3.6, lt));
      eye(ctx, 690, 545, 280, lid, ek);
      if (ek > 0) {
        ctx.save(); ctx.globalAlpha = ek;
        L.callout(ctx, { text: lab(sc, 1), ax: 690, ay: 622, lx: 600, ly: 680, side: 'left', elbow: 'v', color: C.fluid }, ap(lt, 2.35, 0.5));
        ctx.restore();
      }
      L.title(ctx, ttl(sc), lt < 0 ? 0 : (lt < 0.02 ? 1 : ap(lt, 0.0, 0.5)));
    },
  };

  // ======================= S2: sensors -> control unit -> decision =======================
  const SENS = [305, -60], ECU = [-10, -46], HUB_L = [HIP_L[0] + 257 * DS, HIP_L[1] - 233 * DS];
  const toW = (p, cx) => [cx + p[0] * CS, GY + p[1] * CS];
  const S2_CX = 400 - 8;                                       // car position after the crash settles
  const decel = (u) => 0.1 + 0.035 * Math.sin(u * 23) + 0.03 * Math.sin(u * 41 + 1) + 0.86 * Math.exp(-Math.pow((u - 2.85) / 0.42, 2)) + 0.18 * Math.exp(-Math.pow((u - 3.5) / 0.25, 2));
  function wirePath(cx) {
    const s = toW(SENS, cx), e = toW(ECU, cx), h = toW(HUB_L, cx);
    return {
      a: L.mkPath(L.roundPoly([s, [s[0] - 20, GY - 40 * CS], [e[0] + 40, GY - 40 * CS], [e[0] + 20, e[1]]], 16, 8)),
      b: L.mkPath(L.roundPoly([[e[0], e[1] - 14], [e[0], h[1] + 60], [h[0] + 10, h[1] + 34], [h[0], h[1]]], 16, 8)),
    };
  }
  const S2 = {
    draw(ctx, p, lt, sc) {
      const D = sc.dur, cx = S2_CX;
      const st = s1State(99);                                  // crash state (settled, bag folded back: show module)
      // x-ray scene identical to the end of S1
      barrier(ctx, st.barX, GY, { xray: true });
      ctx.strokeStyle = 'rgba(159,179,200,0.35)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-200, GY); ctx.lineTo(1300, GY); ctx.stroke();
      ctx.strokeStyle = 'rgba(159,179,200,0.22)'; ctx.lineWidth = 6;
      const roll = T_IMPACT * 1100;
      for (let i = -2; i < 14; i++) { const x = ((i * 140 - roll) % 1960 + 1960) % 1960 - 200; ctx.beginPath(); ctx.moveTo(x, GY + 40); ctx.lineTo(x + 70, GY + 40); ctx.stroke(); }
      const s1end = s1State(sc.scene('S1') ? sc.scene('S1').end - sc.scene('S1').start : 5.5);
      const bagFade = 1 - ap(lt, 0.0, 0.8);                    // the crash-bag fades out: we rewind to "just before"
      ctx.save(); ctx.translate(st.carX, GY); ctx.scale(CS, CS);
      carXray(ctx, {
        crumple: s1end.crumple,
        inside: (c) => {
          const R = rig(HIP_L[0], HIP_L[1], DS, s1end.lean * bagFade);
          interior(c, R, { k: s1end.k * bagFade, d: 0 });
        },
      });
      ctx.restore();
      // wires + parts
      const W = wirePath(st.carX);
      const wk = ap(lt, 0.3, 0.8);
      for (const P of [W.a, W.b]) {
        ctx.strokeStyle = 'rgba(127,214,255,0.35)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
        ctx.beginPath(); L.tracePath(ctx, P, 0, P.len * wk); ctx.stroke();
      }
      const sW = toW(SENS, st.carX), eW = toW(ECU, st.carX), hW = toW(HUB_L, st.carX);
      const trig = 2.55;                                       // deceleration crosses the threshold
      // sensor
      const sk = E.outBack(ap(lt, 0.5, 0.5));
      if (sk > 0) {
        ctx.save(); ctx.translate(sW[0], sW[1]); ctx.scale(sk, sk);
        ctx.fillStyle = '#2a1416'; ctx.strokeStyle = RED; ctx.lineWidth = 3;
        L.rr(ctx, -20, -16, 40, 32, 8); ctx.fill(); ctx.stroke();
        ctx.restore();
        for (let i = 0; i < 3; i++) {
          const u = ((lt - 0.6) * (lt > trig ? 2.2 : 0.9) + i / 3) % 1;
          if (lt < 0.6) break;
          ctx.strokeStyle = L.rgba(RED, 0.7 * (1 - u)); ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(sW[0], sW[1], 22 + 70 * u, 0, TAU); ctx.stroke();
        }
        if (lt > trig) L.glowDot(ctx, sW[0], sW[1], 60, RED, 0.8 * (0.6 + 0.4 * Math.sin(lt * 30)));
      }
      // signal pulses sensor -> ECU -> airbag module
      const sig = (P, t0, dur, col) => {
        const u = L.clamp((lt - t0) / dur);
        if (u <= 0 || u >= 1) return;
        const q = L.pathAt(P, P.len * E.inOutCubic(u));
        L.glowStroke(ctx, (c) => L.tracePath(c, P, P.len * Math.max(0, E.inOutCubic(u) - 0.25), P.len * E.inOutCubic(u)), col, 5, 22, 1);
        L.glowDot(ctx, q.x, q.y, 34, col, 1);
      };
      sig(W.a, trig + 0.05, 0.55, RED);
      sig(W.a, trig + 0.35, 0.55, RED);
      sig(W.b, T_DECIDE + 0.05, 0.45, GREEN);
      // ECU
      const ek = E.outBack(ap(lt, 0.8, 0.5)), ecuHot = ap(lt, trig + 0.55, 0.3);
      if (ek > 0) {
        ctx.save(); ctx.translate(eW[0], eW[1]); ctx.scale(ek * (1 + 0.25 * ap(lt, 4.3, 0.4) * (1 - ap(lt, 5.2, 0.5))), ek);
        ctx.fillStyle = '#0f1d2e'; ctx.strokeStyle = BLUE; ctx.lineWidth = 3;
        L.rr(ctx, -34, -24, 68, 48, 8); ctx.fill(); ctx.stroke();
        ctx.fillStyle = L.rgba(BLUE, 0.4 + 0.6 * ecuHot);
        L.rr(ctx, -14, -12, 28, 24, 4); ctx.fill();
        ctx.strokeStyle = L.rgba(BLUE, 0.7); ctx.lineWidth = 2;
        for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(i * 9, -24); ctx.lineTo(i * 9, -32); ctx.moveTo(i * 9, 24); ctx.lineTo(i * 9, 32); ctx.stroke(); }
        ctx.restore();
        if (ecuHot > 0) L.glowDot(ctx, eW[0], eW[1], 70, BLUE, 0.55 * ecuHot * (0.7 + 0.3 * Math.sin(lt * 12)));
      }
      // airbag module in the wheel lights up after JA
      const go = ap(lt, T_DECIDE + 0.45, 0.25);
      if (go > 0) L.glowDot(ctx, hW[0], hW[1], 80 + 30 * Math.sin(lt * 20), GREEN, go);
      // ---- panel: deceleration graph, then the decision switch ----
      const px = 80, py = 430, pw = 760, ph = 270;
      const pk = E.outCubic(ap(lt, 0.2, 0.5));
      const gOut = ap(lt, 5.2, 0.4), swIn = ap(lt, 5.4, 0.5);
      ctx.save();
      ctx.globalAlpha = pk;
      ctx.translate(0, (1 - pk) * 30);
      ctx.fillStyle = 'rgba(10,14,20,0.82)'; L.rr(ctx, px, py, pw, ph, 28); ctx.fill();
      ctx.strokeStyle = lt > trig && lt < 5.3 ? L.rgba(RED, 0.8) : 'rgba(159,179,200,0.25)'; ctx.lineWidth = 2.5; L.rr(ctx, px, py, pw, ph, 28); ctx.stroke();
      if (gOut < 1) {
        ctx.save(); ctx.globalAlpha *= 1 - gOut;
        const gx0 = px + 40, gx1 = px + pw - 40, gy0 = py + ph - 40, gy1 = py + 70;
        ctx.font = `800 30px ${L.FONT}`; ctx.fillStyle = C.dim; ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
        ctx.fillText(lab(sc, 2) + '  (g)', gx0, py + 48);
        // threshold
        const thr = 0.5, ty = L.lerp(gy0, gy1, thr);
        const tk = ap(lt, 1.5, 0.5);
        ctx.setLineDash([14, 10]); ctx.strokeStyle = L.rgba(RED, 0.8 * tk); ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(gx0, ty); ctx.lineTo(gx0 + (gx1 - gx0) * E.outCubic(tk), ty); ctx.stroke(); ctx.setLineDash([]);
        if (tk > 0) {
          ctx.font = `800 26px ${L.FONT}`; ctx.fillStyle = L.rgba(RED, tk); ctx.textAlign = 'right';
          ctx.fillText(lab(sc, 3), gx1, ty - 12);
        }
        // live curve
        const span = 4.2, uMax = L.clamp((lt - 0.4) / span) * span;
        const xs = (u) => gx0 + (gx1 - gx0) * (u / span), ys = (v) => L.lerp(gy0, gy1, L.clamp(v, 0, 1.08));
        if (uMax > 0) {
          const pts = [];
          for (let u = 0; u <= uMax; u += 0.02) pts.push([xs(u), ys(decel(u + 0.4))]);
          pts.push([xs(uMax), ys(decel(uMax + 0.4))]);
          // red fill above the threshold
          ctx.save(); ctx.beginPath(); ctx.rect(gx0, gy1 - 20, gx1 - gx0, ty - gy1 + 20); ctx.clip();
          ctx.fillStyle = 'rgba(255,77,77,0.28)';
          ctx.beginPath(); ctx.moveTo(pts[0][0], gy0); pts.forEach(q => ctx.lineTo(q[0], q[1])); ctx.lineTo(pts[pts.length - 1][0], gy0); ctx.closePath(); ctx.fill();
          ctx.restore();
          L.glowStroke(ctx, (c) => { pts.forEach((q, i) => (i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]))); }, lt > trig ? RED : CYAN, 4, 16, 1);
          const last = pts[pts.length - 1];
          L.glowDot(ctx, last[0], last[1], 26, lt > trig ? RED : CYAN, 1);
        }
        ctx.restore();
      }
      if (swIn > 0) {
        // decision switch  [ NEIN | JA ]
        ctx.save(); ctx.globalAlpha *= swIn;
        const cx2 = px + pw / 2, cy2 = py + ph / 2 + 6, sw = 560, sh = 140;
        const pos = lt < T_DECIDE ? 0.5 + 0.06 * Math.sin(lt * 9) * ap(lt, 6.0, 0.4) : 0.5 + 0.5 * E.outBackS(ap(lt, T_DECIDE, 0.22));
        ctx.fillStyle = '#0b1118'; L.rr(ctx, cx2 - sw / 2, cy2 - sh / 2, sw, sh, sh / 2); ctx.fill();
        const done = lt >= T_DECIDE + 0.05;
        ctx.strokeStyle = done ? GREEN : 'rgba(159,179,200,0.35)'; ctx.lineWidth = 3; L.rr(ctx, cx2 - sw / 2, cy2 - sh / 2, sw, sh, sh / 2); ctx.stroke();
        const kx = L.lerp(cx2 - sw / 2 + sh / 2, cx2 + sw / 2 - sh / 2, pos);
        ctx.font = `900 54px ${L.FONT_D}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = L.rgba(RED, done ? 0.35 : 0.9); ctx.fillText(UI().nein || 'NEIN', cx2 - sw / 4 - 10, cy2 + 2);
        ctx.fillStyle = done ? GREEN : L.rgba(GREEN, 0.9); ctx.fillText(UI().ja || 'JA', cx2 + sw / 4 + 10, cy2 + 2);
        // knob
        ctx.save();
        ctx.shadowColor = done ? L.rgba(GREEN, 0.9) : 'rgba(0,0,0,0.5)'; ctx.shadowBlur = done ? 40 : 18;
        ctx.fillStyle = done ? GREEN : '#c9d6e3';
        ctx.beginPath(); ctx.arc(kx, cy2, sh / 2 - 12, 0, TAU); ctx.fill();
        ctx.restore();
        ctx.fillStyle = '#0d1117'; ctx.font = `900 64px ${L.FONT_D}`;
        ctx.fillText(done ? '✓' : '?', kx, cy2 + 3);
        if (done) {
          const r = ap(lt, T_DECIDE, 0.5);
          ctx.strokeStyle = L.rgba(GREEN, 0.8 * (1 - r)); ctx.lineWidth = 6;
          ctx.beginPath(); ctx.arc(kx, cy2, sh / 2 + 80 * E.outCubic(r), 0, TAU); ctx.stroke();
        }
        ctx.restore();
      }
      ctx.restore();
      // callouts
      L.callout(ctx, { text: lab(sc, 0), ax: sW[0], ay: sW[1] + 18, lx: 820, ly: 1100, side: 'right', elbow: 'v', color: RED }, ap(lt, 1.0, 0.6));
      L.callout(ctx, { text: lab(sc, 1), ax: eW[0], ay: eW[1] + 26, lx: 200, ly: 1185, side: 'left', elbow: 'v', color: BLUE }, ap(lt, 4.35, 0.6));
      // titles: first "sensors measure", then the question
      const t2 = ap(lt, 4.25, 0.6);
      if (t2 < 1) { ctx.save(); L.title(ctx, lab(sc, 4, true), ap(lt, 0.1, 0.7), { alpha: 1 - ap(lt, 4.0, 0.25) }); ctx.restore(); }
      if (lt > 4.2) L.title(ctx, ttl(sc), t2);
    },
  };

  // ======================= S3: ignition inside the gas generator =======================
  const GG = [450, 790], GR = 262;
  const TABS = (() => {                                      // propellant tablets on a hex grid in the ring 70..195
    const a = [];
    for (let y = -200; y <= 200; y += 30) for (let x = -200; x <= 200; x += 30) {
      const xx = x + ((y / 30) % 2 ? 15 : 0), r = Math.hypot(xx, y);
      if (r > 78 && r < 190) a.push([xx, y, r]);
    }
    return a;
  })();
  const S3 = {
    draw(ctx, p, lt, sc) {
      const D = sc.dur, [cx, cy] = GG;
      const ign = lt - T_IGNITE;
      const front = ign < 0 ? 0 : 62 + 140 * E.outCubic(L.clamp(ign / 1.3));
      const bk = ap(lt, T_BURST, 0.12);
      const gasOn = ign > 0.5;
      // airbag fabric around the module, inflating
      const inf = 0.25 * E.outCubic(ap(lt, 1.6, 1.6)) + 0.75 * E.outBack(ap(lt, T_BURST, 0.9));
      const bagR = GR + 40 + 290 * inf;
      ctx.save();
      const bp = new Path2D();
      for (let i = 0; i <= 120; i++) {
        const a = i / 120 * TAU, w = 1 + (0.012 + 0.03 * (1 - inf)) * Math.sin(a * 9 + lt * 3) + 0.012 * Math.sin(a * 5 - lt * 2);
        const x = cx + Math.cos(a) * bagR * w, y = cy + Math.sin(a) * bagR * w * 0.96;
        i ? bp.lineTo(x, y) : bp.moveTo(x, y);
      }
      bp.closePath();
      const bg = ctx.createRadialGradient(cx, cy, GR, cx, cy, bagR);
      bg.addColorStop(0, 'rgba(220,235,250,0.02)'); bg.addColorStop(1, `rgba(220,235,250,${0.04 + 0.05 * inf})`);
      ctx.fillStyle = bg; ctx.fill(bp);
      ctx.strokeStyle = `rgba(220,235,250,${0.35 + 0.35 * inf})`; ctx.lineWidth = 4; ctx.stroke(bp);
      ctx.restore();
      // gas jets out of the ports (behind the housing): bright particle streams, no haze
      if (gasOn) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        const life = L.clamp((lt - T_IGNITE - 0.5) * 2);
        const rate = 1 + 1.6 * bk * (1 - 0.5 * L.clamp((lt - T_BURST - 1.2) / 1.5));
        for (let j = 0; j < 12; j++) {
          const a = j / 12 * TAU + PI / 12;
          const n = Math.round(12 * rate);
          for (let i = 0; i < n; i++) {
            const age = ((lt * (0.9 + 0.5 * rate) + i / n + H(j * 31 + i, 4) * 0.5) % 1);
            const reach = (bagR - GR - 30) * (0.75 + 0.3 * H(i, j));
            const r = GR + 6 + E.outCubic(age) * reach;
            const sp = (H(i, j + 50) - 0.5) * (0.12 + 0.5 * age);
            const x = cx + Math.cos(a + sp) * r, y = cy + Math.sin(a + sp) * r;
            const al = life * (1 - age) * (0.55 + 0.45 * bk);
            const rr = 4 + 7 * H(i, j + 7) + 6 * age;
            const g = ctx.createRadialGradient(x, y, 0, x, y, rr * 2.6);
            g.addColorStop(0, `rgba(255,255,255,${0.9 * al})`); g.addColorStop(0.3, L.rgba(CYAN, 0.55 * al)); g.addColorStop(1, L.rgba(CYAN, 0));
            ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, rr * 2.6, 0, TAU); ctx.fill();
          }
          // faint jet core
          const jl = (bagR - GR) * 0.55 * life;
          const jg = ctx.createLinearGradient(cx + Math.cos(a) * GR, cy + Math.sin(a) * GR, cx + Math.cos(a) * (GR + jl), cy + Math.sin(a) * (GR + jl));
          jg.addColorStop(0, L.rgba(GAS, 0.35 * life * (0.6 + 0.4 * bk))); jg.addColorStop(1, L.rgba(GAS, 0));
          ctx.strokeStyle = jg; ctx.lineWidth = 16 + 14 * bk; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * GR, cy + Math.sin(a) * GR); ctx.lineTo(cx + Math.cos(a) * (GR + jl), cy + Math.sin(a) * (GR + jl)); ctx.stroke();
        }
        ctx.restore();
      }
      // housing
      ctx.save();
      ctx.translate(cx, cy);
      ctx.fillStyle = L.steelGrad(ctx, -GR, -GR, GR, GR);
      ctx.beginPath(); ctx.arc(0, 0, GR, 0, TAU); ctx.arc(0, 0, GR - 26, 0, TAU, true); ctx.fill('evenodd');
      ctx.strokeStyle = '#0b0f14'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(0, 0, GR, 0, TAU); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, GR - 26, 0, TAU); ctx.stroke();
      for (let j = 0; j < 12; j++) {                      // exit ports
        const a = j / 12 * TAU + PI / 12;
        ctx.save(); ctx.rotate(a);
        ctx.fillStyle = '#0b0f14'; L.rr(ctx, GR - 30, -9, 34, 18, 6); ctx.fill();
        if (gasOn) { ctx.fillStyle = L.rgba(GAS, 0.5 + 0.5 * bk); L.rr(ctx, GR - 26, -5, 26, 10, 4); ctx.fill(); }
        ctx.restore();
      }
      // filter ring (mesh)
      ctx.save();
      ctx.beginPath(); ctx.arc(0, 0, GR - 30, 0, TAU); ctx.arc(0, 0, 200, 0, TAU, true); ctx.clip('evenodd');
      ctx.fillStyle = '#2a3440'; ctx.fillRect(-GR, -GR, GR * 2, GR * 2);
      ctx.strokeStyle = 'rgba(159,179,200,0.45)'; ctx.lineWidth = 2;
      for (let i = -GR; i < GR; i += 12) { ctx.beginPath(); ctx.moveTo(i, -GR); ctx.lineTo(i + GR, GR); ctx.stroke(); ctx.beginPath(); ctx.moveTo(i, GR); ctx.lineTo(i + GR, -GR); ctx.stroke(); }
      if (gasOn) { ctx.fillStyle = `rgba(255,190,120,${0.25 * L.clamp(ign - 0.4) * (1 - 0.6 * bk)})`; ctx.fillRect(-GR, -GR, GR * 2, GR * 2); }
      ctx.restore();
      // combustion chamber
      ctx.fillStyle = '#121921';
      ctx.beginPath(); ctx.arc(0, 0, 200, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#3a4656'; ctx.lineWidth = 3; ctx.stroke();
      // flame front glow
      if (ign > 0) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        const fg = ctx.createRadialGradient(0, 0, 40, 0, 0, front + 30);
        const fa = 1 - 0.55 * L.clamp((ign - 1.6) / 2);
        fg.addColorStop(0, `rgba(255,220,140,${0.55 * fa})`); fg.addColorStop(0.7, `rgba(255,122,26,${0.4 * fa})`); fg.addColorStop(1, 'rgba(255,60,20,0)');
        ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(0, 0, front + 30, 0, TAU); ctx.fill();
        ctx.restore();
      }
      // tablets
      for (let i = 0; i < TABS.length; i++) {
        const [x, y, r] = TABS[i];
        const hit = ign > 0 ? L.clamp((front - r) / 40) : 0;
        const burn = hit * (1 - 0.7 * L.clamp((ign - (r - 62) / 140 * 1.3 - 1.2) / 2.2));
        const sz = 12 * (1 - 0.45 * L.clamp((ign - (r - 62) / 140 * 1.3 - 0.4) / 3));
        ctx.fillStyle = hit > 0 ? L.rgba(L.heatRGB(0.35 + 0.6 * burn), 1) : '#5d6874';
        ctx.beginPath(); ctx.arc(x, y, sz, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(11,15,20,0.8)'; ctx.lineWidth = 2; ctx.stroke();
        if (hit > 0.2) L.glowDot(ctx, x, y, 26 * burn, FIRE, 0.5 * burn);
      }
      // hot gas swirling outward inside the chamber
      if (ign > 0.2) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 60; i++) {
          const age = (lt * 1.4 + i / 60) % 1, a = H(i, 33) * TAU + age * 0.6;
          const r = 60 + age * 150;
          if (r > front + 10) continue;
          puff(ctx, Math.cos(a) * r, Math.sin(a) * r, 16 + 20 * age, 0.25 * (1 - age), FIRE);
        }
        ctx.restore();
      }
      // igniter
      ctx.fillStyle = '#0b0f14'; ctx.beginPath(); ctx.arc(0, 0, 60, 0, TAU); ctx.fill();
      const ig = ctx.createRadialGradient(-14, -14, 4, 0, 0, 52);
      ig.addColorStop(0, '#ffe2a0'); ig.addColorStop(0.5, '#d9a441'); ig.addColorStop(1, '#7a4f12');
      ctx.fillStyle = ig; ctx.beginPath(); ctx.arc(0, 0, 50, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#0b0f14'; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = '#3a2a10'; ctx.beginPath(); ctx.arc(-14, 8, 7, 0, TAU); ctx.arc(14, 8, 7, 0, TAU); ctx.fill();
      ctx.restore();
      const flashK = ign > 0 ? Math.exp(-ign * 5) : 0;
      if (flashK > 0.01) L.glowDot(ctx, cx, cy, 150 + 120 * (1 - flashK), '#fff2c4', flashK);
      // wire from below + current pulse
      const wy0 = 1240, wk = E.outCubic(ap(lt, 0.0, 0.3));
      ctx.lineCap = 'round';
      for (const [dx, col] of [[-10, '#d33'], [10, '#222a33']]) {
        ctx.strokeStyle = col; ctx.lineWidth = 7;
        ctx.beginPath(); ctx.moveTo(cx + dx, wy0); ctx.lineTo(cx + dx, L.lerp(wy0, cy + 60, wk)); ctx.stroke();
      }
      const cu = L.clamp((lt - 0.2) / (T_IGNITE - 0.2));
      if (cu > 0 && cu < 1) {
        const y = L.lerp(wy0, cy + 60, E.inCubic(cu));
        L.glowStroke(ctx, (c) => { c.moveTo(cx - 10, Math.min(wy0, y + 120)); c.lineTo(cx - 10, y); }, '#ffe36a', 6, 26, 1);
        L.glowDot(ctx, cx - 10, y, 46, '#ffe36a', 1);
        for (let i = 0; i < 5; i++) {
          const a = H(i + Math.floor(lt * 30) * 7, 3) * TAU, l = 18 + 26 * H(i, Math.floor(lt * 30));
          ctx.strokeStyle = 'rgba(255,240,170,0.9)'; ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.moveTo(cx - 10, y); ctx.lineTo(cx - 10 + Math.cos(a) * l, y + Math.sin(a) * l); ctx.stroke();
        }
      }
      // shock ring at the burst
      if (bk > 0) {
        const r = ap(lt, T_BURST, 0.6);
        ctx.strokeStyle = `rgba(230,245,255,${0.7 * (1 - r)})`; ctx.lineWidth = 12 * (1 - r) + 2;
        ctx.beginPath(); ctx.arc(cx, cy, GR + 40 + 520 * E.outCubic(r), 0, TAU); ctx.stroke();
      }
      L.callout(ctx, { text: lab(sc, 3), ax: cx - GR * 0.68, ay: cy - GR * 0.74, lx: 120, ly: 470, side: 'left', elbow: 'v', color: C.part }, ap(lt, 0.15, 0.6) * (1 - ap(lt, 1.4, 0.3)));
      L.callout(ctx, { text: lab(sc, 0), ax: cx + 24, ay: cy - 36, lx: 560, ly: 470, side: 'left', elbow: 'v', color: '#ffd36a' }, ap(lt, T_IGNITE + 0.05, 0.6));
      L.callout(ctx, { text: lab(sc, 1), ax: cx - 130, ay: cy + 60, lx: 120, ly: 1160, side: 'left', elbow: 'v', color: FIRE }, ap(lt, 1.6, 0.6));
      L.callout(ctx, { text: lab(sc, 2), ax: cx + GR + 60, ay: cy + 90, lx: 840, ly: 1160, side: 'right', elbow: 'v', color: GAS }, ap(lt, T_BURST + 0.05, 0.6));
      L.title(ctx, ttl(sc), ap(lt, T_IGNITE - 0.1, 0.6));
    },
  };

  // ======================= S4 + S5 + S6: big interior =======================
  const BIG = [300, 1040, 1.0];                                 // hip x, hip y, scale
  function cabin(ctx, a) {
    ctx.save();
    ctx.globalAlpha *= a;
    ctx.strokeStyle = 'rgba(159,179,200,0.28)'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(40, 430); ctx.lineTo(420, 430); ctx.lineTo(700, 690); ctx.stroke();
    // dashboard
    const dg = ctx.createLinearGradient(700, 660, 1080, 900);
    dg.addColorStop(0, '#222c38'); dg.addColorStop(1, '#141b24');
    ctx.fillStyle = dg;
    ctx.beginPath(); ctx.moveTo(690, 690); ctx.quadraticCurveTo(820, 650, 1090, 660); ctx.lineTo(1090, 940); ctx.lineTo(700, 940);
    ctx.quadraticCurveTo(640, 860, 690, 690); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(159,179,200,0.35)'; ctx.lineWidth = 3; ctx.stroke();
    // floor + pillar
    ctx.strokeStyle = 'rgba(159,179,200,0.2)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(40, 1250); ctx.lineTo(1040, 1250); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(120, 430); ctx.lineTo(110, 1000); ctx.stroke();
    ctx.restore();
  }
  function counterText(ctx, ms, k, lock, unit) {
    if (k <= 0) return;
    ctx.save();
    ctx.globalAlpha = L.clamp(k * 1.5);
    const txt = String(Math.round(ms)).padStart(2, '0');
    const s = 1 + 0.12 * Math.exp(-lock * 6) * (lock > 0 ? 1 : 0);
    ctx.translate(80, 590); ctx.scale(s, s);
    ctx.font = `900 168px ${L.FONT_D}`; ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
    const tw = ctx.measureText(txt).width;
    ctx.fillStyle = lock > 0 ? C.fluid : C.white;
    ctx.shadowColor = lock > 0 ? L.rgba(C.fluid, 0.7) : 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 30;
    ctx.fillText(txt, 0, 0);
    ctx.shadowBlur = 0;
    ctx.font = `800 64px ${L.FONT}`; ctx.fillStyle = C.dim;
    ctx.fillText(unit, tw + 22, 0);
    ctx.restore();
  }
  const S4_K = (lt) => {
    const ms = 30 * L.clamp((lt - 0.3) / 3.0);
    return { ms, k: ms / 30 };
  };
  const S4 = {
    draw(ctx, p, lt, sc) {
      const D = sc.dur;
      const { ms, k } = S4_K(lt);
      const lock = lt - 3.3;
      const lean = 0.06 * L.clamp(lt / D);
      const R = rig(BIG[0], BIG[1], BIG[2], lean);
      cabin(ctx, 1);
      const wob = lock > 0 ? 0.045 * L.wobble(lock, 2.2, 3.5) : 0;
      interior(ctx, R, { k: k, d: 0, wob, glow: lock > 0 ? Math.exp(-lock * 2) : 0 });
      // inflation burst lines from the hub
      if (k > 0 && k < 1) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 10; i++) {
          const a = Math.atan2(U[1], U[0]) + (H(i, 61) - 0.5) * 2.2, l = 80 + 160 * H(i, 62), u = (lt * 2.5 + H(i, 63)) % 1;
          const x0 = R.hub[0] + Math.cos(a) * (60 + 200 * u), y0 = R.hub[1] + Math.sin(a) * (60 + 200 * u);
          ctx.strokeStyle = `rgba(220,240,255,${0.35 * (1 - u)})`; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + Math.cos(a) * l * 0.4, y0 + Math.sin(a) * l * 0.4); ctx.stroke();
        }
        ctx.restore();
      }
      // progress ring around the hub
      const rk = ap(lt, 0.2, 0.3);
      if (rk > 0) {
        ctx.save(); ctx.globalAlpha = rk * (1 - 0.6 * L.clamp(lock));
        ctx.strokeStyle = 'rgba(159,179,200,0.2)'; ctx.lineWidth = 8;
        ctx.beginPath(); ctx.arc(R.hub[0], R.hub[1], 250, 0, TAU); ctx.stroke();
        ctx.strokeStyle = C.fluid; ctx.lineCap = 'round'; ctx.shadowColor = L.rgba(C.fluid, 0.8); ctx.shadowBlur = 16;
        ctx.beginPath(); ctx.arc(R.hub[0], R.hub[1], 250, -PI / 2, -PI / 2 + TAU * k); ctx.stroke();
        ctx.restore();
      }
      if (lock > 0) {
        const r = L.clamp(lock / 0.6);
        ctx.strokeStyle = L.rgba(C.fluid, 0.8 * (1 - r)); ctx.lineWidth = 8;
        ctx.beginPath(); ctx.arc(R.hub[0], R.hub[1], 250 + 120 * E.outCubic(r), 0, TAU); ctx.stroke();
      }
      chip(ctx, UI().slowmo || 'ZEITLUPE', 80, 418, RED, ap(lt, 0.05, 0.3), lt);
      counterText(ctx, ms, ap(lt, 0.1, 0.3), lock, lab(sc, 0) || 'ms');
      const P = bagPoints(R, k, 0, wob);
      if (P) L.callout(ctx, { text: lab(sc, 1), ax: P.c[0] + 40, ay: P.c[1] - P.rb * 0.55, lx: 840, ly: 470, side: 'right', elbow: 'v', color: C.fluid }, ap(lt, 3.4, 0.6));
      L.title(ctx, ttl(sc), ap(lt, 0.08, 0.7));
    },
  };

  const S5_STATE = (lt) => {
    const lean = 0.06 + 0.28 * E.outCubic(L.inv(1.0, 4.8, lt));
    const d = 0.5 * E.inOutSine(L.inv(1.6, 5.2, lt));
    return { lean, d };
  };
  const S5 = {
    draw(ctx, p, lt, sc) {
      const D = sc.dur;
      const { lean, d } = S5_STATE(lt);
      const R = rig(BIG[0], BIG[1], BIG[2], lean);
      cabin(ctx, 1);
      const P = interior(ctx, R, { k: 1, d, wob: 0 });
      const V = ventPts(P);
      // vents pulse during "the trick"
      const vk = ap(lt, 0.4, 0.4);
      for (const v of V) {
        ctx.fillStyle = '#4b5868'; ctx.beginPath(); ctx.arc(v.x, v.y, 12, 0, TAU); ctx.fill();
        if (vk > 0 && lt < 1.8) { const u = (lt * 2) % 1; ctx.strokeStyle = L.rgba(C.fluid, vk * (1 - u)); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(v.x, v.y, 16 + 40 * u, 0, TAU); ctx.stroke(); }
      }
      // gas puffs out of the vents
      const on = L.clamp((lt - 1.6) / 0.3) * (1 - L.clamp((lt - 5.4) / 0.6));
      if (on > 0) {
        ctx.save();
        V.forEach((v, j) => {
          const n = 30;
          for (let i = 0; i < n; i++) {
            const age = (lt * 1.25 + i / n + j * 0.37) % 1;
            const born = lt - age / 1.25;
            if (born < 1.6) continue;
            const sp = 190 * (1 - Math.exp(-2.4 * age));
            const jit = (H(i + j * 50, 71) - 0.5) * 0.9;
            const ang = Math.atan2(v.ny, v.nx) + jit * (0.4 + age);
            const x = v.x + Math.cos(ang) * sp, y = v.y + Math.sin(ang) * sp - 50 * age * age;
            puff(ctx, x, y, 10 + 44 * age, 0.5 * on * Math.pow(1 - age, 1.3), GAS);
          }
        });
        ctx.restore();
      }
      if (V[0]) L.callout(ctx, { text: lab(sc, 0), ax: V[0].x + 14, ay: V[0].y - 10, lx: 840, ly: 470, side: 'right', elbow: 'v', color: GAS }, ap(lt, 1.9, 0.6));
      badge(ctx, lab(sc, 1), 80, 1180, GREEN, ap(lt, 4.5, 0.45));
      chip(ctx, UI().slowmo || 'ZEITLUPE', 80, 418, RED, 1 - ap(lt, D - 0.6, 0.4), lt);
      L.title(ctx, ttl(sc), ap(lt, 0.08, 0.7));
    },
  };

  // ======================= S6: seat belt + CTA + loop =======================
  function ctaIcon(ctx, x, y, s, lt) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.strokeStyle = '#3a4656'; ctx.lineWidth = 16;
    ctx.beginPath(); ctx.arc(0, 0, 70, 0, TAU); ctx.stroke();
    ctx.fillStyle = '#26303c'; ctx.beginPath(); ctx.arc(0, 0, 26, 0, TAU); ctx.fill();
    const k = 0.92 + 0.08 * Math.sin(lt * 4);
    const g = ctx.createRadialGradient(-14, -16, 4, 0, 0, 62 * k);
    g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#b8c4d0');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 54 * k, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#7f8e9e'; ctx.lineWidth = 3; ctx.stroke();
    ctx.restore();
  }
  const S6 = {
    draw(ctx, p, lt, sc) {
      const D = sc.dur;
      const ctaStart = Math.max(4.4, D - 3.0);
      const cta = L.clamp((lt - ctaStart) / 0.4);
      const loopK = L.clamp((lt - (D - 0.45)) / 0.45);
      const lk = 1 - cta;
      const bk = E.inOutCubic(L.inv(0.35, 2.2, lt)), click = L.clamp((lt - T_CLICK) / 0.18);
      const nod = lt > T_CLICK ? 0.05 * L.wobble(lt - T_CLICK, 2.4, 4) * L.clamp((lt - T_CLICK) * 10) : 0;
      ctx.save();
      ctx.globalAlpha = 0.35 + 0.65 * lk;
      const R = rig(BIG[0], BIG[1], BIG[2], nod);
      cabin(ctx, 1);
      interior(ctx, R, { k: 0, belt: Math.max(bk, 0.0001), click, lt });
      if (lt > T_CLICK) {
        const r = L.clamp((lt - T_CLICK) / 0.5), lp = [R.hip[0] + 92, R.hip[1] + 8];
        ctx.strokeStyle = L.rgba(GREEN, 0.9 * (1 - r)); ctx.lineWidth = 8;
        ctx.beginPath(); ctx.arc(lp[0], lp[1], 30 + 160 * E.outCubic(r), 0, TAU); ctx.stroke();
        // check badge
        const bk2 = E.outBackS(L.clamp((lt - T_CLICK - 0.05) / 0.4));
        ctx.save(); ctx.translate(780, 1090); ctx.scale(bk2, bk2);
        ctx.fillStyle = GREEN; ctx.shadowColor = L.rgba(GREEN, 0.8); ctx.shadowBlur = 30;
        ctx.beginPath(); ctx.arc(0, 0, 62, 0, TAU); ctx.fill(); ctx.shadowBlur = 0;
        ctx.strokeStyle = '#0d1117'; ctx.lineWidth = 14; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.beginPath(); ctx.moveTo(-26, 2); ctx.lineTo(-6, 22); ctx.lineTo(30, -20); ctx.stroke();
        ctx.restore();
      }
      const bp = beltPath(R), mid = L.pathAt(bp, bp.len * 0.45);
      L.callout(ctx, { text: lab(sc, 0), ax: mid.x + 8, ay: mid.y, lx: 840, ly: 560, side: 'right', elbow: 'v', color: C.fluid }, ap(lt, 1.0, 0.6) * lk);
      const pop = lt > T_CLICK ? 1 + 0.12 * L.wobble(lt - T_CLICK, 2, 5) * L.clamp((lt - T_CLICK) * 8) : 1;
      ctx.save(); ctx.translate(80, 268); ctx.scale(pop, pop); ctx.translate(-80, -268);
      L.title(ctx, ttl(sc), ap(lt, 0.15, 0.7));
      ctx.restore();
      ctx.restore();
      if (cta > 0) {
        const cardOut = 1 - E.inCubic(loopK);
        ctx.fillStyle = `rgba(13,17,23,${0.6 * cta * cardOut})`; ctx.fillRect(0, 0, 1080, 1920);
        const ck = E.outBack(L.clamp((lt - ctaStart - 0.05) / 0.5));
        const ccx = 470, ccy = 800, cw = 720, chh = 330;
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
        const fit = L.fitText(ctx, lab(sc, 1, true) || UI().cta || 'Folge für mehr *Technik*', 900, L.FONT_D, 64, 40, 420, 2);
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

  // ---------- global effects: camera shake + flashes (absolute time) ----------
  const st0 = (id) => { const s = window.TL && window.TL.scenes && window.TL.scenes.find(x => x.id === id); return s ? s.start : -99; };
  window.SCENE_FX = {
    shake(t) {
      const hits = [[st0('S1') + T_IMPACT, 34, 5], [st0('S3') + T_IGNITE, 14, 8], [st0('S3') + T_BURST, 24, 5], [st0('S2') + T_DECIDE, 7, 10], [st0('S6') + T_CLICK, 8, 10]];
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
      const fl = [[st0('S1') + T_IMPACT, 0.55, 16, '#ffffff'], [st0('S3') + T_IGNITE, 0.35, 8, '#ffd9a0'], [st0('S3') + T_BURST, 0.3, 6, '#e8f6ff'], [st0('S2') + T_DECIDE, 0.12, 8, '#3ddc84']];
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
    'S1>S2': { type: 'fade' },
    'S2>S3': { type: 'zoom', ca: [400 - 8 + HUB_L[0] * CS, GY + HUB_L[1] * CS], cb: [GG[0], GG[1]] },
    'S3>S4': { type: 'zoomout', ca: [GG[0], GG[1]], cb: [BIG[0] + 257, BIG[1] - 233] },
    'S4>S5': { type: 'fade' },
    'S5>S6': { type: 'wipe' },
  };
  window.SCENES = { S1, S2, S3, S4, S5, S6 };
})();
