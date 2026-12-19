/* lib.js - deterministic math, easing, drawing helpers (no randomness without seed) */
(function () {
  const L = {};
  const PI = Math.PI, TAU = PI * 2;
  L.PI = PI; L.TAU = TAU;

  L.COL = {
    bg0: '#0d1117', bg1: '#161b22',
    fluid: '#ffb020', fluidHot: '#ffd36a',
    part: '#9fb3c8', blue: '#5aa9ff',
    partFill0: '#2a3a4d', partFill1: '#1a2430',
    dark: '#0b0f14', line: '#2b3644',
    white: '#f2f6fb', text: '#e8eef5', dim: '#7d8b99',
    heat0: '#ff3b1f', heat1: '#ff7a1a',
  };
  L.FONT = 'Inter';
  L.FONT_D = '"Inter Display", Inter';
  L.SW = 4;      // main stroke width (screen px)
  L.SW2 = 2.5;   // detail stroke width

  L.clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  L.lerp = (a, b, t) => a + (b - a) * t;
  L.inv = (a, b, x) => L.clamp((x - a) / (b - a));
  L.smooth = (a, b, x) => { const t = L.inv(a, b, x); return t * t * (3 - 2 * t); };

  const E = {
    linear: t => t,
    inQuad: t => t * t,
    outQuad: t => 1 - (1 - t) * (1 - t),
    inOutQuad: t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2,
    inCubic: t => t * t * t,
    outCubic: t => 1 - Math.pow(1 - t, 3),
    inOutCubic: t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
    outQuart: t => 1 - Math.pow(1 - t, 4),
    inOutQuart: t => t < .5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2,
    outExpo: t => t >= 1 ? 1 : 1 - Math.pow(2, -10 * t),
    inOutSine: t => -(Math.cos(PI * t) - 1) / 2,
    outBack: t => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
    outBackS: t => { const c1 = 3.0, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
    inBack: t => { const c1 = 1.70158, c3 = c1 + 1; return c3 * t * t * t - c1 * t * t; },
    // anticipation: dips back to -a before going to 1 with slight overshoot
    anticip: t => {
      if (t <= 0) return 0; if (t >= 1) return 1;
      const a = 0.12;
      if (t < 0.25) { const u = t / 0.25; return -a * Math.sin(u * PI / 2) * (1 - u * 0.0); }
      const u = (t - 0.25) / 0.75; const c1 = 1.4, c3 = c1 + 1;
      const ob = 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2);
      return L.lerp(-a, 1, ob);
    },
  };
  L.E = E;
  // sub-progress of p inside [a,b], eased
  L.seg = (p, a, b, ease) => { const t = L.inv(a, b, p); return ease ? ease(t) : t; };
  // damped spring step response 0 -> 1 with overshoot
  L.spring = (t, freq = 2.2, damp = 6) => t <= 0 ? 0 : 1 - Math.exp(-damp * t) * Math.cos(TAU * freq * t);
  // damped oscillation starting at 1
  L.wobble = (t, freq = 2, damp = 5) => t <= 0 ? 1 : Math.exp(-damp * t) * Math.cos(TAU * freq * t);

  // seeded PRNG + hash
  L.mulberry = function (seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  };
  L.hash = function (i, s = 0) {
    let h = (i * 374761393 + s * 668265263) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h = h ^ (h >>> 16);
    return (h >>> 0) / 4294967296;
  };
  // precomputed random tables per seed
  const tables = {};
  L.rtab = function (seed, n = 512) {
    const k = seed + ':' + n;
    if (!tables[k]) { const r = L.mulberry(seed); tables[k] = Array.from({ length: n }, () => r()); }
    return tables[k];
  };
  // smooth 1D value noise
  L.noise1 = function (x, seed = 1) {
    const i = Math.floor(x), f = x - i;
    const a = L.hash(i, seed), b = L.hash(i + 1, seed);
    const u = f * f * (3 - 2 * f);
    return a + (b - a) * u;
  };

  // colors
  L.hex = function (h) {
    h = h.replace('#', '');
    return [parseInt(h.substr(0, 2), 16), parseInt(h.substr(2, 2), 16), parseInt(h.substr(4, 2), 16)];
  };
  L.rgba = function (h, a = 1) { const c = Array.isArray(h) ? h : L.hex(h); return `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`; };
  L.mixc = function (h1, h2, t) {
    const a = Array.isArray(h1) ? h1 : L.hex(h1), b = Array.isArray(h2) ? h2 : L.hex(h2);
    return [L.lerp(a[0], b[0], t), L.lerp(a[1], b[1], t), L.lerp(a[2], b[2], t)];
  };
  // incandescence ramp 0..1 (steel -> dark red -> red -> orange -> yellow)
  const HEAT = ['#55606b', '#5a1a10', '#a3200e', '#e8410f', '#ff7a1a', '#ffb020', '#ffe7a3'];
  L.heatRGB = function (h) {
    h = L.clamp(h) * (HEAT.length - 1);
    const i = Math.min(HEAT.length - 2, Math.floor(h));
    return L.mixc(HEAT[i], HEAT[i + 1], h - i);
  };

  // geometry
  L.rot = (x, y, a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];

  L.rr = function (ctx, x, y, w, h, r) {
    r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  };

  // polyline with rounded corners -> dense point list
  L.roundPoly = function (pts, r = 24, segs = 10) {
    if (pts.length < 3) return pts.map(p => [p[0], p[1]]);
    const out = [[pts[0][0], pts[0][1]]];
    for (let i = 1; i < pts.length - 1; i++) {
      const p0 = pts[i - 1], p1 = pts[i], p2 = pts[i + 1];
      const d1 = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), d2 = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
      const rr = Math.min(r, d1 / 2, d2 / 2);
      const a = [p1[0] + (p0[0] - p1[0]) * rr / d1, p1[1] + (p0[1] - p1[1]) * rr / d1];
      const b = [p1[0] + (p2[0] - p1[0]) * rr / d2, p1[1] + (p2[1] - p1[1]) * rr / d2];
      out.push(a);
      for (let s = 1; s < segs; s++) {
        const t = s / segs, u = 1 - t;
        out.push([u * u * a[0] + 2 * u * t * p1[0] + t * t * b[0], u * u * a[1] + 2 * u * t * p1[1] + t * t * b[1]]);
      }
      out.push(b);
    }
    out.push([pts[pts.length - 1][0], pts[pts.length - 1][1]]);
    return L.mkPath(out);
  };
  L.mkPath = function (pts) {
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    pts.cum = cum; pts.len = cum[cum.length - 1];
    return pts;
  };
  L.pathAt = function (P, d) {
    d = L.clamp(d, 0, P.len);
    let lo = 0, hi = P.cum.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (P.cum[m] < d) lo = m; else hi = m; }
    const seg = P.cum[hi] - P.cum[lo] || 1, t = (d - P.cum[lo]) / seg;
    const x = L.lerp(P[lo][0], P[hi][0], t), y = L.lerp(P[lo][1], P[hi][1], t);
    return { x, y, a: Math.atan2(P[hi][1] - P[lo][1], P[hi][0] - P[lo][0]) };
  };
  // trace sub-path [d0,d1] into ctx (no stroke)
  L.tracePath = function (ctx, P, d0, d1) {
    d0 = L.clamp(d0, 0, P.len); d1 = L.clamp(d1, 0, P.len);
    if (d1 <= d0) return false;
    const a = L.pathAt(P, d0);
    ctx.moveTo(a.x, a.y);
    for (let i = 0; i < P.length; i++) if (P.cum[i] > d0 && P.cum[i] < d1) ctx.lineTo(P[i][0], P[i][1]);
    const b = L.pathAt(P, d1);
    ctx.lineTo(b.x, b.y);
    return true;
  };

  // soft glow stroke: callback traces path
  L.glowStroke = function (ctx, trace, color, width, glow = 18, alpha = 1) {
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.globalAlpha = alpha;
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = L.rgba(color, 0.18);
    ctx.lineWidth = width * 3.2;
    ctx.beginPath(); trace(ctx); ctx.stroke();
    ctx.shadowColor = L.rgba(color, 0.9);
    ctx.shadowBlur = glow;
    ctx.strokeStyle = L.rgba(color, 1);
    ctx.lineWidth = width;
    ctx.beginPath(); trace(ctx); ctx.stroke();
    ctx.restore();
  };
  L.glowDot = function (ctx, x, y, r, color, a = 1) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const c = L.hex(color);
    g.addColorStop(0, `rgba(255,255,255,${a})`);
    g.addColorStop(0.18, L.rgba(c, a));
    g.addColorStop(0.5, L.rgba(c, a * 0.35));
    g.addColorStop(1, L.rgba(c, 0));
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    ctx.restore();
  };

  // filled arrow from (x0,y0) to (x1,y1)
  L.arrow = function (ctx, x0, y0, x1, y1, w, head) {
    const a = Math.atan2(y1 - y0, x1 - x0), len = Math.hypot(x1 - x0, y1 - y0);
    head = Math.min(head, len);
    ctx.save();
    ctx.translate(x0, y0); ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(0, -w / 2);
    ctx.lineTo(len - head, -w / 2);
    ctx.lineTo(len - head, -w / 2 - head * 0.45);
    ctx.lineTo(len, 0);
    ctx.lineTo(len - head, w / 2 + head * 0.45);
    ctx.lineTo(len - head, w / 2);
    ctx.lineTo(0, w / 2);
    ctx.closePath();
    ctx.restore();
  };

  // metallic part fill
  L.partGrad = function (ctx, x0, y0, x1, y1, c0 = L.COL.partFill0, c1 = L.COL.partFill1) {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, c0); g.addColorStop(1, c1);
    return g;
  };
  L.steelGrad = function (ctx, x0, y0, x1, y1) {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, '#c9d6e3'); g.addColorStop(0.45, '#8a99a8'); g.addColorStop(0.55, '#7a8998'); g.addColorStop(1, '#4f5c69');
    return g;
  };

  // ---------- text ----------
  // parse "*word*" markers -> words [{t, hl}]
  L.parseWords = function (text) {
    const words = [];
    let hl = false;
    const tokens = String(text || '').split(/(\*)/);
    let buf = [];
    for (const tok of tokens) {
      if (tok === '*') { hl = !hl; continue; }
      const parts = tok.split(/(\s+)/);
      for (const p of parts) {
        if (p === '') continue;
        if (/^\s+$/.test(p)) { words.push({ sp: true }); continue; }
        words.push({ t: p, hl });
      }
    }
    // merge adjacent non-space tokens (e.g. "*Brems*scheibe")
    const out = [];
    let cur = null;
    for (const w of words) {
      if (w.sp) { cur = null; continue; }
      if (cur) cur.parts.push(w); else { cur = { parts: [w] }; out.push(cur); }
    }
    return out;
  };
  L.measureWord = (ctx, w) => w.parts.reduce((s, p) => s + ctx.measureText(p.t).width, 0);
  L.layoutLines = function (ctx, words, maxW) {
    const sp = ctx.measureText(' ').width;
    const lines = []; let line = [], lw = 0;
    for (const w of words) {
      const ww = L.measureWord(ctx, w);
      w.w = ww;
      if (line.length && lw + sp + ww > maxW) { lines.push({ words: line, w: lw }); line = []; lw = 0; }
      lw += (line.length ? sp : 0) + ww; line.push(w);
    }
    if (line.length) lines.push({ words: line, w: lw });
    lines.sp = sp;
    return lines;
  };
  // draws a laid-out line starting at x (left), baseline y
  L.drawLine = function (ctx, line, x, y, col, hlCol, sp) {
    let cx = x;
    for (let i = 0; i < line.words.length; i++) {
      const w = line.words[i];
      for (const p of w.parts) {
        ctx.fillStyle = p.hl ? hlCol : col;
        ctx.fillText(p.t, cx, y);
        cx += ctx.measureText(p.t).width;
      }
      cx += sp;
    }
  };
  // fit font size so text wraps into <= maxLines and no word exceeds maxW
  L.fitText = function (ctx, text, weight, family, size0, minSize, maxW, maxLines) {
    const words = L.parseWords(text);
    let size = size0, lines;
    while (true) {
      ctx.font = `${weight} ${size}px ${family}`;
      lines = L.layoutLines(ctx, words, maxW);
      const widest = Math.max(0, ...words.map(w => w.w));
      if ((lines.length <= maxLines && widest <= maxW) || size <= minSize) break;
      size -= 2;
    }
    return { size, lines, font: ctx.font };
  };

  // Label callout: anchor dot + leader (with optional elbow) + pill. k = 0..1 appear.
  // opt: {text, ax, ay, lx, ly, side:'left'|'right' (which pill side attaches), elbow:'v'|'h'|null, color}
  L.callout = function (ctx, o, k) {
    if (!o.text || k <= 0) return;
    const kk = L.clamp(k);
    const col = o.color || L.COL.fluid;
    ctx.save();
    ctx.font = `700 ${o.size || 40}px ${L.FONT}`;
    const tw = ctx.measureText(o.text).width;
    const padX = 22, h = (o.size || 40) * 1.45;
    const w = tw + padX * 2;
    // pill box: lx,ly = attach point; side says whether pill extends to the right ('left' attach) or left
    let bx = o.side === 'right' ? o.lx - w : o.lx;
    // keep pill in safe text zone x in [60, 850]
    bx = L.clamp(bx, 60, 850 - w);
    const by = o.ly - h / 2;
    const attachX = o.side === 'right' ? bx + w : bx;
    const pts = [[o.ax, o.ay]];
    if (o.elbow === 'v') pts.push([o.ax, o.ly]);
    else if (o.elbow === 'h') pts.push([attachX + (o.side === 'right' ? 30 : -30), o.ay]), pts.push([attachX + (o.side === 'right' ? 30 : -30), o.ly]);
    pts.push([attachX, o.ly]);
    const P = L.mkPath(pts.map(p => [p[0], p[1]]));
    const lineK = L.E.outCubic(L.inv(0, 0.55, kk));
    const boxK = L.inv(0.35, 1, kk);
    // dot
    const dotK = L.E.outBackS(L.inv(0, 0.3, kk));
    ctx.fillStyle = col;
    ctx.shadowColor = L.rgba(col, 0.9); ctx.shadowBlur = 12;
    ctx.beginPath(); ctx.arc(o.ax, o.ay, 7 * dotK, 0, TAU); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = L.rgba(col, 0.95); ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); L.tracePath(ctx, P, 0, P.len * lineK); ctx.stroke();
    // ring around dot
    ctx.strokeStyle = L.rgba(col, 0.5 * (1 - L.inv(0.3, 1, kk)) + 0.25);
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(o.ax, o.ay, 7 + 10 * L.E.outCubic(L.inv(0, 0.6, kk)), 0, TAU); ctx.stroke();
    if (boxK > 0) {
      const e = L.E.outBack(boxK);
      ctx.globalAlpha = L.clamp(boxK * 1.6);
      const ox = o.side === 'right' ? (1 - e) * 24 : -(1 - e) * 24;
      ctx.translate(ox, 0);
      ctx.fillStyle = 'rgba(10,14,20,0.86)';
      L.rr(ctx, bx, by, w, h, h / 2); ctx.fill();
      ctx.strokeStyle = L.rgba(col, 0.9); ctx.lineWidth = 2.5;
      L.rr(ctx, bx, by, w, h, h / 2); ctx.stroke();
      // text reveal clip
      ctx.save();
      L.rr(ctx, bx, by, w * L.E.outCubic(L.clamp(boxK * 1.3)), h, h / 2); ctx.clip();
      ctx.fillStyle = L.COL.white; ctx.textBaseline = 'middle';
      ctx.fillText(o.text, bx + padX, o.ly + 1);
      ctx.restore();
    }
    ctx.restore();
  };

  // big title (top-left, safe zone). k: 0..1 appear, out: 0..1 disappear
  L.title = function (ctx, text, k, opt = {}) {
    if (!text || k <= 0) return;
    const x = opt.x || 80, y = opt.y || 268, maxW = opt.maxW || 760;
    const wt = opt.weight || 900;
    let fit = null;
    if (opt.lines1First !== false) {
      fit = L.fitText(ctx, text, wt, L.FONT_D, opt.size || 84, opt.min1 || 62, maxW, 1);
      const widest = Math.max(0, ...fit.lines.map(l => l.w));
      if (fit.lines.length > 1 || widest > maxW) fit = null;
    }
    if (!fit) fit = L.fitText(ctx, text, wt, L.FONT_D, opt.lines1First === false ? (opt.size || 84) : Math.min(opt.size || 84, 66), 46, maxW, opt.maxLines || 2);
    const lh = fit.size * 1.06;
    ctx.save();
    ctx.font = fit.font;
    ctx.textBaseline = 'alphabetic';
    // kicker bar
    const kb = L.E.outCubic(L.inv(0, 0.5, k));
    ctx.fillStyle = L.COL.fluid;
    ctx.shadowColor = L.rgba(L.COL.fluid, 0.7); ctx.shadowBlur = 14;
    L.rr(ctx, x, y - 24, 90 * kb, 9, 4.5); ctx.fill();
    ctx.shadowBlur = 0;
    let wi = 0;
    const nWords = fit.lines.reduce((s, l) => s + l.words.length, 0);
    fit.lines.forEach((line, li) => {
      let cx = x;
      const by = y + lh * (li + 1) - fit.size * 0.18;
      for (const w of line.words) {
        const d = nWords > 1 ? wi / (nWords - 1) : 0;
        const wk = L.inv(0.1 + d * 0.4, 0.55 + d * 0.4, k);
        const e = L.E.outBack(wk);
        ctx.save();
        ctx.globalAlpha = L.clamp(wk * 2) * (opt.alpha == null ? 1 : opt.alpha);
        ctx.beginPath(); ctx.rect(cx - 10, by - fit.size * 1.05, w.w + 30, fit.size * 1.35); ctx.clip();
        let px = cx;
        const oy = (1 - e) * fit.size * 0.9;
        for (const p of w.parts) {
          ctx.fillStyle = p.hl ? L.COL.fluid : L.COL.white;
          if (p.hl) { ctx.shadowColor = L.rgba(L.COL.fluid, 0.55); ctx.shadowBlur = 24; }
          else { ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 18; }
          ctx.fillText(p.t, px, by + oy);
          px += ctx.measureText(p.t).width;
        }
        ctx.restore();
        cx += w.w + fit.lines.sp;
        wi++;
      }
    });
    ctx.restore();
    return { bottom: y + lh * fit.lines.length };
  };

  window.L = L;
})();
