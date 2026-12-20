/* main.js - timeline, background, scene layers, transitions, captions, window.renderAt(t) */
(function () {
  const W = 1080, H = 1920;
  const COL = L.COL;

  // Fallback timeline (used only if nothing is injected and timeline.json can't be fetched)
  const DEFAULT_TL = {
    fps: 30,
    scenes: [
      { id: 'S1', start: 0, end: 3 }, { id: 'S2', start: 3, end: 8 }, { id: 'S3', start: 8, end: 14 },
      { id: 'S4', start: 14, end: 20 }, { id: 'S5', start: 20, end: 25 }, { id: 'S6', start: 25, end: 30 }],
    captions: [], onscreen: {}, labels: {},
  };
  let TL = DEFAULT_TL;
  let SCALE = 1;

  const canvas = document.getElementById('c');
  const ctx = canvas.getContext('2d');
  const mk = () => document.createElement('canvas');
  const layerA = mk(), layerB = mk(), tmp = mk();
  let grid = null;

  function setScale(s) {
    SCALE = s;
    for (const c of [canvas, layerA, layerB, tmp]) { c.width = Math.round(W * s); c.height = Math.round(H * s); }
    canvas.style.width = (W * s) + 'px'; canvas.style.height = (H * s) + 'px';
    buildGrid();
  }

  function buildGrid() {
    grid = mk();
    const gs = 54;
    grid.width = Math.round((W + gs * 2) * SCALE); grid.height = Math.round((H + gs * 2) * SCALE);
    const g = grid.getContext('2d');
    g.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    for (let y = 0; y < H + gs * 2; y += gs) for (let x = 0; x < W + gs * 2; x += gs) {
      g.fillStyle = 'rgba(159,179,200,0.085)';
      g.beginPath(); g.arc(x, y, 1.6, 0, Math.PI * 2); g.fill();
    }
    g.strokeStyle = 'rgba(90,169,255,0.028)'; g.lineWidth = 1;
    for (let x = 0; x < W + gs * 2; x += gs * 4) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H + gs * 2); g.stroke(); }
    for (let y = 0; y < H + gs * 2; y += gs * 4) { g.beginPath(); g.moveTo(0, y); g.lineTo(W + gs * 2, y); g.stroke(); }
  }

  function drawBackground(c, t) {
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, COL.bg0); g.addColorStop(1, COL.bg1);
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    // drifting dot grid
    const gs = 54, off = (t * 7) % gs, offy = (t * 4) % gs;
    c.globalAlpha = 1;
    c.drawImage(grid, -gs + off, -gs + offy, W + gs * 2, H + gs * 2);
    // soft spotlight that breathes
    const sx = 540 + Math.sin(t * 0.35) * 60, sy = 780 + Math.cos(t * 0.27) * 40;
    const rg = c.createRadialGradient(sx, sy, 0, sx, sy, 760);
    rg.addColorStop(0, 'rgba(90,169,255,0.075)'); rg.addColorStop(1, 'rgba(90,169,255,0)');
    c.fillStyle = rg; c.fillRect(0, 0, W, H);
  }
  function drawVignette(c) {
    const vg = c.createRadialGradient(540, 860, 520, 540, 860, 1250);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.5)');
    c.fillStyle = vg; c.fillRect(0, 0, W, H);
  }

  function sceneCtx(i, t) {
    const s = TL.scenes[i];
    const dur = Math.max(0.001, s.end - s.start);
    return {
      id: s.id, idx: i, start: s.start, end: s.end, dur, t,
      lt: t - s.start, p: (t - s.start) / dur,
      labels: (TL.labels && TL.labels[s.id]) || null,
      onscreen: TL.onscreen ? TL.onscreen[s.id] : undefined,
      tl: TL, scene: (id) => TL.scenes.find(x => x.id === id),
    };
  }

  function drawSceneLayer(layer, i, t) {
    const lc = layer.getContext('2d');
    lc.setTransform(1, 0, 0, 1, 0, 0);
    lc.clearRect(0, 0, layer.width, layer.height);
    lc.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    const sc = sceneCtx(i, t);
    const S = window.SCENES[sc.id];
    if (S) { lc.save(); S.draw(lc, sc.p, sc.lt, sc, layer); lc.restore(); }
    return sc;
  }

  // transitions between scene k and k+1, keyed by ids
  const TRANS = window.SCENE_TRANS || {
    'S1>S2': { type: 'zoom', ca: [540, 920], cb: [612, 818] },
    'S2>S3': { type: 'zoom', ca: [810, 755], cb: [560, 760] },
    'S3>S4': { type: 'zoom', ca: [360, 575], cb: [500, 700] },
    'S4>S5': { type: 'zoomout', ca: [540, 760], cb: [540, 800] },
    'S5>S6': { type: 'wipe' },
  };
  const TW = 0.36;

  function blit(c, layer, alpha, cx, cy, s) {
    c.save();
    c.globalAlpha = L.clamp(alpha);
    if (s !== 1) { c.translate(cx, cy); c.scale(s, s); c.translate(-cx, -cy); }
    c.drawImage(layer, 0, 0, W, H);
    c.restore();
  }

  function composite(c, k, u) {
    const a = TL.scenes[k], b = TL.scenes[k + 1];
    const tr = TRANS[a.id + '>' + b.id] || { type: 'fade' };
    const e = L.E.inOutCubic(u);
    if (tr.type === 'zoom') {
      // A zooms through its focus point, B settles from slightly smaller
      const sA = 1 + 0.9 * L.E.inCubic(u), sB = 0.82 + 0.18 * L.E.outCubic(u);
      const aA = 1 - L.smooth(0.25, 0.85, u), aB = L.smooth(0.2, 0.8, u);
      blit(c, layerB, aB, tr.cb[0], tr.cb[1], sB);
      // zoom blur ghosts
      for (let g = 2; g >= 0; g--) blit(c, layerA, aA * (g === 0 ? 1 : 0.22), tr.ca[0], tr.ca[1], sA * (1 - g * 0.035 * u));
    } else if (tr.type === 'zoomout') {
      const sA = 1 - 0.18 * L.E.inCubic(u), sB = 1.18 - 0.18 * L.E.outCubic(u);
      blit(c, layerA, 1 - L.smooth(0.15, 0.75, u), tr.ca[0], tr.ca[1], sA);
      blit(c, layerB, L.smooth(0.25, 0.85, u), tr.cb[0], tr.cb[1], sB);
    } else if (tr.type === 'wipe') {
      // diagonal wipe left->right with glowing edge
      const slope = 0.32;
      const x0 = L.lerp(-H * slope - 60, W + 60, e);
      const edge = (y) => x0 + (H - y) * slope;
      c.save(); // A on the right side, nudged left
      c.beginPath(); c.moveTo(edge(0), 0); c.lineTo(W, 0); c.lineTo(W, H); c.lineTo(edge(H), H); c.closePath(); c.clip();
      blit(c, layerA, 1, 540, 960, 1);
      c.restore();
      c.save();
      c.beginPath(); c.moveTo(0, 0); c.lineTo(edge(0), 0); c.lineTo(edge(H), H); c.lineTo(0, H); c.closePath(); c.clip();
      c.translate((1 - e) * 120, 0);
      blit(c, layerB, 1, 540, 960, 1);
      c.restore();
      L.glowStroke(c, (cc) => { cc.moveTo(edge(0), 0); cc.lineTo(edge(H), H); }, COL.fluid, 6, 26, 1 - Math.abs(u - 0.5) * 1.2);
    } else {
      blit(c, layerA, 1 - e, 540, 960, 1);
      blit(c, layerB, e, 540, 960, 1);
    }
  }

  // ---------- captions ----------
  function drawCaptions(c, t) {
    const caps = TL.captions || [];
    let cur = null, next = null, prev = null;
    for (let i = 0; i < caps.length; i++) {
      const cp = caps[i];
      if (t >= cp.start && t < cp.end) { cur = cp; next = caps[i + 1]; prev = caps[i - 1]; }
    }
    if (!cur || !cur.text) return;
    // back-to-back captions cut directly (no fade gap / blink), standalone ones fade in/out
    const chainedIn = prev && cur.start - prev.end < 0.08;
    const chained = next && next.start - cur.end < 0.08;
    const inK = chainedIn ? 0.55 + 0.45 * L.clamp((t - cur.start) / 0.12) : L.clamp((t - cur.start) / 0.16);
    const outK = chained ? 1 : L.clamp((cur.end - t) / 0.1);
    let fit = L.fitText(c, cur.text, 800, L.FONT, 60, 48, 700, 2);
    if (fit.lines.length > 2) fit = L.fitText(c, cur.text, 800, L.FONT, 54, 42, 700, 3); // fallback for over-long captions
    const lh = fit.size * 1.22;
    const padX = 30, padY = 18;
    const bw = Math.max(...fit.lines.map(l => l.w)) + padX * 2;
    const bh = fit.lines.length * lh + padY * 2;
    const cx = Math.min(540, 850 - bw / 2);
    const cy = 1330;
    const s = 0.88 + 0.12 * L.E.outBackS(inK);
    c.save();
    c.globalAlpha = L.clamp(inK * 1.8) * outK;
    c.translate(cx, cy + (1 - L.E.outCubic(inK)) * 18); c.scale(s, s);
    c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = 30; c.shadowOffsetY = 8;
    c.fillStyle = 'rgba(8,11,16,0.80)';
    L.rr(c, -bw / 2, -bh / 2, bw, bh, 26); c.fill();
    c.shadowColor = 'transparent'; c.shadowBlur = 0; c.shadowOffsetY = 0;
    c.strokeStyle = 'rgba(159,179,200,0.16)'; c.lineWidth = 2;
    L.rr(c, -bw / 2, -bh / 2, bw, bh, 26); c.stroke();
    c.font = fit.font; c.textBaseline = 'alphabetic';
    fit.lines.forEach((line, i) => {
      const y = -bh / 2 + padY + lh * i + lh * 0.5 + fit.size * 0.36;
      L.drawLine(c, line, -line.w / 2, y, COL.white, COL.fluid, fit.lines.sp);
    });
    c.restore();
  }

  function sceneIndexAt(t) {
    const sc = TL.scenes;
    for (let i = 0; i < sc.length; i++) if (t < sc[i].end) return i;
    return sc.length - 1;
  }

  function renderAt(t) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    drawBackground(ctx, t);
    // optional scene effects: camera shake [dx, dy, rot, scale] and a full-screen flash [alpha, color]
    const fx = window.SCENE_FX;
    const sh = fx && fx.shake ? fx.shake(t) : null;
    if (sh) {
      ctx.save();
      ctx.translate(540 + sh[0], 960 + sh[1]); ctx.rotate(sh[2] || 0);
      const zs = sh[3] || 1; ctx.scale(zs, zs); ctx.translate(-540, -960);
    }
    const sc = TL.scenes;
    let k = -1, u = 0;
    for (let i = 0; i < sc.length - 1; i++) {
      const b = sc[i].end;
      if (t >= b - TW / 2 && t < b + TW / 2) { k = i; u = (t - (b - TW / 2)) / TW; break; }
    }
    if (k >= 0) {
      drawSceneLayer(layerA, k, t);
      drawSceneLayer(layerB, k + 1, t);
      composite(ctx, k, u);
    } else {
      drawSceneLayer(layerA, sceneIndexAt(t), t);
      ctx.drawImage(layerA, 0, 0, W, H);
    }
    if (sh) ctx.restore();
    drawVignette(ctx);
    const fl = fx && fx.flash ? fx.flash(t) : null;
    if (fl && fl[0] > 0.002) { ctx.fillStyle = L.rgba(fl[1] || '#ffffff', L.clamp(fl[0])); ctx.fillRect(0, 0, W, H); }
    drawCaptions(ctx, t);
    return true;
  }

  function setTimeline(tl) {
    TL = Object.assign({ captions: [], onscreen: {}, labels: {} }, tl);
    window.TL = TL;
    return TL.scenes[TL.scenes.length - 1].end;
  }

  window.renderAt = renderAt;
  window.setTimeline = setTimeline;
  window.setScale = setScale;
  window.getTimeline = () => TL;
  window.__tmpCanvas = tmp;

  setScale(1);
  setTimeline(DEFAULT_TL);

  window.__ready = (async () => {
    const fonts = ['900 80px "Inter Display"', '800 80px "Inter Display"', '700 40px Inter', '800 60px Inter', '600 30px Inter', '900 60px Inter'];
    try { await Promise.all(fonts.map(f => document.fonts.load(f))); } catch (e) { }
    const q = new URLSearchParams(location.search);
    if (!q.has('render') && location.protocol.startsWith('http')) {
      try { const r = await fetch('timeline.json', { cache: 'no-store' }); if (r.ok) setTimeline(await r.json()); } catch (e) { }
    }
    if (q.has('t')) renderAt(parseFloat(q.get('t')));
    if (q.has('play')) {
      const total = TL.scenes[TL.scenes.length - 1].end, t0 = performance.now();
      const loop = () => { renderAt(((performance.now() - t0) / 1000) % total); requestAnimationFrame(loop); };
      requestAnimationFrame(loop);
    } else if (!q.has('t')) renderAt(0);
    return true;
  })();
})();
