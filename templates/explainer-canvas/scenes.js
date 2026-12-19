/* scenes.js - S1..S6. Each draw(ctx, p, lt, sc, layerCanvas): p = normalized scene progress
   (may be slightly <0 or >1 during transitions), lt = seconds since scene start, sc.dur = scene duration. */
(function () {
  const C = L.COL, E = L.E, TAU = L.TAU, PI = L.PI;
  const DEF = {
    onscreen: {
      S1: 'WIE *BREMST* EIN AUTO?', S2: 'KRAFT *VERSTÄRKEN*', S3: 'DRUCK AN *ALLE 4* RÄDER',
      S4: '*REIBUNG* AN DER SCHEIBE', S5: 'BEWEGUNGSENERGIE → *WÄRME*', S6: '*ABS*: RAD BLOCKIERT NICHT',
    },
    labels: {
      S1: [], S2: ['Bremskraftverstärker', 'Bremspedal', 'Fußkraft', 'verstärkt'],
      S3: ['Hauptbremszylinder', 'Bremsflüssigkeit', 'Bremsleitungen'],
      S4: ['Bremssattel', 'Bremsbeläge', 'Bremsscheibe', 'Kolben'],
      S5: ['mehrere hundert °C'],
      S6: ['ABS-Einheit', 'Rad dreht weiter', 'lenkbar', 'Folge für mehr *Technik*'],
    },
  };
  const lab = (sc, i, keepMarks) => {
    const arr = Array.isArray(sc.labels) ? sc.labels : DEF.labels[sc.id];
    const v = arr && arr[i];
    if (!v) return '';
    return keepMarks ? String(v) : String(v).replace(/\*/g, '');
  };
  const ttl = (sc) => (sc.onscreen != null ? sc.onscreen : DEF.onscreen[sc.id]);
  const ap = (lt, t0, d = 0.6) => L.clamp((lt - t0) / d);

  function Cam(tx, ty, z, r, fx, fy) {
    const c = Math.cos(r), s = Math.sin(r);
    return {
      tx, ty, z, r, fx, fy,
      apply(ctx) { ctx.translate(tx, ty); ctx.scale(z, z); if (r) ctx.rotate(r); ctx.translate(-fx, -fy); },
      map(x, y) { const dx = x - fx, dy = y - fy; return [tx + z * (dx * c - dy * s), ty + z * (dx * s + dy * c)]; },
    };
  }
  const push = (fx, fy, z) => Cam(fx, fy, z, 0, fx, fy);

  // ======================= shared parts =======================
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

  // Front view brake disc with caliper. o: {heat, omega, caliper:true, caliperAng, padGlow, hoseGlow}
  function discFront(ctx, cx, cy, R, ang, o = {}) {
    const omega = o.omega || 0, heat = o.heat || 0;
    ctx.save();
    ctx.translate(cx, cy);
    // drop shadow
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.arc(18, 26, R * 1.02, 0, TAU); ctx.fill();
    // friction ring
    const rg = ctx.createRadialGradient(-R * 0.35, -R * 0.4, R * 0.1, 0, 0, R);
    rg.addColorStop(0, '#b9c5d1'); rg.addColorStop(0.6, '#8794a1'); rg.addColorStop(1, '#5c6875');
    ctx.fillStyle = rg;
    ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
    // brushed concentric lines (rotation invariant)
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 34; i++) {
      const rr = R * (0.5 + 0.49 * i / 33);
      ctx.strokeStyle = `rgba(${i % 3 ? '255,255,255' : '0,0,0'},${0.05 + 0.04 * L.hash(i, 3)})`;
      ctx.beginPath(); ctx.arc(0, 0, rr, 0, TAU); ctx.stroke();
    }
    // heat overlay on friction ring (uneven hot spots rotate with the disc)
    if (heat > 0.001) {
      const nW = 60;
      for (let i = 0; i < nW; i++) {
        const a0 = ang + i * TAU / nW, a1 = a0 + TAU / nW + 0.01;
        const hv = heat * (0.85 + 0.36 * (L.noise1(i * 0.35, 7) - 0.5));
        const col = L.heatRGB(hv);
        ctx.fillStyle = L.rgba(col, L.clamp(heat * 2.2) * 0.82);
        ctx.beginPath(); ctx.arc(0, 0, R * 0.985, a0, a1); ctx.arc(0, 0, R * 0.53, a1, a0, true); ctx.closePath(); ctx.fill();
      }
      const fg = ctx.createRadialGradient(0, 0, R * 0.5, 0, 0, R);
      fg.addColorStop(0, 'rgba(60,20,10,0.55)'); fg.addColorStop(0.25, 'rgba(60,20,10,0)'); fg.addColorStop(0.92, 'rgba(255,220,150,0)'); fg.addColorStop(1, 'rgba(40,10,5,0.4)');
      ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
    }
    // outer edge
    ctx.strokeStyle = heat > 0.3 ? L.rgba(L.heatRGB(heat * 0.8), 1) : '#4a5562'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(0, 0, R - 2.5, 0, TAU); ctx.stroke();
    // drilled holes, 3 staggered rows, rotating, motion blurred
    const shutter = 1 / 45;
    const b = Math.min(0.55, Math.abs(omega) * shutter * 1.6);
    const rows = [0.64, 0.77, 0.9], nSet = 16;
    const holeR = R * 0.026;
    for (let ri = 0; ri < 3; ri++) {
      for (let k = 0; k < nSet; k++) {
        const a = ang + k * TAU / nSet + ri * (TAU / nSet) / 3;
        const rr = R * rows[ri];
        const hx = Math.cos(a) * rr, hy = Math.sin(a) * rr;
        if (b > 0.025) {
          ctx.strokeStyle = 'rgba(20,26,33,0.45)'; ctx.lineWidth = holeR * 2; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.arc(0, 0, rr, a - b * Math.sign(omega), a, omega < 0); ctx.stroke();
        }
        const ha = 1 - L.clamp(b * 2.2) * 0.55;
        ctx.fillStyle = heat > 0.35 ? `rgba(30,8,4,${ha})` : `rgba(16,21,27,${ha})`;
        ctx.beginPath(); ctx.arc(hx, hy, holeR, 0, TAU); ctx.fill();
        if (heat > 0.35) {
          ctx.strokeStyle = L.rgba(L.heatRGB(heat), 0.5 * ha); ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(hx, hy, holeR + 1.5, 0, TAU); ctx.stroke();
        }
      }
    }
    // cooling groove
    ctx.fillStyle = '#2a333d';
    ctx.beginPath(); ctx.arc(0, 0, R * 0.52, 0, TAU); ctx.fill();
    // hat
    const hg = ctx.createRadialGradient(-R * 0.12, -R * 0.15, 0, 0, 0, R * 0.47);
    hg.addColorStop(0, '#d5dee8'); hg.addColorStop(1, '#7b8896');
    ctx.fillStyle = hg;
    ctx.beginPath(); ctx.arc(0, 0, R * 0.47, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#5d6976'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, R * 0.47, 0, TAU); ctx.stroke();
    // lug bolts
    for (let i = 0; i < 5; i++) {
      const a = ang + i * TAU / 5 + 0.3;
      const bx = Math.cos(a) * R * 0.28, by = Math.sin(a) * R * 0.28;
      ctx.fillStyle = '#2a333d';
      ctx.beginPath(); ctx.arc(bx, by, R * 0.058, 0, TAU); ctx.fill();
      ctx.fillStyle = '#c3cfdb';
      ctx.beginPath();
      for (let j = 0; j < 6; j++) { const aa = a + j * TAU / 6; const px = bx + Math.cos(aa) * R * 0.042, py = by + Math.sin(aa) * R * 0.042; j ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#10161d';
    ctx.beginPath(); ctx.arc(0, 0, R * 0.13, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#9fb3c8'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, R * 0.13, 0, TAU); ctx.stroke();
    // concentric speed streaks when fast
    if (b > 0.05) {
      ctx.lineCap = 'round';
      for (let i = 0; i < 7; i++) {
        const rr = R * (0.58 + 0.38 * L.hash(i, 9)), a = ang + L.hash(i, 11) * TAU;
        ctx.strokeStyle = `rgba(255,255,255,${0.12 * L.clamp(b * 4)})`; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(0, 0, rr, a - b * 2.5, a); ctx.stroke();
      }
    }
    // specular sheen
    const sh = ctx.createLinearGradient(-R, -R, R * 0.6, R * 0.6);
    sh.addColorStop(0, 'rgba(255,255,255,0.16)'); sh.addColorStop(0.45, 'rgba(255,255,255,0.0)'); sh.addColorStop(1, 'rgba(0,0,0,0.12)');
    ctx.fillStyle = sh; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
    if (o.caliper !== false) caliperFront(ctx, R, o.caliperAng == null ? -PI / 2 : o.caliperAng, o);
    ctx.restore();
  }

  function caliperFront(ctx, R, ca, o) {
    ctx.save();
    ctx.rotate(ca + PI / 2); // drawn as if at 12 o'clock
    const r0 = R * 0.7, r1 = R * 1.12, h = 0.38;
    const a0 = -PI / 2 - h, a1 = -PI / 2 + h;
    // brake hose
    ctx.strokeStyle = '#1b232c'; ctx.lineWidth = 16; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-R * 0.18, -R * 1.08); ctx.bezierCurveTo(-R * 0.24, -R * 1.18, -R * 0.12, -R * 1.22, -R * 0.28, -R * 1.3); ctx.stroke();
    ctx.strokeStyle = o.hoseGlow > 0 ? L.rgba(C.fluid, 0.4 + 0.6 * o.hoseGlow) : '#3a4756'; ctx.lineWidth = 6;
    ctx.stroke();
    // body
    ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 10;
    const g = ctx.createLinearGradient(-R * 0.4, -r1, R * 0.4, -r0);
    g.addColorStop(0, '#6db6ff'); g.addColorStop(0.5, '#3d84d6'); g.addColorStop(1, '#245a9c');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r1, a0 + 0.04, a1 - 0.04);
    ctx.arc(0, 0, r0, a1, a0, true);
    ctx.closePath();
    ctx.fill();
    ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    ctx.strokeStyle = '#b5dcff'; ctx.lineWidth = 3; ctx.stroke();
    // pad window (pad visible)
    ctx.fillStyle = '#121820';
    ctx.beginPath(); ctx.arc(0, 0, R * 1.0, a0 + 0.12, a1 - 0.12); ctx.arc(0, 0, R * 0.82, a1 - 0.12, a0 + 0.12, true); ctx.closePath(); ctx.fill();
    const pg = o.padGlow || 0;
    ctx.fillStyle = pg > 0 ? L.rgba(L.mixc('#4a403a', L.heatRGB(0.75), pg), 1) : '#4a403a';
    ctx.beginPath(); ctx.arc(0, 0, R * 0.97, a0 + 0.16, a1 - 0.16); ctx.arc(0, 0, R * 0.85, a1 - 0.16, a0 + 0.16, true); ctx.closePath(); ctx.fill();
    for (const a of [a0 + 0.08, a1 - 0.08]) {
      const bx = Math.cos(a) * R * 0.91, by = Math.sin(a) * R * 0.91;
      ctx.fillStyle = '#1d3f6b'; ctx.beginPath(); ctx.arc(bx, by, 11, 0, TAU); ctx.fill();
      ctx.fillStyle = '#d5e9ff'; ctx.beginPath(); ctx.arc(bx, by, 6, 0, TAU); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, r1 - 8, a0 + 0.12, a1 - 0.2); ctx.stroke();
    ctx.restore();
  }

  // ======================= S1: hook =======================
  function carSide(ctx, o) {
    // local coords: origin = ground center, car faces +x, ~650 long
    const { brake = 0, pitch = 0, wheelAng = 0, blur = 0, sheen = -1, discGlow = 0 } = o;
    ctx.save();
    const shg = ctx.createRadialGradient(0, 0, 10, 0, 0, 360);
    shg.addColorStop(0, 'rgba(0,0,0,0.6)'); shg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = shg; ctx.scale(1, 0.09); ctx.beginPath(); ctx.arc(0, 0, 360, 0, TAU); ctx.fill();
    ctx.restore();
    wheelSide(ctx, -200, -62, 62, wheelAng, { blur, caliperGlow: discGlow, discHeat: discGlow * 0.5, caliperAng: -PI * 0.8 });
    wheelSide(ctx, 200, -62, 62, wheelAng, { blur, caliperGlow: discGlow, discHeat: discGlow * 0.6, caliperAng: -PI * 0.8 });
    ctx.save();
    ctx.translate(0, -80); ctx.rotate(pitch); ctx.translate(0, 80 + Math.abs(pitch) * 60);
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
    const win = new Path2D();
    win.moveTo(-262, -134);
    win.bezierCurveTo(-238, -160, -210, -178, -180, -185);
    win.bezierCurveTo(-120, -196, -20, -197, 30, -189);
    win.bezierCurveTo(60, -183, 96, -158, 122, -138);
    win.lineTo(-262, -134);
    const wg = ctx.createLinearGradient(-200, -200, 0, -130);
    wg.addColorStop(0, '#2c4562'); wg.addColorStop(1, '#0e1722');
    ctx.fillStyle = wg; ctx.fill(win);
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
    hl.addColorStop(0, 'rgba(200,230,255,0.55)'); hl.addColorStop(1, 'rgba(200,230,255,0)');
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

  const S1 = {
    draw(ctx, p, lt, sc) {
      const D = sc.dur;
      const GY = 1075, SCL = 1.3;
      // car kinematics (normalized), constant deceleration while braking
      const pb = 0.10, ps = 0.36, x0 = -700, xf = 540;
      const xb = (x0 * (ps - pb) + 2 * pb * xf) / ((ps - pb) + 2 * pb);
      const v0 = (xb - x0) / pb;
      let x, v;
      if (p < pb) { x = x0 + v0 * p; v = v0; }
      else if (p < ps) { const s = (p - pb) / (ps - pb); x = xb + (xf - xb) * (1 - (1 - s) * (1 - s)); v = v0 * (1 - s); }
      else { x = xf; v = 0; }
      const vn = v / v0;
      const tStop = ps * D, tBrake = pb * D;
      const wheelAng = (x - x0) / (62 * SCL);
      const maxD = 0.045;
      let pitch = 0;
      if (lt >= tBrake && lt < tStop) pitch = maxD * (1 - Math.exp(-(lt - tBrake) / 0.09));
      else if (lt >= tStop) pitch = maxD * (1 - Math.exp(-(tStop - tBrake) / 0.09)) * L.wobble(lt - tStop, 1.7, 4.2);
      const brake = lt < tBrake ? 0 : (lt < tStop ? 1 : 0.55 + 0.45 * Math.exp(-(lt - tStop) * 2));
      const tau = lt - tStop;
      const shake = tau > 0 ? 9 * Math.exp(-tau * 7) * Math.sin(tau * 60) : 0;
      const zoom = 1 + 0.06 * E.inOutSine(L.inv(0.3, 1.05, p));
      const cam = push(540, 920, zoom);
      ctx.save();
      cam.apply(ctx);
      ctx.translate(0, shake);
      // road
      const rg = ctx.createLinearGradient(0, GY, 0, GY + 260);
      rg.addColorStop(0, '#141b24'); rg.addColorStop(1, 'rgba(20,27,36,0)');
      ctx.fillStyle = rg; ctx.fillRect(-200, GY, 1480, 260);
      L.glowStroke(ctx, (c) => { c.moveTo(-200, GY); c.lineTo(1280, GY); }, '#5aa9ff', 2.5, 10, 0.55);
      ctx.fillStyle = 'rgba(159,179,200,0.22)';
      for (let i = -2; i < 12; i++) ctx.fillRect(i * 150 + 20, GY + 70, 80, 8);
      // speed lines
      const tab = L.rtab(101, 200);
      const sv = lt < tStop ? Math.max(vn, 0.0) : 0;
      const lineFade = lt < tStop ? 1 : Math.exp(-(lt - tStop) * 5);
      ctx.lineCap = 'round';
      for (let i = 0; i < 26; i++) {
        const y = 640 + tab[i] * 520 + (i % 5 === 0 ? -260 * tab[i + 50] : 0);
        const len = 140 + tab[i + 100] * 320;
        const sp = 2600 + tab[i + 150] * 1800;
        const xx = ((tab[i + 30] * 1700 - lt * sp) % 1700 + 1700) % 1700 - 300;
        const a = (0.10 + 0.32 * tab[i + 70]) * L.clamp(sv * 1.3 + (lt < tStop ? 0.25 : 0)) * lineFade;
        if (a < 0.01) continue;
        const g = ctx.createLinearGradient(xx, 0, xx + len, 0);
        g.addColorStop(0, 'rgba(159,200,255,0)'); g.addColorStop(1, `rgba(190,220,255,${a})`);
        ctx.strokeStyle = g; ctx.lineWidth = 2 + tab[i + 120] * 3;
        ctx.beginPath(); ctx.moveTo(xx, y); ctx.lineTo(xx + len, y); ctx.stroke();
      }
      // dust puffs at stop
      if (tau > 0 && tau < 1.2) {
        for (const wx of [-200, 200]) {
          for (let i = 0; i < 12; i++) {
            const r0 = L.hash(i, wx > 0 ? 5 : 6);
            const age = tau - r0 * 0.12;
            if (age < 0) continue;
            const k = L.clamp(age / 0.9);
            const px = x + wx * SCL + (r0 - 0.3) * 60 + E.outCubic(k) * (40 + 90 * L.hash(i, 8));
            const py = GY - 8 - E.outCubic(k) * (20 + 50 * L.hash(i, 9));
            const rr = 10 + 34 * E.outCubic(k);
            ctx.fillStyle = `rgba(159,179,200,${0.16 * (1 - k)})`;
            ctx.beginPath(); ctx.arc(px, py, rr, 0, TAU); ctx.fill();
          }
        }
      }
      // car with motion-blur ghosts
      const ghosts = vn > 0.05 ? 4 : 0;
      const dxF = v / (D * 30);
      for (let g = ghosts; g >= 0; g--) {
        ctx.save();
        ctx.globalAlpha = g === 0 ? 1 : 0.12 * (1 - g / (ghosts + 1));
        ctx.translate(x - g * dxF * 0.5, GY); ctx.scale(SCL, SCL);
        carSide(ctx, {
          brake, pitch, wheelAng: wheelAng - g * dxF * 0.5 / (62 * SCL), blur: Math.min(0.9, vn * 1.2),
          sheen: L.inv(0.45, 0.95, p) * 1.6 - 0.3,
          discGlow: lt > tBrake ? L.clamp((lt - tBrake) / 0.4) * (lt < tStop ? 1 : Math.exp(-(lt - tStop) * 2.5)) : 0,
        });
        ctx.restore();
      }
      if (vn > 0.05) {
        for (let i = 0; i < 6; i++) {
          const yy = GY - (40 + i * 30) * SCL;
          const len = 380 * vn * (0.6 + 0.4 * L.hash(i, 21));
          const xs = x - 320 * SCL;
          const g = ctx.createLinearGradient(xs - len, 0, xs, 0);
          g.addColorStop(0, 'rgba(90,169,255,0)'); g.addColorStop(1, `rgba(140,200,255,${0.35 * vn})`);
          ctx.strokeStyle = g; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(xs - len, yy); ctx.lineTo(xs, yy); ctx.stroke();
        }
      }
      ctx.restore();
      // title lands right as the car stops (S1 can be ~2 s)
      const tk = ap(lt, tStop - 0.12, 0.5);
      L.title(ctx, ttl(sc), tk, { size: 112, y: 300, lines1First: false, maxLines: 2 });
    },
  };

  // ======================= S2: pedal + booster =======================
  const S2G = { piv: [205, 545], fw: 300, axisY: 640, bx0: 470, bx1: 640, by0: 500, by1: 780, mc0: 640, mc1: 862 };
  function shoe() {
    const s = new Path2D();
    s.moveTo(6, 0);
    s.bezierCurveTo(8, 14, 0, 24, -14, 26);
    s.lineTo(-196, 26);
    s.bezierCurveTo(-212, 26, -220, 14, -220, 0);
    s.lineTo(-214, -42);
    s.bezierCurveTo(-204, -72, -176, -88, -146, -88);
    s.lineTo(-116, -82);
    s.bezierCurveTo(-74, -62, -34, -40, -6, -24);
    s.bezierCurveTo(2, -18, 6, -8, 6, 0);
    s.closePath();
    return s;
  }
  const S2 = {
    draw(ctx, p, lt, sc) {
      const D = sc.dur, G = S2G;
      const zoom = 1 + 0.06 * E.inOutSine(L.clamp(p));
      const cam = Cam(612, 818, 1.06 * zoom, 0, 560, 700);
      ctx.save(); cam.apply(ctx);
      // press dynamics (anticipation + overshoot)
      const approach = E.outCubic(L.inv(0.0, 0.16, p));
      const pressRaw = E.anticip(L.inv(0.12, 0.34, p));
      const breathe = p > 0.34 ? 0.025 * Math.sin((lt - 0.34 * D) * 5) : 0;
      const press = Math.max(0, pressRaw) + breathe;
      const th = 0.23 * press;
      const phi = -th;
      const piv = G.piv;
      const armPt = (lx, ly) => { const r = L.rot(lx, ly, phi); return [piv[0] + r[0], piv[1] + r[1]]; };
      const clevis = armPt(-2, 95), clevis0 = [piv[0] - 2, piv[1] + 95];
      const travel = clevis[0] - clevis0[0];
      // firewall
      ctx.fillStyle = '#18212c';
      ctx.fillRect(G.fw, 450, 16, 620);
      ctx.save(); ctx.beginPath(); ctx.rect(G.fw, 450, 16, 620); ctx.clip();
      ctx.strokeStyle = 'rgba(159,179,200,0.35)'; ctx.lineWidth = 2;
      for (let y = 430; y < 1100; y += 18) { ctx.beginPath(); ctx.moveTo(G.fw - 4, y + 20); ctx.lineTo(G.fw + 20, y); ctx.stroke(); }
      ctx.restore();
      ctx.strokeStyle = C.part; ctx.lineWidth = 2.5; ctx.strokeRect(G.fw, 450, 16, 620);
      // pedal bracket
      ctx.fillStyle = L.partGrad(ctx, 150, 470, 300, 560);
      ctx.beginPath(); ctx.moveTo(G.fw, 480); ctx.lineTo(170, 500); ctx.lineTo(170, 560); ctx.lineTo(G.fw, 600); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = C.part; ctx.lineWidth = L.SW2; ctx.stroke();
      // MC pipes (behind)
      const pressure = L.inv(0.5, 0.85, p);
      const pipeFill = L.inv(0.74, 1.02, p);
      const pipes = [L.roundPoly([[805, 672], [805, 745], [1120, 745]], 26), L.roundPoly([[840, 672], [840, 712], [1120, 712]], 22)];
      for (const P of pipes) {
        ctx.strokeStyle = '#2b3644'; ctx.lineWidth = 12; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.beginPath(); L.tracePath(ctx, P, 0, P.len); ctx.stroke();
        ctx.strokeStyle = '#3b4a5c'; ctx.lineWidth = 6;
        ctx.beginPath(); L.tracePath(ctx, P, 0, P.len); ctx.stroke();
        if (pipeFill > 0) {
          L.glowStroke(ctx, (c) => L.tracePath(c, P, 0, P.len * E.inOutQuad(pipeFill)), C.fluid, 6, 16);
          const hp = L.pathAt(P, P.len * E.inOutQuad(pipeFill));
          if (pipeFill < 1) L.glowDot(ctx, hp.x, hp.y, 26, C.fluid, 1);
        }
      }
      // booster shell
      const bcy = G.axisY;
      L.rr(ctx, G.bx0, G.by0, G.bx1 - G.bx0, G.by1 - G.by0, 72);
      const sg = ctx.createLinearGradient(0, G.by0, 0, G.by1);
      sg.addColorStop(0, '#2c3c50'); sg.addColorStop(1, '#17202b');
      ctx.fillStyle = sg; ctx.fill();
      // cutaway interior
      ctx.save(); L.rr(ctx, G.bx0 + 12, G.by0 + 12, G.bx1 - G.bx0 - 24, G.by1 - G.by0 - 24, 62); ctx.fillStyle = '#0c1118'; ctx.fill(); ctx.clip();
      const diaX = 548 + travel;
      const air = L.inv(0.38, 0.62, p);
      ctx.fillStyle = `rgba(120,170,230,${0.05 + 0.13 * air})`;
      ctx.fillRect(G.bx0, G.by0, diaX - G.bx0, G.by1 - G.by0);
      ctx.fillStyle = 'rgba(40,60,90,0.12)';
      ctx.fillRect(diaX, G.by0, G.bx1 - diaX, G.by1 - G.by0);
      // air particles: atmospheric air rushes into the rear chamber (vacuum stays in front)
      const tab = L.rtab(202, 400);
      for (let i = 0; i < 90; i++) {
        const isRear = i < 70;
        const tx = isRear ? L.lerp(G.bx0 + 24, diaX - 14, tab[i]) : L.lerp(diaX + 16, G.bx1 - 24, tab[i]);
        const ty = L.lerp(G.by0 + 30, G.by1 - 30, tab[i + 100]);
        let px = tx + Math.sin(lt * (1.5 + tab[i + 200]) + i) * 5, py = ty + Math.cos(lt * (1.3 + tab[i + 300]) + i * 2) * 5;
        let a = 0.55;
        if (isRear && i >= 12) {
          const t0 = 0.38 + 0.22 * tab[i + 50];
          const k = E.outCubic(L.inv(t0, t0 + 0.08, p));
          if (k <= 0) continue;
          px = L.lerp(G.bx0 + 4, px, k); py = L.lerp(bcy, py, k);
          a *= L.clamp(k * 3);
        } else if (!isRear && i >= 82) continue;
        ctx.fillStyle = `rgba(200,225,255,${a})`;
        ctx.beginPath(); ctx.arc(px, py, 3.2, 0, TAU); ctx.fill();
      }
      // return spring
      const spX0 = diaX + 12, spX1 = G.bx1 - 16;
      ctx.strokeStyle = '#7c8b9a'; ctx.lineWidth = 3.5; ctx.lineJoin = 'round';
      ctx.beginPath();
      const nz = 9;
      for (let i = 0; i <= nz * 2; i++) {
        const xx = L.lerp(spX0, spX1, i / (nz * 2)), yy = bcy + (i === 0 || i === nz * 2 ? 0 : (i % 2 ? -34 : 34));
        i ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy);
      }
      ctx.stroke();
      // diaphragm
      const dGlow = L.inv(0.42, 0.6, p);
      ctx.strokeStyle = L.rgba(L.mixc(C.part, C.blue, dGlow), 1); ctx.lineWidth = 5;
      if (dGlow > 0) { ctx.shadowColor = L.rgba(C.blue, 0.9); ctx.shadowBlur = 18 * dGlow; }
      ctx.beginPath();
      ctx.moveTo(555, G.by0); ctx.quadraticCurveTo(diaX - 10 + travel * 0.6, G.by0 + 50, diaX, bcy - 80);
      ctx.lineTo(diaX, bcy + 80);
      ctx.quadraticCurveTo(diaX - 10 + travel * 0.6, G.by1 - 50, 555, G.by1);
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = L.steelGrad(ctx, diaX - 10, bcy - 90, diaX + 10, bcy + 90);
      L.rr(ctx, diaX - 9, bcy - 86, 18, 172, 6); ctx.fill();
      ctx.fillStyle = '#3b4a5c';
      L.rr(ctx, G.bx0 - 6, bcy - 22, diaX - G.bx0 + 6, 44, 10); ctx.fill();
      ctx.restore();
      ctx.strokeStyle = C.part; ctx.lineWidth = L.SW;
      L.rr(ctx, G.bx0, G.by0, G.bx1 - G.bx0, G.by1 - G.by0, 72); ctx.stroke();
      ctx.fillStyle = '#9fb3c8';
      ctx.fillRect(552, G.by0 - 8, 6, 16); ctx.fillRect(552, G.by1 - 8, 6, 16);
      ctx.strokeStyle = '#7c8b9a'; ctx.lineWidth = 6;
      for (const yy of [560, 720]) { ctx.beginPath(); ctx.moveTo(G.fw - 12, yy); ctx.lineTo(G.bx0 + 6, yy); ctx.stroke(); }
      ctx.fillStyle = '#3b4a5c'; L.rr(ctx, 590, G.by0 - 26, 26, 30, 6); ctx.fill(); ctx.strokeStyle = C.part; ctx.lineWidth = 2; ctx.stroke();
      // pushrods
      ctx.strokeStyle = L.steelGrad(ctx, 0, G.axisY - 8, 0, G.axisY + 8); ctx.lineWidth = 12; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(clevis[0], clevis[1]); ctx.lineTo(G.bx0 + 10 + travel, G.axisY); ctx.stroke();
      ctx.lineWidth = 14;
      ctx.beginPath(); ctx.moveTo(diaX + 8, G.axisY); ctx.lineTo(668 + travel, G.axisY); ctx.stroke();
      // master cylinder
      const mcy = G.axisY, mch = 64;
      ctx.fillStyle = L.partGrad(ctx, 0, mcy - mch / 2, 0, mcy + mch / 2, '#334559', '#1b2532');
      L.rr(ctx, G.mc0, mcy - mch / 2, G.mc1 - G.mc0, mch, 18); ctx.fill();
      ctx.fillStyle = '#3b4a5c'; L.rr(ctx, G.mc0 - 2, mcy - 48, 16, 96, 5); ctx.fill();
      ctx.fillStyle = '#0c1118'; L.rr(ctx, 662, mcy - 18, 186, 36, 10); ctx.fill();
      const pr = L.clamp(pressure);
      const fx0 = 708 + travel;
      const fg = ctx.createLinearGradient(fx0, 0, 846, 0);
      fg.addColorStop(0, L.rgba(L.mixc('#b8780f', C.fluidHot, pr), 0.95)); fg.addColorStop(1, L.rgba(L.mixc('#b8780f', C.fluid, pr), 0.95));
      ctx.save();
      if (pr > 0) { ctx.shadowColor = L.rgba(C.fluid, 0.9); ctx.shadowBlur = 22 * pr; }
      ctx.fillStyle = fg; L.rr(ctx, fx0, mcy - 16, 846 - fx0, 32, 8); ctx.fill();
      ctx.restore();
      if (pr > 0) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 3; i++) {
          const ph = ((lt * 1.6 + i / 3) % 1);
          ctx.fillStyle = `rgba(255,240,200,${0.35 * pr * (1 - ph)})`;
          ctx.fillRect(L.lerp(fx0 + 10, 846, ph), mcy - 14, 5, 28);
        }
        ctx.restore();
      }
      ctx.fillStyle = L.steelGrad(ctx, 0, mcy - 17, 0, mcy + 17);
      L.rr(ctx, 664 + travel, mcy - 17, 44, 34, 6); ctx.fill();
      ctx.fillStyle = '#10161d'; ctx.fillRect(676 + travel, mcy - 17, 4, 34); ctx.fillRect(696 + travel, mcy - 17, 4, 34);
      ctx.strokeStyle = C.part; ctx.lineWidth = L.SW;
      L.rr(ctx, G.mc0, mcy - mch / 2, G.mc1 - G.mc0, mch, 18); ctx.stroke();
      // reservoir
      ctx.fillStyle = 'rgba(200,215,230,0.10)';
      L.rr(ctx, 692, 532, 128, 70, 14); ctx.fill();
      ctx.save(); L.rr(ctx, 692, 532, 128, 70, 14); ctx.clip();
      const lvl = 556 + Math.sin(lt * 3) * 2 + pressure * 6;
      const rgF = ctx.createLinearGradient(0, lvl, 0, 602);
      rgF.addColorStop(0, 'rgba(255,176,32,0.9)'); rgF.addColorStop(1, 'rgba(180,110,10,0.9)');
      ctx.fillStyle = rgF;
      ctx.beginPath(); ctx.moveTo(692, lvl);
      for (let xx = 692; xx <= 820; xx += 8) ctx.lineTo(xx, lvl + Math.sin(xx * 0.08 + lt * 4) * 2);
      ctx.lineTo(820, 602); ctx.lineTo(692, 602); ctx.closePath(); ctx.fill();
      ctx.restore();
      ctx.strokeStyle = C.part; ctx.lineWidth = L.SW2; L.rr(ctx, 692, 532, 128, 70, 14); ctx.stroke();
      ctx.fillStyle = '#3b4a5c'; L.rr(ctx, 730, 516, 52, 18, 5); ctx.fill();
      ctx.fillStyle = 'rgba(255,176,32,0.8)'; ctx.fillRect(722, 602, 8, 6); ctx.fillRect(786, 602, 8, 6);
      // pedal arm
      const arm = [[0, 0], [-6, 120], [-14, 250], [-34, 372]].map(q => armPt(q[0], q[1]));
      ctx.strokeStyle = '#0d1117'; ctx.lineWidth = 26; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); arm.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.stroke();
      ctx.strokeStyle = L.steelGrad(ctx, piv[0] - 20, 0, piv[0] + 20, 0); ctx.lineWidth = 18;
      ctx.beginPath(); arm.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.stroke();
      const padC = armPt(-36, 378);
      const padA = Math.atan2(arm[3][1] - arm[2][1], arm[3][0] - arm[2][0]) - PI / 2 - 1.2;
      ctx.save(); ctx.translate(padC[0], padC[1]); ctx.rotate(padA);
      ctx.fillStyle = '#1a222c'; L.rr(ctx, -52, -14, 104, 28, 9); ctx.fill();
      ctx.strokeStyle = C.part; ctx.lineWidth = L.SW2; ctx.stroke();
      ctx.strokeStyle = '#3b4a5c'; ctx.lineWidth = 3;
      for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(i * 13, -9); ctx.lineTo(i * 13, -1); ctx.stroke(); }
      ctx.restore();
      ctx.fillStyle = '#c3cfdb'; ctx.beginPath(); ctx.arc(piv[0], piv[1], 13, 0, TAU); ctx.fill();
      ctx.fillStyle = '#0d1117'; ctx.beginPath(); ctx.arc(piv[0], piv[1], 5, 0, TAU); ctx.fill();
      ctx.fillStyle = '#c3cfdb'; ctx.beginPath(); ctx.arc(clevis[0], clevis[1], 9, 0, TAU); ctx.fill();
      // foot
      const nrm = [Math.cos(padA - PI / 2), Math.sin(padA - PI / 2)];
      const gap = 40 * (1 - approach) + 22 * Math.max(0, -pressRaw) / 0.12;
      const contact = [padC[0] + nrm[0] * (14 + gap) - 70 * (1 - approach), padC[1] + nrm[1] * (14 + gap) + 60 * (1 - approach)];
      // leg (knee fixed off-screen, ankle follows the foot)
      const shoeA = padA;
      const toW = (lx, ly) => { const r = L.rot((lx + 48) * 0.88, (ly - 26) * 0.88, shoeA); return [contact[0] + r[0], contact[1] + r[1]]; };
      const ankle = toW(-150, -52), knee = [-330, 560];
      ctx.strokeStyle = '#1b2430'; ctx.lineWidth = 86; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(ankle[0], ankle[1]); ctx.lineTo(knee[0], knee[1]); ctx.stroke();
      const ld = [knee[0] - ankle[0], knee[1] - ankle[1]], ll = Math.hypot(ld[0], ld[1]), ln = [-ld[1] / ll * 41, ld[0] / ll * 41];
      ctx.strokeStyle = '#3b4a5c'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(ankle[0] + ln[0], ankle[1] + ln[1]); ctx.lineTo(knee[0] + ln[0], knee[1] + ln[1]);
      ctx.moveTo(ankle[0] - ln[0], ankle[1] - ln[1]); ctx.lineTo(knee[0] - ln[0], knee[1] - ln[1]); ctx.stroke();
      ctx.save();
      ctx.translate(contact[0], contact[1]); ctx.rotate(shoeA); ctx.scale(0.88, 0.88);
      ctx.translate(48, -26);
      const s = shoe();
      ctx.fillStyle = L.partGrad(ctx, 0, -90, 0, 26, '#41546b', '#222d3a'); ctx.fill(s);
      ctx.strokeStyle = C.part; ctx.lineWidth = L.SW2; ctx.stroke(s);
      ctx.fillStyle = '#0b0f14'; L.rr(ctx, -214, 14, 220, 14, 6); ctx.fill();
      ctx.strokeStyle = 'rgba(159,179,200,0.4)'; ctx.lineWidth = 2;
      for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-60 - i * 18, -40 - i * 9); ctx.lineTo(-48 - i * 18, -56 - i * 9); ctx.stroke(); }
      ctx.restore();
      // force arrows: small in, big out
      const a1 = E.outCubic(L.inv(0.22, 0.40, p));
      if (a1 > 0) {
        const xA1 = L.lerp(330, 470, a1);
        const pul = 1 + 0.06 * Math.sin(lt * 7);
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        ctx.shadowColor = L.rgba(C.blue, 1); ctx.shadowBlur = 20;
        ctx.fillStyle = L.rgba(C.blue, 0.85);
        L.arrow(ctx, 325, G.axisY, xA1, G.axisY, 14 * pul, 30); ctx.fill();
        ctx.restore();
      }
      const a2 = E.outBack(L.inv(0.52, 0.72, p));
      if (a2 > 0) {
        const pul = 1 + 0.05 * Math.sin(lt * 6 + 1);
        const xB1 = L.lerp(600, 800, L.clamp(a2));
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        const ag = ctx.createLinearGradient(560, 0, xB1, 0);
        ag.addColorStop(0, L.rgba(C.blue, 0.0)); ag.addColorStop(0.35, L.rgba(C.blue, 0.75)); ag.addColorStop(1, L.rgba('#9fd0ff', 0.95));
        ctx.shadowColor = L.rgba(C.blue, 1); ctx.shadowBlur = 34;
        ctx.fillStyle = ag;
        L.arrow(ctx, 560, G.axisY, xB1, G.axisY, 50 * pul * Math.min(1, a2 * 1.2), 70); ctx.fill();
        ctx.restore();
      }
      ctx.restore();
      // screen-space labels
      const m = (x, y) => cam.map(x, y);
      let q = m(piv[0] + 14, piv[1] + 60);
      L.callout(ctx, { text: lab(sc, 1), ax: q[0], ay: q[1], lx: 80, ly: 452, side: 'left', elbow: 'v' }, ap(lt, 0.10 * D, 0.6));
      q = m(560, G.by0 + 4);
      L.callout(ctx, { text: lab(sc, 0), ax: q[0], ay: q[1], lx: 850, ly: 515, side: 'right', elbow: 'v', color: C.blue }, ap(lt, 0.40 * D, 0.6));
      q = m(392, G.axisY + 14);
      L.callout(ctx, { text: lab(sc, 2), ax: q[0], ay: q[1], lx: 380, ly: 1010, side: 'left', elbow: 'v', color: C.blue }, ap(lt, 0.28 * D, 0.6));
      q = m(735, G.axisY + 30);
      L.callout(ctx, { text: lab(sc, 3), ax: q[0], ay: q[1], lx: 850, ly: 1010, side: 'right', elbow: 'v', color: C.blue }, ap(lt, 0.60 * D, 0.6));
      L.title(ctx, ttl(sc), ap(lt, 0.08, 0.7));
    },
  };

  // ======================= S3: master cylinder + lines =======================
  const S3G = {
    mcC: [450, 598], carC: [540, 820],
    wheels: { FL: [345, 580], FR: [735, 580], RL: [345, 1060], RR: [735, 1060] },
  };
  S3G.paths = {
    in1: L.roundPoly([[467, 595], [515, 595], [515, 628], [570, 628]], 10),
    in2: L.roundPoly([[467, 558], [590, 558], [590, 598]], 10),
    FL: L.roundPoly([[608, 596], [608, 500], [382, 500], [382, 548]], 18),
    FR: L.roundPoly([[630, 616], [700, 616], [700, 560]], 14),
    RL: L.roundPoly([[586, 644], [586, 1000], [382, 1000], [382, 1030]], 18),
    RR: L.roundPoly([[612, 644], [612, 990], [700, 990], [700, 1030]], 18),
  };
  function carTop(ctx, lw) {
    const b = new Path2D();
    b.moveTo(540, 430);
    b.bezierCurveTo(640, 430, 712, 438, 727, 472);
    b.bezierCurveTo(740, 520, 742, 600, 740, 700);
    b.lineTo(740, 1100);
    b.bezierCurveTo(740, 1170, 722, 1206, 640, 1212);
    b.lineTo(440, 1212);
    b.bezierCurveTo(358, 1206, 340, 1170, 340, 1100);
    b.lineTo(340, 700);
    b.bezierCurveTo(338, 600, 340, 520, 353, 472);
    b.bezierCurveTo(368, 438, 440, 430, 540, 430);
    b.closePath();
    const g = ctx.createLinearGradient(340, 0, 740, 0);
    g.addColorStop(0, 'rgba(42,58,77,0.55)'); g.addColorStop(0.5, 'rgba(52,70,92,0.45)'); g.addColorStop(1, 'rgba(42,58,77,0.55)');
    ctx.fillStyle = g; ctx.fill(b);
    ctx.fillStyle = 'rgba(90,169,255,0.10)';
    ctx.beginPath(); ctx.moveTo(392, 700); ctx.quadraticCurveTo(540, 668, 688, 700); ctx.lineTo(672, 790); ctx.quadraticCurveTo(540, 772, 408, 790); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(410, 1000); ctx.quadraticCurveTo(540, 1012, 670, 1000); ctx.lineTo(686, 1080); ctx.quadraticCurveTo(540, 1100, 394, 1080); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(159,179,200,0.35)'; ctx.lineWidth = lw * 0.6;
    L.rr(ctx, 400, 795, 280, 200, 30); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(380, 690); ctx.lineTo(700, 690); ctx.stroke();
    ctx.fillStyle = '#2b3a4d';
    L.rr(ctx, 318, 706, 26, 18, 6); ctx.fill(); L.rr(ctx, 736, 706, 26, 18, 6); ctx.fill();
    ctx.strokeStyle = C.part; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.stroke(b);
  }
  const S3 = {
    draw(ctx, p, lt, sc) {
      const D = sc.dur, G = S3G;
      // camera: close-up on master cylinder (rotated so it reads left->right like S2), then zoom out
      const c = E.inOutCubic(L.inv(0.36, 0.64, p));
      const z0 = 3.3 + 0.18 * L.inv(0, 0.36, p);
      const z = Math.exp(L.lerp(Math.log(z0), Math.log(1 + 0.04 * L.inv(0.64, 1, p)), c));
      const r = L.lerp(PI / 2, 0, c);
      const F = [L.lerp(G.mcC[0], G.carC[0], c), L.lerp(G.mcC[1], G.carC[1], c)];
      const T = [L.lerp(560, 540, c), L.lerp(760, 820, c)];
      const cam = Cam(T[0], T[1], z, r, F[0], F[1]);
      const lw = (px) => px / z;
      const pushK = E.inOutCubic(L.inv(0.06, 0.32, p));
      const pr = L.clamp(0.7 * pushK + 0.3 * L.inv(0.45, 0.8, p));
      const tW0 = 0.42, speed = 1 / 0.30;
      const maxLen = Math.max(...['FL', 'FR', 'RL', 'RR'].map(k => G.paths[k].len));
      ctx.save(); cam.apply(ctx);
      const carA = L.smooth(0.3, 0.55, p);
      if (carA > 0) { ctx.globalAlpha = carA; carTop(ctx, lw(3)); ctx.globalAlpha = 1; }
      const arrive = {};
      for (const k of ['FL', 'FR', 'RL', 'RR']) {
        const P = G.paths[k];
        const f = L.clamp((p - tW0) * speed * maxLen / P.len);
        arrive[k] = f >= 1 ? (p - (tW0 + P.len / (speed * maxLen))) * D : -1;
        const [wx, wy] = G.wheels[k];
        ctx.globalAlpha = carA;
        ctx.fillStyle = '#0a0d12'; L.rr(ctx, wx - 27, wy - 62, 54, 124, 14); ctx.fill();
        ctx.strokeStyle = '#3b4a5c'; ctx.lineWidth = lw(2.5); ctx.stroke();
        ctx.strokeStyle = '#1f2833'; ctx.lineWidth = lw(3);
        for (let i = -4; i <= 4; i++) { ctx.beginPath(); ctx.moveTo(wx - 22, wy + i * 13); ctx.lineTo(wx + 22, wy + i * 13); ctx.stroke(); }
        ctx.fillStyle = '#7b8896'; ctx.fillRect(wx + (wx < 540 ? 20 : -26), wy - 46, 6, 92);
        ctx.globalAlpha = 1;
      }
      const tr = 12 * pushK;
      // pedal + pushrod in cabin
      ctx.strokeStyle = '#7c8b9a'; ctx.lineWidth = lw(5); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(450, 700); ctx.lineTo(450, 772); ctx.stroke();
      ctx.fillStyle = '#3b4a5c'; L.rr(ctx, 430, 770, 40, 16, 5); ctx.fill();
      // booster (top view)
      ctx.fillStyle = L.partGrad(ctx, 395, 0, 505, 0, '#2c3c50', '#1b2532');
      L.rr(ctx, 395, 646, 110, 50, 12); ctx.fill();
      ctx.strokeStyle = C.part; ctx.lineWidth = lw(3); ctx.stroke();
      ctx.strokeStyle = 'rgba(159,179,200,0.4)'; ctx.lineWidth = lw(1.5);
      ctx.beginPath(); ctx.moveTo(395, 671); ctx.lineTo(505, 671); ctx.stroke();
      const drawLine = (P, f) => {
        ctx.strokeStyle = '#1b232c'; ctx.lineWidth = lw(9); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.beginPath(); L.tracePath(ctx, P, 0, P.len); ctx.stroke();
        ctx.strokeStyle = '#3b4a5c'; ctx.lineWidth = lw(4.5);
        ctx.beginPath(); L.tracePath(ctx, P, 0, P.len); ctx.stroke();
        if (f > 0) {
          L.glowStroke(ctx, (cc) => L.tracePath(cc, P, 0, P.len * f), C.fluid, lw(5.5), 16, 1);
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          ctx.setLineDash([lw(10), lw(26)]); ctx.lineDashOffset = -lt * lw(90);
          ctx.strokeStyle = 'rgba(255,240,200,0.55)'; ctx.lineWidth = lw(2.5);
          ctx.beginPath(); L.tracePath(ctx, P, 0, P.len * f); ctx.stroke();
          ctx.restore();
          if (f < 1) { const h = L.pathAt(P, P.len * f); L.glowDot(ctx, h.x, h.y, lw(30), C.fluid, 1); }
        }
      };
      drawLine(G.paths.in1, E.inOutQuad(L.inv(0.22, 0.42, p)));
      drawLine(G.paths.in2, E.inOutQuad(L.inv(0.26, 0.42, p)));
      ctx.save(); ctx.globalAlpha = carA;
      for (const k of ['FL', 'FR', 'RL', 'RR']) {
        const P = G.paths[k];
        drawLine(P, L.clamp((p - tW0) * speed * maxLen / P.len));
      }
      ctx.restore();
      // ABS unit (hydraulic block)
      ctx.fillStyle = L.steelGrad(ctx, 570, 596, 632, 646);
      L.rr(ctx, 570, 596, 62, 50, 8); ctx.fill();
      ctx.strokeStyle = C.part; ctx.lineWidth = lw(2.5); ctx.stroke();
      for (let i = 0; i < 4; i++) { ctx.fillStyle = '#1b232c'; ctx.beginPath(); ctx.arc(582 + i * 13, 611, 4.5, 0, TAU); ctx.fill(); }
      ctx.fillStyle = '#2b3a4d'; ctx.beginPath(); ctx.arc(601, 633, 9, 0, TAU); ctx.fill();
      // calipers + arrival bursts
      for (const k of ['FL', 'FR', 'RL', 'RR']) {
        const [wx, wy] = G.wheels[k];
        const cx = wx + (wx < 540 ? 37 : -37), cy = wy - 18;
        const at = arrive[k];
        ctx.globalAlpha = carA;
        ctx.fillStyle = at >= 0 ? '#3d84d6' : '#2f5f99';
        L.rr(ctx, cx - 9, cy - 22, 18, 44, 5); ctx.fill();
        ctx.strokeStyle = at >= 0 ? C.fluid : '#9fd0ff'; ctx.lineWidth = lw(2); ctx.stroke();
        if (at >= 0) {
          const bk = L.clamp(at / 0.6);
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = L.rgba(C.fluid, 0.9 * (1 - bk)); ctx.lineWidth = lw(4);
          ctx.beginPath(); ctx.arc(wx, wy, lw(20) + 80 * E.outCubic(bk), 0, TAU); ctx.stroke();
          ctx.restore();
          L.glowDot(ctx, cx, cy, lw(40) * (0.8 + 0.2 * Math.sin(lt * 8)), C.fluid, 0.65);
        }
        ctx.globalAlpha = 1;
      }
      // master cylinder body (tandem: primary + secondary piston, two circuits)
      const det = L.smooth(1.4, 2.4, z);
      ctx.fillStyle = L.partGrad(ctx, 433, 0, 467, 0, '#3a4d63', '#1b2532');
      L.rr(ctx, 431, 540, 38, 108, 9); ctx.fill();
      ctx.fillStyle = '#3b4a5c'; L.rr(ctx, 424, 640, 52, 8, 3); ctx.fill();
      if (det > 0) {
        ctx.save(); ctx.globalAlpha = det;
        ctx.fillStyle = '#0a0f15'; L.rr(ctx, 438, 546, 24, 98, 5); ctx.fill();
        const fcol = L.rgba(L.mixc('#a8690c', C.fluidHot, pr), 1);
        const yP = 612 - tr, yS = 580 - tr * 0.8;
        ctx.save();
        if (pr > 0.05) { ctx.shadowColor = L.rgba(C.fluid, 1); ctx.shadowBlur = 14 * pr; }
        ctx.fillStyle = fcol; ctx.fillRect(439, 548, 22, yS - 548);
        ctx.fillRect(439, yS + 14, 22, yP - (yS + 14));
        ctx.restore();
        ctx.strokeStyle = 'rgba(40,30,20,0.6)'; ctx.lineWidth = lw(1.5);
        for (const [y0, y1] of [[549, yS], [yS + 14, yP]]) {
          ctx.beginPath();
          for (let i = 0; i <= 8; i++) { const yy = L.lerp(y0, y1, i / 8), xx = 450 + (i % 2 ? 7 : -7) * (i > 0 && i < 8 ? 1 : 0); i ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy); }
          ctx.stroke();
        }
        ctx.fillStyle = L.steelGrad(ctx, 438, 0, 462, 0);
        ctx.fillRect(439, yS, 22, 14);
        ctx.fillRect(439, yP, 22, 34);
        ctx.fillStyle = '#10161d'; ctx.fillRect(439, yS + 5, 22, 2); ctx.fillRect(439, yP + 8, 22, 2); ctx.fillRect(439, yP + 22, 22, 2);
        ctx.fillStyle = '#9fb3c8'; ctx.fillRect(446, yP + 34, 8, 648 - (yP + 34) + 2);
        if (pr > 0.05) {
          ctx.globalCompositeOperation = 'lighter';
          for (let i = 0; i < 3; i++) { const ph = (lt * 1.4 + i / 3) % 1; ctx.fillStyle = `rgba(255,240,200,${0.4 * pr * (1 - ph)})`; ctx.fillRect(439, L.lerp(yP - 2, 550, ph), 22, 1.6); }
        }
        ctx.restore();
      }
      ctx.strokeStyle = C.part; ctx.lineWidth = lw(3);
      L.rr(ctx, 431, 540, 38, 108, 9); ctx.stroke();
      ctx.fillStyle = '#7c8b9a'; ctx.fillRect(467, 590, 8, 10); ctx.fillRect(467, 553, 8, 10);
      // reservoir
      ctx.fillStyle = 'rgba(200,215,230,0.10)'; L.rr(ctx, 396, 560, 34, 66, 7); ctx.fill();
      ctx.save(); L.rr(ctx, 396, 560, 34, 66, 7); ctx.clip();
      const lvl = 414 + Math.sin(lt * 3) * 0.8;
      ctx.fillStyle = L.rgba(C.fluid, 0.85);
      ctx.beginPath(); ctx.moveTo(lvl, 560);
      for (let yy = 560; yy <= 626; yy += 4) ctx.lineTo(lvl + Math.sin(yy * 0.25 + lt * 4) * 0.6, yy);
      ctx.lineTo(430, 626); ctx.lineTo(430, 560); ctx.closePath(); ctx.fill();
      ctx.restore();
      ctx.strokeStyle = C.part; ctx.lineWidth = lw(2.5); L.rr(ctx, 396, 560, 34, 66, 7); ctx.stroke();
      ctx.fillStyle = L.rgba(C.fluid, 0.8 * det); ctx.fillRect(430, 572, 9, 4); ctx.fillRect(430, 604, 9, 4);
      ctx.restore();
      // HUD pressure gauge: needle + unit only (no number, by design)
      const gx = 178, gy = 1095, gr = 86;
      const gk = E.outBack(ap(lt, 0.12 * D, 0.6));
      if (gk > 0) {
        const val = 0.68 * pr + (pr > 0.95 ? Math.sin(lt * 5) * 0.006 : 0);
        ctx.save(); ctx.translate(gx, gy); ctx.scale(gk, gk);
        ctx.fillStyle = 'rgba(8,11,16,0.86)'; ctx.beginPath(); ctx.arc(0, 0, gr, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(159,179,200,0.35)'; ctx.lineWidth = 2; ctx.stroke();
        const A0 = PI * 0.75, A1 = PI * 2.25;
        ctx.lineWidth = 8; ctx.lineCap = 'round'; ctx.strokeStyle = '#1f2833';
        ctx.beginPath(); ctx.arc(0, 0, gr - 16, A0, A1); ctx.stroke();
        const av = A0 + (A1 - A0) * val;
        ctx.strokeStyle = C.fluid; ctx.shadowColor = L.rgba(C.fluid, 0.9); ctx.shadowBlur = 12;
        if (val > 0.005) { ctx.beginPath(); ctx.arc(0, 0, gr - 16, A0, av); ctx.stroke(); }
        ctx.shadowBlur = 0;
        for (let i = 0; i <= 8; i++) { const a = A0 + (A1 - A0) * i / 8; ctx.strokeStyle = 'rgba(159,179,200,0.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(Math.cos(a) * (gr - 30), Math.sin(a) * (gr - 30)); ctx.lineTo(Math.cos(a) * (gr - (i % 2 ? 34 : 39)), Math.sin(a) * (gr - (i % 2 ? 34 : 39))); ctx.stroke(); }
        ctx.strokeStyle = '#f2f6fb'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(av) * (gr - 34), Math.sin(av) * (gr - 34)); ctx.stroke();
        ctx.fillStyle = '#f2f6fb'; ctx.beginPath(); ctx.arc(0, 0, 7, 0, TAU); ctx.fill();
        ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.font = `800 30px ${L.FONT}`; ctx.fillStyle = C.fluid; ctx.fillText('bar', 0, 52);
        ctx.restore();
      }
      // labels
      const out = 1 - L.smooth(0.33, 0.38, p);
      let q = cam.map(433, 552);
      L.callout(ctx, { text: lab(sc, 0), ax: q[0], ay: q[1], lx: 612, ly: 455, side: 'right', elbow: 'v' }, ap(lt, 0.05 * D, 0.6) * out);
      q = cam.map(412, 600);
      L.callout(ctx, { text: lab(sc, 1), ax: q[0], ay: q[1], lx: 470, ly: 535, side: 'right', elbow: 'v' }, ap(lt, 0.17 * D, 0.6) * out);
      q = cam.map(586, 830);
      L.callout(ctx, { text: lab(sc, 2), ax: q[0], ay: q[1], lx: 566, ly: 830, side: 'right', elbow: null }, ap(lt, 0.6 * D, 0.6));
      L.title(ctx, ttl(sc), ap(lt, 0.08, 0.7));
    },
  };

  // ======================= disc kinematics shared by S4/S5 =======================
  const W0 = 3.6, W1 = 1.3;
  function s4omega(t, D) { const tc = 0.62 * D; return t < tc ? W0 : W0 - (W0 - W1) * L.clamp((t - tc) / (D - tc)); }
  function s4angle(t, D) {
    const tc = 0.62 * D;
    if (t < tc) return W0 * t;
    const u = Math.min(t, D) - tc, Dd = D - tc;
    let a = W0 * tc + W0 * u - (W0 - W1) * u * u / (2 * Dd);
    if (t > D) a += W1 * (t - D);
    return a;
  }
  function s5angle(t, D, a0) {
    const ts = 0.72 * D;
    if (t < 0) return a0 + W1 * t;
    const u = Math.min(t, ts);
    return a0 + W1 * u - W1 * u * u / (2 * ts);
  }

  // ======================= S4: caliper / pads / disc =======================
  function sectionView(ctx, o) {
    // radial top view onto the caliper: disc edge = horizontal band (moves tangentially),
    // fixed caliper with opposed pistons pressing pads onto BOTH friction faces.
    const cy = 800, bandH = 130, by0 = cy - bandH / 2, by1 = cy + bandH / 2;
    const hx0 = 350, hx1 = 830;
    const stroke = 14 * o.s;
    ctx.save();
    const bg = ctx.createLinearGradient(0, by0, 0, by1);
    bg.addColorStop(0, '#9aa7b4'); bg.addColorStop(0.3, '#7d8a97'); bg.addColorStop(0.32, '#121820'); bg.addColorStop(0.68, '#121820'); bg.addColorStop(0.7, '#7d8a97'); bg.addColorStop(1, '#5c6875');
    ctx.fillStyle = bg; ctx.fillRect(-20, by0, 1120, bandH);
    if (o.friction > 0) {
      const hc = L.heatRGB(0.25 + 0.35 * o.friction);
      ctx.fillStyle = L.rgba(hc, 0.35 * o.friction);
      ctx.fillRect(-20, by0, 1120, 10); ctx.fillRect(-20, by1 - 10, 1120, 10);
    }
    const sp = 56, off = ((o.scroll % sp) + sp) % sp;
    const blur = Math.min(sp * 0.9, Math.abs(o.speed));
    for (let x = -sp * 2 + off; x < 1140; x += sp) {
      const vg = ctx.createLinearGradient(x - blur, 0, x + 16, 0);
      vg.addColorStop(0, 'rgba(125,138,151,0)'); vg.addColorStop(blur > 2 ? 0.6 : 0, 'rgba(125,138,151,0.9)'); vg.addColorStop(1, 'rgba(160,172,184,1)');
      ctx.fillStyle = vg;
      ctx.fillRect(x - blur, by0 + bandH * 0.31, 16 + blur, bandH * 0.38);
    }
    ctx.strokeStyle = `rgba(255,255,255,${0.10 + 0.25 * L.clamp(o.speed / 25)})`; ctx.lineWidth = 2;
    for (let i = 0; i < 14; i++) {
      const yy = (i % 2 ? by0 + 8 + L.hash(i, 4) * 22 : by1 - 8 - L.hash(i, 4) * 22);
      const len = 30 + 120 * L.clamp(o.speed / 20);
      const xx = ((L.hash(i, 5) * 1300 + o.scroll * (0.9 + 0.2 * L.hash(i, 6))) % 1300) - 110;
      ctx.beginPath(); ctx.moveTo(xx - len, yy); ctx.lineTo(xx, yy); ctx.stroke();
    }
    const fade = ctx.createLinearGradient(0, 0, 1080, 0);
    fade.addColorStop(0, 'rgba(13,17,23,1)'); fade.addColorStop(0.16, 'rgba(13,17,23,0)'); fade.addColorStop(0.86, 'rgba(13,17,23,0)'); fade.addColorStop(1, 'rgba(13,17,23,1)');
    ctx.fillStyle = fade; ctx.fillRect(-20, by0 - 1, 1120, bandH + 2);
    ctx.strokeStyle = 'rgba(159,179,200,0.5)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(170, by0); ctx.lineTo(930, by0); ctx.moveTo(170, by1); ctx.lineTo(930, by1); ctx.stroke();
    ctx.restore();
    // bridges over the disc edge (x-ray)
    ctx.fillStyle = 'rgba(47,109,181,0.35)';
    L.rr(ctx, hx0, by0 - 20, 34, bandH + 40, 8); ctx.fill();
    L.rr(ctx, hx1 - 34, by0 - 20, 34, bandH + 40, 8); ctx.fill();
    ctx.strokeStyle = 'rgba(181,220,255,0.5)'; ctx.setLineDash([8, 8]); ctx.lineWidth = 2;
    L.rr(ctx, hx0, by0 - 20, 34, bandH + 40, 8); ctx.stroke(); L.rr(ctx, hx1 - 34, by0 - 20, 34, bandH + 40, 8); ctx.stroke();
    ctx.setLineDash([]);
    const BORES = [[420, 560], [620, 760]];
    const boreTop = 543, boreBot = 1057;
    const half = (top) => {
      const y0 = top ? 505 : by1 + 10, y1 = top ? by0 - 10 : 1095;
      ctx.save();
      const g = ctx.createLinearGradient(0, y0, 0, y1);
      g.addColorStop(0, top ? '#5aa9ff' : '#2f6db5'); g.addColorStop(1, top ? '#2f6db5' : '#5aa9ff');
      ctx.fillStyle = g;
      ctx.beginPath();
      L.rr(ctx, hx0, y0, hx1 - hx0, y1 - y0, 26);
      // one cut-out per side: two bores + pad pocket (counter-wound)
      const pw0 = top ? by0 - 54 : y0 - 1, pw1 = top ? y1 + 1 : by1 + 54;
      if (top) {
        ctx.moveTo(372, pw1); ctx.lineTo(808, pw1); ctx.lineTo(808, pw0); ctx.lineTo(BORES[1][1], pw0); ctx.lineTo(BORES[1][1], boreTop);
        ctx.lineTo(BORES[1][0], boreTop); ctx.lineTo(BORES[1][0], pw0); ctx.lineTo(BORES[0][1], pw0); ctx.lineTo(BORES[0][1], boreTop);
        ctx.lineTo(BORES[0][0], boreTop); ctx.lineTo(BORES[0][0], pw0); ctx.lineTo(372, pw0); ctx.closePath();
      } else {
        ctx.moveTo(372, pw0); ctx.lineTo(808, pw0); ctx.lineTo(808, pw1); ctx.lineTo(BORES[1][1], pw1); ctx.lineTo(BORES[1][1], boreBot);
        ctx.lineTo(BORES[1][0], boreBot); ctx.lineTo(BORES[1][0], pw1); ctx.lineTo(BORES[0][1], pw1); ctx.lineTo(BORES[0][1], boreBot);
        ctx.lineTo(BORES[0][0], boreBot); ctx.lineTo(BORES[0][0], pw1); ctx.lineTo(372, pw1); ctx.closePath();
      }
      ctx.fill('evenodd');
      ctx.strokeStyle = '#b5dcff'; ctx.lineWidth = 3; ctx.stroke();
      ctx.clip('evenodd');
      ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 2;
      for (let x = hx0 - 300; x < hx1 + 300; x += 16) { ctx.beginPath(); ctx.moveTo(x, y1); ctx.lineTo(x + (y1 - y0), y0); ctx.stroke(); }
      ctx.restore();
    };
    half(true); half(false);
    // fluid channel: inlet -> upper bores -> crossover through the bridge -> lower bores
    const ch = L.roundPoly([[-20, 522], [814, 522], [814, 1078], [440, 1078]], 18);
    const fl = o.fluid, flD = ch.len * fl;
    ctx.strokeStyle = '#0a0f15'; ctx.lineWidth = 12; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); L.tracePath(ctx, ch, 0, ch.len); ctx.stroke();
    const stubs = [[490, true, 510], [690, true, 710], [690, false, 1500], [490, false, 1700]];
    for (const [sx, top, d] of stubs) {
      const on = L.clamp((flD - d) / 60);
      ctx.fillStyle = on > 0 ? L.rgba(L.mixc('#0a0f15', C.fluid, on), 1) : '#0a0f15';
      if (top) ctx.fillRect(sx - 6, 522, 12, boreTop - 522 + 2); else ctx.fillRect(sx - 6, boreBot - 2, 12, 1078 - boreBot + 2);
    }
    if (fl > 0) {
      L.glowStroke(ctx, (cc) => L.tracePath(cc, ch, 0, flD), C.fluid, 8, 16);
      if (fl < 1) { const h = L.pathAt(ch, flD); L.glowDot(ctx, h.x, h.y, 34, C.fluid, 1); }
    }
    const gap = 14 - stroke;
    for (const top of [true, false]) {
      const frY = top ? by0 - gap - 14 : by1 + gap;        // friction material (top edge)
      const bpY = top ? frY - 16 : frY + 14;               // backing plate (top edge)
      const pY0 = top ? bpY - 108 : bpY + 16;              // piston (top edge)
      for (const [x0, x1] of BORES) {
        const d = top ? (x0 < 600 ? 510 : 710) : (x0 < 600 ? 1700 : 1500);
        const prI = L.clamp(o.pr) * L.clamp((flD - d) / 80);
        ctx.save();
        if (prI > 0.05) { ctx.shadowColor = L.rgba(C.fluid, 1); ctx.shadowBlur = 20 * prI; }
        ctx.fillStyle = L.rgba(L.mixc('#6e4207', C.fluid, prI), 1);
        if (top) ctx.fillRect(x0 + 2, boreTop, x1 - x0 - 4, pY0 - boreTop + 2);
        else ctx.fillRect(x0 + 2, pY0 + 106, x1 - x0 - 4, boreBot - (pY0 + 106));
        ctx.restore();
        const pg = ctx.createLinearGradient(x0, 0, x1, 0);
        pg.addColorStop(0, '#6d7b89'); pg.addColorStop(0.35, '#dfe8f1'); pg.addColorStop(1, '#55616d');
        ctx.fillStyle = pg; L.rr(ctx, x0 + 6, pY0, x1 - x0 - 12, 108, 10); ctx.fill();
        ctx.strokeStyle = '#2b3644'; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = '#1a222c';
        const gy = top ? pY0 + 30 : pY0 + 68;
        ctx.fillRect(x0 + 1, gy, 7, 10); ctx.fillRect(x1 - 8, gy, 7, 10);
      }
      ctx.fillStyle = L.steelGrad(ctx, 0, bpY, 0, bpY + 16);
      L.rr(ctx, 380, bpY, 420, 16, 4); ctx.fill();
      const fg = ctx.createLinearGradient(0, frY, 0, frY + 14);
      fg.addColorStop(0, top ? '#4d433c' : '#2e2723'); fg.addColorStop(1, top ? '#2e2723' : '#4d433c');
      ctx.fillStyle = fg; L.rr(ctx, 392, frY, 396, 14, 3); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.07)';
      for (let i = 0; i < 40; i++) ctx.fillRect(396 + L.hash(i, top ? 31 : 32) * 386, frY + 2 + L.hash(i, 33) * 10, 3, 2);
      if (o.friction > 0) {
        const yC = top ? by0 : by1;
        const flick = 0.75 + 0.25 * L.noise1(o.lt * 18 + (top ? 0 : 5), 3);
        L.glowStroke(ctx, (cc) => { cc.moveTo(398, yC); cc.lineTo(782, yC); }, '#ff8a2a', 4, 22, o.friction * flick);
      }
    }
    // sparks at trailing edge (band moves +x)
    if (o.friction > 0) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      const N = 46, life = 0.45;
      for (let i = 0; i < N; i++) {
        const top = i % 2 === 0;
        const ph = L.hash(i, 41);
        const cyc = Math.floor((o.lt - ph * life) / life);
        const age = (o.lt - ph * life) - cyc * life;
        const k = age / life;
        const rnd = L.hash(i * 31 + cyc, 43), rnd2 = L.hash(i * 17 + cyc, 44);
        const sx = 786 + rnd * 10, sy = top ? by0 : by1;
        const vx = (260 + 520 * rnd2) * (0.5 + 0.5 * L.clamp(o.speed / 20));
        const vy = (top ? -1 : 1) * (40 + 220 * rnd) + 300 * age;
        const x = sx + vx * age, y = sy + vy * age;
        const a = (1 - k) * o.friction;
        const col = L.heatRGB(0.95 - 0.35 * k);
        ctx.strokeStyle = L.rgba(col, a); ctx.lineWidth = 3.2 * (1 - k * 0.6);
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - vx * 0.035, y - vy * 0.035); ctx.stroke();
      }
      ctx.restore();
    }
  }

  const S4 = {
    draw(ctx, p, lt, sc) {
      const D = sc.dur;
      const DC = [500, 830], R = 285;
      const ang = s4angle(lt, D), om = s4omega(lt, D);
      const zoomK = E.inCubic(L.inv(0.28, 0.46, p));
      const iris = E.inOutCubic(L.inv(0.37, 0.52, p));
      const calScreen = [500, 560];
      if (iris < 1) {
        const z = (1 + 0.05 * E.inOutSine(L.inv(0, 0.3, p))) * (1 + 0.8 * zoomK);
        const cam = push(calScreen[0], calScreen[1] - 10, z);
        ctx.save(); cam.apply(ctx);
        discFront(ctx, DC[0], DC[1], R, ang, { omega: om, hoseGlow: L.inv(0.3, 0.45, p) });
        ctx.restore();
        const lk = 1 - L.smooth(0.33, 0.38, p);
        let q = cam.map(398, 560);
        L.callout(ctx, { text: lab(sc, 0), ax: q[0], ay: q[1], lx: 360, ly: 500, side: 'right', elbow: 'v', color: C.blue }, ap(lt, 0.0, 0.5) * lk);
        q = cam.map(DC[0] - R * 0.6, DC[1] + R * 0.55);
        L.callout(ctx, { text: lab(sc, 2), ax: q[0], ay: q[1], lx: 380, ly: 1170, side: 'left', elbow: 'v' }, ap(lt, 0.05 * D, 0.5) * lk);
      }
      if (iris > 0) {
        ctx.save();
        if (iris < 1) {
          ctx.beginPath(); ctx.arc(calScreen[0], calScreen[1], 1500 * iris, 0, TAU); ctx.clip();
          ctx.fillStyle = '#0f141b'; ctx.fillRect(0, 0, 1080, 1920);
        }
        const sz = 1.32 - 0.26 * E.outCubic(L.inv(0.37, 0.6, p)) + 0.04 * E.inOutSine(L.inv(0.6, 1, p));
        const cam2 = push(590, 800, sz);
        ctx.save(); cam2.apply(ctx);
        const fluid = E.inOutQuad(L.inv(0.47, 0.6, p));
        const sK = L.inv(0.58, 0.64, p);
        const s = sK <= 0 ? 0 : Math.min(1.0, E.outBack(sK));
        const friction = L.smooth(0.6, 0.66, p);
        const speed = om * 230 * 0.9 / 30;
        sectionView(ctx, { s, fluid, pr: L.inv(0.52, 0.66, p), scroll: ang * 230 * 0.9, speed, lt, friction });
        ctx.restore();
        if (iris < 1) L.glowStroke(ctx, (cc) => cc.arc(calScreen[0], calScreen[1], 1500 * iris, 0, TAU), C.blue, 5, 24, 1 - iris * 0.6);
        ctx.restore();
        const lk = L.smooth(0.5, 0.56, p);
        let q = cam2.map(432, 640);
        L.callout(ctx, { text: lab(sc, 3), ax: q[0], ay: q[1], lx: 318, ly: q[1] - 40, side: 'right', elbow: null, color: C.blue, size: 38 }, ap(lt, 0.5 * D, 0.5) * lk);
        q = cam2.map(396, 714);
        L.callout(ctx, { text: lab(sc, 1), ax: q[0], ay: q[1], lx: 318, ly: q[1] + 40, side: 'right', elbow: null, size: 38 }, ap(lt, 0.58 * D, 0.5) * lk);
      }
      L.title(ctx, ttl(sc), ap(lt, 0.08, 0.7));
    },
  };

  // ======================= S5: heat =======================
  function shimmer(lc, layer, x, y, w, h, amp, t) {
    if (amp < 0.2) return;
    const S = layer.width / 1080;
    const tmp = window.__tmpCanvas, tc = tmp.getContext('2d');
    tc.setTransform(1, 0, 0, 1, 0, 0);
    tc.clearRect(0, 0, Math.ceil(w * S) + 2, Math.ceil(h * S) + 2);
    tc.drawImage(layer, x * S, y * S, w * S, h * S, 0, 0, w * S, h * S);
    lc.clearRect(x, y, w, h);
    const strip = 4;
    for (let sy = 0; sy < h; sy += strip) {
      const fall = L.smooth(0, 0.25, sy / h) * (1 - L.smooth(0.55, 1, sy / h));
      const dx = amp * fall * (Math.sin((y + sy) * 0.055 + t * 7.5) * 0.7 + Math.sin((y + sy) * 0.13 - t * 11) * 0.3);
      lc.drawImage(tmp, 0, sy * S, w * S, strip * S, x + dx, y + sy, w, strip);
    }
  }
  function thermometer(ctx, fill, col) {
    // tube + bulb, filled to 'fill' (0..1). No numbers by design.
    ctx.fillStyle = '#1f2833';
    L.rr(ctx, -15, -70, 30, 112, 15); ctx.fill();
    ctx.beginPath(); ctx.arc(0, 50, 27, 0, TAU); ctx.fill();
    ctx.save();
    ctx.shadowColor = L.rgba(col, 1); ctx.shadowBlur = 16;
    ctx.fillStyle = L.rgba(col, 1);
    ctx.beginPath(); ctx.arc(0, 50, 19, 0, TAU); ctx.fill();
    const top = L.lerp(36, -62, fill);
    L.rr(ctx, -8, top, 16, 50 - top, 8); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = 'rgba(159,179,200,0.7)'; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-15, 30); ctx.lineTo(-15, -55); ctx.arc(0, -55, 15, PI, 0); ctx.lineTo(15, 30);
    ctx.arc(0, 50, 27, -PI / 2 + 0.6, PI * 1.5 - 0.6); ctx.closePath(); ctx.stroke();
    ctx.strokeStyle = 'rgba(159,179,200,0.6)'; ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) { const yy = 20 - i * 18; ctx.beginPath(); ctx.moveTo(20, yy); ctx.lineTo(30, yy); ctx.stroke(); }
  }
  const S5 = {
    draw(ctx, p, lt, sc, layer) {
      const D = sc.dur;
      const DC = [500, 830], R = 285;
      const s4 = sc.scene('S4');
      const D4 = s4 ? s4.end - s4.start : 6;
      const ang = s5angle(lt, D, s4angle(D4, D4));
      const om = Math.max(0, W1 * (1 - L.clamp(lt / (0.72 * D))));
      const heat = 0.14 + 0.54 * E.inOutSine(L.inv(0.0, 0.7, p)) + 0.015 * Math.sin(lt * 3);
      const zoom = 1 + 0.06 * E.inOutSine(L.clamp(p));
      const cam = push(DC[0], 1010, zoom);
      ctx.save(); cam.apply(ctx);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const hg = ctx.createRadialGradient(DC[0], DC[1], R * 0.7, DC[0], DC[1], R * 1.5);
      const hc = L.heatRGB(heat * 0.9);
      hg.addColorStop(0, L.rgba(hc, 0.0)); hg.addColorStop(0.3, L.rgba(hc, 0.34 * heat)); hg.addColorStop(1, L.rgba(hc, 0));
      ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(DC[0], DC[1], R * 1.5, 0, TAU); ctx.fill();
      ctx.restore();
      discFront(ctx, DC[0], DC[1], R, ang, { omega: om, heat, padGlow: L.clamp(heat * 1.2), hoseGlow: 1 });
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.shadowColor = L.rgba(L.heatRGB(heat), 1); ctx.shadowBlur = 50;
      ctx.strokeStyle = L.rgba(L.heatRGB(heat), 0.22 * heat); ctx.lineWidth = R * 0.4;
      ctx.beginPath(); ctx.arc(DC[0], DC[1], R * 0.76, 0, TAU); ctx.stroke();
      ctx.restore();
      ctx.restore();
      // heat shimmer: displace the layer above the disc top
      const top = cam.map(DC[0], DC[1] - R * 1.25);
      shimmer(ctx, layer, 120, Math.max(420, top[1] - 120), 800, 420, 5.5 * L.smooth(0.15, 0.6, heat), lt);
      // rising embers
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const N = 70, life = 1.6;
      for (let i = 0; i < N; i++) {
        const ph = L.hash(i, 51);
        const cyc = Math.floor((lt - ph * life) / life);
        const age = (lt - ph * life) - cyc * life, k = age / life;
        const r1 = L.hash(i * 13 + cyc, 52), r2 = L.hash(i * 7 + cyc, 53), r3 = L.hash(i * 3 + cyc, 54);
        const a = -PI / 2 + (r1 - 0.5) * PI * 1.1;
        const rr = R * (0.6 + 0.4 * r2);
        const sx = DC[0] + Math.cos(a) * rr, sy = DC[1] + Math.sin(a) * rr;
        const x = sx + Math.sin(age * 3 + i) * 14 + (r3 - 0.5) * 60 * age;
        const y = sy - (70 + 150 * r3) * age - 30 * age * age;
        const q = cam.map(x, y);
        const al = Math.sin(PI * k) * L.smooth(0.25, 0.65, heat) * (0.6 + 0.4 * r2) * L.smooth(430, 520, q[1]);
        const col = L.heatRGB(0.95 - 0.5 * k);
        ctx.fillStyle = L.rgba(col, al);
        ctx.shadowColor = L.rgba(col, al); ctx.shadowBlur = 10;
        ctx.beginPath(); ctx.arc(q[0], q[1], 2 + 3.5 * r1 * (1 - k * 0.5), 0, TAU); ctx.fill();
      }
      ctx.restore();
      // temperature HUD on hub: arc + thermometer, no exact number
      const tk = E.outBack(ap(lt, 0.08 * D, 0.6));
      const hub = cam.map(DC[0], DC[1]);
      if (tk > 0) {
        const fr = 0.08 + 0.86 * E.inOutSine(L.inv(0.02, 0.72, p));
        const gcol = L.heatRGB(0.3 + 0.62 * fr);
        ctx.save(); ctx.translate(hub[0], hub[1]); ctx.scale(tk, tk);
        ctx.fillStyle = 'rgba(8,11,16,0.88)'; ctx.beginPath(); ctx.arc(0, 0, 118, 0, TAU); ctx.fill();
        const A0 = PI * 0.75, A1 = PI * 2.25;
        ctx.lineCap = 'round'; ctx.lineWidth = 9; ctx.strokeStyle = '#1f2833';
        ctx.beginPath(); ctx.arc(0, 0, 100, A0, A1); ctx.stroke();
        ctx.strokeStyle = L.rgba(gcol, 1); ctx.shadowColor = L.rgba(gcol, 1); ctx.shadowBlur = 16;
        ctx.beginPath(); ctx.arc(0, 0, 100, A0, A0 + (A1 - A0) * fr); ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.save(); ctx.translate(-12, -4); ctx.scale(0.95, 0.95); thermometer(ctx, fr, gcol); ctx.restore();
        ctx.font = `800 30px ${L.FONT}`; ctx.fillStyle = L.rgba(gcol, 1); ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillText('°C', 30, 46);
        ctx.restore();
      }
      // final badge "mehrere hundert °C"
      const bk = ap(lt, 0.55 * D, 0.55);
      const bt = lab(sc, 0);
      if (bt && bk > 0) {
        ctx.save();
        ctx.font = `800 46px ${L.FONT}`;
        const tw = ctx.measureText(bt).width, w = tw + 60, h = 76;
        const bx = Math.min(540, 850 - w / 2), by = 1172;
        const e = E.outBackS(bk);
        ctx.translate(bx, by); ctx.scale(0.7 + 0.3 * e, 0.7 + 0.3 * e); ctx.globalAlpha = L.clamp(bk * 2);
        const gc = L.heatRGB(0.8);
        ctx.shadowColor = L.rgba(gc, 0.8); ctx.shadowBlur = 30;
        ctx.fillStyle = 'rgba(30,10,6,0.92)'; L.rr(ctx, -w / 2, -h / 2, w, h, h / 2); ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = L.rgba(gc, 1); ctx.lineWidth = 3; L.rr(ctx, -w / 2, -h / 2, w, h, h / 2); ctx.stroke();
        ctx.fillStyle = '#ffe2c2'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(bt, 0, 2);
        ctx.restore();
      }
      L.title(ctx, ttl(sc), ap(lt, 0.08, 0.7));
    },
  };

  // ======================= S6: ABS + CTA + loop =======================
  function absPressure(t) {
    // build (ramp) - hold - dump cycle; rate shown only qualitatively (no number on screen)
    if (t < 0) return 0;
    if (t < 0.35) return E.outQuad(t / 0.35);
    const u = ((t - 0.35) * 4.0) % 1;
    if (u < 0.5) return L.lerp(0.45, 1.0, E.outQuad(u / 0.5));
    if (u < 0.65) return 1.0;
    return L.lerp(1.0, 0.45, E.outCubic((u - 0.65) / 0.35));
  }
  function absPhase(t) { if (t < 0.35) return 'build'; const u = ((t - 0.35) * 4) % 1; return u < 0.5 ? 'build' : (u < 0.65 ? 'hold' : 'dump'); }
  function wheelSpeed(t, D) { const base = 1 - 0.45 * L.clamp(t / D); return base * (1 - 0.1 * absPressure(t)); }
  function steeringIcon(ctx, x, y, r, a, col) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(a);
    ctx.strokeStyle = col; ctx.lineWidth = r * 0.18; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-r, 0); ctx.lineTo(r, 0); ctx.moveTo(0, 0); ctx.lineTo(0, r); ctx.stroke();
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(0, 0, r * 0.28, 0, TAU); ctx.fill();
    ctx.restore();
  }

  const S6 = {
    draw(ctx, p, lt, sc) {
      const D = sc.dur;
      const tA = 0.15;
      const ctaStart = 0.62 * D;
      const cta = E.inOutCubic(L.clamp((lt - ctaStart) / 0.45));
      const LOOPT = Math.min(0.42, 0.09 * D);
      const loopK = L.clamp((lt - (D - LOOPT)) / (LOOPT * 0.85));
      const tAbs = lt - tA;
      const P = absPressure(tAbs), phase = absPhase(tAbs);
      const w0 = 5.2;
      let ang = 0;
      if (lt < 0) ang = w0 * lt;
      else { const n = Math.max(1, Math.ceil(lt * 60)); const dt = lt / n; for (let i = 0; i < n; i++) ang += w0 * wheelSpeed(i * dt - tA, D) * dt; }
      const wv = w0 * wheelSpeed(tAbs, D);
      const WC = [600, 1012], WR = 172, GY = WC[1] + WR;
      const zoom = 1 + 0.05 * E.inOutSine(L.clamp(p / 0.62));
      const cam = push(560, 820, zoom);
      ctx.save();
      if (cta > 0) { ctx.translate(540, 820); ctx.scale(1 - 0.06 * cta, 1 - 0.06 * cta); ctx.translate(-540, -820); }
      cam.apply(ctx);
      // road
      const rg = ctx.createLinearGradient(0, GY, 0, GY + 200);
      rg.addColorStop(0, '#141b24'); rg.addColorStop(1, 'rgba(20,27,36,0)');
      ctx.fillStyle = rg; ctx.fillRect(-100, GY, 1280, 200);
      L.glowStroke(ctx, (c) => { c.moveTo(-100, GY); c.lineTo(1180, GY); }, C.blue, 2.5, 10, 0.5);
      const roll = ang * WR;
      ctx.fillStyle = 'rgba(159,179,200,0.22)';
      for (let i = -2; i < 10; i++) { const xx = ((i * 160 - roll) % 1600 + 1600) % 1600 - 200; ctx.fillRect(xx, GY + 44, 90, 8); }
      for (let i = 0; i < 40; i++) {
        const xx = ((L.hash(i, 61) * 1400 - roll) % 1400 + 1400) % 1400 - 160;
        ctx.fillStyle = 'rgba(159,179,200,0.18)'; ctx.fillRect(xx, GY + 6 + L.hash(i, 62) * 30, 3, 3);
      }
      ctx.lineCap = 'round';
      for (let i = 0; i < 10; i++) {
        const yy = 860 + L.hash(i, 63) * 300, len = 60 + 120 * L.hash(i, 64);
        const xx = ((L.hash(i, 65) * 1500 - roll * 1.4) % 1500 + 1500) % 1500 - 200;
        if (Math.abs(xx - WC[0]) < WR + 40 && Math.abs(yy - WC[1]) < WR) continue;
        ctx.strokeStyle = 'rgba(159,200,255,0.10)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(xx, yy); ctx.lineTo(xx + len, yy); ctx.stroke();
      }
      // brake line ABS -> caliper (behind the wheel)
      const line = L.roundPoly([[300, 665], [300, 800], [470, 800], [520, 880]], 26);
      ctx.strokeStyle = '#1b232c'; ctx.lineWidth = 14; ctx.lineJoin = 'round';
      ctx.beginPath(); L.tracePath(ctx, line, 0, line.len); ctx.stroke();
      ctx.strokeStyle = '#3b4a5c'; ctx.lineWidth = 7;
      ctx.beginPath(); L.tracePath(ctx, line, 0, line.len); ctx.stroke();
      L.glowStroke(ctx, (c) => L.tracePath(c, line, 0, line.len), C.fluid, 7, 20 * P, 0.25 + 0.75 * P);
      if (phase === 'build') {
        const u = tAbs < 0.35 ? tAbs / 0.35 : (((tAbs - 0.35) * 4) % 1) / 0.5;
        const h = L.pathAt(line, line.len * L.clamp(u));
        L.glowDot(ctx, h.x, h.y, 30, C.fluid, 0.9);
      }
      wheelSide(ctx, WC[0], WC[1], WR, ang, { blur: Math.min(0.5, wv / 30 * 1.6), caliperGlow: P, discHeat: 0.25 * P, caliperAng: -PI * 0.78 });
      ctx.strokeStyle = 'rgba(90,169,255,0.45)'; ctx.lineWidth = 3;
      for (let i = 0; i < 3; i++) {
        const ph = ((lt * 2.2 + i / 3) % 1);
        ctx.globalAlpha = 1 - ph;
        ctx.beginPath(); ctx.moveTo(WC[0] - 40 - ph * 160, GY + 14); ctx.lineTo(WC[0] - 10 - ph * 160, GY + 14); ctx.stroke();
      }
      ctx.globalAlpha = 1;
      // rotation arrow (wheel keeps turning)
      const raK = ap(lt, 0.3 * D, 0.5);
      if (raK > 0) {
        const a0 = -PI * 0.6, sw = 1.45 * E.outCubic(raK);
        ctx.save(); ctx.translate(WC[0], WC[1]);
        ctx.strokeStyle = L.rgba(C.blue, 0.85 * raK); ctx.lineWidth = 7; ctx.lineCap = 'round';
        ctx.shadowColor = L.rgba(C.blue, 1); ctx.shadowBlur = 14;
        const rr = WR + 30;
        ctx.beginPath(); ctx.arc(0, 0, rr, a0, a0 + sw); ctx.stroke();
        // flowing highlight along the arrow
        const hp = a0 + sw * ((lt * 1.4) % 1);
        ctx.strokeStyle = `rgba(220,240,255,${0.8 * raK})`; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(0, 0, rr, Math.max(a0, hp - 0.25), hp); ctx.stroke();
        const ea = a0 + sw;
        ctx.fillStyle = L.rgba(C.blue, 0.9 * raK);
        ctx.translate(Math.cos(ea) * rr, Math.sin(ea) * rr); ctx.rotate(ea + PI / 2);
        ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(-10, -13); ctx.lineTo(-10, 13); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      // ABS hydraulic unit
      const ux = 120, uy = 515, uw = 250, uh = 150;
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 10;
      ctx.fillStyle = L.steelGrad(ctx, ux, uy, ux + uw, uy + uh);
      L.rr(ctx, ux, uy, uw, uh, 16); ctx.fill();
      ctx.restore();
      ctx.strokeStyle = C.part; ctx.lineWidth = L.SW2; L.rr(ctx, ux, uy, uw, uh, 16); ctx.stroke();
      ctx.fillStyle = L.partGrad(ctx, ux - 70, 0, ux, 0, '#3a4d63', '#1b2532');
      L.rr(ctx, ux - 62, uy + 30, 66, 90, 14); ctx.fill(); ctx.strokeStyle = C.part; ctx.stroke();
      const pumpOn = phase === 'dump' ? 1 : 0.2;
      ctx.save(); ctx.translate(ux - 29, uy + 75); ctx.rotate(lt * 14 * pumpOn);
      ctx.strokeStyle = L.rgba(C.blue, 0.5 + 0.5 * pumpOn); ctx.lineWidth = 3;
      for (let i = 0; i < 3; i++) { ctx.rotate(TAU / 3); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 22); ctx.stroke(); }
      ctx.restore();
      for (let i = 0; i < 4; i++) {
        const cx = ux + 40 + i * 56, cy = uy - 22;
        const isOut = i % 2 === 1;
        const on = isOut ? (phase === 'dump') : (phase === 'build');
        const col = isOut ? '#ff7a1a' : '#3ddc84';
        ctx.fillStyle = '#1b232c'; L.rr(ctx, cx - 20, cy - 16, 40, 40, 8); ctx.fill();
        ctx.strokeStyle = on ? col : '#3b4a5c'; ctx.lineWidth = 3; ctx.stroke();
        if (on) L.glowDot(ctx, cx, cy + 4, 34, col, 0.9);
        ctx.fillStyle = on ? col : '#2b3644'; ctx.beginPath(); ctx.arc(cx, cy + 4, 8, 0, TAU); ctx.fill();
      }
      // 2/2 valve schematic symbols: inlet open (arrow) vs closed (T)
      const vx = ux + 125, vy = uy + 82;
      ctx.strokeStyle = '#0d1117'; ctx.lineWidth = 4; L.rr(ctx, vx - 60, vy - 34, 120, 68, 8); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(vx, vy - 34); ctx.lineTo(vx, vy + 34); ctx.stroke();
      const open = phase !== 'dump';
      const drawSym = (x0, isOpen, col) => {
        ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 4;
        if (isOpen) { ctx.beginPath(); ctx.moveTo(x0, vy + 22); ctx.lineTo(x0, vy - 12); ctx.stroke(); ctx.beginPath(); ctx.moveTo(x0, vy - 24); ctx.lineTo(x0 - 9, vy - 8); ctx.lineTo(x0 + 9, vy - 8); ctx.closePath(); ctx.fill(); }
        else { ctx.beginPath(); ctx.moveTo(x0, vy + 22); ctx.lineTo(x0, vy - 6); ctx.moveTo(x0 - 14, vy - 6); ctx.lineTo(x0 + 14, vy - 6); ctx.stroke(); }
      };
      drawSym(vx - 30, open, open ? '#1d8f52' : '#0d1117');
      drawSym(vx + 30, !open, !open ? '#c24f0e' : '#0d1117');
      // graph panel: pressure (orange) + wheel speed (blue)
      const gx = 420, gy = 495, gw = 410, gh = 190;
      ctx.fillStyle = 'rgba(8,11,16,0.75)'; L.rr(ctx, gx, gy, gw, gh, 18); ctx.fill();
      ctx.strokeStyle = 'rgba(159,179,200,0.2)'; ctx.lineWidth = 2; L.rr(ctx, gx, gy, gw, gh, 18); ctx.stroke();
      ctx.strokeStyle = 'rgba(159,179,200,0.08)'; ctx.lineWidth = 1;
      for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(gx + 16, gy + gh * i / 4); ctx.lineTo(gx + gw - 16, gy + gh * i / 4); ctx.stroke(); }
      const win = 1.6, x0g = gx + 20, x1g = gx + gw - 26, yTop = gy + 50, yBot = gy + gh - 20;
      const plot = (fn, col, w) => {
        ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineJoin = 'round';
        ctx.beginPath();
        for (let i = 0; i <= 120; i++) {
          const v = fn(lt - win + win * i / 120);
          const xx = L.lerp(x0g, x1g, i / 120), yy = L.lerp(yBot, yTop, v);
          i ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy);
        }
        ctx.stroke();
        L.glowDot(ctx, x1g, L.lerp(yBot, yTop, fn(lt)), 18, col, 1);
      };
      ctx.save(); ctx.beginPath(); ctx.rect(gx, gy, gw, gh); ctx.clip();
      plot((tt) => 0.15 + 0.8 * wheelSpeed(tt - tA, D), C.blue, 4);
      ctx.shadowColor = L.rgba(C.fluid, 0.8); ctx.shadowBlur = 10;
      plot((tt) => 0.05 + 0.75 * absPressure(tt - tA), C.fluid, 4);
      ctx.restore();
      ctx.font = `700 24px ${L.FONT}`; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
      { const _p = ((window.TL && window.TL.ui) || {}).pressure || 'Bremsdruck', _w = ((window.TL && window.TL.ui) || {}).wheelspeed || 'Raddrehzahl';
        let _fs = 24; ctx.font = `700 ${_fs}px ${L.FONT}`;
        while (_fs > 16 && 22 + ctx.measureText(_p).width + 26 + ctx.measureText(_w).width + 16 > gw) { _fs -= 1; ctx.font = `700 ${_fs}px ${L.FONT}`; }
        ctx.fillStyle = C.fluid; ctx.fillText(_p, gx + 22, gy + 26);
        ctx.fillStyle = C.blue; ctx.fillText(_w, Math.max(gx + 200, gx + 22 + ctx.measureText(_p).width + 26), gy + 26); }
      ctx.restore();
      // labels + steering
      const lk = 1 - cta;
      if (lk > 0) {
        let q = cam.map(ux + 60, uy + uh);
        L.callout(ctx, { text: lab(sc, 0), ax: q[0], ay: q[1], lx: 90, ly: 700, side: 'left', elbow: 'v' }, ap(lt, 0.06 * D, 0.6) * lk);
        q = cam.map(WC[0] - WR + 8, WC[1] - 20);
        L.callout(ctx, { text: lab(sc, 1), ax: q[0], ay: q[1], lx: 400, ly: 900, side: 'right', elbow: 'v', color: C.blue }, ap(lt, 0.28 * D, 0.6) * lk);
        const sk = ap(lt, 0.42 * D, 0.5) * lk;
        const st = lab(sc, 2);
        if (st && sk > 0) {
          ctx.save(); ctx.globalAlpha = L.clamp(sk * 2);
          ctx.translate(0, (1 - E.outBackS(sk)) * 20);
          steeringIcon(ctx, 120, 1060, 34, Math.sin(lt * 3.2) * 0.45, '#3ddc84');
          ctx.font = `800 40px ${L.FONT}`; ctx.fillStyle = '#3ddc84'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
          ctx.fillText(st, 172, 1062);
          ctx.restore();
        }
        ctx.save(); ctx.globalAlpha = lk;
        L.title(ctx, ttl(sc), ap(lt, 0.08, 0.7));
        ctx.restore();
      }
      // CTA card
      if (cta > 0) {
        const cardOut = 1 - E.inCubic(loopK);
        ctx.fillStyle = `rgba(13,17,23,${0.72 * cta * cardOut})`; ctx.fillRect(0, 0, 1080, 1920);
        const ck = E.outBack(L.clamp((lt - ctaStart - 0.05) / 0.5));
        const cx = 470, cy = 800, cw = 720, chh = 330;
        ctx.save();
        ctx.globalAlpha = L.clamp(ck * 2) * cardOut;
        const cs = 0.9 + 0.1 * ck - 0.15 * E.inCubic(loopK);
        ctx.translate(cx, cy + (1 - ck) * 120); ctx.scale(cs, cs);
        ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 50; ctx.shadowOffsetY = 16;
        const cg = ctx.createLinearGradient(0, -chh / 2, 0, chh / 2);
        cg.addColorStop(0, '#1d2733'); cg.addColorStop(1, '#121922');
        ctx.fillStyle = cg; L.rr(ctx, -cw / 2, -chh / 2, cw, chh, 34); ctx.fill();
        ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
        ctx.strokeStyle = L.rgba(C.fluid, 0.9); ctx.lineWidth = 3; L.rr(ctx, -cw / 2, -chh / 2, cw, chh, 34); ctx.stroke();
        ctx.save(); ctx.translate(-cw / 2 + 120, -30); ctx.scale(0.27, 0.27);
        discFront(ctx, 0, 0, 285, lt * 2.2, { omega: 0, heat: 0.0 });
        ctx.restore();
        const fit = L.fitText(ctx, lab(sc, 3, true) || ((window.TL && window.TL.ui) || {}).cta || 'Folge für mehr *Technik*', 900, L.FONT_D, 64, 40, 420, 2);
        ctx.font = fit.font; ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
        const lh = fit.size * 1.1;
        const ty0 = -30 - (fit.lines.length * lh) / 2 + fit.size * 0.8;
        fit.lines.forEach((ln, i) => L.drawLine(ctx, ln, -cw / 2 + 230, ty0 + i * lh, C.white, C.fluid, fit.lines.sp));
        const bp = 1 + 0.04 * Math.sin(lt * 7);
        ctx.save(); ctx.translate(0, 100); ctx.scale(bp, bp);
        ctx.fillStyle = C.fluid; ctx.shadowColor = L.rgba(C.fluid, 0.8); ctx.shadowBlur = 26;
        L.rr(ctx, -150, -34, 300, 68, 34); ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#0d1117'; ctx.font = `900 34px ${L.FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(((window.TL && window.TL.ui) || {}).follow || '+  FOLGEN', 0, 2);
        ctx.restore();
        const rk = L.clamp((lt - ctaStart - 0.75) / 0.6);
        if (rk > 0 && rk < 1) {
          ctx.strokeStyle = L.rgba(C.fluid, 0.8 * (1 - rk)); ctx.lineWidth = 4;
          L.rr(ctx, -150 - 40 * rk, 66 - 40 * rk, 300 + 80 * rk, 68 + 80 * rk, 34 + 40 * rk); ctx.stroke();
        }
        ctx.restore();
      }
      // loop: blend into S1's opening frame so the reel loops seamlessly
      if (loopK > 0 && window.SCENES.S1) {
        // erase S6 content, then draw S1's first moments on top
        ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalCompositeOperation = 'destination-out';
        ctx.fillStyle = `rgba(0,0,0,${E.inOutSine(loopK)})`; ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
        ctx.restore();
        const s1 = sc.scene('S1');
        const D1 = s1 ? s1.end - s1.start : 3;
        const t1 = lt - D;
        ctx.save(); ctx.globalAlpha = E.inOutSine(loopK);
        window.SCENES.S1.draw(ctx, t1 / D1, t1, Object.assign({}, sc, { id: 'S1', dur: D1, onscreen: '' }));
        ctx.restore();
      }
    },
  };

  window.SCENES = { S1, S2, S3, S4, S5, S6 };
  window.SCENE_DEFAULTS = DEF;
})();
