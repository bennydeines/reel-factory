/* scenes.js - Turbolader. S1..S6. draw(ctx, p, lt, sc): p = scene progress, lt = seconds since scene start.
   Texts come from the timeline (onscreen, labels, ui); nothing here is language-specific except fallbacks. */
(function () {
  const C = L.COL, E = L.E, TAU = L.TAU, PI = L.PI;
  const HOT = '#ff7a1a', COLD = '#5aa9ff', AIR = '#a8d8ff', FUEL = '#ffd36a';
  const UI = () => (window.TL && window.TL.ui) || {};
  const lab = (sc, i, keep) => {
    const a = Array.isArray(sc.labels) ? sc.labels : [];
    const v = a[i];
    if (!v) return '';
    return keep ? String(v) : String(v).replace(/\*/g, '');
  };
  const ttl = (sc) => sc.onscreen || '';
  const ap = (lt, t0, d = 0.6) => L.clamp((lt - t0) / d);
  const pmod = (x, m) => ((x % m) + m) % m;
  const tri = (u) => Math.abs(pmod(u, 2) - 1);
  const rgbOf = (c) => (Array.isArray(c) ? c : L.hex(c));

  // ---------- particles ----------
  function dot(ctx, x, y, r, col, a) {
    if (a <= 0.003 || r <= 0.3) return;
    const c = rgbOf(col);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(255,255,255,${0.9 * a})`);
    g.addColorStop(0.22, L.rgba(c, a));
    g.addColorStop(0.55, L.rgba(c, a * 0.3));
    g.addColorStop(1, L.rgba(c, 0));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  }
  // particles spaced `gap` px along path P, moving `speed` px/s; the stream front leaves the path start at t0
  function stream(ctx, P, lt, o) {
    const speed = o.speed || 400, gap = o.gap || 40, t0 = o.t0 || 0, seed = o.seed || 1;
    const head = (lt - t0) * speed;
    if (head <= 0) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const iMax = Math.floor(head / gap), iMin = Math.max(0, Math.ceil((head - P.len) / gap));
    for (let i = iMin; i <= iMax; i++) {
      const d = head - i * gap;
      if (d < 0 || d > P.len) continue;
      const q = L.pathAt(P, d), u = d / P.len;
      const h = L.hash(i, seed) - 0.5, h2 = L.hash(i, seed + 7);
      const jit = (o.jit == null ? 10 : o.jit) * (o.jitFn ? o.jitFn(u, q) : 1);
      const wig = o.wiggle ? Math.sin(lt * 9 + i * 1.7) * o.wiggle : 0;
      const nx = -Math.sin(q.a), ny = Math.cos(q.a);
      const x = q.x + nx * (h * 2 * jit + wig), y = q.y + ny * (h * 2 * jit + wig);
      const r = (o.r || 12) * (0.7 + 0.6 * h2) * (o.sizeFn ? o.sizeFn(u) : 1);
      const a = (o.alpha == null ? 1 : o.alpha) * (o.alphaFn ? o.alphaFn(u) : 1) * L.clamp(d / 40);
      dot(ctx, x, y, r, o.colFn ? o.colFn(u, q) : (o.col || HOT), a);
    }
    ctx.restore();
  }
  function pipe(ctx, P, w, o = {}) {
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); L.tracePath(ctx, P, 0, P.len);
    ctx.strokeStyle = o.edge || '#3a4756'; ctx.lineWidth = w + 8; ctx.stroke();
    ctx.strokeStyle = o.fill || '#111820'; ctx.lineWidth = w; ctx.stroke();
    if (o.glow) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = L.rgba(o.glowCol || HOT, 0.16 * o.glow); ctx.lineWidth = w * 0.7; ctx.stroke();
    }
    ctx.restore();
  }

  // ---------- parts ----------
  // impeller seen from the front. dir: +1 if ang grows over time (for blur trails)
  function impeller(ctx, cx, cy, R, ang, o = {}) {
    const n = o.blades || 11, hot = o.hot || 0, blur = L.clamp(o.blur || 0), dir = o.dir || 1;
    ctx.save(); ctx.translate(cx, cy);
    const bg = ctx.createRadialGradient(0, 0, R * 0.15, 0, 0, R * 1.02);
    bg.addColorStop(0, '#1f2a36'); bg.addColorStop(1, '#0b1016');
    ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(0, 0, R * 1.02, 0, TAU); ctx.fill();
    const bladeRGB = hot > 0 ? L.mixc('#7d8b99', L.heatRGB(0.35 + 0.45 * hot), hot) : L.mixc('#7d8b99', '#8fc6ff', 0.35);
    const edgeRGB = hot > 0 ? L.mixc('#dfe8f1', L.heatRGB(0.7 + 0.3 * hot), hot) : L.hex('#e8f3ff');
    const blades = (a, alpha) => {
      for (let i = 0; i < n; i++) {
        const b = a + i * TAU / n, sw = 0.95;
        const p0 = [Math.cos(b) * R * 0.2, Math.sin(b) * R * 0.2];
        const pc = [Math.cos(b + sw * 0.22) * R * 0.62, Math.sin(b + sw * 0.22) * R * 0.62];
        const p1 = [Math.cos(b + sw) * R * 0.95, Math.sin(b + sw) * R * 0.95];
        ctx.lineCap = 'round';
        ctx.strokeStyle = L.rgba(bladeRGB, alpha); ctx.lineWidth = R * 0.075;
        ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.quadraticCurveTo(pc[0], pc[1], p1[0], p1[1]); ctx.stroke();
        ctx.strokeStyle = L.rgba(edgeRGB, alpha * 0.9); ctx.lineWidth = R * 0.018;
        ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.quadraticCurveTo(pc[0], pc[1], p1[0], p1[1]); ctx.stroke();
      }
    };
    if (blur > 0.02) for (let k = 5; k >= 1; k--) blades(ang - dir * k * 0.075 * blur, 0.2 * (1 - k / 6));
    blades(ang, 1 - 0.5 * blur);
    if (blur > 0.02) {
      const dg = ctx.createRadialGradient(0, 0, R * 0.2, 0, 0, R * 0.97);
      dg.addColorStop(0, L.rgba(bladeRGB, 0.05)); dg.addColorStop(0.8, L.rgba(bladeRGB, 0.22 * blur)); dg.addColorStop(1, L.rgba(bladeRGB, 0));
      ctx.fillStyle = dg; ctx.beginPath(); ctx.arc(0, 0, R * 0.97, 0, TAU); ctx.fill();
    }
    // hub + nut
    const hg = ctx.createRadialGradient(-R * 0.06, -R * 0.06, 0, 0, 0, R * 0.22);
    hg.addColorStop(0, '#e3ecf5'); hg.addColorStop(0.6, '#8796a6'); hg.addColorStop(1, '#46525f');
    ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(0, 0, R * 0.21, 0, TAU); ctx.fill();
    ctx.fillStyle = '#2b3644'; ctx.beginPath();
    for (let i = 0; i < 6; i++) { const a = ang + i * TAU / 6; i ? ctx.lineTo(Math.cos(a) * R * 0.09, Math.sin(a) * R * 0.09) : ctx.moveTo(Math.cos(a) * R * 0.09, Math.sin(a) * R * 0.09); }
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(159,179,200,0.55)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, R * 1.02, 0, TAU); ctx.stroke();
    ctx.restore();
  }
  // snail housing seen from the front; duct leaves at angle th0 along +tangent
  function volutePath(cx, cy, r1, r2, th0, Ld) {
    const P = new Path2D();
    const dx = -Math.sin(th0), dy = Math.cos(th0);
    const A = [cx + Math.cos(th0) * r1, cy + Math.sin(th0) * r1], B = [cx + Math.cos(th0) * r2, cy + Math.sin(th0) * r2];
    P.moveTo(A[0] + dx * Ld, A[1] + dy * Ld); P.lineTo(A[0], A[1]);
    for (let i = 1; i <= 120; i++) {
      const th = i / 120 * TAU, r = L.lerp(r1, r2, th / TAU);
      P.lineTo(cx + Math.cos(th0 + th) * r, cy + Math.sin(th0 + th) * r);
    }
    P.lineTo(B[0] + dx * Ld, B[1] + dy * Ld); P.closePath();
    return P;
  }
  // wheel seen from the side: back plate at x, nose at x + dir*len
  function wheelProfile(ctx, x, y, dir, R, len, ang, o = {}) {
    const n = o.blades || 12, hot = o.hot || 0, twist = o.twist || 0.7;
    const base = hot > 0 ? L.mixc('#7d8b99', L.heatRGB(0.35 + 0.45 * hot), hot) : L.mixc('#7d8b99', '#8fc6ff', 0.4);
    const rn = R * 0.3, prof = (s) => rn + (R - rn) * Math.pow(1 - s, 1.7);
    const X = (s) => x + dir * len * s;
    ctx.save();
    ctx.beginPath();
    for (let i = 0; i <= 24; i++) { const s = i / 24; i ? ctx.lineTo(X(s), y - prof(s)) : ctx.moveTo(X(s), y - prof(s)); }
    for (let i = 24; i >= 0; i--) { const s = i / 24; ctx.lineTo(X(s), y + prof(s)); }
    ctx.closePath();
    ctx.fillStyle = L.rgba(base, 0.18); ctx.fill();
    const bl = [];
    for (let i = 0; i < n; i++) { const a = ang + i * TAU / n; bl.push([a, Math.sin(a)]); }
    const drawBlade = (a, s, bright) => {
      ctx.strokeStyle = L.rgba(L.mixc(base, [235, 244, 255], bright ? 0.45 * s : 0), bright ? 0.55 + 0.45 * s : 0.35);
      ctx.lineWidth = bright ? 4 : 3;
      ctx.beginPath();
      for (let k = 0; k <= 16; k++) { const u = k / 16, c = Math.cos(a + twist * u * dir); const px = X(u), py = y + c * prof(u); k ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
      ctx.stroke();
    };
    ctx.lineCap = 'round';
    for (const [a, s] of bl) if (s < 0) drawBlade(a, s, false);
    // hub cone
    const hg = ctx.createLinearGradient(0, y - R * 0.34, 0, y + R * 0.34);
    hg.addColorStop(0, '#dfe8f1'); hg.addColorStop(0.5, '#7d8b99'); hg.addColorStop(1, '#3a4652');
    ctx.fillStyle = hg;
    ctx.beginPath(); ctx.moveTo(X(0), y - R * 0.34); ctx.lineTo(X(1), y - R * 0.15); ctx.lineTo(X(1), y + R * 0.15); ctx.lineTo(X(0), y + R * 0.34); ctx.closePath(); ctx.fill();
    for (const [a, s] of bl) if (s >= 0) drawBlade(a, s, true);
    // back plate
    const pg = ctx.createLinearGradient(0, y - R, 0, y + R);
    pg.addColorStop(0, '#c9d6e3'); pg.addColorStop(0.5, '#6f7d8c'); pg.addColorStop(1, '#36414d');
    ctx.fillStyle = pg; L.rr(ctx, x - (dir > 0 ? 14 : 0), y - R, 14, R * 2, 6); ctx.fill();
    ctx.restore();
  }
  function shaft(ctx, x0, x1, y, r, ang) {
    ctx.save();
    const g = ctx.createLinearGradient(0, y - r, 0, y + r);
    g.addColorStop(0, '#e3ecf5'); g.addColorStop(0.45, '#8796a6'); g.addColorStop(1, '#3a4652');
    ctx.fillStyle = g; L.rr(ctx, x0, y - r, x1 - x0, 2 * r, r * 0.4); ctx.fill();
    for (let i = 0; i < 6; i++) {
      const a = ang + i * TAU / 6, s = Math.sin(a);
      if (s <= 0) continue;
      ctx.strokeStyle = `rgba(20,28,38,${0.45 * s})`; ctx.lineWidth = 2.5;
      const yy = y + Math.cos(a) * r * 0.85;
      ctx.beginPath(); ctx.moveTo(x0 + 4, yy); ctx.lineTo(x1 - 4, yy); ctx.stroke();
    }
    ctx.restore();
  }
  function engine(ctx, x, y, w, h, lt, o = {}) {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 26; ctx.shadowOffsetY = 10;
    ctx.fillStyle = L.partGrad(ctx, x, y, x, y + h); L.rr(ctx, x, y, w, h, 22); ctx.fill();
    ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    ctx.strokeStyle = 'rgba(159,179,200,0.7)'; ctx.lineWidth = 3; L.rr(ctx, x, y, w, h, 22); ctx.stroke();
    const n = 4, r = Math.min(w / n * 0.3, h * 0.2);
    for (let i = 0; i < n; i++) {
      const cx = x + w * (i + 0.5) / n, cy = y + h * 0.4;
      const fire = Math.pow(Math.max(0, Math.sin(lt * (o.rate || 9) - [0, 2, 3, 1][i] * PI / 2)), 6) * (o.fire == null ? 1 : o.fire);
      ctx.fillStyle = '#0b0f14'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fill();
      if (fire > 0.02) dot(ctx, cx, cy, r * 1.6, HOT, 0.85 * fire);
      ctx.strokeStyle = '#4a5a6c'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.stroke();
    }
    ctx.fillStyle = C.dim; ctx.font = `800 ${Math.round(h * 0.17)}px ${L.FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(UI().engine || 'MOTOR', x + w / 2, y + h * 0.8);
    ctx.restore();
  }
  function ring(ctx, cx, cy, R, frac, o = {}) {
    const a0 = PI * 0.75, a1 = PI * 2.25;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(159,179,200,0.14)'; ctx.lineWidth = o.w || 14;
    ctx.beginPath(); ctx.arc(cx, cy, R, a0, a1); ctx.stroke();
    for (let i = 0; i <= 10; i++) {
      const a = L.lerp(a0, a1, i / 10);
      ctx.strokeStyle = 'rgba(159,179,200,0.35)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * (R + 16), cy + Math.sin(a) * (R + 16)); ctx.lineTo(cx + Math.cos(a) * (R + 30), cy + Math.sin(a) * (R + 30)); ctx.stroke();
    }
    const f = L.clamp(frac);
    if (f > 0.002) {
      const g = ctx.createLinearGradient(cx - R, cy + R, cx + R, cy - R);
      g.addColorStop(0, COLD); g.addColorStop(0.6, C.fluid); g.addColorStop(1, '#ff5a1f');
      ctx.shadowColor = L.rgba(C.fluid, 0.8); ctx.shadowBlur = 22;
      ctx.strokeStyle = g; ctx.lineWidth = o.w || 14;
      ctx.beginPath(); ctx.arc(cx, cy, R, a0, L.lerp(a0, a1, f)); ctx.stroke();
      const ae = L.lerp(a0, a1, f);
      ctx.shadowBlur = 0;
      dot(ctx, cx + Math.cos(ae) * R, cy + Math.sin(ae) * R, 34, C.fluid, 1);
    }
    ctx.restore();
  }
  // spin-up: angle for angular speed rising from w0 to w1 within T seconds (quadratic), starting at ts
  function spinAngle(t, ts, w0, w1, T) {
    const u = t - ts;
    if (u <= 0) return w0 * u;
    if (u < T) return w0 * u + (w1 - w0) * u * u * u / (3 * T * T);
    return w0 * u + (w1 - w0) * (T / 3 + (u - T));
  }
  const spinRate = (t, ts, w0, w1, T) => { const u = t - ts; return u <= 0 ? w0 : w0 + (w1 - w0) * Math.pow(L.clamp(u / T), 2); };

  // ======================= S1: hook =======================
  const S1 = {
    draw(ctx, p, lt, sc) {
      const cx = 540, cy = 850, R = 250;
      const ang = spinAngle(lt, 0, 0.8, 24, 1.6), w = spinRate(lt, 0, 0.8, 24, 1.6);
      const blur = L.clamp((w - 4) / 16);
      const pop = E.outBack(L.clamp(lt / 0.55)), fade = 1;
      // air streaks spiralling in
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const sk = L.clamp(w / 24);
      for (let i = 0; i < 44; i++) {
        const ph = L.hash(i, 3), rate = 0.55 + 0.5 * L.hash(i, 4);
        const u = pmod(lt * rate * (0.4 + 1.1 * sk) + ph, 1);
        const r = L.lerp(760, R * 1.08, E.inQuad(u));
        const a = L.hash(i, 5) * TAU + u * 1.2;
        const len = 0.18 + 0.2 * sk;
        const al = 0.55 * Math.sin(u * PI) * (0.25 + 0.75 * sk);
        ctx.strokeStyle = L.rgba(AIR, al); ctx.lineWidth = 2 + 2.5 * L.hash(i, 6); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(cx, cy, r, a - len, a); ctx.stroke();
      }
      ctx.restore();
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.translate(cx, cy); ctx.scale(0.82 + 0.18 * pop, 0.82 + 0.18 * pop); ctx.translate(-cx, -cy);
      const boost = 0.12 + 0.8 * E.inOutCubic(L.clamp((lt - 0.2) / 1.8)) + 0.02 * Math.sin(lt * 9) * L.clamp(lt - 1.8);
      ring(ctx, cx, cy, R + 62, boost);
      impeller(ctx, cx, cy, R, ang, { blur, blades: 11, dir: 1 });
      // pulse when full speed is reached
      const pk = L.clamp((lt - 1.6) / 0.7);
      if (pk > 0 && pk < 1) {
        ctx.strokeStyle = L.rgba(C.fluid, 0.7 * (1 - pk)); ctx.lineWidth = 6;
        ctx.beginPath(); ctx.arc(cx, cy, R + 62 + 120 * E.outCubic(pk), 0, TAU); ctx.stroke();
      }
      ctx.restore();
      L.title(ctx, ttl(sc), ap(lt, 0.15, 0.6), { size: 112, y: 300, lines1First: false, maxLines: 2 });
    },
  };

  // ======================= S2: exhaust drives the turbine wheel =======================
  const S2G = (() => {
    const cx = 600, cy = 730, R = 175, r1 = R * 1.15, r2 = R * 1.68, th0 = PI / 2, Ld = 340, Rw = R * 1.05;
    const pts = [[150, 1010], [cx - Ld - 20, cy + (r1 + r2) / 2]];
    pts.push([cx, cy + (r1 + r2) / 2]);
    for (let i = 1; i <= 80; i++) {
      const th = TAU - i / 80 * TAU * 0.86;
      const m = (Rw + L.lerp(r1, r2, th / TAU)) / 2;
      pts.push([cx + Math.cos(th0 + th) * m, cy + Math.sin(th0 + th) * m]);
    }
    const thEnd = TAU * 0.14, mEnd = (Rw + L.lerp(r1, r2, thEnd / TAU)) / 2;
    for (let i = 1; i <= 30; i++) {
      const k = i / 30, th = thEnd - k * 2.2, m = L.lerp(mEnd, R * 0.12, E.outQuad(k));
      pts.push([cx + Math.cos(th0 + th) * m, cy + Math.sin(th0 + th) * m]);
    }
    return { cx, cy, R, r1, r2, th0, Ld, Rw, P: L.mkPath(pts), housing: volutePath(cx, cy, r1, r2, th0, Ld) };
  })();
  const S2 = {
    draw(ctx, p, lt, sc) {
      const G = S2G;
      const heat = L.clamp(0.35 + lt / 2.2);
      engine(ctx, 60, 950, 240, 150, lt, { fire: 1 });
      // housing
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 12;
      const hg = ctx.createRadialGradient(G.cx - 80, G.cy - 90, 40, G.cx, G.cy, G.r2 + 40);
      hg.addColorStop(0, L.rgba(L.mixc('#3a3f48', '#7a3417', heat), 1)); hg.addColorStop(1, L.rgba(L.mixc('#1a1f26', '#2a120a', heat), 1));
      ctx.fillStyle = hg; ctx.fill(G.housing);
      ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
      ctx.strokeStyle = L.rgba(L.mixc('#9fb3c8', HOT, heat), 0.9); ctx.lineWidth = 3.5; ctx.stroke(G.housing);
      ctx.restore();
      // glow inside the channel
      L.glowStroke(ctx, (c) => L.tracePath(c, G.P, 120, G.P.len * 0.86), HOT, 10, 30, 0.22 * heat);
      // window + wheel
      ctx.fillStyle = '#0a0e13'; ctx.beginPath(); ctx.arc(G.cx, G.cy, G.Rw, 0, TAU); ctx.fill();
      const ang = -spinAngle(lt, 0.45, 0, 22, 2.0), w = spinRate(lt, 0.45, 0, 22, 2.0);
      impeller(ctx, G.cx, G.cy, G.R, ang, { hot: heat, blur: L.clamp((w - 4) / 16), dir: -1, blades: 11 });
      // exhaust stream
      stream(ctx, G.P, lt, {
        t0: -0.15, speed: 1050, gap: 34, r: 17, jit: 14, seed: 11, wiggle: 3,
        colFn: (u) => L.mixc(HOT, '#ff4a1a', u),
        sizeFn: (u) => (u > 0.86 ? L.lerp(1, 0.3, (u - 0.86) / 0.14) : 1),
        alphaFn: (u) => (u > 0.9 ? 1 - (u - 0.9) / 0.1 : 1) * 0.95,
      });
      // labels
      L.callout(ctx, { text: lab(sc, 0), ax: 430, ay: G.cy + (G.r1 + G.r2) / 2, lx: 405, ly: 880, side: 'right', elbow: 'v', color: HOT }, ap(lt, 0.45, 0.6));
      L.callout(ctx, { text: lab(sc, 1), ax: G.cx - 70, ay: G.cy - 80, lx: G.cx - 90, ly: 430, side: 'right', elbow: 'v' }, ap(lt, 1.7, 0.6));
      L.title(ctx, ttl(sc), ap(lt, 0.08, 0.7));
    },
  };

  // ======================= S3: same shaft -> compressor pushes fresh air =======================
  const S3G = {
    y: 760, tx: 255, kx: 805, HR: 180,
    ex: L.roundPoly([[470, 1075], [255, 1075], [255, 840], [235, 760], [-80, 760]], 50),
    air: L.roundPoly([[1130, 760], [860, 760], [805, 800], [805, 1085], [600, 1085]], 50),
    exPipe: L.roundPoly([[470, 1075], [255, 1075], [255, 935]], 50),
    airPipe: L.roundPoly([[805, 935], [805, 1085], [600, 1085]], 50),
  };
  function housingSide(ctx, cx, cy, R, col) {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 26; ctx.shadowOffsetY = 10;
    const g = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.35, R * 0.1, cx, cy, R);
    g.addColorStop(0, L.rgba(col, 0.3)); g.addColorStop(1, L.rgba(col, 0.1));
    ctx.fillStyle = '#10161d'; ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.fill();
    ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = L.rgba(col, 0.85); ctx.lineWidth = 3.5; ctx.stroke();
    ctx.setLineDash([10, 12]); ctx.strokeStyle = L.rgba(col, 0.35); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy, R * 0.84, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    ctx.restore();
  }
  const S3 = {
    draw(ctx, p, lt, sc) {
      const G = S3G, D = sc.dur;
      const ang = lt * 7.5;
      const airK = ap(lt, 2.2, 0.6);
      engine(ctx, 330, 1010, 280, 150, lt, { fire: 1 });
      pipe(ctx, G.exPipe, 64, { glow: 1, glowCol: HOT });
      pipe(ctx, G.airPipe, 64, { glow: airK, glowCol: COLD });
      pipe(ctx, L.mkPath([[985, G.y], [1130, G.y]]), 110, {});
      pipe(ctx, L.mkPath([[75, G.y], [-60, G.y]]), 90, {});
      housingSide(ctx, G.tx, G.y, G.HR, HOT);
      housingSide(ctx, G.kx, G.y, G.HR, COLD);
      // centre housing
      ctx.save();
      ctx.fillStyle = L.partGrad(ctx, 0, G.y - 52, 0, G.y + 52); L.rr(ctx, 420, G.y - 52, 220, 104, 18); ctx.fill();
      ctx.strokeStyle = 'rgba(159,179,200,0.6)'; ctx.lineWidth = 3; L.rr(ctx, 420, G.y - 52, 220, 104, 18); ctx.stroke();
      ctx.restore();
      shaft(ctx, G.tx + 60, G.kx - 60, G.y, 17, ang);
      const sg = ap(lt, 0.35, 0.4) * (1 - ap(lt, 1.9, 0.6));
      if (sg > 0) L.glowStroke(ctx, (c) => { c.moveTo(G.tx + 70, G.y); c.lineTo(G.kx - 70, G.y); }, C.fluid, 5, 20, sg * (0.7 + 0.3 * Math.sin(lt * 10)));
      wheelProfile(ctx, G.tx + 70, G.y, -1, 125, 135, -ang, { hot: 0.9, twist: 0.6 });
      wheelProfile(ctx, G.kx - 70, G.y, 1, 135, 150, ang, { twist: 0.8 });
      const kg = ap(lt, 1.4, 0.5) * (1 - ap(lt, 3.0, 0.8));
      if (kg > 0) L.glowStroke(ctx, (c) => c.arc(G.kx, G.y, G.HR + 6, 0, TAU), COLD, 5, 24, kg);
      // streams
      stream(ctx, G.ex, lt, { t0: -3, speed: 520, gap: 38, r: 16, jit: 16, seed: 21, wiggle: 3, colFn: (u) => L.mixc(HOT, '#ff9a5a', u), alphaFn: (u) => (u > 0.8 ? 1 - (u - 0.8) / 0.2 * 0.7 : 1) * 0.9 });
      stream(ctx, G.air, lt, { t0: 2.2, speed: 560, gap: 30, r: 14, jit: 18, seed: 31, col: AIR, alpha: 0.95, jitFn: (u) => (u < 0.2 ? 2.2 : 1) });
      // labels
      L.callout(ctx, { text: lab(sc, 0), ax: 530, ay: G.y - 17, lx: 505, ly: 590, side: 'right', elbow: 'v' }, ap(lt, 0.35, 0.6));
      L.callout(ctx, { text: lab(sc, 1), ax: G.kx + 10, ay: G.y - 110, lx: G.kx - 15, ly: 510, side: 'right', elbow: 'v', color: COLD }, ap(lt, 1.4, 0.6));
      L.callout(ctx, { text: lab(sc, 2), ax: 960, ay: G.y - 40, lx: 850, ly: 430, side: 'right', elbow: 'v', color: AIR }, ap(lt, 2.9, 0.6));
      L.title(ctx, ttl(sc), ap(lt, 0.08, 0.7));
    },
  };

  // ======================= S4: intercooler, cold air is denser =======================
  const S4G = { y: 650, x0: 250, x1: 830, top: 540, bot: 760 };
  function coolerX(m) { return m < 580 ? -40 + m : 540 + 0.4 * (m - 580); }
  const S4 = {
    draw(ctx, p, lt, sc) {
      const G = S4G;
      pipe(ctx, L.mkPath([[-60, G.y], [G.x0 - 30, G.y]]), 84, { glow: 1, glowCol: HOT });
      pipe(ctx, L.mkPath([[G.x1 + 30, G.y], [1140, G.y]]), 84, { glow: 1, glowCol: COLD });
      // end tanks
      ctx.save();
      for (const [xa, xb] of [[G.x0 - 46, G.x0], [G.x1, G.x1 + 46]]) {
        ctx.fillStyle = L.partGrad(ctx, 0, G.top, 0, G.bot); L.rr(ctx, xa, G.top - 14, xb - xa, G.bot - G.top + 28, 16); ctx.fill();
        ctx.strokeStyle = 'rgba(159,179,200,0.6)'; ctx.lineWidth = 3; L.rr(ctx, xa, G.top - 14, xb - xa, G.bot - G.top + 28, 16); ctx.stroke();
      }
      // core with fins
      ctx.fillStyle = '#0f1823'; ctx.fillRect(G.x0, G.top, G.x1 - G.x0, G.bot - G.top);
      ctx.beginPath(); ctx.rect(G.x0, G.top, G.x1 - G.x0, G.bot - G.top); ctx.clip();
      for (let x = G.x0 + 8; x < G.x1; x += 18) {
        const k = L.inv(G.x0, G.x1, x);
        ctx.strokeStyle = L.rgba(L.mixc('#4a5a6c', COLD, 0.35 + 0.5 * k), 0.75); ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(x, G.top); ctx.lineTo(x, G.bot); ctx.stroke();
      }
      const sx = L.lerp(G.x0 - 200, G.x1 + 200, pmod(lt * 0.45, 1));
      const shg = ctx.createLinearGradient(sx - 90, 0, sx + 90, 0);
      shg.addColorStop(0, 'rgba(170,215,255,0)'); shg.addColorStop(0.5, 'rgba(170,215,255,0.16)'); shg.addColorStop(1, 'rgba(170,215,255,0)');
      ctx.fillStyle = shg; ctx.fillRect(G.x0, G.top, G.x1 - G.x0, G.bot - G.top);
      ctx.restore();
      ctx.strokeStyle = L.rgba(COLD, 0.7); ctx.lineWidth = 3; ctx.strokeRect(G.x0, G.top, G.x1 - G.x0, G.bot - G.top);
      // air: constant mass flow -> slower and denser once cooled
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const head = (lt + 8) * 420, gap = 52;
      for (let i = Math.max(0, Math.floor((head - 2050) / gap)); i <= Math.floor(head / gap); i++) {
        const m = head - i * gap;
        if (m < 0) continue;
        const x = coolerX(m);
        if (x > 1130) continue;
        const h = L.hash(i, 41) - 0.5, h2 = L.hash(i, 42);
        const inC = L.smooth(G.x0 - 60, G.x0 + 40, x) * (1 - L.smooth(G.x1 - 40, G.x1 + 60, x));
        const amp = L.lerp(28, 92, inC);
        const k = L.smooth(G.x0 + 40, G.x1 - 40, x);
        const jig = (1 - k) * 5 * Math.sin(lt * 23 + i * 2.1);
        const y = G.y + h * 2 * amp + jig;
        dot(ctx, x, y, L.lerp(17, 12, k) * (0.75 + 0.5 * h2), L.mixc(HOT, COLD, k), 0.95);
      }
      ctx.restore();
      // density boxes
      const bk = ap(lt, 1.8, 0.6);
      if (bk > 0) {
        const boxes = [
          { x: 80, w: 360, col: HOT, n: 8, sp: 1.25, r: 16, text: lab(sc, 1), seed: 51 },
          { x: 500, w: 360, col: COLD, n: 24, sp: 0.42, r: 12, text: lab(sc, 2), seed: 61 },
        ];
        const by = 930, bh = 240;
        boxes.forEach((b, bi) => {
          const k = E.outBack(L.clamp(bk * 1.2 - bi * 0.2));
          if (k <= 0) return;
          ctx.save();
          ctx.globalAlpha = L.clamp(k * 1.5);
          ctx.translate(0, (1 - k) * 40);
          ctx.fillStyle = 'rgba(10,14,20,0.78)'; L.rr(ctx, b.x, by, b.w, bh, 26); ctx.fill();
          ctx.strokeStyle = L.rgba(b.col, 0.85); ctx.lineWidth = 3; L.rr(ctx, b.x, by, b.w, bh, 26); ctx.stroke();
          ctx.font = `800 40px ${L.FONT}`; ctx.fillStyle = b.col; ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
          ctx.fillText(b.text, b.x + 6, by - 18);
          ctx.save(); L.rr(ctx, b.x, by, b.w, bh, 26); ctx.clip();
          ctx.globalCompositeOperation = 'lighter';
          for (let i = 0; i < b.n; i++) {
            const vx = (0.35 + 0.65 * L.hash(i, b.seed)) * b.sp, vy = (0.35 + 0.65 * L.hash(i, b.seed + 1)) * b.sp;
            const X = (t) => b.x + 24 + tri(vx * t + L.hash(i, b.seed + 2) * 2) * (b.w - 48);
            const Y = (t) => by + 24 + tri(vy * t * 1.3 + L.hash(i, b.seed + 3) * 2) * (bh - 48);
            if (bi === 0) for (let g = 3; g >= 1; g--) dot(ctx, X(lt - g * 0.035), Y(lt - g * 0.035), b.r * 0.9, b.col, 0.18 * (4 - g) / 3);
            dot(ctx, X(lt), Y(lt), b.r * 1.6, b.col, 1);
          }
          ctx.restore();
          ctx.restore();
        });
      }
      L.callout(ctx, { text: lab(sc, 0), ax: 560, ay: G.top - 14, lx: 540, ly: 450, side: 'right', elbow: 'v', color: COLD }, ap(lt, 0.3, 0.6));
      L.title(ctx, ttl(sc), ap(lt, 0.08, 0.7));
    },
  };

  // ======================= S5: more air -> more fuel burns -> power =======================
  const S5G = { cx: 380, cyC: 1065, Rc: 80, Lr: 260, head: 560, xl: 240, xr: 520 };
  function crankTheta(lt) {
    if (lt < 0) return 0;
    if (lt < 1.3) return PI * E.inOutSine(lt / 1.3);
    if (lt < 2.2) return PI + PI * E.inOutSine((lt - 1.3) / 0.9);
    if (lt < 2.9) return TAU + PI * E.outQuad((lt - 2.2) / 0.7);
    return 3 * PI + (lt - 2.9) * 4.2;
  }
  const S5 = {
    draw(ctx, p, lt, sc) {
      const G = S5G;
      const th = crankTheta(lt);
      const pinY = G.cyC - (G.Rc * Math.cos(th) + Math.sqrt(G.Lr * G.Lr - Math.pow(G.Rc * Math.sin(th), 2)));
      const crown = pinY - 62;
      const cpx = G.cx + G.Rc * Math.sin(th), cpy = G.cyC - G.Rc * Math.cos(th);
      const tm = pmod(th, 4 * PI);
      const inOpen = tm < PI ? Math.sin(tm) : 0;
      const exOpen = tm > 3 * PI ? Math.sin(tm - 3 * PI) : 0;
      // ports
      pipe(ctx, L.mkPath([[-40, 515], [G.xl, 515]]), 62, { glow: inOpen, glowCol: COLD });
      pipe(ctx, L.mkPath([[G.xr, 515], [640, 515]]), 62, { glow: exOpen, glowCol: HOT });
      // crank + rod
      ctx.save();
      ctx.fillStyle = L.partGrad(ctx, 0, G.cyC - 90, 0, G.cyC + 90);
      ctx.beginPath(); ctx.arc(G.cx, G.cyC, 100, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(159,179,200,0.5)'; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = '#3a4652'; ctx.beginPath(); ctx.arc(G.cx, G.cyC, 100, th + PI / 2 + 0.7, th + PI * 1.5 - 0.7); ctx.lineTo(G.cx, G.cyC); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = L.steelGrad(ctx, cpx - 20, 0, cpx + 20, 0); ctx.lineWidth = 30; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(cpx, cpy); ctx.lineTo(G.cx, pinY); ctx.stroke();
      ctx.fillStyle = '#dfe8f1'; ctx.beginPath(); ctx.arc(cpx, cpy, 14, 0, TAU); ctx.fill();
      ctx.fillStyle = '#9fb3c8'; ctx.beginPath(); ctx.arc(G.cx, G.cyC, 18, 0, TAU); ctx.fill();
      ctx.restore();
      // chamber contents (clipped)
      ctx.save();
      ctx.beginPath(); ctx.rect(G.xl, G.head, G.xr - G.xl, crown - G.head); ctx.clip();
      ctx.fillStyle = '#0a0e13'; ctx.fillRect(G.xl, G.head, G.xr - G.xl, 400);
      const fire = lt < 2.2 ? 0 : L.clamp((lt - 2.2) / 0.12) * (lt < 2.45 ? 1 : Math.exp(-(lt - 2.45) * 1.25));
      const N = 46, shown = Math.floor(N * L.clamp(lt / 1.2));
      const gone = L.clamp((tm - 3 * PI) / PI * 1.5) * (lt > 2.9 ? 1 : 0);
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < shown; i++) {
        const u = L.hash(i, 71), v = L.hash(i, 72);
        const x = G.xl + 14 + u * (G.xr - G.xl - 28) + Math.sin(lt * 6 + i) * 3;
        const y = G.head + 12 + v * Math.max(4, crown - G.head - 24);
        const col = fire > 0 ? L.mixc(AIR, L.heatRGB(0.85), L.clamp(fire * 2)) : L.hex(AIR);
        dot(ctx, x, y, 15, col, 0.85 * (1 - gone) * (1 - 0.6 * fire));
      }
      if (fire > 0) {
        const fr = 60 + 320 * E.outCubic(L.clamp((lt - 2.2) / 0.3));
        const fg = ctx.createRadialGradient(415, G.head + 6, 0, 415, G.head + 6, fr);
        const fl = 0.85 + 0.15 * L.noise1(lt * 30, 4);
        fg.addColorStop(0, `rgba(255,240,190,${fire * fl})`); fg.addColorStop(0.35, L.rgba(L.heatRGB(0.8), 0.85 * fire * fl));
        fg.addColorStop(0.75, L.rgba(L.heatRGB(0.55), 0.5 * fire)); fg.addColorStop(1, 'rgba(160,30,10,0)');
        ctx.fillStyle = fg; ctx.fillRect(G.xl, G.head, G.xr - G.xl, 400);
      }
      // fuel spray
      if (lt > 1.55 && lt < 2.45) {
        for (let i = 0; i < 34; i++) {
          const dl = L.hash(i, 81) * 0.35, age = lt - 1.55 - dl;
          if (age <= 0) continue;
          const a = PI / 2 + (L.hash(i, 82) - 0.5) * 0.9, dist = age * 520;
          const x = 345 + Math.cos(a) * dist, y = G.head + 4 + Math.sin(a) * dist;
          dot(ctx, x, y, 9, FUEL, L.clamp(1 - age / 0.6) * (lt < 2.2 ? 1 : 1 - (lt - 2.2) / 0.25));
        }
      }
      ctx.restore();
      // intake air stream / exhaust out
      if (inOpen > 0.02) stream(ctx, L.mkPath([[-40, 515], [270, 515], [285, 590]]), lt, { t0: -0.4, speed: 620, gap: 30, r: 14, jit: 16, seed: 91, col: AIR, alpha: inOpen });
      if (exOpen > 0.02) stream(ctx, L.mkPath([[475, 590], [490, 515], [700, 515]]), lt, { t0: 3.0, speed: 600, gap: 34, r: 15, jit: 14, seed: 92, colFn: (u) => L.mixc(HOT, '#8a7a70', u), alpha: exOpen });
      // piston
      ctx.save();
      ctx.fillStyle = L.steelGrad(ctx, G.xl, 0, G.xr, 0); L.rr(ctx, G.xl + 2, crown, G.xr - G.xl - 4, 76, 8); ctx.fill();
      ctx.strokeStyle = '#2b3644'; ctx.lineWidth = 3;
      for (const yy of [crown + 16, crown + 28]) { ctx.beginPath(); ctx.moveTo(G.xl + 4, yy); ctx.lineTo(G.xr - 4, yy); ctx.stroke(); }
      if (fire > 0) { ctx.fillStyle = L.rgba(L.heatRGB(0.7), 0.5 * fire); ctx.fillRect(G.xl + 2, crown, G.xr - G.xl - 4, 6); }
      ctx.restore();
      // walls + head
      ctx.save();
      ctx.fillStyle = L.partGrad(ctx, 0, G.head, 0, 910);
      ctx.fillRect(G.xl - 24, G.head, 24, 350); ctx.fillRect(G.xr, G.head, 24, 350);
      ctx.fillStyle = L.partGrad(ctx, 0, 470, 0, G.head);
      L.rr(ctx, G.xl - 24, 470, G.xr - G.xl + 48, G.head - 470, 14); ctx.fill();
      ctx.strokeStyle = 'rgba(159,179,200,0.55)'; ctx.lineWidth = 3;
      L.rr(ctx, G.xl - 24, 470, G.xr - G.xl + 48, G.head - 470, 14); ctx.stroke();
      ctx.strokeRect(G.xl - 24, G.head, 24, 350); ctx.strokeRect(G.xr, G.head, 24, 350);
      // valves
      for (const [vx, op, col] of [[285, inOpen, COLD], [475, exOpen, HOT]]) {
        const vy = G.head + 4 + op * 30;
        ctx.strokeStyle = '#9fb3c8'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(vx, 440); ctx.lineTo(vx, vy); ctx.stroke();
        ctx.fillStyle = L.rgba(L.mixc('#9fb3c8', col, op), 1); L.rr(ctx, vx - 28, vy - 6, 56, 12, 5); ctx.fill();
      }
      // injector + spark plug
      ctx.fillStyle = L.partGrad(ctx, 335, 0, 355, 0, '#5f6f80', '#2b3644'); L.rr(ctx, 334, 405, 22, 160, 6); ctx.fill();
      ctx.fillStyle = FUEL; ctx.fillRect(338, 412, 14, 10);
      ctx.fillStyle = '#e8eef5'; L.rr(ctx, 404, 420, 22, 70, 6); ctx.fill();
      ctx.fillStyle = '#7d8b99'; L.rr(ctx, 407, 488, 16, 76, 4); ctx.fill();
      ctx.restore();
      if (lt > 2.12 && lt < 2.4) {
        const sk = 1 - Math.abs(lt - 2.2) / 0.2;
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        dot(ctx, 415, G.head + 6, 90 * sk, '#cfe6ff', sk);
        ctx.restore();
      }
      // power meter
      const mx = 720, mw = 70, mt = 560, mb = 960;
      const lvl = 0.26 + 0.62 * (lt < 2.3 ? 0 : L.clamp(L.spring((lt - 2.3) * 0.75, 1.1, 4.5), 0, 1.08));
      ctx.save();
      ctx.fillStyle = 'rgba(10,14,20,0.8)'; L.rr(ctx, mx, mt, mw, mb - mt, 18); ctx.fill();
      ctx.strokeStyle = 'rgba(159,179,200,0.45)'; ctx.lineWidth = 3; L.rr(ctx, mx, mt, mw, mb - mt, 18); ctx.stroke();
      const fy = L.lerp(mb - 8, mt + 8, L.clamp(lvl));
      const mg = ctx.createLinearGradient(0, mb, 0, mt);
      mg.addColorStop(0, COLD); mg.addColorStop(0.55, C.fluid); mg.addColorStop(1, '#ff5a1f');
      ctx.fillStyle = mg; ctx.shadowColor = L.rgba(C.fluid, 0.8); ctx.shadowBlur = 20 * L.clamp((lt - 2.3) * 2);
      L.rr(ctx, mx + 8, fy, mw - 16, mb - 8 - fy, 10); ctx.fill();
      ctx.shadowBlur = 0;
      for (let i = 1; i < 8; i++) { const yy = L.lerp(mb, mt, i / 8); ctx.strokeStyle = 'rgba(13,17,23,0.55)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(mx + 8, yy); ctx.lineTo(mx + mw - 8, yy); ctx.stroke(); }
      ctx.restore();
      // labels
      L.callout(ctx, { text: lab(sc, 0), ax: 150, ay: 540, lx: 205, ly: 610, side: 'right', elbow: 'v', color: AIR }, ap(lt, 0.25, 0.6));
      L.callout(ctx, { text: lab(sc, 1), ax: 345, ay: 412, lx: 325, ly: 410, side: 'right', elbow: null, color: FUEL }, ap(lt, 1.45, 0.6));
      L.callout(ctx, { text: lab(sc, 2), ax: mx + mw / 2, ay: mt, lx: 850, ly: 480, side: 'right', elbow: 'v' }, ap(lt, 2.7, 0.6));
      L.title(ctx, ttl(sc), ap(lt, 0.08, 0.7));
    },
  };

  // ======================= S6: shaft speed + CTA + loop =======================
  function fmtNum(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  const S6 = {
    draw(ctx, p, lt, sc) {
      const D = sc.dur, cx = 480, cy = 770, R = 225;
      const ctaStart = Math.max(3.9, D - 3.1);
      const cta = L.clamp((lt - ctaStart) / 0.4);
      const loopK = L.clamp((lt - (D - 0.45)) / 0.45);
      const rpm = lt < 2.4 ? L.lerp(40000, 100000, E.inOutCubic(L.clamp(lt / 2.4)))
        : 100000 + 12000 * E.outCubic(L.clamp((lt - 2.4) / 1.2)) + 900 * (L.noise1(lt * 6, 9) - 0.5) * L.clamp(lt - 3);
      const lk = 1 - cta;
      ctx.save();
      ctx.globalAlpha = 0.35 + 0.65 * lk;
      ring(ctx, cx, cy, R + 60, rpm / 130000);
      impeller(ctx, cx, cy, R, lt * 40, { blur: 1, blades: 11, dir: 1 });
      const fk = L.clamp((lt - 2.4) / 0.6);
      if (fk > 0 && fk < 1) { ctx.strokeStyle = L.rgba(C.fluid, 0.8 * (1 - fk)); ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(cx, cy, R + 60 + 140 * E.outCubic(fk), 0, TAU); ctx.stroke(); }
      ctx.restore();
      if (lk > 0) {
        ctx.save();
        ctx.globalAlpha = lk * ap(lt, 0.2, 0.4);
        const txt = fmtNum(Math.round(rpm / 1000) * 1000), unit = lab(sc, 0) || 'U/min';
        ctx.font = `900 124px ${L.FONT_D}`; const tw = ctx.measureText(txt).width;
        ctx.font = `800 50px ${L.FONT}`; const uw = ctx.measureText(unit).width;
        const x0 = cx - (tw + 24 + uw) / 2, by = 1150;
        ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
        ctx.font = `900 124px ${L.FONT_D}`;
        ctx.fillStyle = rpm >= 100000 ? C.fluid : C.white;
        ctx.shadowColor = rpm >= 100000 ? L.rgba(C.fluid, 0.6) : 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 26;
        ctx.fillText(txt, x0, by);
        ctx.font = `800 50px ${L.FONT}`; ctx.fillStyle = C.dim; ctx.shadowBlur = 0;
        ctx.fillText(unit, x0 + tw + 24, by);
        ctx.restore();
        ctx.save(); ctx.globalAlpha = lk;
        L.title(ctx, ttl(sc), ap(lt, 0.08, 0.7));
        ctx.restore();
      }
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
        impeller(ctx, -cw / 2 + 120, -30, 78, lt * 6, { blades: 11 });
        const fit = L.fitText(ctx, lab(sc, 1, true) || UI().cta || 'Folge für mehr *Technik*', 900, L.FONT_D, 64, 40, 420, 2);
        ctx.font = fit.font; ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
        const lh = fit.size * 1.1, ty0 = -30 - (fit.lines.length * lh) / 2 + fit.size * 0.8;
        fit.lines.forEach((ln, i) => L.drawLine(ctx, ln, -cw / 2 + 230, ty0 + i * lh, C.white, C.fluid, fit.lines.sp));
        const bp = 1 + 0.04 * Math.sin(lt * 7);
        ctx.save(); ctx.translate(0, 100); ctx.scale(bp, bp);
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
        window.SCENES.S1.draw(ctx, t1 / D1, t1, Object.assign({}, sc, { id: 'S1', dur: D1, onscreen: '' }));
        ctx.restore();
      }
    },
  };

  window.SCENE_TRANS = {
    'S1>S2': { type: 'zoom', ca: [540, 850], cb: [600, 730] },
    'S2>S3': { type: 'zoomout', ca: [600, 760], cb: [540, 780] },
    'S3>S4': { type: 'zoom', ca: [805, 1000], cb: [200, 650] },
    'S4>S5': { type: 'zoom', ca: [980, 650], cb: [200, 515] },
    'S5>S6': { type: 'wipe' },
  };
  window.SCENES = { S1, S2, S3, S4, S5, S6 };
})();
