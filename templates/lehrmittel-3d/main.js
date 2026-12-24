/* main.js (template "Lehrmittelsammlung") - one hard-cut scene per moment, everything on a 12 images/s stop-motion clock,
   captions as cut paper strips with a pencil line under the spoken word. window.renderAt(t) draws one picture. */
(function () {
  const W = 1080, H = 1920, FPS = +(new URLSearchParams(location.search).get("fps") || 24);   // pictures per second: 24 = lively (default), 12 = calm stop motion
  let TL = { scenes: [{ id: 'S1', start: 0, end: 3 }], captions: [], onscreen: {}, labels: {} }, SCALE = 1;
  const canvas = document.getElementById('c'), ctx = canvas.getContext('2d');
  const snap = (t) => Math.round(t * FPS) / FPS;                       // cuts and captions fall on the picture grid

  function setScale(s) { SCALE = s; canvas.width = Math.round(W * s); canvas.height = Math.round(H * s); canvas.style.width = (W * s) + 'px'; canvas.style.height = (H * s) + 'px'; }

  // short strips (max ~20 characters, one line); times = share of characters inside the caption
  function chunk(caps) {
    const out = [], plain = (w) => w.replace(/\*/g, '');
    for (const c of caps || []) {
      const ws = c.text.split(' '), len = (i, j) => plain(ws.slice(i, j).join(' ')).length, best = [[0, []]];                 // fewest strips, then as even as possible, none wider than 25 characters
      for (let j = 1; j <= ws.length; j++) { best[j] = null; for (let i = 0; i < j; i++) if (best[i] && (len(i, j) <= 25 || j - i === 1)) { const e = plain(ws[j - 1]), q = best[i][0] + 1000 + (25 - Math.min(25, len(i, j))) ** 2 - (/[.,!?:]$/.test(e) ? 700 : 0) + (j < ws.length && /^(und|ein|eine|der|die|das|dem|den|von|so|als|nur|nicht|du|im|etwa)$/i.test(e) ? 250 : 0); if (!best[j] || q < best[j][0]) best[j] = [q, [...best[i][1], ws.slice(i, j)]]; } }
      const parts = best[ws.length][1];
      const tot = plain(c.text).length, d = c.end - c.start, sp = Math.min(d, Math.max(d - .35, tot * .055)); let acc = 0;
      parts.forEach((q, i) => { const n = plain(q.join(' ')).length + 1, s = c.start + acc / tot * sp; acc += n; out.push({ start: snap(s), end: snap(i === parts.length - 1 ? c.end : c.start + acc / tot * sp), text: q.join(' ') }); });
    }
    return out;
  }
  function setTimeline(tl) { TL = Object.assign({ captions: [], onscreen: {}, labels: {} }, tl); TL.scenes = TL.scenes.map(s => ({ ...s, start: snap(s.start), end: snap(s.end) })); TL.captions = chunk(TL.captions).map(c => { const z = TL.scenes.find(z => c.start < z.end - .13); return z ? { ...c, start: Math.max(c.start, c.start < z.start ? z.start : 0), end: Math.min(c.end, z.end) } : c; }); window.TL = TL;   // a strip never hangs over into the next shot
    return TL.scenes[TL.scenes.length - 1].end; }

  function drawCaption(t) {
    if ((window.SCENE_NO_CAP || []).includes(sceneAt(t).id)) return;
    const i = TL.captions.findIndex(c => t >= c.start - 1e-4 && t < c.end - 1e-4); if (i < 0) return; const c = TL.captions[i];
    const words = c.text.split(' '), n = words.map(w => w.replace(/\*/g, '').length + 1), tot = n.reduce((a, b) => a + b, 0), span = Math.min(c.end - c.start, tot * .085 + .1), pos = (t - c.start + .05) / span * tot;
    let act = -1, acc = 0; const key = words.findIndex(w => w.includes('*')); n.forEach((q, k) => { if (pos >= acc && k === key) act = k; acc += q; });   // the line is drawn under the key word once it is spoken
    const y = (window.SCENE_CAP_Y || {})[sceneAt(t).id] || 1384, r = (L.hash(i, 3) - .5) * .022, k = Math.round((t - c.start) * FPS);
    if (window.CAP_STYLE === 'klar') return clear(words, y, (t - c.start), key);
    P.label(ctx, words.map(w => w.replace(/\*/g, '')).join(' '), { act, y: y + (k === 0 ? -9 : 0), rot: r + (k === 0 ? .012 : 0) });     // first picture: strip is just being laid down
  }
  // window.CAP_STYLE = 'klar': large white letters, key word in yellow (for the realistic look, parts/echt.js)
  function clear(words, y, a, key) { const f = 82; ctx.save(); ctx.font = `800 ${f}px "Libre Franklin"`; ctx.letterSpacing = '-1.5px'; const p = words.map(w => w.replace(/\*/g, '')), sp = ctx.measureText(' ').width, wd = (l) => l.reduce((q, w) => q + ctx.measureText(w).width, 0) + sp * (l.length - 1), all = p.map((w, i) => ({ w, k: i === key })); let ls = [all];
    if (wd(p) > 880) { let b = 1, d = 1e9; for (let i = 1; i < p.length; i++) { const q = Math.max(wd(p.slice(0, i)), wd(p.slice(i))); if (q < d) { d = q; b = i; } } ls = [all.slice(0, b), all.slice(b)]; }
    const s = 1 + .07 * Math.exp(-18 * a) * Math.cos(26 * a); ctx.translate(500, y); ctx.scale(s, s); ctx.lineJoin = 'round'; ls.forEach((l, i) => { let x = -wd(l.map(q => q.w)) / 2; for (const q of l) { ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = 26; ctx.shadowOffsetY = 5; ctx.strokeStyle = 'rgba(8,9,11,.85)'; ctx.lineWidth = 9; ctx.strokeText(q.w, x, i * 92); ctx.shadowColor = 'transparent'; ctx.fillStyle = q.k ? '#ffc61a' : '#fff'; ctx.fillText(q.w, x, i * 92); x += ctx.measureText(q.w).width + sp; } }); ctx.restore(); }
  const sceneAt = (t) => TL.scenes.find(s => t < s.end - 1e-4) || TL.scenes[TL.scenes.length - 1];

  function renderAt(t0) {
    const t = Math.floor(t0 * FPS + 1e-3) / FPS, s = sceneAt(t), dur = Math.max(.001, s.end - s.start);
    ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0); ctx.fillStyle = '#1b1712'; ctx.fillRect(0, 0, W, H);
    const S = window.SCENES[s.id];
    if (S) { ctx.save(); S.draw(ctx, (t - s.start) / dur, t - s.start, { id: s.id, start: s.start, end: s.end, dur, t, lt: t - s.start, labels: TL.labels[s.id] || null, onscreen: TL.onscreen[s.id], tl: TL }); ctx.restore(); }
    drawCaption(t); return true;
  }
  Object.assign(window, { renderAt, setTimeline, setScale, getTimeline: () => TL }); setScale(1); setTimeline(TL);
  window.__ready = (async () => { await P.ready; if (window.SCENES_READY) await window.SCENES_READY; return true; })();
})();
