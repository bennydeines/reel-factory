/* scenes.js - "Du willst ein Auto bauen?" S1..S6. draw(ctx, p, lt, sc): p = scene progress, lt = seconds since scene start.
   Texts come from the timeline (onscreen, labels, ui). Top view of a rear-wheel-drive chassis, front at the top.
   S1 empty frame, engine + wheels + one rigid shaft = "fertig?" -> S2 wrong: car stops, engine stalls -> clutch
   -> S3 tachometer: power only in a narrow band -> gearbox -> S4 curve: outer wheel runs farther, inner tyre scrubs
   -> differential -> S5 energy flows through the whole drivetrain -> S6 body + driving-school sign, send it, CTA, loop. */
(function () {
  const C = L.COL, E = L.E, TAU = L.TAU, PI = L.PI;
  const RED = '#ff4d4d', GREEN = '#3ddc84', AMBER = C.fluid, BLUE = '#5aa9ff', BP = '#8fbfff';
  const UI = () => (window.TL && window.TL.ui) || {};
  const lab = (sc, i) => { const a = Array.isArray(sc.labels) ? sc.labels : []; return a[i] ? String(a[i]).replace(/\*/g, '') : ''; };
  const ttl = (sc) => sc.onscreen || '';
  const ap = (lt, t0, d = 0.6) => L.clamp((lt - t0) / d);
  const bump = (lt, t0, A = 0.06, f = 2.6, d = 6) => lt < t0 ? 0 : A * L.wobble(lt - t0, f, d);
  const LIST = () => (UI().list && UI().list.length ? UI().list : ['Motor', 'Räder', 'Kupplung', 'Getriebe', 'Differenzial']);
  const FIX = { k: 1, dy: 0, s: 1, a: 1 };

  // ---------- geometry (top view) ----------
  const CX = 360, FY = 590, RY = 1080, TRK = 190, WW = 68, WH = 150;
  const ENG = { y0: 515, y1: 700, w: 176 }, CLU = { y0: 700, y1: 765, w0: 150, w1: 112 }, GBX = { y0: 765, y1: 905, w0: 108, w1: 70 };
  const DIF = { y: RY, r: 52 };
  const INS = { x: 722, y: 962, r: 124 };           // magnifier inset
  const PAN = { x: 640, y: 466, w: 220 };           // build list

  // ---------- small helpers ----------
  function dropT(lt, t0, d = 0.55) {                // falling part: {k, dy, s, a}
    const k = ap(lt, t0, d);
    if (k <= 0) return null;
    const dy = -420 * (1 - k * k), s = 1 + 0.22 * (1 - k) + bump(lt, t0 + d, 0.05, 3, 7);
    return { k, dy, s, a: L.clamp(k * 3) };
  }
  function withDrop(ctx, D, cx, cy, fn) {
    if (!D) return;
    ctx.save(); ctx.globalAlpha *= D.a;
    ctx.translate(cx, cy + D.dy); ctx.scale(D.s, D.s); ctx.translate(-cx, -cy);
    fn(); ctx.restore();
  }
  function dust(ctx, x, y, w, lt, t0) {             // landing ring
    const u = lt - t0;
    if (u < 0 || u > 0.6) return;
    const k = u / 0.6, g = 0.6 + 0.7 * E.outCubic(k);
    ctx.save(); ctx.strokeStyle = L.rgba(BP, 0.6 * (1 - k)); ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(x, y, w * g, w * 0.25 * g, 0, 0, TAU); ctx.stroke();
    ctx.restore();
  }
  function stripes(ctx, x, y, w, h, off, col, gap = 18, wd = 7) {   // diagonal stripes moving along x (rotation)
    if (w <= 0 || h <= 0) return;
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    ctx.strokeStyle = col; ctx.lineWidth = wd;
    const o = ((off % gap) + gap) % gap;
    for (let s = -h - gap + o; s < w + h; s += gap) { ctx.beginPath(); ctx.moveTo(x + s, y + h); ctx.lineTo(x + s + h * 0.6, y); ctx.stroke(); }
    ctx.restore();
  }
  function hstripes(ctx, x, y, w, h, off, col, gap = 16, wd = 6) {  // stripes moving along y (tread / shaft)
    if (w <= 0 || h <= 0) return;
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    ctx.strokeStyle = col; ctx.lineWidth = wd;
    const o = ((off % gap) + gap) % gap;
    for (let s = y - gap * 2 + o; s < y + h + gap; s += gap) { ctx.beginPath(); ctx.moveTo(x, s); ctx.lineTo(x + w, s + w * 0.35); ctx.stroke(); }
    ctx.restore();
  }
  function glowRect(ctx, x, y, w, h, r, g) {
    if (!(g > 0)) return;
    ctx.save(); ctx.strokeStyle = L.rgba(AMBER, 0.95 * g); ctx.lineWidth = 5; ctx.shadowColor = L.rgba(AMBER, g); ctx.shadowBlur = 30 * g;
    L.rr(ctx, x - 6, y - 6, w + 12, h + 12, r + 6); ctx.stroke(); ctx.restore();
  }
  function smoke(ctx, x, y, lt, t0, dur, n = 7, seed = 3, col = '200,206,214') {
    const u = lt - t0;
    if (u < 0 || u > dur + 1.2) return;
    ctx.save();
    for (let i = 0; i < n; i++) {
      const born = (i / n) * dur, a = u - born;
      if (a < 0 || a > 1.2) continue;
      const k = a / 1.2;
      const px = x + (L.hash(i, seed) - 0.5) * 50 + (L.hash(i, seed + 1) - 0.5) * 90 * k;
      const py = y - 30 - 120 * E.outCubic(k);
      ctx.fillStyle = `rgba(${col},${0.42 * (1 - k)})`;
      ctx.beginPath(); ctx.arc(px, py, 16 + 34 * k, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }
  function pill(ctx, text, x, y, col, k, size = 40) {
    if (!text || k <= 0) return;
    ctx.save(); ctx.font = `800 ${size}px ${L.FONT}`;
    const tw = ctx.measureText(text).width, h = size * 1.55, w = tw + 44;
    const e = E.outBackS(L.clamp(k));
    const cx = L.clamp(x, 60 + w / 2, 850 - w / 2);
    ctx.translate(cx, y); ctx.scale(e, e); ctx.globalAlpha *= L.clamp(k * 2);
    ctx.fillStyle = 'rgba(10,14,20,0.9)'; L.rr(ctx, -w / 2, -h / 2, w, h, h / 2); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 3; L.rr(ctx, -w / 2, -h / 2, w, h, h / 2); ctx.stroke();
    ctx.fillStyle = C.white; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, 0, 2);
    ctx.restore();
  }
  function chip(ctx, text, x, y, col, k, lt) {
    if (!text || k <= 0) return;
    ctx.save(); ctx.globalAlpha *= L.clamp(k * 1.6);
    ctx.font = `800 34px ${L.FONT}`;
    const tw = ctx.measureText(text).width, w = tw + 76, h = 62;
    const s = 0.75 + 0.25 * E.outBack(L.clamp(k));
    const x0 = L.clamp(x, 60, 850 - w);
    ctx.translate(x0, y); ctx.scale(s, s);
    ctx.fillStyle = 'rgba(10,14,20,0.9)'; L.rr(ctx, 0, -h / 2, w, h, h / 2); ctx.fill();
    ctx.strokeStyle = L.rgba(col, 0.9); ctx.lineWidth = 3; L.rr(ctx, 0, -h / 2, w, h, h / 2); ctx.stroke();
    const blink = 0.35 + 0.65 * (Math.sin(lt * 9) > -0.2 ? 1 : 0);
    ctx.fillStyle = L.rgba(col, blink); ctx.shadowColor = L.rgba(col, 0.9); ctx.shadowBlur = 12;
    ctx.beginPath(); ctx.arc(31, 0, 11, 0, TAU); ctx.fill(); ctx.shadowBlur = 0;
    ctx.fillStyle = C.white; ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.fillText(text, 54, 1);
    ctx.restore();
  }
  function banner(ctx, text, k) {                    // "+ KUPPLUNG" solution banner under the title
    if (!text || k <= 0) return;
    ctx.save();
    ctx.globalAlpha *= L.clamp(k * 2);
    ctx.font = `900 50px ${L.FONT_D}`;
    const tw = ctx.measureText(text).width, w = tw + 70, h = 84;
    const e = E.outBackS(L.clamp(k));
    ctx.translate(L.clamp(CX + 20, 60 + w / 2, 850 - w / 2), 436); ctx.scale(e, e);
    ctx.fillStyle = AMBER; ctx.shadowColor = L.rgba(AMBER, 0.85); ctx.shadowBlur = 34;
    L.rr(ctx, -w / 2, -h / 2, w, h, h / 2); ctx.fill(); ctx.shadowBlur = 0;
    ctx.fillStyle = '#0d1117'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, 0, 3);
    ctx.restore();
  }
  function stamp(ctx, text, x, y, k, col, rot = -0.14, cross = 0) {
    if (!text || k <= 0) return;
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
    const e = 1 + 1.4 * (1 - E.outCubic(L.clamp(k)));
    ctx.scale(e, e); ctx.globalAlpha *= L.clamp(k * 2.5);
    ctx.font = `900 64px ${L.FONT_D}`;
    const tw = ctx.measureText(text).width, w = tw + 56, h = 100;
    ctx.fillStyle = 'rgba(10,14,20,0.82)'; L.rr(ctx, -w / 2, -h / 2, w, h, 16); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 7; L.rr(ctx, -w / 2, -h / 2, w, h, 16); ctx.stroke();
    ctx.fillStyle = col; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, 0, 4);
    if (cross > 0) {
      ctx.strokeStyle = RED; ctx.lineWidth = 12; ctx.lineCap = 'round';
      const c = E.outCubic(L.clamp(cross * 1.6));
      ctx.beginPath(); ctx.moveTo(-w / 2 - 10, -h / 2 - 10); ctx.lineTo(-w / 2 - 10 + (w + 20) * c, -h / 2 - 10 + (h + 20) * c); ctx.stroke();
      const c2 = E.outCubic(L.clamp(cross * 1.6 - 0.6));
      if (c2 > 0) { ctx.beginPath(); ctx.moveTo(w / 2 + 10, -h / 2 - 10); ctx.lineTo(w / 2 + 10 - (w + 20) * c2, -h / 2 - 10 + (h + 20) * c2); ctx.stroke(); }
    }
    ctx.restore();
  }

  // ---------- parts ----------
  function frame(ctx, k) {                           // ladder frame, traced in like a blueprint
    if (k <= 0) return;
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const rails = [[[CX - 100, 470], [CX - 100, 1205]], [[CX + 100, 470], [CX + 100, 1205]]];
    const cross = [565, 760, 960, 1150].map(y => [[CX - 100, y], [CX + 100, y]]);
    ctx.fillStyle = L.rgba(BP, 0.06 * L.clamp(k * 2 - 1));
    L.rr(ctx, CX - 100, 470, 200, 735, 20); ctx.fill();
    ctx.strokeStyle = L.rgba(BP, 0.85); ctx.lineWidth = 5; ctx.shadowColor = L.rgba(BP, 0.6); ctx.shadowBlur = 12;
    for (const r of rails) { const P = L.mkPath(r); const kk = E.outCubic(L.inv(0, 0.7, k)); if (kk > 0) { ctx.beginPath(); L.tracePath(ctx, P, 0, P.len * kk); ctx.stroke(); } }
    ctx.lineWidth = 3.5;
    cross.forEach((r, i) => { const P = L.mkPath(r); const kk = E.outCubic(L.inv(0.35 + i * 0.12, 0.75 + i * 0.08, k)); if (kk > 0) { ctx.beginPath(); L.tracePath(ctx, P, 0, P.len * kk); ctx.stroke(); } });
    ctx.shadowBlur = 0;
    const dk = L.inv(0.6, 1, k);
    if (dk > 0) {                                     // axle centre lines (blueprint feel)
      ctx.strokeStyle = L.rgba(BP, 0.35 * dk); ctx.lineWidth = 2; ctx.setLineDash([8, 10]);
      ctx.beginPath(); ctx.moveTo(CX - TRK - 60, FY); ctx.lineTo(CX + TRK + 60, FY); ctx.moveTo(CX - TRK - 60, RY); ctx.lineTo(CX + TRK + 60, RY); ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }
  function wheel(ctx, x, y, k, spin, o = {}) {
    if (k <= 0) return;
    ctx.save();
    const e = E.outBackS(L.clamp(k));
    ctx.translate(x, y); ctx.scale(e, e); ctx.globalAlpha *= L.clamp(k * 3);
    const w = WW, h = WH;
    ctx.fillStyle = '#0a0d12'; L.rr(ctx, -w / 2, -h / 2, w, h, 18); ctx.fill();
    hstripes(ctx, -w / 2, -h / 2, w, h, spin, 'rgba(70,86,104,0.95)', 17, 5);
    ctx.strokeStyle = o.glow > 0 ? L.rgba(AMBER, 0.6 + 0.4 * o.glow) : '#3a4756'; ctx.lineWidth = 4;
    if (o.glow > 0) { ctx.shadowColor = L.rgba(AMBER, o.glow); ctx.shadowBlur = 24 * o.glow; }
    L.rr(ctx, -w / 2, -h / 2, w, h, 18); ctx.stroke(); ctx.shadowBlur = 0;
    const side = o.side == null ? (x < CX ? 1 : -1) : o.side;
    ctx.fillStyle = '#7d8b99'; L.rr(ctx, side > 0 ? w / 2 - 8 : -w / 2 - 6, -18, 14, 36, 5); ctx.fill();
    ctx.restore();
  }
  function engine(ctx, k, o = {}) {
    if (k <= 0) return;
    const draw = () => {
      ctx.save();
      const dead = o.dead || 0, run = o.run ? 1 : 0;
      ctx.translate(run * 1.6 * Math.sin(o.lt * 71), run * 1.2 * Math.sin(o.lt * 53 + 1));
      const x = CX - ENG.w / 2, y = ENG.y0, w = ENG.w, h = ENG.y1 - ENG.y0;
      const g = ctx.createLinearGradient(x, y, x + w, y + h);
      g.addColorStop(0, L.rgba(L.mixc('#4a5d74', '#3a3f46', dead), 1)); g.addColorStop(1, L.rgba(L.mixc('#243140', '#22262b', dead), 1));
      ctx.fillStyle = g; L.rr(ctx, x, y, w, h, 22); ctx.fill();
      ctx.strokeStyle = L.rgba(L.mixc('#9fb3c8', '#5c6470', dead), 1); ctx.lineWidth = 4; L.rr(ctx, x, y, w, h, 22); ctx.stroke();
      ctx.fillStyle = L.rgba(L.mixc('#c7472f', '#5a4a46', dead), 1); L.rr(ctx, CX - 40, y + 24, 80, h - 48, 14); ctx.fill();
      for (let i = 0; i < 4; i++) {
        const cy = y + 46 + i * ((h - 92) / 3);
        ctx.fillStyle = '#11161c'; ctx.beginPath(); ctx.arc(CX, cy, 13, 0, TAU); ctx.fill();
        ctx.fillStyle = run ? L.rgba(AMBER, 0.55 + 0.45 * Math.max(0, Math.sin(o.lt * 40 + i * PI / 2))) : '#2a333d';
        ctx.beginPath(); ctx.arc(CX, cy, 6, 0, TAU); ctx.fill();
      }
      ctx.strokeStyle = L.rgba(L.mixc('#8a99a8', '#4a5058', dead), 1); ctx.lineWidth = 9; ctx.lineCap = 'round';
      for (let i = 0; i < 4; i++) { const cy = y + 46 + i * ((h - 92) / 3); ctx.beginPath(); ctx.moveTo(CX - 44, cy); ctx.lineTo(x + 16, cy + 6); ctx.stroke(); }
      ctx.fillStyle = '#151b22'; L.rr(ctx, CX - 50, y - 22, 100, 26, 10); ctx.fill();
      stripes(ctx, CX - 50, y - 22, 100, 26, o.spin || 0, run ? 'rgba(255,176,32,0.8)' : 'rgba(120,130,140,0.6)', 16, 6);
      ctx.strokeStyle = '#5c6a79'; ctx.lineWidth = 3; L.rr(ctx, CX - 50, y - 22, 100, 26, 10); ctx.stroke();
      glowRect(ctx, x, y, w, h, 22, o.glow || 0);
      ctx.restore();
    };
    if (o.drop) withDrop(ctx, o.drop, CX, (ENG.y0 + ENG.y1) / 2, draw); else { ctx.save(); ctx.globalAlpha *= L.clamp(k * 3); draw(); ctx.restore(); }
  }
  function trap(ctx, y0, y1, w0, w1) {
    ctx.beginPath();
    ctx.moveTo(CX - w0 / 2, y0); ctx.lineTo(CX + w0 / 2, y0); ctx.lineTo(CX + w1 / 2, y1); ctx.lineTo(CX - w1 / 2, y1); ctx.closePath();
  }
  function clutch(ctx, D, o = {}) {
    if (!D) return;
    withDrop(ctx, D, CX, (CLU.y0 + CLU.y1) / 2, () => {
      const g = ctx.createLinearGradient(0, CLU.y0, 0, CLU.y1);
      g.addColorStop(0, '#5b6b7d'); g.addColorStop(1, '#3a4756');
      ctx.lineJoin = 'round';
      ctx.fillStyle = g; trap(ctx, CLU.y0 + 2, CLU.y1, CLU.w0, CLU.w1); ctx.fill();
      ctx.strokeStyle = '#a9bacb'; ctx.lineWidth = 3.5; ctx.stroke();
      ctx.fillStyle = '#10151b'; L.rr(ctx, CX - 46, CLU.y0 + 16, 92, 30, 8); ctx.fill();
      stripes(ctx, CX - 46, CLU.y0 + 16, 92, 30, o.spin || 0, 'rgba(255,176,32,0.75)', 14, 5);
      glowRect(ctx, CX - CLU.w0 / 2, CLU.y0, CLU.w0, CLU.y1 - CLU.y0, 10, o.glow || 0);
    });
  }
  function gearbox(ctx, D, o = {}) {
    if (!D) return;
    withDrop(ctx, D, CX, (GBX.y0 + GBX.y1) / 2, () => {
      const g = ctx.createLinearGradient(CX - 60, 0, CX + 60, 0);
      g.addColorStop(0, '#3d4b5b'); g.addColorStop(0.5, '#6d7f92'); g.addColorStop(1, '#3d4b5b');
      ctx.lineJoin = 'round';
      ctx.fillStyle = g; trap(ctx, GBX.y0, GBX.y1, GBX.w0, GBX.w1); ctx.fill();
      ctx.strokeStyle = '#a9bacb'; ctx.lineWidth = 3.5; ctx.stroke();
      ctx.strokeStyle = 'rgba(20,26,33,0.7)'; ctx.lineWidth = 4;
      for (let i = 2; i < 5; i++) { const y = GBX.y0 + i * 26, ww = L.lerp(GBX.w0, GBX.w1, i / 5.4) / 2 - 12; ctx.beginPath(); ctx.moveTo(CX - ww, y); ctx.lineTo(CX + ww, y); ctx.stroke(); }
      ctx.fillStyle = '#0f1419'; ctx.beginPath(); ctx.arc(CX, GBX.y0 + 30, 19, 0, TAU); ctx.fill();
      ctx.strokeStyle = o.gearLit ? AMBER : '#5c6a79'; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = o.gearLit ? AMBER : '#8a99a8'; ctx.font = `900 22px ${L.FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(o.gear || 'N', CX, GBX.y0 + 31);
      glowRect(ctx, CX - GBX.w0 / 2, GBX.y0, GBX.w0, GBX.y1 - GBX.y0, 12, o.glow || 0);
    });
  }
  function shaft(ctx, y0, y1, spin, o = {}) {        // propeller shaft along the centre line
    if (y1 - y0 < 4 || o.k <= 0) return;
    ctx.save(); ctx.globalAlpha *= o.k == null ? 1 : L.clamp(o.k * 3);
    const w = 26, x = CX - w / 2;
    const col = o.red > 0 ? L.mixc('#7d8b99', RED, o.red) : [125, 139, 153];
    ctx.fillStyle = '#141a21'; L.rr(ctx, x, y0, w, y1 - y0, 10); ctx.fill();
    hstripes(ctx, x, y0, w, y1 - y0, spin, L.rgba(col, 0.9), 16, 6);
    ctx.strokeStyle = L.rgba(col, 1); ctx.lineWidth = 3; L.rr(ctx, x, y0, w, y1 - y0, 10); ctx.stroke();
    if (o.joints) for (const yy of [y0 + 12, y1 - 12]) { ctx.fillStyle = '#9fb3c8'; L.rr(ctx, CX - 20, yy - 7, 40, 14, 5); ctx.fill(); }
    if (o.glow) glowRect(ctx, x, y0, w, y1 - y0, 10, o.glow);
    ctx.restore();
  }
  function axle(ctx, k, spinL, spinR, o = {}) {      // rear axle: solid bar, or two half shafts beside the diff
    if (k <= 0) return;
    ctx.save(); ctx.globalAlpha *= L.clamp(k * 3);
    const h = 22, xl = CX - TRK + WW / 2 - 4, xr = CX + TRK - WW / 2 + 4;
    const gap = o.diff ? DIF.r - 6 : 0;
    const col = o.red > 0 ? L.mixc('#7d8b99', RED, o.red) : [125, 139, 153];
    const kk = E.outCubic(L.clamp(k));
    const segs = gap ? [[xl, CX - gap, spinL], [CX + gap, xr, spinR]] : [[CX - (CX - xl) * kk, CX + (xr - CX) * kk, spinL]];
    for (const [a, b, sp] of segs) {
      ctx.fillStyle = '#141a21'; L.rr(ctx, a, RY - h / 2, b - a, h, 9); ctx.fill();
      stripes(ctx, a, RY - h / 2, b - a, h, sp, L.rgba(col, 0.85), 15, 5);
      ctx.strokeStyle = L.rgba(col, 1); ctx.lineWidth = 3; L.rr(ctx, a, RY - h / 2, b - a, h, 9); ctx.stroke();
      if (o.glow) glowRect(ctx, a, RY - h / 2, b - a, h, 9, o.glow);
    }
    ctx.restore();
  }
  function diff(ctx, D, o = {}) {
    if (!D) return;
    withDrop(ctx, D, CX, DIF.y, () => {
      const g = ctx.createRadialGradient(CX - 16, DIF.y - 18, 4, CX, DIF.y, DIF.r);
      g.addColorStop(0, '#8a9bb0'); g.addColorStop(1, '#344252');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(CX, DIF.y, DIF.r, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#b9c8d8'; ctx.lineWidth = 4; ctx.stroke();
      ctx.strokeStyle = 'rgba(20,26,33,0.65)'; ctx.lineWidth = 3;
      for (let i = 0; i < 10; i++) { const a = i * TAU / 10; ctx.beginPath(); ctx.moveTo(CX + Math.cos(a) * 30, DIF.y + Math.sin(a) * 30); ctx.lineTo(CX + Math.cos(a) * 46, DIF.y + Math.sin(a) * 46); ctx.stroke(); }
      ctx.fillStyle = '#1a222c'; ctx.beginPath(); ctx.arc(CX, DIF.y, 20, 0, TAU); ctx.fill();
      if (o.glow > 0) { ctx.save(); ctx.strokeStyle = L.rgba(AMBER, o.glow); ctx.lineWidth = 5; ctx.shadowColor = L.rgba(AMBER, o.glow); ctx.shadowBlur = 30 * o.glow; ctx.beginPath(); ctx.arc(CX, DIF.y, DIF.r + 7, 0, TAU); ctx.stroke(); ctx.restore(); }
    });
  }

  // the whole rig from a state object
  function rig(ctx, s, lt) {
    frame(ctx, s.frame == null ? 1 : s.frame);
    const wk = s.wheels || [0, 0, 0, 0];
    const fk = Math.min(wk[0], wk[1]);
    if (fk > 0) {                                     // steering rack at the front axle (not driven)
      ctx.save(); ctx.globalAlpha *= L.clamp(fk * 2); ctx.strokeStyle = '#56657a'; ctx.lineWidth = 10; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(CX - TRK + 40, FY); ctx.lineTo(CX - ENG.w / 2, FY); ctx.moveTo(CX + ENG.w / 2, FY); ctx.lineTo(CX + TRK - 40, FY); ctx.stroke(); ctx.restore();
    }
    const spL = s.spinL || 0, spR = s.spinR == null ? spL : s.spinR;
    axle(ctx, s.axle || 0, spL, spR, { diff: !!(s.diffD && s.diffD.k >= 1), red: s.red, glow: s.gAxle });
    if (s.shaftK > 0) shaft(ctx, s.shaftTop, s.shaftBot, s.shaftSpin || 0, { k: s.shaftK, red: s.red, joints: s.joints, glow: s.gShaft });
    if (s.brk > 0 && s.brk < 1) {                     // rigid shaft snapping: a red piece flies off
      ctx.save(); ctx.globalAlpha *= 1 - s.brk;
      ctx.translate(-70 * s.brk, -40 * s.brk); ctx.rotate(-0.35 * s.brk);
      shaft(ctx, ENG.y1, ENG.y1 + 65, 0, { red: 1 });
      ctx.restore();
    }
    diff(ctx, s.diffD, { glow: s.gDiff });
    gearbox(ctx, s.gbxD, { glow: s.gGbx, gear: s.gear, gearLit: s.gearLit });
    clutch(ctx, s.cluD, { glow: s.gClu, spin: s.cluSpin });
    engine(ctx, s.eng || 0, { drop: s.engD, run: s.run, dead: s.dead, lt, spin: s.engSpin, glow: s.gEng });
    const pos = [[CX - TRK, FY], [CX + TRK, FY], [CX - TRK, RY], [CX + TRK, RY]];
    pos.forEach(([x, y], i) => wheel(ctx, x, y, wk[i], i < 2 ? (s.spinF || 0) : (i === 2 ? spL : spR), { glow: i >= 2 ? s.gWheels : 0 }));
  }

  // ---------- build list (right) ----------
  function buildList(ctx, k, shown, done, lt, o = {}) {
    if (k <= 0) return;
    const items = LIST();
    ctx.save();
    const e = E.outCubic(L.clamp(k));
    ctx.globalAlpha *= L.clamp(k * 1.5);
    ctx.translate((1 - e) * 120, 0);
    const x = PAN.x, y = PAN.y, w = PAN.w, rowH = 60, h = 62 + items.length * rowH;
    ctx.fillStyle = 'rgba(10,14,20,0.84)'; L.rr(ctx, x, y, w, h, 22); ctx.fill();
    const ad = o.allDone || 0;
    ctx.strokeStyle = ad > 0 ? L.rgba(GREEN, 0.5 + 0.5 * ad) : 'rgba(143,191,255,0.35)'; ctx.lineWidth = 2.5;
    if (ad > 0) { ctx.shadowColor = L.rgba(GREEN, ad); ctx.shadowBlur = 26 * ad; }
    L.rr(ctx, x, y, w, h, 22); ctx.stroke(); ctx.shadowBlur = 0;
    ctx.fillStyle = C.dim; ctx.font = `800 24px ${L.FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(UI().list_title || 'BAULISTE', x + 22, y + 33);
    const nDone = done.filter(v => v >= 1).length;
    ctx.fillStyle = nDone === items.length ? GREEN : AMBER; ctx.textAlign = 'right';
    ctx.fillText(`${nDone}/${items.length}`, x + w - 20, y + 33);
    items.forEach((it, i) => {
      const ry = y + 62 + i * rowH + rowH / 2 - 4;
      const sk = shown[i] || 0, dk = done[i] || 0;
      const bx = x + 20, bs = 30;
      ctx.strokeStyle = dk > 0 ? L.rgba(GREEN, 0.9) : 'rgba(143,191,255,0.5)'; ctx.lineWidth = 3;
      L.rr(ctx, bx, ry - bs / 2, bs, bs, 8); ctx.stroke();
      if (dk > 0) {
        const c = E.outBackS(L.clamp(dk));
        ctx.save(); ctx.translate(bx + bs / 2, ry); ctx.scale(c, c);
        ctx.fillStyle = GREEN; L.rr(ctx, -bs / 2, -bs / 2, bs, bs, 8); ctx.fill();
        ctx.strokeStyle = '#0d1117'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(-2, 7); ctx.lineTo(9, -7); ctx.stroke();
        ctx.restore();
      }
      ctx.textAlign = 'left'; ctx.font = `800 28px ${L.FONT}`;
      if (sk > 0) {
        const pop = 1 + bump(lt, o.tShow ? (o.tShow[i] == null ? -9 : o.tShow[i]) : -9, 0.14, 2.5, 6);
        ctx.save(); ctx.translate(bx + 42, ry + 1); ctx.scale(pop, pop);
        ctx.globalAlpha *= L.clamp(sk * 2);
        ctx.fillStyle = C.white; ctx.fillText(it, 0, 0);
        ctx.restore();
      }
      if (sk < 1) {
        ctx.save(); ctx.globalAlpha *= 1 - L.clamp(sk * 2);
        ctx.fillStyle = 'rgba(143,191,255,0.5)'; ctx.fillText('???', bx + 42, ry + 1);
        ctx.restore();
      }
    });
    ctx.restore();
  }

  // ---------- magnifier inset ----------
  function inset(ctx, k, fromX, fromY, fn) {
    if (k <= 0) return;
    const { x, y, r } = INS;
    const e = E.outBackS(L.clamp(k));
    ctx.save();
    ctx.globalAlpha *= L.clamp(k * 2);
    ctx.strokeStyle = L.rgba(AMBER, 0.85); ctx.lineWidth = 3; ctx.setLineDash([10, 8]);
    const a = Math.atan2(fromY - y, fromX - x);
    ctx.beginPath(); ctx.moveTo(fromX, fromY); ctx.lineTo(x + Math.cos(a) * r * e, y + Math.sin(a) * r * e); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = AMBER; ctx.beginPath(); ctx.arc(fromX, fromY, 8, 0, TAU); ctx.fill();
    ctx.translate(x, y); ctx.scale(e, e);
    ctx.fillStyle = 'rgba(9,13,19,0.96)'; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.arc(0, 0, r - 3, 0, TAU); ctx.clip();
    fn(r);
    ctx.restore();
    ctx.strokeStyle = AMBER; ctx.lineWidth = 5; ctx.shadowColor = L.rgba(AMBER, 0.7); ctx.shadowBlur = 18;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke();
    ctx.restore();
  }
  function discSide(ctx, x, h, spin, col, lit) {     // a disc seen from the side
    ctx.fillStyle = '#1a222c'; L.rr(ctx, x - 13, -h / 2, 26, h, 10); ctx.fill();
    hstripes(ctx, x - 13, -h / 2, 26, h, spin, col, 14, 5);
    ctx.strokeStyle = lit ? AMBER : '#7d8b99'; ctx.lineWidth = 3; L.rr(ctx, x - 13, -h / 2, 26, h, 10); ctx.stroke();
  }
  function insetText(ctx, text, x, y, col) {
    if (!text) return;
    ctx.font = `800 21px ${L.FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const w = ctx.measureText(text).width + 18;
    ctx.fillStyle = 'rgba(9,13,19,0.88)'; L.rr(ctx, x - w / 2, y - 15, w, 30, 15); ctx.fill();
    ctx.fillStyle = col; ctx.fillText(text, x, y + 1);
  }
  function gear(ctx, x, y, r, a, col) {
    const n = Math.max(8, Math.round(r / 5));
    ctx.save(); ctx.translate(x, y); ctx.rotate(a);
    ctx.fillStyle = col; ctx.beginPath();
    for (let i = 0; i < n * 2; i++) { const rr = i % 2 ? r : r - 7, aa = i * PI / n; ctx.lineTo(Math.cos(aa) * rr, Math.sin(aa) * rr); }
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#0d1117'; ctx.beginPath(); ctx.arc(0, 0, r * 0.32, 0, TAU); ctx.fill();
    ctx.restore();
  }

  // ---------- tachometer ----------
  const BAND = [2200, 4600], RMAX = 7000;
  function tacho(ctx, x, y, r, rpm, k, o = {}) {
    if (k <= 0) return;
    const a0 = PI * 0.75, a1 = PI * 2.25, ang = (v) => a0 + (a1 - a0) * L.clamp(v / RMAX);
    ctx.save(); ctx.translate(x, y);
    const e = E.outBackS(L.clamp(k)); ctx.scale(e, e); ctx.globalAlpha *= L.clamp(k * 2);
    ctx.fillStyle = 'rgba(10,14,20,0.94)'; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#3a4656'; ctx.lineWidth = r * 0.03; ctx.stroke();
    const rw = r * 0.12, rr = r * 0.8;
    ctx.lineWidth = rw; ctx.lineCap = 'butt';
    ctx.strokeStyle = 'rgba(255,77,77,0.55)'; ctx.beginPath(); ctx.arc(0, 0, rr, a0, ang(BAND[0])); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, rr, ang(BAND[1]), a1); ctx.stroke();
    const inB = rpm >= BAND[0] && rpm <= BAND[1];
    ctx.strokeStyle = GREEN; ctx.shadowColor = L.rgba(GREEN, inB ? 0.95 : 0.4); ctx.shadowBlur = inB ? 26 : 8;
    ctx.beginPath(); ctx.arc(0, 0, rr, ang(BAND[0]), ang(BAND[1])); ctx.stroke(); ctx.shadowBlur = 0;
    ctx.strokeStyle = '#c9d5e1'; ctx.fillStyle = '#c9d5e1';
    ctx.font = `800 ${Math.round(r * 0.13)}px ${L.FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (let v = 0; v <= RMAX; v += 500) {
      const a = ang(v), big = v % 1000 === 0;
      ctx.lineWidth = big ? r * 0.022 : r * 0.012;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * r * 0.66, Math.sin(a) * r * 0.66); ctx.lineTo(Math.cos(a) * r * (big ? 0.56 : 0.6), Math.sin(a) * r * (big ? 0.56 : 0.6)); ctx.stroke();
      if (big && o.numbers !== false) ctx.fillText(String(v / 1000), Math.cos(a) * r * 0.44, Math.sin(a) * r * 0.44);
    }
    if (o.gear) {
      ctx.fillStyle = AMBER; ctx.font = `900 ${Math.round(r * 0.4)}px ${L.FONT_D}`; ctx.fillText(o.gear, 0, r * 0.45);
    } else {
      ctx.fillStyle = C.dim; ctx.font = `700 ${Math.round(r * 0.085)}px ${L.FONT}`; ctx.fillText('x1000 U/min', 0, r * 0.34);
    }
    const na = ang(rpm);
    ctx.strokeStyle = inB ? GREEN : RED; ctx.lineWidth = r * 0.035; ctx.lineCap = 'round';
    ctx.shadowColor = L.rgba(inB ? GREEN : RED, 0.8); ctx.shadowBlur = 14;
    ctx.beginPath(); ctx.moveTo(-Math.cos(na) * r * 0.1, -Math.sin(na) * r * 0.1); ctx.lineTo(Math.cos(na) * r * 0.78, Math.sin(na) * r * 0.78); ctx.stroke();
    ctx.shadowBlur = 0; ctx.fillStyle = '#c9d5e1'; ctx.beginPath(); ctx.arc(0, 0, r * 0.06, 0, TAU); ctx.fill();
    ctx.restore();
  }

  // ======================= S1: "you want to build a car?" =======================
  const T_ENG = 2.55, T_WH = 3.85, T_RIG = 4.45, T_FERTIG = 4.85;
  const S1 = {
    draw(ctx, p, lt, sc) {
      rig(ctx, {
        frame: ap(lt, 0.0, 0.9),
        engD: dropT(lt, T_ENG), eng: lt >= T_ENG ? 1 : 0,
        wheels: [0, 1, 2, 3].map(i => ap(lt, T_WH + i * 0.1, 0.35)),
        shaftK: ap(lt, T_RIG, 0.2), shaftTop: ENG.y1, shaftBot: L.lerp(ENG.y1, RY, E.outCubic(ap(lt, T_RIG, 0.35))),
        axle: ap(lt, T_RIG + 0.1, 0.35),
      }, lt);
      dust(ctx, CX, ENG.y1 - 10, 120, lt, T_ENG + 0.55);
      buildList(ctx, ap(lt, 1.5, 0.5), [ap(lt, T_ENG + 0.5, 0.3), ap(lt, T_WH + 0.3, 0.3), 0, 0, 0],
        [ap(lt, T_ENG + 0.6, 0.3), ap(lt, T_WH + 0.45, 0.3), 0, 0, 0], lt, { tShow: [T_ENG + 0.5, T_WH + 0.3] });
      stamp(ctx, lab(sc, 2), CX, 840, ap(lt, T_FERTIG, 0.3), AMBER);
      L.title(ctx, ttl(sc), ap(lt, 0.08, 0.7));
    },
  };

  // ======================= S2: wrong - the engine must run while the car stands -> clutch =======================
  const T_FALSCH = 0.26, T_STOP = 2.45, T_STALL = 2.95, T_BRK = 4.0, T_CLU = 4.1, T_REST = 4.85;
  const roll = (lt) => {                              // wheel travel until the car stands
    const v0 = 900, d = 0.5;
    return lt < T_STOP ? v0 * lt : v0 * T_STOP + v0 * d * (1 - Math.pow(1 - L.clamp((lt - T_STOP) / d), 2)) / 2;
  };
  const S1LAB = () => { const l = window.TL && window.TL.labels && window.TL.labels.S1; return (l && l[2] ? String(l[2]) : 'FERTIG?').replace(/\*/g, ''); };
  const S2 = {
    draw(ctx, p, lt, sc) {
      const sp = roll(lt), restart = lt >= T_REST;
      const engSpin = lt < T_STALL ? sp * 1.2 : 1.2 * roll(T_STALL) + (restart ? 1400 * (lt - T_REST) : 0);
      rig(ctx, {
        wheels: [1, 1, 1, 1], eng: 1, axle: 1,
        run: lt < T_STALL || restart, dead: restart ? 1 - ap(lt, T_REST, 0.3) : ap(lt, T_STALL, 0.35),
        engSpin, spinF: sp, spinL: sp, shaftSpin: sp,
        shaftK: 1, shaftTop: L.lerp(ENG.y1, CLU.y1, E.outCubic(ap(lt, T_CLU + 0.35, 0.25))), shaftBot: RY,
        red: lt < T_BRK ? ap(lt, T_STALL, 0.3) : 1 - ap(lt, T_BRK, 0.3),
        brk: ap(lt, T_BRK, 0.5),
        cluD: dropT(lt, T_CLU), cluSpin: restart ? engSpin : 0,
      }, lt);
      smoke(ctx, CX, ENG.y0 + 30, lt, T_STALL, 0.5, 8, 4);
      dust(ctx, CX, CLU.y1, 90, lt, T_CLU + 0.55);
      buildList(ctx, 1, [1, 1, ap(lt, T_CLU + 0.6, 0.3), 0, 0], [1, 1, ap(lt, T_CLU + 0.7, 0.3), 0, 0], lt, { tShow: [null, null, T_CLU + 0.6] });
      const outA = 1 - ap(lt, T_CLU - 0.3, 0.3);
      if (outA > 0) {
        ctx.save(); ctx.globalAlpha *= outA;
        pill(ctx, lab(sc, 0), CX + 20, 436, C.part, ap(lt, T_STOP - 0.1, 0.4), 36);
        chip(ctx, lab(sc, 1), 70, 1222, RED, ap(lt, T_STALL + 0.15, 0.35), lt);
        ctx.restore();
      }
      banner(ctx, '+ ' + lab(sc, 2).toUpperCase(), ap(lt, T_CLU + 0.5, 0.4));
      const sOut = ap(lt, 1.25, 0.35);              // S1 stamp: turns red, crossed out, flies off
      if (sOut < 1) {
        ctx.save(); ctx.globalAlpha *= 1 - sOut; ctx.translate(0, -80 * E.inCubic(sOut));
        ctx.translate(lt > T_FALSCH ? 8 * L.wobble(lt - T_FALSCH, 5, 6) : 0, 0);
        stamp(ctx, S1LAB(), CX, 840, 1, L.rgba(L.mixc(AMBER, RED, ap(lt, T_FALSCH, 0.15)), 1), -0.14, ap(lt, T_FALSCH + 0.05, 0.35));
        ctx.restore();
      }
      inset(ctx, ap(lt, T_REST + 0.05, 0.4), CX + CLU.w0 / 2 - 10, (CLU.y0 + CLU.y1) / 2, (r) => {
        const open = 14 + 8 * Math.max(0, Math.sin(lt * 3));
        ctx.fillStyle = '#56657a'; ctx.fillRect(-r, -8, r - 39 - open / 2, 16); ctx.fillRect(39 + open / 2, -8, r, 16);
        discSide(ctx, -26 - open / 2, 150, lt * 260, 'rgba(255,176,32,0.85)', true);
        discSide(ctx, 26 + open / 2, 150, 0, 'rgba(125,139,153,0.8)', false);
        insetText(ctx, lab(sc, 4), 0, -90, C.part);
        insetText(ctx, lab(sc, 3), 0, 90, AMBER);
      });
      L.title(ctx, ttl(sc), ap(lt, 0.05, 0.6));
    },
  };

  // ======================= S3: power only in a narrow rpm band -> gearbox =======================
  const T_SWEEP0 = 0.9, T_SWEEP1 = 3.6, T_SHRINK = 3.75, T_GBX = 4.0, T_SHIFT = T_GBX + 0.6, PER = 0.32;
  const TBIG = { x: 400, y: 840, r: 250 };
  function rpmS3(lt) {
    if (lt < T_SWEEP0) return 900 + 60 * Math.sin(lt * 9);
    if (lt < T_SWEEP1) return 900 + 5900 * E.inOutSine(L.inv(T_SWEEP0, T_SWEEP1, lt));
    if (lt < T_SHIFT) return L.lerp(6800, 2500, E.outCubic(ap(lt, T_SWEEP1, 0.5)));
    const ph = ((lt - T_SHIFT) % PER) / PER;          // shift saw-tooth inside the band
    return 2500 + 1900 * ph;
  }
  const gearS3 = (lt) => lt < T_SHIFT ? '' : String(Math.min(5, 1 + Math.floor((lt - T_SHIFT) / PER)));
  const S3 = {
    draw(ctx, p, lt, sc) {
      const sp = lt > T_SHIFT ? 900 * (lt - T_SHIFT) * 1.5 : 0;
      const dim = ap(lt, 0.0, 0.45) * (1 - ap(lt, T_SHRINK, 0.4));
      ctx.save(); ctx.globalAlpha *= 1 - 0.8 * dim;
      rig(ctx, {
        wheels: [1, 1, 1, 1], eng: 1, axle: 1, run: true, engSpin: 1400 * lt, spinF: sp, spinL: sp, shaftSpin: sp,
        shaftK: 1, shaftTop: L.lerp(CLU.y1, GBX.y1, E.outCubic(ap(lt, T_GBX + 0.35, 0.25))), shaftBot: RY,
        cluD: FIX, cluSpin: 1400 * lt, gbxD: dropT(lt, T_GBX), gear: gearS3(lt) || 'N', gearLit: lt > T_SHIFT,
      }, lt);
      ctx.restore();
      dust(ctx, CX, GBX.y1, 80, lt, T_GBX + 0.55);
      buildList(ctx, 1 - dim, [1, 1, 1, ap(lt, T_GBX + 0.6, 0.3), 0], [1, 1, 1, ap(lt, T_GBX + 0.7, 0.3), 0], lt, { tShow: [null, null, null, T_GBX + 0.6] });
      const rpm = rpmS3(lt);
      const sh = E.inOutCubic(ap(lt, T_SHRINK, 0.45));
      if (sh < 1) {
        tacho(ctx, L.lerp(TBIG.x, INS.x, sh), L.lerp(TBIG.y, INS.y, sh), L.lerp(TBIG.r, INS.r - 8, sh), rpm, ap(lt, 0.15, 0.5), { gear: gearS3(lt) });
        const pk = ap(lt, 0.5, 0.4) * (1 - ap(lt, T_SHRINK, 0.25));
        if (pk > 0) {                                  // power bar: full only inside the band
          const inB = rpm >= BAND[0] && rpm <= BAND[1];
          const pw = 0.08 + 0.92 * Math.exp(-Math.pow((rpm - 3400) / 1150, 2));
          const bx = 748, by = 640, bw = 64, bh = 400;
          ctx.save(); ctx.globalAlpha *= L.clamp(pk * 2);
          ctx.fillStyle = 'rgba(10,14,20,0.9)'; L.rr(ctx, bx, by, bw, bh, 18); ctx.fill();
          ctx.strokeStyle = '#3a4656'; ctx.lineWidth = 3; L.rr(ctx, bx, by, bw, bh, 18); ctx.stroke();
          const fh = (bh - 16) * pw;
          ctx.fillStyle = inB ? GREEN : RED; ctx.shadowColor = L.rgba(inB ? GREEN : RED, 0.8); ctx.shadowBlur = inB ? 24 : 8;
          L.rr(ctx, bx + 8, by + bh - 8 - fh, bw - 16, fh, 10); ctx.fill(); ctx.shadowBlur = 0;
          ctx.restore();
          pill(ctx, lab(sc, 1), bx + bw / 2, by - 46, inB ? GREEN : C.part, pk, 34);
          pill(ctx, lab(sc, 0), TBIG.x, TBIG.y + TBIG.r + 54, C.part, pk, 34);
        }
      } else {
        inset(ctx, 1, CX + GBX.w0 / 2 - 6, (GBX.y0 + GBX.y1) / 2, () => { });
        tacho(ctx, INS.x, INS.y, INS.r - 8, rpm, 1, { gear: gearS3(lt), numbers: false });
      }
      banner(ctx, '+ ' + lab(sc, 2).toUpperCase(), ap(lt, T_GBX + 0.5, 0.4));
      L.title(ctx, ttl(sc), ap(lt, 0.05, 0.6));
    },
  };

  // ======================= S4: the curve -> differential =======================
  const O = { x: 820, y: 1180 }, RC = 460, CS = 0.42;          // curve centre, path radius (rear axle), car scale
  const T_DRV0 = 0.3, T_DRV1 = 4.1, A0 = PI, A1 = PI * 1.42, T_BACK = 4.05, T_DIF = 4.4;
  const angAt = (lt) => A0 + (A1 - A0) * E.inOutSine(L.inv(T_DRV0, T_DRV1, lt));
  function road(ctx, k) {
    if (k <= 0) return;
    ctx.save(); ctx.globalAlpha *= L.clamp(k * 2);
    ctx.lineCap = 'butt';
    ctx.strokeStyle = 'rgba(27,34,43,0.95)'; ctx.lineWidth = 280;
    ctx.beginPath(); ctx.arc(O.x, O.y, RC, PI * 0.9, PI * 1.62); ctx.stroke();
    ctx.strokeStyle = 'rgba(143,191,255,0.35)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(O.x, O.y, RC - 140, PI * 0.9, PI * 1.62); ctx.stroke();
    ctx.beginPath(); ctx.arc(O.x, O.y, RC + 140, PI * 0.9, PI * 1.62); ctx.stroke();
    ctx.strokeStyle = 'rgba(242,246,251,0.3)'; ctx.setLineDash([30, 26]); ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(O.x, O.y, RC, PI * 0.9, PI * 1.62); ctx.stroke(); ctx.setLineDash([]);
    ctx.restore();
  }
  function arcTrack(ctx, r, a1, col, w) {
    if (a1 <= A0 + 0.001) return;
    ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round';
    ctx.shadowColor = col; ctx.shadowBlur = 14;
    ctx.beginPath(); ctx.arc(O.x, O.y, r, A0, a1); ctx.stroke(); ctx.restore();
  }
  function carTop(ctx, x, y, rot, s, lt, o = {}) {  // small car: wheels + body; origin = rear axle centre
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s); ctx.translate(-CX, -RY);
    const pos = [[CX - TRK, FY], [CX + TRK, FY], [CX - TRK, RY], [CX + TRK, RY]];
    pos.forEach(([wx, wy], i) => wheel(ctx, wx + (i === 3 ? (o.jit || 0) : 0), wy, 1, o.spin || 0, { side: wx < CX ? 1 : -1 }));
    body(ctx, lt, {});
    ctx.restore();
  }
  const S4 = {
    draw(ctx, p, lt, sc) {
      const back = E.inOutCubic(ap(lt, T_BACK, 0.45));
      const a = angAt(lt);
      if (back < 1) {
        ctx.save(); ctx.globalAlpha *= 1 - back;
        road(ctx, ap(lt, 0, 0.35));
        const rIn = RC - TRK * CS, rOut = RC + TRK * CS;
        arcTrack(ctx, rOut, a, L.rgba(AMBER, 0.95), 10);
        arcTrack(ctx, rIn, a, L.rgba(BLUE, 0.95), 10);
        const scrub = ap(lt, 2.7, 0.4);
        if (scrub > 0) {                               // rubber marks on the inner track
          ctx.save(); ctx.globalAlpha *= scrub;
          for (let i = 0; i < 30; i++) {
            const aa = A0 + 0.16 * PI + 0.26 * PI * (i / 30);
            if (aa > a - 0.03) break;
            const rr = rIn + (L.hash(i, 9) - 0.5) * 14;
            ctx.fillStyle = 'rgba(4,5,7,0.9)';
            ctx.beginPath(); ctx.ellipse(O.x + Math.cos(aa) * rr, O.y + Math.sin(aa) * rr, 17, 6, aa + PI / 2 + (L.hash(i, 4) - 0.5), 0, TAU); ctx.fill();
          }
          ctx.restore();
        }
        const jit = lt > 2.7 && lt < 4.1 ? 3 * Math.sin(lt * 70) : 0;
        carTop(ctx, O.x + Math.cos(a) * RC, O.y + Math.sin(a) * RC, a + PI, CS, lt, { spin: lt * 900, jit });
        smoke(ctx, O.x + Math.cos(a) * rIn, O.y + Math.sin(a) * rIn + 30, lt, 2.8, 1.3, 12, 7);
        pill(ctx, lab(sc, 0), 212, 862, AMBER, ap(lt, 1.6, 0.4), 34);
        pill(ctx, lab(sc, 1), 688, 1092, BLUE, ap(lt, 2.2, 0.4), 34);
        chip(ctx, lab(sc, 2), 80, 520, RED, ap(lt, 3.05, 0.35), lt);
        ctx.restore();
      }
      if (back > 0) {
        ctx.save(); ctx.globalAlpha *= back;
        const z = 0.9 + 0.1 * back;
        ctx.translate(CX, 840); ctx.scale(z, z); ctx.translate(-CX, -840);
        const sp = 900 * lt, dOn = lt > T_DIF + 0.6;
        rig(ctx, {
          wheels: [1, 1, 1, 1], eng: 1, axle: 1, run: true, engSpin: 1400 * lt, spinF: sp,
          spinL: sp * (dOn ? 1.3 : 1), spinR: sp * (dOn ? 0.7 : 1),
          shaftK: 1, shaftTop: GBX.y1, shaftBot: L.lerp(RY, DIF.y - DIF.r + 4, E.outCubic(ap(lt, T_DIF + 0.35, 0.25))),
          shaftSpin: sp, joints: lt > T_DIF + 0.5, cluD: FIX, cluSpin: 1400 * lt,
          gbxD: FIX, gear: '3', gearLit: true, diffD: dropT(lt, T_DIF),
        }, lt);
        dust(ctx, CX, DIF.y + DIF.r, 90, lt, T_DIF + 0.55);
        ctx.restore();
        buildList(ctx, back, [1, 1, 1, 1, ap(lt, T_DIF + 0.6, 0.3)], [1, 1, 1, 1, ap(lt, T_DIF + 0.7, 0.3)], lt, { tShow: [null, null, null, null, T_DIF + 0.6] });
        banner(ctx, '+ ' + lab(sc, 3).toUpperCase(), ap(lt, T_DIF + 0.5, 0.4));
        inset(ctx, ap(lt, T_DIF + 0.75, 0.35), CX + DIF.r - 6, DIF.y - 24, (r) => {
          // two output shafts at different speeds (outer = left in a right turn), spider gears between them
          ctx.fillStyle = '#141a21'; L.rr(ctx, -r, -11, r - 34, 22, 8); ctx.fill(); L.rr(ctx, 34, -11, r, 22, 8); ctx.fill();
          stripes(ctx, -r, -11, r - 34, 22, lt * 330, 'rgba(255,176,32,0.95)', 15, 5);
          stripes(ctx, 34, -11, r, 22, lt * 150, 'rgba(90,169,255,0.95)', 15, 5);
          gear(ctx, -34, 0, 26, lt * 3.3, '#8a99a8');
          gear(ctx, 34, 0, 26, -lt * 1.5, '#8a99a8');
          gear(ctx, 0, -36, 20, lt * 2.4, '#c9d5e1');
          gear(ctx, 0, 36, 20, -lt * 2.4, '#c9d5e1');
          ctx.lineCap = 'round'; ctx.lineWidth = 6;
          ctx.strokeStyle = AMBER; ctx.beginPath(); ctx.moveTo(-50, 70); ctx.lineTo(-110, 70); ctx.moveTo(-110, 70); ctx.lineTo(-98, 61); ctx.moveTo(-110, 70); ctx.lineTo(-98, 79); ctx.stroke();
          ctx.strokeStyle = BLUE; ctx.beginPath(); ctx.moveTo(50, 70); ctx.lineTo(80, 70); ctx.moveTo(80, 70); ctx.lineTo(68, 61); ctx.moveTo(80, 70); ctx.lineTo(68, 79); ctx.stroke();
        });
      }
      L.title(ctx, ttl(sc), ap(lt, 0.05, 0.6));
    },
  };

  // ======================= S5: congratulations, that is your drivetrain =======================
  const T_FLOW = 0.15, T_ALL = 1.75;
  function confetti(ctx, lt, t0) {
    const u = lt - t0;
    if (u < 0 || u > 2.6) return;
    ctx.save();
    const cols = [AMBER, GREEN, BLUE, '#ff6ad5', C.white];
    for (let i = 0; i < 70; i++) {
      const a = -PI / 2 + (L.hash(i, 1) - 0.5) * 2.4, v = 700 + 900 * L.hash(i, 2);
      const x = CX + Math.cos(a) * v * u, y = 840 + Math.sin(a) * v * u + 900 * u * u;
      ctx.save(); ctx.translate(x, y); ctx.rotate(u * 16 * (L.hash(i, 3) - 0.5));
      ctx.globalAlpha *= 1 - u / 2.6; ctx.fillStyle = cols[i % cols.length];
      ctx.fillRect(-9, -5, 18, 10); ctx.restore();
    }
    ctx.restore();
  }
  const flowG = (lt, t) => { const u = lt - t; return u < 0 ? 0 : Math.max(0.35, Math.exp(-u * 2.2)); };
  function fullState(lt, extra) {
    const sp = 900 * lt;
    return Object.assign({
      wheels: [1, 1, 1, 1], eng: 1, axle: 1, run: true, engSpin: 1400 * lt, spinF: sp, spinL: sp, spinR: sp,
      shaftK: 1, shaftTop: GBX.y1, shaftBot: DIF.y - DIF.r + 4, shaftSpin: sp, joints: true,
      cluD: FIX, cluSpin: 1400 * lt, gbxD: FIX, gear: '4', gearLit: true, diffD: FIX,
    }, extra || {});
  }
  const S5 = {
    draw(ctx, p, lt, sc) {
      rig(ctx, fullState(lt + 6, {
        gEng: flowG(lt, T_FLOW), gClu: flowG(lt, T_FLOW + 0.18), gGbx: flowG(lt, T_FLOW + 0.36), gShaft: flowG(lt, T_FLOW + 0.54),
        gDiff: flowG(lt, T_FLOW + 0.72), gAxle: flowG(lt, T_FLOW + 0.86), gWheels: flowG(lt, T_FLOW + 0.98),
      }), lt);
      const P = L.mkPath([[CX, ENG.y0 + 20], [CX, DIF.y]]);
      for (let i = 0; i < 7; i++) {                   // energy pulses engine -> wheels
        const d = (lt - T_FLOW) * 650 - i * 110;
        if (d < 0) continue;
        if (d <= P.len) { const q = L.pathAt(P, d); L.glowDot(ctx, q.x, q.y, 11, AMBER, 0.95); }
        else { const e2 = d - P.len; if (e2 < TRK - WW / 2) { L.glowDot(ctx, CX - e2, DIF.y, 10, AMBER, 0.9); L.glowDot(ctx, CX + e2, DIF.y, 10, AMBER, 0.9); } }
      }
      L.callout(ctx, { text: lab(sc, 3), ax: CX - 14, ay: 975, lx: 250, ly: 1190, side: 'right', elbow: 'v', color: AMBER, size: 30 }, ap(lt, 0.85, 0.5));
      buildList(ctx, 1, [1, 1, 1, 1, 1], [1, 1, 1, 1, 1], lt, { allDone: ap(lt, T_ALL, 0.35) });
      confetti(ctx, lt, 0.4);
      L.title(ctx, ttl(sc), ap(lt, 0.05, 0.6));
    },
  };

  // ======================= S6: body on, driving-school sign, send it, CTA, loop =======================
  const T_BODY = 0.15, T_SIGN = 1.25, T_PLANE = 0.55, T_CTA = 2.6;
  function body(ctx, lt, o = {}) {                   // top-view car body over the chassis
    ctx.save();
    const x0 = CX - 222, x1 = CX + 222, y0 = 440, y1 = 1232;
    const g = ctx.createLinearGradient(x0, 0, x1, 0);
    g.addColorStop(0, '#b7701a'); g.addColorStop(0.18, '#ffb020'); g.addColorStop(0.5, '#ffd36a'); g.addColorStop(0.82, '#ffb020'); g.addColorStop(1, '#b7701a');
    ctx.fillStyle = g; ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 18;
    ctx.beginPath();
    ctx.moveTo(CX, y0); ctx.bezierCurveTo(x1 - 30, y0, x1, y0 + 40, x1, y0 + 170);
    ctx.lineTo(x1 - 6, y1 - 120); ctx.bezierCurveTo(x1 - 8, y1 - 20, x1 - 60, y1, CX, y1);
    ctx.bezierCurveTo(x0 + 60, y1, x0 + 8, y1 - 20, x0 + 6, y1 - 120); ctx.lineTo(x0, y0 + 170);
    ctx.bezierCurveTo(x0, y0 + 40, x0 + 30, y0, CX, y0); ctx.closePath(); ctx.fill();
    ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    ctx.strokeStyle = 'rgba(80,46,6,0.7)'; ctx.lineWidth = 4; ctx.stroke();
    ctx.fillStyle = '#1a2633';
    ctx.beginPath(); ctx.moveTo(x0 + 48, 700); ctx.quadraticCurveTo(CX, 610, x1 - 48, 700); ctx.lineTo(x1 - 62, 770); ctx.quadraticCurveTo(CX, 735, x0 + 62, 770); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x0 + 62, 1010); ctx.quadraticCurveTo(CX, 1040, x1 - 62, 1010); ctx.lineTo(x1 - 50, 1075); ctx.quadraticCurveTo(CX, 1110, x0 + 50, 1075); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath(); ctx.moveTo(x0 + 80, 700); ctx.quadraticCurveTo(CX - 60, 660, CX - 20, 662); ctx.lineTo(CX - 60, 730); ctx.closePath(); ctx.fill();
    const rg = ctx.createLinearGradient(x0, 0, x1, 0);
    rg.addColorStop(0, '#d48a1c'); rg.addColorStop(0.5, '#ffc649'); rg.addColorStop(1, '#d48a1c');
    ctx.fillStyle = rg; L.rr(ctx, x0 + 64, 772, x1 - x0 - 128, 236, 30); ctx.fill();
    ctx.fillStyle = '#fff6d8'; ctx.shadowColor = 'rgba(255,246,216,0.9)'; ctx.shadowBlur = 18;
    L.rr(ctx, x0 + 40, y0 + 34, 70, 22, 10); ctx.fill(); L.rr(ctx, x1 - 110, y0 + 34, 70, 22, 10); ctx.fill();
    ctx.fillStyle = '#ff3b3b'; ctx.shadowColor = 'rgba(255,59,59,0.9)';
    L.rr(ctx, x0 + 40, y1 - 46, 74, 18, 8); ctx.fill(); L.rr(ctx, x1 - 114, y1 - 46, 74, 18, 8); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#c47e18'; L.rr(ctx, x0 - 26, 760, 30, 22, 8); ctx.fill(); L.rr(ctx, x1 - 4, 760, 30, 22, 8); ctx.fill();
    if (o.sign > 0) {                                 // driving-school roof sign
      const e = E.outBackS(L.clamp(o.sign));
      ctx.save(); ctx.translate(CX, 890); ctx.scale(e, e);
      ctx.fillStyle = '#f4f7fb'; ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 16;
      L.rr(ctx, -150, -42, 300, 84, 18); ctx.fill(); ctx.shadowBlur = 0;
      ctx.strokeStyle = '#1f5fbf'; ctx.lineWidth = 6; L.rr(ctx, -150, -42, 300, 84, 18); ctx.stroke();
      ctx.fillStyle = '#1f5fbf'; ctx.font = `900 38px ${L.FONT_D}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(o.signText || 'FAHRSCHULE', 0, 3);
      ctx.restore();
    }
    ctx.restore();
  }
  function plane(ctx, x, y, s, a, k) {
    if (k <= 0) return;
    ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(s, s); ctx.globalAlpha *= L.clamp(k);
    ctx.fillStyle = C.white; ctx.shadowColor = 'rgba(143,191,255,0.9)'; ctx.shadowBlur = 20;
    ctx.beginPath(); ctx.moveTo(40, 0); ctx.lineTo(-36, -30); ctx.lineTo(-18, 0); ctx.lineTo(-36, 30); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c9d5e1'; ctx.beginPath(); ctx.moveTo(40, 0); ctx.lineTo(-18, 0); ctx.lineTo(-24, 18); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  function ctaIcon(ctx, x, y, s, lt) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.fillStyle = '#26303c'; ctx.beginPath(); ctx.arc(0, 0, 70, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#3a4656'; ctx.lineWidth = 6; ctx.stroke();
    ctx.rotate(lt * 2.2);
    ctx.fillStyle = AMBER; ctx.shadowColor = L.rgba(AMBER, 0.9); ctx.shadowBlur = 18;
    ctx.beginPath();
    for (let i = 0; i < 20; i++) { const rr = i % 2 ? 40 : 30, a = i * PI / 10; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    ctx.closePath(); ctx.fill(); ctx.shadowBlur = 0;
    ctx.fillStyle = '#26303c'; ctx.beginPath(); ctx.arc(0, 0, 13, 0, TAU); ctx.fill();
    ctx.restore();
  }
  const S6 = {
    draw(ctx, p, lt, sc) {
      const D = sc.dur;
      const cta = L.clamp((lt - T_CTA) / 0.4);
      const loopK = L.clamp((lt - (D - 0.45)) / 0.45);
      ctx.save();
      ctx.globalAlpha *= 0.35 + 0.65 * (1 - cta);
      const bd = dropT(lt, T_BODY, 0.5);
      const hideRig = bd ? L.clamp((bd.k - 0.7) / 0.3) : 0;
      ctx.save(); ctx.globalAlpha *= 1 - hideRig; rig(ctx, fullState(lt + 9), lt); ctx.restore();
      if (bd) {
        const sp = 900 * (lt + 9);
        const pos = [[CX - TRK, FY], [CX + TRK, FY], [CX - TRK, RY], [CX + TRK, RY]];
        if (hideRig > 0) { ctx.save(); ctx.globalAlpha *= hideRig; pos.forEach(([x, y]) => wheel(ctx, x, y, 1, sp)); ctx.restore(); }
        withDrop(ctx, bd, CX, 836, () => body(ctx, lt, { sign: ap(lt, T_SIGN, 0.4), signText: 'FAHRSCHULE' }));
        dust(ctx, CX, 1232, 260, lt, T_BODY + 0.5);
      }
      buildList(ctx, 1 - ap(lt, 0.1, 0.4), [1, 1, 1, 1, 1], [1, 1, 1, 1, 1], lt, { allDone: 1 });
      const pk = ap(lt, T_PLANE, 1.1);                // send: paper plane flies out to the top right
      if (pk > 0 && pk < 1) {
        const P = L.mkPath(L.roundPoly([[CX + 60, 760], [700, 700], [760, 520], [1010, 410]], 80));
        const d = P.len * E.inOutCubic(pk), q = L.pathAt(P, d);
        ctx.save(); ctx.strokeStyle = 'rgba(242,246,251,0.55)'; ctx.lineWidth = 4; ctx.setLineDash([4, 14]); ctx.lineCap = 'round';
        ctx.beginPath(); L.tracePath(ctx, P, Math.max(0, d - 380), d); ctx.stroke(); ctx.restore();
        plane(ctx, q.x, q.y, 1.2, q.a, Math.min(pk * 5, (1 - pk) * 6));
      }
      pill(ctx, lab(sc, 0), 690, 1080, '#4f8fef', ap(lt, T_SIGN + 0.3, 0.4), 34);
      L.title(ctx, ttl(sc), ap(lt, 0.05, 0.6));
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
      const hits = [[st0('S1') + T_ENG + 0.55, 12, 7], [st0('S2') + T_FALSCH, 12, 6], [st0('S2') + T_STALL, 9, 5],
        [st0('S2') + T_CLU + 0.55, 7, 7], [st0('S3') + T_GBX + 0.55, 7, 7], [st0('S4') + T_DIF + 0.55, 7, 7], [st0('S6') + T_BODY + 0.5, 9, 6]];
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
      const fl = [[st0('S2') + T_FALSCH, 0.16, 8, '#ff4d4d'], [st0('S5') + 0.4, 0.1, 7, '#fff2c4']];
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
    'S2>S3': { type: 'fade' },
    'S3>S4': { type: 'zoomout', ca: [400, 840], cb: [560, 900] },
    'S4>S5': { type: 'fade' },
    'S5>S6': { type: 'fade' },
  };
  window.SCENES = { S1, S2, S3, S4, S5, S6 };
})();
