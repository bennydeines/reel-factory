/* scenes.js - Starterbatterie im Winter. S1..S6. draw(ctx, p, lt, sc): p = scene progress, lt = seconds since scene start.
   Texts come from the timeline (onscreen, labels, ui).
   S1 donut: 45 % of breakdowns, battery, snow sets in -> S2 cutaway: cold slows the chemistry, less current
   -> S3 thick oil + starter motor needs more power -> S4 twist: summer heat ages the battery
   -> S5 short trips barely recharge -> S6 multimeter: below 12.4 V get it tested, CTA, loop. */
(function () {
  const C = L.COL, E = L.E, TAU = L.TAU, PI = L.PI;
  const RED = '#ff4d4d', GREEN = '#3ddc84', ICE = '#8fd3ff', HOT = '#ff6a3d', AMBER = C.fluid;
  const UI = () => (window.TL && window.TL.ui) || {};
  const lab = (sc, i, keep) => {
    const a = Array.isArray(sc.labels) ? sc.labels : [];
    const v = a[i];
    if (!v) return '';
    return keep ? String(v) : String(v).replace(/\*/g, '');
  };
  const ttl = (sc) => sc.onscreen || '';
  const ap = (lt, t0, d = 0.6) => L.clamp((lt - t0) / d);
  const de = (x, n = 1) => x.toFixed(n).replace('.', ',');
  const rgb = (a) => `rgb(${a.map(v => v | 0).join(',')})`;

  // ---------- shared drawings ----------
  function snow(ctx, lt, k, n = 70, seed = 1) {
    if (k <= 0) return;
    ctx.save();
    for (let i = 0; i < n; i++) {
      const sp = 70 + 110 * L.hash(i, seed + 2), r = 2.5 + 5 * L.hash(i, seed + 3);
      const x = L.hash(i, seed) * 1100 - 10 + Math.sin(lt * 0.9 + i) * 18;
      const y = ((((L.hash(i, seed + 1) * 2000 + lt * sp) % 2000) + 2000) % 2000) - 40;
      ctx.fillStyle = `rgba(230,244,255,${(0.35 + 0.5 * L.hash(i, seed + 4)) * k})`;
      ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  function frostEdge(ctx, x, y, w, h, k, seed = 5) {        // icy rim + crystals on a box
    if (k <= 0) return;
    ctx.save();
    ctx.strokeStyle = L.rgba(ICE, 0.9 * k); ctx.lineWidth = 4; ctx.shadowColor = L.rgba(ICE, 0.8 * k); ctx.shadowBlur = 18;
    L.rr(ctx, x, y, w, h, 24); ctx.stroke(); ctx.shadowBlur = 0;
    ctx.lineCap = 'round';
    const n = Math.floor(26 * k);
    for (let i = 0; i < n; i++) {
      const side = i % 4, u = L.hash(i, seed);
      const px = side === 0 ? x + u * w : side === 1 ? x + w : side === 2 ? x + u * w : x;
      const py = side === 0 ? y : side === 1 ? y + u * h : side === 2 ? y + h : y + u * h;
      const len = 14 + 26 * L.hash(i, seed + 1), a0 = L.hash(i, seed + 2) * TAU;
      ctx.strokeStyle = L.rgba('#e6f6ff', 0.75 * k); ctx.lineWidth = 2.5;
      for (let j = 0; j < 3; j++) {
        const a = a0 + j * PI / 3;
        ctx.beginPath(); ctx.moveTo(px - Math.cos(a) * len / 2, py - Math.sin(a) * len / 2); ctx.lineTo(px + Math.cos(a) * len / 2, py + Math.sin(a) * len / 2); ctx.stroke();
      }
    }
    ctx.restore();
  }

  function bolt(ctx, s) {
    ctx.save(); ctx.scale(s, s);
    ctx.beginPath(); ctx.moveTo(0.6, -3); ctx.lineTo(-1.4, 0.4); ctx.lineTo(-0.1, 0.4); ctx.lineTo(-0.6, 3); ctx.lineTo(1.4, -0.5); ctx.lineTo(0.1, -0.5); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  // car battery, centre (x, y). o: frost, heat, cut (cutaway 0..1), ions (0..1 visible), slow (0 fast .. 1 frozen),
  // age (0..1 sulphate/corrosion), charge (-1 hide, else 0..1), glowPlus, lt
  function battery(ctx, x, y, w, h, o = {}) {
    const { frost = 0, heat = 0, cut = 0, ions = 0, slow = 0, age = 0, charge = -1, lt = 0, glowPlus = 0 } = o;
    ctx.save(); ctx.translate(x, y);
    ctx.save(); ctx.translate(0, h / 2 + 6); ctx.scale(1, 0.1);
    const sg = ctx.createRadialGradient(0, 0, 10, 0, 0, w * 0.65);
    sg.addColorStop(0, 'rgba(0,0,0,0.6)'); sg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(0, 0, w * 0.65, 0, TAU); ctx.fill();
    ctx.restore();
    // terminals
    const tx = w * 0.3, ts = Math.min(1, w / 400);
    for (const [sx, top, plus] of [[-tx, '#4b5868', false], [tx, '#e0574a', true]]) {
      ctx.fillStyle = '#7f8c99'; L.rr(ctx, sx - 30 * ts, -h / 2 - 46 * ts, 60 * ts, 52 * ts, 10 * ts); ctx.fill();
      ctx.fillStyle = top; L.rr(ctx, sx - 34 * ts, -h / 2 - 54 * ts, 68 * ts, 22 * ts, 10 * ts); ctx.fill();
      if (plus && glowPlus > 0) L.glowDot(ctx, sx, -h / 2 - 44 * ts, 16 * ts, AMBER, glowPlus);
    }
    // body
    const bg = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
    bg.addColorStop(0, '#34404f'); bg.addColorStop(1, '#161c25');
    ctx.fillStyle = bg; L.rr(ctx, -w / 2, -h / 2, w, h, 26 * ts); ctx.fill();
    const lidH = 62 * ts;
    ctx.fillStyle = '#3f4c5d'; L.rr(ctx, -w / 2, -h / 2, w, lidH, 26 * ts); ctx.fill(); ctx.fillRect(-w / 2, -h / 2 + lidH / 2, w, lidH / 2);
    ctx.strokeStyle = '#9fb3c8'; ctx.lineWidth = 3; L.rr(ctx, -w / 2, -h / 2, w, h, 26 * ts); ctx.stroke();
    ctx.font = `900 ${Math.round(46 * ts)}px ${L.FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = C.white; ctx.fillText('−', -tx, -h / 2 + lidH / 2 + 2);
    ctx.fillStyle = '#ff8a7a'; ctx.fillText('+', tx, -h / 2 + lidH / 2 + 2);
    // front: lightning label
    if (cut < 1) {
      ctx.save(); ctx.globalAlpha *= 1 - cut;
      ctx.fillStyle = L.rgba(AMBER, 0.95);
      ctx.translate(0, lidH / 2 - (charge >= 0 ? 22 * ts : 0)); bolt(ctx, (h - lidH) * 0.11);
      ctx.restore();
    }
    // cutaway: six cells with plates, acid, ions
    if (cut > 0) {
      const ix = -w / 2 + 26, iy = -h / 2 + lidH + 20, iw = w - 52, ih = h - lidH - 46;
      ctx.save();
      ctx.beginPath(); ctx.rect(ix, iy, iw * E.inOutCubic(cut), ih); ctx.clip();
      ctx.fillStyle = '#0c1118'; ctx.fillRect(ix, iy, iw, ih);
      const acid = L.mixc([110, 220, 170], L.hex(ICE), frost);
      ctx.fillStyle = L.rgba(acid, 0.2 + 0.08 * frost); ctx.fillRect(ix, iy + 14, iw, ih - 14);
      const cw = iw / 6;
      for (let c = 0; c < 6; c++) {
        const cx0 = ix + c * cw;
        if (c > 0) { ctx.fillStyle = '#2a3442'; ctx.fillRect(cx0 - 3, iy, 6, ih); }
        for (let p = 0; p < 5; p++) {
          const px = cx0 + 10 + p * (cw - 20) / 4.4, pos = p % 2 === 0;
          const shrink = age * 0.3 * L.hash(c * 5 + p, 9);
          ctx.fillStyle = pos ? L.rgba(L.mixc('#7a5a44', '#9a8a7a', age * 0.6), 1) : '#8d99a6';
          L.rr(ctx, px - 5, iy + 24 + ih * shrink * 0.5, 10, ih - 36 - ih * shrink * 0.5, 3); ctx.fill();
          if (age > 0) {                     // sulphate crystals
            const n = Math.floor(age * 10);
            ctx.fillStyle = 'rgba(240,244,248,0.9)';
            for (let q = 0; q < n; q++) {
              const yy = iy + 30 + L.hash(c * 50 + p * 9 + q, 3) * (ih - 50);
              ctx.fillRect(px - 7 + L.hash(q, c + p) * 10, yy, 4 + 3 * L.hash(q, 7), 4);
            }
          }
        }
        if (age > 0) {                       // shed material at the bottom
          ctx.fillStyle = L.rgba('#9a8a7a', 0.9 * age);
          ctx.fillRect(cx0 + 4, iy + ih - 10 * age, cw - 8, 10 * age);
        }
        if (ions > 0) {                      // ions travelling between plates
          for (let q = 0; q < 6; q++) {
            const hs = L.hash(c * 13 + q, 4), v = 0.9 * (1 - slow * 0.92);
            const u = ((hs + lt * v * (0.6 + hs)) % 1);
            const px = cx0 + 8 + u * (cw - 16), py = iy + 34 + L.hash(q, c + 21) * (ih - 60) + Math.sin(lt * 3 * (1 - slow) + q) * 6;
            L.glowDot(ctx, px, py, 4.5, frost > 0.5 ? ICE : AMBER, ions * (0.55 + 0.45 * (1 - slow)));
          }
        }
      }
      if (frost > 0) { ctx.fillStyle = L.rgba('#dff3ff', 0.16 * frost); ctx.fillRect(ix, iy, iw, ih); }
      ctx.restore();
      ctx.strokeStyle = 'rgba(159,179,200,0.5)'; ctx.lineWidth = 2; ctx.strokeRect(ix, iy, iw * E.inOutCubic(cut), ih);
    }
    // charge bar
    if (charge >= 0) {
      const bw = w * 0.66, bx = -bw / 2, bh = Math.max(14, 22 * ts), by = h / 2 - bh - 22 * ts;
      ctx.fillStyle = 'rgba(10,14,20,0.85)'; L.rr(ctx, bx - 8, by - 8, bw + 16, bh + 16, 10); ctx.fill();
      const col = charge > 0.5 ? GREEN : charge > 0.25 ? AMBER : RED;
      for (let i = 0; i < 5; i++) {
        const fillI = L.clamp(charge * 5 - i);
        ctx.fillStyle = '#26303c'; L.rr(ctx, bx + i * (bw / 5) + 3, by, bw / 5 - 6, bh, 5); ctx.fill();
        if (fillI > 0) { ctx.fillStyle = col; L.rr(ctx, bx + i * (bw / 5) + 3, by, (bw / 5 - 6) * fillI, bh, 5); ctx.fill(); }
      }
    }
    if (heat > 0) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const hg = ctx.createRadialGradient(0, 0, 20, 0, 0, w * 0.75);
      hg.addColorStop(0, L.rgba(HOT, 0.24 * heat)); hg.addColorStop(1, L.rgba(HOT, 0));
      ctx.fillStyle = hg; ctx.fillRect(-w, -h, 2 * w, 2 * h);
      ctx.restore();
      ctx.strokeStyle = L.rgba(HOT, 0.55 * heat); ctx.lineWidth = 4; ctx.lineCap = 'round';
      for (let i = 0; i < 4; i++) {                 // heat shimmer above
        const sx = -w * 0.3 + i * w * 0.2;
        ctx.beginPath();
        for (let s = 0; s <= 12; s++) {
          const yy = -h / 2 - 70 - s * 9, xx = sx + Math.sin(s * 0.8 + lt * 6 + i) * 8;
          s ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy);
        }
        ctx.stroke();
      }
    }
    ctx.restore();
    frostEdge(ctx, x - w / 2, y - h / 2, w, h, frost);
  }

  function thermo(ctx, x, y, hgt, temp, k) {            // temp in C, scale -20..40
    if (k <= 0) return;
    ctx.save(); ctx.globalAlpha *= L.clamp(k * 2); ctx.translate(x + (1 - E.outCubic(k)) * 80, y);
    const f = L.clamp((temp + 20) / 60);
    const col = temp < 0 ? L.mixc(ICE, '#5aa9ff', L.clamp(-temp / 20)) : temp < 25 ? L.mixc(ICE, AMBER, temp / 25) : L.mixc(AMBER, HOT, L.clamp((temp - 25) / 15));
    ctx.fillStyle = 'rgba(10,14,20,0.9)'; L.rr(ctx, -30, -hgt, 60, hgt + 30, 30); ctx.fill();
    ctx.beginPath(); ctx.arc(0, 28, 44, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#9fb3c8'; ctx.lineWidth = 3; L.rr(ctx, -30, -hgt, 60, hgt + 30, 30); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 28, 44, -1.2, PI + 1.2); ctx.stroke();
    ctx.fillStyle = rgb(col); ctx.shadowColor = rgb(col); ctx.shadowBlur = 18;
    ctx.beginPath(); ctx.arc(0, 28, 32, 0, TAU); ctx.fill();
    const top = -hgt + 18 + (hgt - 18) * (1 - f);
    L.rr(ctx, -13, top, 26, 40 - top, 13); ctx.fill(); ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(159,179,200,0.6)';
    for (let i = 0; i <= 6; i++) ctx.fillRect(16, -hgt + 18 + i * (hgt - 18) / 6, 10, 3);
    ctx.fillStyle = C.white; ctx.font = `900 50px ${L.FONT_D}`; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 14;
    ctx.fillText(`${temp >= 0.5 ? '+' : temp <= -0.5 ? '−' : ''}${Math.abs(Math.round(temp))} °C`, -50, top);
    ctx.restore();
  }

  function chip(ctx, text, x, y, col, k, lt) {
    if (!text || k <= 0) return;
    ctx.save();
    ctx.globalAlpha *= L.clamp(k * 1.6);
    ctx.font = `800 34px ${L.FONT}`;
    const tw = ctx.measureText(text).width, w = tw + 76, h = 62;
    const s = 0.75 + 0.25 * E.outBack(L.clamp(k));
    ctx.translate(x, y); ctx.scale(s, s);
    ctx.fillStyle = 'rgba(10,14,20,0.88)'; L.rr(ctx, 0, -h / 2, w, h, h / 2); ctx.fill();
    ctx.strokeStyle = L.rgba(col, 0.9); ctx.lineWidth = 3; L.rr(ctx, 0, -h / 2, w, h, h / 2); ctx.stroke();
    const blink = 0.35 + 0.65 * (Math.sin(lt * 9) > -0.2 ? 1 : 0);
    ctx.fillStyle = L.rgba(col, blink); ctx.shadowColor = L.rgba(col, 0.9); ctx.shadowBlur = 12;
    ctx.beginPath(); ctx.arc(31, 0, 11, 0, TAU); ctx.fill(); ctx.shadowBlur = 0;
    ctx.fillStyle = C.white; ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.fillText(text, 54, 1);
    ctx.restore();
  }

  function pill(ctx, text, x, y, col, k, size = 40) {       // plain label pill, centred at x (kept in the safe zone)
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

  // ======================= S1: almost every 2nd breakdown =======================
  const DON = [400, 820], DR = 200, T_BAT = 3.3;
  const S1 = {
    draw(ctx, p, lt, sc) {
      const winter = ap(lt, 4.8, 1.2);
      const dk = ap(lt, 0.0, 0.45);
      const fill = 0.454 * E.outCubic(L.inv(0.4, 2.3, lt));
      ctx.save(); ctx.translate(DON[0], DON[1]);
      const pop = lt > T_BAT ? 1 + 0.06 * L.wobble(lt - T_BAT, 2, 5) : 1;
      const e = E.outBackS(dk); ctx.scale(e * pop, e * pop);
      ctx.fillStyle = 'rgba(10,14,20,0.6)'; ctx.beginPath(); ctx.arc(0, 0, DR + 50, 0, TAU); ctx.fill();
      ctx.lineWidth = 58; ctx.strokeStyle = '#26303c';
      ctx.beginPath(); ctx.arc(0, 0, DR, 0, TAU); ctx.stroke();
      const colA = rgb(L.mixc(AMBER, ICE, winter));
      ctx.strokeStyle = colA; ctx.shadowColor = colA; ctx.shadowBlur = 26;
      ctx.beginPath(); ctx.arc(0, 0, DR, -PI / 2, -PI / 2 + TAU * Math.max(0.002, fill)); ctx.stroke(); ctx.shadowBlur = 0;
      // 50 % marker ("every second one")
      const mk = ap(lt, 1.35, 0.4);
      if (mk > 0) {
        ctx.save(); ctx.globalAlpha *= mk; ctx.strokeStyle = C.white; ctx.lineWidth = 5; ctx.setLineDash([10, 9]);
        ctx.beginPath(); ctx.moveTo(0, DR - 48); ctx.lineTo(0, DR + 48); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = C.white; ctx.font = `800 34px ${L.FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
        ctx.fillText('50 %', 0, DR + 56);
        ctx.restore();
      }
      // centre: counting number, then the (dying) battery
      const bk = ap(lt, T_BAT - 0.05, 0.4);
      ctx.fillStyle = C.white; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
      ctx.globalAlpha *= 1 - bk;
      ctx.font = `900 124px ${L.FONT_D}`; ctx.fillText(`${Math.round(fill * 100)} %`, 0, 42);
      ctx.restore();
      if (bk > 0) {
        ctx.save(); ctx.translate(DON[0], DON[1] + 10); const s = E.outBackS(bk); ctx.scale(s, s);
        const blink = Math.sin(lt * 9) > 0 ? 0.18 : 0.02;
        battery(ctx, 0, 0, 230, 160, { charge: blink, frost: winter, lt });
        ctx.restore();
      }
      pill(ctx, lab(sc, 0), DON[0], DON[1] + DR + 150, AMBER, ap(lt, 2.2, 0.5), 36);
      thermo(ctx, 865, 1000, 320, L.lerp(12, -10, E.inOutCubic(L.inv(5.0, 6.8, lt))), ap(lt, 4.9, 0.5));
      snow(ctx, lt, winter);
      L.title(ctx, ttl(sc), ap(lt, 0.08, 0.7));
    },
  };

  // ======================= S2: cold slows the chemistry =======================
  const B2 = [430, 880], BW2 = 620, BH2 = 420;
  const S2 = {
    draw(ctx, p, lt, sc) {
      const cold = E.inOutCubic(L.inv(0.2, 2.6, lt));
      const less = E.inOutCubic(L.inv(3.4, 4.6, lt));
      // current out of the + terminal through a cable to a lamp
      const tx = B2[0] + BW2 * 0.3, ty = B2[1] - BH2 / 2 - 50;
      const P = L.mkPath(L.roundPoly([[tx, ty], [tx, ty - 80], [800, ty - 80], [800, ty - 20]], 30));
      const sk = ap(lt, 0.4, 0.5);
      if (sk > 0) {
        ctx.save(); ctx.strokeStyle = '#3a4656'; ctx.lineWidth = 12; ctx.lineCap = 'round';
        ctx.beginPath(); L.tracePath(ctx, P, 0, P.len * sk); ctx.stroke();
        const n = 6, flow = 1 - 0.75 * less;
        for (let i = 0; i < n; i++) {
          const u = ((lt * 0.7 * flow + i / n) % 1);
          if (u > sk) continue;
          const pt = L.pathAt(P, P.len * u);
          L.glowDot(ctx, pt.x, pt.y, 8, AMBER, 0.95 * (0.3 + 0.7 * flow));
        }
        const bright = (1 - 0.8 * less) * sk;
        const bx = 800, by = ty + 26;
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient(bx, by, 0, bx, by, 170);
        g.addColorStop(0, L.rgba(AMBER, 0.6 * bright)); g.addColorStop(1, L.rgba(AMBER, 0));
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(bx, by, 170, 0, TAU); ctx.fill();
        ctx.restore();
        ctx.fillStyle = '#7f8c99'; L.rr(ctx, bx - 18, by - 62, 36, 30, 6); ctx.fill();
        ctx.fillStyle = rgb(L.mixc('#3a4656', '#ffe7a3', bright)); ctx.beginPath(); ctx.arc(bx, by, 36, 0, TAU); ctx.fill();
        ctx.restore();
      }
      battery(ctx, B2[0], B2[1], BW2, BH2, { cut: ap(lt, 0.0, 0.8), ions: ap(lt, 0.3, 0.5), slow: cold * 0.85, frost: cold, lt, glowPlus: 1 - less * 0.8 });
      const ix = B2[0] - BW2 / 2 + 26, iy = B2[1] - BH2 / 2 + 82, cw = (BW2 - 52) / 6;
      L.callout(ctx, { text: lab(sc, 0), ax: ix + cw * 1 + 12, ay: iy + 50, lx: 90, ly: 560, side: 'left', elbow: 'v', color: C.part }, ap(lt, 1.3, 0.6));
      L.callout(ctx, { text: lab(sc, 1), ax: ix + cw * 3.5, ay: iy + 230, lx: 330, ly: 1180, side: 'left', elbow: 'v', color: ICE }, ap(lt, 2.0, 0.6));
      pill(ctx, `${lab(sc, 2)} ↓`, 700, 560, AMBER, ap(lt, 3.5, 0.4), 40);
      snow(ctx, lt + 7.2, 0.55 * cold, 40, 3);
      L.title(ctx, ttl(sc), ap(lt, 0.08, 0.7));
    },
  };

  // ======================= S3: thick oil + starter needs more power =======================
  function gear(ctx, x, y, r, teeth, ang, col, tw = 0.5) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    ctx.fillStyle = col; ctx.beginPath();
    const d = 0.08 * 100 / r;
    for (let i = 0; i < teeth; i++) {
      const a0 = i * TAU / teeth, a1 = a0 + TAU / teeth * tw;
      ctx.lineTo(Math.cos(a0) * r, Math.sin(a0) * r);
      ctx.lineTo(Math.cos(a0 + d) * (r + 16), Math.sin(a0 + d) * (r + 16));
      ctx.lineTo(Math.cos(a1 - d) * (r + 16), Math.sin(a1 - d) * (r + 16));
      ctx.lineTo(Math.cos(a1) * r, Math.sin(a1) * r);
    }
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#141b23'; ctx.beginPath(); ctx.arc(0, 0, r * 0.32, 0, TAU); ctx.fill();
    ctx.restore();
  }
  const S3 = {
    draw(ctx, p, lt, sc) {
      // oil: a thick drop slowly stretching from the dipstick
      const ok = ap(lt, 0.0, 0.5);
      const ox = 190, oy = 540;
      const stretch = E.inOutSine(L.clamp((lt - 0.4) / 3.8));
      const len = 30 + 250 * stretch, dropR = 26 + 6 * stretch;
      ctx.save(); ctx.globalAlpha *= L.clamp(ok * 2);
      ctx.fillStyle = '#9fb3c8'; L.rr(ctx, ox - 10, oy - 20, 20, 150, 8); ctx.fill();
      ctx.fillStyle = '#c9d5e1'; L.rr(ctx, ox - 34, oy - 46, 68, 30, 12); ctx.fill();
      const og = ctx.createLinearGradient(ox, oy + 120, ox, oy + 130 + len);
      og.addColorStop(0, '#c98a1a'); og.addColorStop(1, '#ffb020');
      ctx.fillStyle = og; ctx.shadowColor = L.rgba(AMBER, 0.6); ctx.shadowBlur = 20;
      ctx.beginPath();
      ctx.moveTo(ox - 10, oy + 120);
      ctx.bezierCurveTo(ox - 8, oy + 120 + len * 0.6, ox - 4 - dropR * 0.2, oy + 130 + len - dropR, ox - dropR, oy + 130 + len);
      ctx.arc(ox, oy + 130 + len, dropR, PI, 0, true);
      ctx.bezierCurveTo(ox + 4 + dropR * 0.2, oy + 130 + len - dropR, ox + 8, oy + 120 + len * 0.6, ox + 10, oy + 120);
      ctx.closePath(); ctx.fill(); ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.arc(ox - 9, oy + 122 + len, 7, 0, TAU); ctx.fill();
      ctx.restore();
      frostEdge(ctx, ox - 70, oy - 70, 140, 480, 0.6 * ap(lt, 0.3, 0.6), 11);
      L.callout(ctx, { text: lab(sc, 0), ax: ox + 22, ay: oy + 140 + len * 0.45, lx: 300, ly: 540, side: 'left', elbow: 'h', color: AMBER }, ap(lt, 1.5, 0.6));
      thermo(ctx, 865, 800, 240, -10, ap(lt, 0.0, 0.4));
      // starter pinion vs flywheel ring gear, struggling
      const sk = ap(lt, 2.3, 0.5);
      const fx = 790, fy = 1190, fr = 200, px = 590, py = 1030, pr = 54;
      const effort = L.clamp((lt - 2.6) / 0.4);
      const ang = 0.35 * Math.max(0, lt - 2.6) + 0.04 * Math.sin(lt * 30) * effort;
      ctx.save(); ctx.globalAlpha *= L.clamp(sk * 2);
      ctx.beginPath(); ctx.rect(0, 900, 1080, 360); ctx.clip();
      gear(ctx, fx, fy, fr, 42, -ang * pr / fr, '#5b6878', 0.55);
      ctx.fillStyle = '#2a3442'; ctx.beginPath(); ctx.arc(fx, fy, fr * 0.8, 0, TAU); ctx.fill();
      ctx.fillStyle = '#3f4c5d'; L.rr(ctx, px - 290, py - 66, 230, 132, 32); ctx.fill();
      ctx.strokeStyle = '#9fb3c8'; ctx.lineWidth = 3; L.rr(ctx, px - 290, py - 66, 230, 132, 32); ctx.stroke();
      ctx.fillStyle = '#56657a'; ctx.fillRect(px - 62, py - 14, 60, 28);
      gear(ctx, px, py, pr, 10, ang, '#c9d5e1', 0.5);
      if (effort > 0) {                         // strain marks
        ctx.strokeStyle = L.rgba(RED, 0.85 * effort); ctx.lineWidth = 6; ctx.lineCap = 'round';
        for (let i = 0; i < 3; i++) {
          const a = -2.3 + i * 0.4, j = Math.sin(lt * 26 + i) * 4, cx = px - 175;
          ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * (95 + j), py + Math.sin(a) * (95 + j)); ctx.lineTo(cx + Math.cos(a) * (128 + j), py + Math.sin(a) * (128 + j)); ctx.stroke();
        }
      }
      ctx.restore();
      L.callout(ctx, { text: lab(sc, 1), ax: px - 175, ay: py - 66, lx: 330, ly: 880, side: 'left', elbow: 'v', color: C.part }, ap(lt, 2.75, 0.6));
      // demand meter
      const mk = ap(lt, 3.55, 0.4);
      if (mk > 0) {
        const need = E.outCubic(L.inv(3.7, 4.5, lt));
        ctx.save(); ctx.globalAlpha *= L.clamp(mk * 2);
        const mx = 500, my = 680, mw = 260;
        ctx.fillStyle = '#26303c'; L.rr(ctx, mx, my - 14, mw, 28, 10); ctx.fill();
        ctx.fillStyle = RED; ctx.shadowColor = L.rgba(RED, 0.8); ctx.shadowBlur = 18;
        L.rr(ctx, mx, my - 14, mw * (0.3 + 0.7 * need), 28, 10); ctx.fill(); ctx.shadowBlur = 0;
        ctx.fillStyle = RED;
        ctx.save(); ctx.translate(mx + mw + 30, my); bolt(ctx, 9); ctx.restore();
        ctx.restore();
        pill(ctx, `${lab(sc, 2)} ↑`, 660, 762, RED, ap(lt, 3.85, 0.4), 36);
      }
      L.title(ctx, ttl(sc), ap(lt, 0.08, 0.7));
    },
  };

  // ======================= S4: twist - the damage starts in summer =======================
  function sun(ctx, x, y, r, k, lt) {
    if (k <= 0) return;
    ctx.save(); ctx.translate(x, y); const e = E.outBackS(k); ctx.scale(e, e);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(0, 0, r * 0.5, 0, 0, r * 2.6);
    g.addColorStop(0, 'rgba(255,170,60,0.45)'); g.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r * 2.6, 0, TAU); ctx.fill();
    ctx.restore();
    ctx.rotate(lt * 0.4);
    ctx.strokeStyle = '#ffc04a'; ctx.lineWidth = 10; ctx.lineCap = 'round';
    for (let i = 0; i < 12; i++) {
      const a = i * TAU / 12, l = r * (1.35 + 0.12 * Math.sin(lt * 4 + i));
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * r * 1.15, Math.sin(a) * r * 1.15); ctx.lineTo(Math.cos(a) * l, Math.sin(a) * l); ctx.stroke();
    }
    ctx.fillStyle = '#ffb020'; ctx.shadowColor = 'rgba(255,176,32,0.9)'; ctx.shadowBlur = 40;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
    ctx.restore();
  }
  function seasonDial(ctx, x, y, r, a, k) {     // a: 0 = winter at the top, 1 = summer at the top
    if (k <= 0) return;
    ctx.save(); ctx.globalAlpha *= L.clamp(k * 2); ctx.translate(x, y);
    ctx.fillStyle = 'rgba(10,14,20,0.9)'; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#3a4656'; ctx.lineWidth = 4; ctx.stroke();
    ctx.save(); ctx.rotate(-a * PI);
    ctx.save(); ctx.translate(0, -r * 0.55); ctx.strokeStyle = ICE; ctx.lineWidth = 5; ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) { const b = i * PI / 3; ctx.beginPath(); ctx.moveTo(-Math.cos(b) * 22, -Math.sin(b) * 22); ctx.lineTo(Math.cos(b) * 22, Math.sin(b) * 22); ctx.stroke(); }
    ctx.restore();
    ctx.save(); ctx.translate(0, r * 0.55); ctx.fillStyle = '#ffb020'; ctx.strokeStyle = '#ffb020'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, 14, 0, TAU); ctx.fill();
    for (let i = 0; i < 8; i++) { const b = i * TAU / 8; ctx.beginPath(); ctx.moveTo(Math.cos(b) * 19, Math.sin(b) * 19); ctx.lineTo(Math.cos(b) * 27, Math.sin(b) * 27); ctx.stroke(); }
    ctx.restore();
    ctx.restore();
    ctx.fillStyle = C.white;
    ctx.beginPath(); ctx.moveTo(0, -r - 6); ctx.lineTo(-12, -r - 26); ctx.lineTo(12, -r - 26); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  const T_SUMMER = 1.85, T_HOT = 4.6, T_AGE = 5.9;
  const B4 = [420, 940];
  const S4 = {
    draw(ctx, p, lt, sc) {
      const rew = L.inv(0.3, 1.6, lt);                         // rewind: winter -> summer
      const summer = E.inOutCubic(L.inv(1.0, 2.2, lt));
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const wg = ctx.createRadialGradient(760, 600, 50, 760, 600, 900);
      wg.addColorStop(0, L.rgba(HOT, 0.14 * summer)); wg.addColorStop(1, L.rgba(HOT, 0));
      ctx.fillStyle = wg; ctx.fillRect(0, 0, 1080, 1920);
      ctx.restore();
      if (rew < 1) {                                           // snow flies back up
        ctx.save(); ctx.globalAlpha *= 1 - E.inCubic(rew);
        snow(ctx, 7.2 - rew * 9, 1, 60, 7);
        ctx.restore();
      }
      const ri = ap(lt, 0.25, 0.25) * (1 - ap(lt, 1.7, 0.3));
      if (ri > 0) {                                            // rewind icon
        ctx.save(); ctx.globalAlpha *= ri; ctx.fillStyle = C.white; ctx.translate(560, 600);
        for (let i = 0; i < 2; i++) { ctx.beginPath(); ctx.moveTo(i * 46, -30); ctx.lineTo(i * 46 - 46, 0); ctx.lineTo(i * 46, 30); ctx.closePath(); ctx.fill(); }
        ctx.restore();
      }
      seasonDial(ctx, 740, 600, 82, summer, ap(lt, 0.2, 0.4) * (1 - ap(lt, 2.5, 0.4)));
      sun(ctx, 740, 600, 70, ap(lt, 2.3, 0.6), lt);
      const heat = E.inOutCubic(L.inv(T_SUMMER + 0.5, T_HOT + 0.6, lt));
      const age = E.inOutCubic(L.inv(T_HOT + 0.3, T_AGE + 0.9, lt));
      battery(ctx, B4[0], B4[1], 560, 380, { heat, cut: ap(lt, T_HOT - 0.3, 0.6), ions: 0.6, slow: 0, age, lt, frost: 1 - summer });
      thermo(ctx, 850, 1100, 300, L.lerp(-10, 38, summer * 0.4 + heat * 0.6), ap(lt, 1.6, 0.5));
      // aging meter
      const mk = ap(lt, T_AGE - 0.6, 0.4);
      if (mk > 0) {
        ctx.save(); ctx.globalAlpha *= L.clamp(mk * 2);
        const mx = 120, my = 1222, mw = 600;
        ctx.fillStyle = 'rgba(10,14,20,0.9)'; L.rr(ctx, mx - 24, my - 40, mw + 48, 80, 24); ctx.fill();
        ctx.fillStyle = C.white; ctx.font = `800 38px ${L.FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillText(lab(sc, 1), mx, my + 2);
        const lw = ctx.measureText(lab(sc, 1)).width + 30;
        ctx.fillStyle = '#26303c'; L.rr(ctx, mx + lw, my - 13, mw - lw, 26, 10); ctx.fill();
        ctx.fillStyle = HOT; ctx.shadowColor = L.rgba(HOT, 0.8); ctx.shadowBlur = 16;
        L.rr(ctx, mx + lw, my - 13, (mw - lw) * Math.max(0.06, age), 26, 10); ctx.fill(); ctx.shadowBlur = 0;
        ctx.restore();
      }
      pill(ctx, lab(sc, 0), 740, 726, HOT, ap(lt, T_HOT, 0.4), 38);
      L.title(ctx, ttl(sc), ap(lt, 0.08, 0.7));
    },
  };

  // ======================= S5: short trips barely recharge =======================
  function house(ctx, x, y, s, col) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.fillStyle = col;
    ctx.beginPath(); ctx.moveTo(-42, -10); ctx.lineTo(0, -48); ctx.lineTo(42, -10); ctx.closePath(); ctx.fill();
    ctx.fillRect(-30, -12, 60, 46); ctx.fillStyle = '#0d1117'; ctx.fillRect(-9, 10, 18, 24);
    ctx.restore();
  }
  function shop(ctx, x, y, s, col) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.fillStyle = col;
    ctx.fillRect(-38, -20, 76, 54);
    for (let i = 0; i < 4; i++) { ctx.fillStyle = i % 2 ? col : '#ff8a7a'; ctx.fillRect(-40 + i * 20, -38, 20, 18); }
    ctx.fillStyle = '#0d1117'; ctx.fillRect(-10, 6, 20, 28);
    ctx.restore();
  }
  const ROUTE = L.roundPoly([[230, 820], [230, 690], [520, 690], [520, 850], [700, 850]], 60);
  const S5 = {
    draw(ctx, p, lt, sc) {
      const mk = ap(lt, -0.1, 0.4);
      ctx.save(); ctx.globalAlpha *= L.clamp(mk * 2);
      ctx.fillStyle = 'rgba(159,179,200,0.06)';
      for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { L.rr(ctx, 90 + i * 130, 550 + j * 120, 112, 100, 14); ctx.fill(); }
      ctx.strokeStyle = 'rgba(159,179,200,0.35)'; ctx.lineWidth = 18; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); L.tracePath(ctx, ROUTE, 0, ROUTE.len); ctx.stroke();
      ctx.strokeStyle = AMBER; ctx.lineWidth = 8; ctx.setLineDash([2, 18]);
      ctx.beginPath(); L.tracePath(ctx, ROUTE, 0, ROUTE.len); ctx.stroke(); ctx.setLineDash([]);
      house(ctx, 230, 870, 1.15, C.white);
      shop(ctx, 770, 860, 1.15, C.white);
      ctx.restore();
      // the car goes there and back again in no time
      const u = L.clamp((lt - 0.3) / 2.3), d = u < 0.5 ? u * 2 : 2 - u * 2;
      const pt = L.pathAt(ROUTE, ROUTE.len * E.inOutSine(d));
      L.glowDot(ctx, pt.x, pt.y, 17, AMBER, mk);
      // charge: big drop at the start, small refill while driving
      const start = L.clamp((lt - 0.35) / 0.25), refill = 0.1 * L.clamp((lt - 0.7) / 2.0);
      const charge = 0.74 - 0.3 * start + refill;
      battery(ctx, 250, 1130, 280, 170, { charge, lt });
      // start: red minus, driving: small green plus from the alternator
      if (start > 0) {
        const k = E.outBackS(L.clamp(start * 1.5)) * (1 - ap(lt, 1.4, 0.4));
        ctx.save(); ctx.globalAlpha *= L.clamp(k); ctx.fillStyle = RED; ctx.font = `900 90px ${L.FONT_D}`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.shadowColor = L.rgba(RED, 0.7); ctx.shadowBlur = 24;
        ctx.fillText('−', 430, 1060 - 20 * start); ctx.restore();
      }
      const ak = ap(lt, 1.3, 0.4);
      if (ak > 0) {
        ctx.save(); ctx.globalAlpha *= ak;
        ctx.fillStyle = GREEN; ctx.font = `900 54px ${L.FONT_D}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('+', 440, 1150 - 10 * ((lt * 1.4) % 1));
        ctx.fillStyle = C.white; ctx.font = `800 36px ${L.FONT}`; ctx.textAlign = 'left';
        ctx.fillText(lab(sc, 0), 480, 1152);
        ctx.restore();
      }
      pill(ctx, lab(sc, 1), 250, 1010, GREEN, ap(lt, 0.5, 0.4), 32);
      L.title(ctx, ttl(sc), ap(lt, 0.05, 0.55));
    },
  };

  // ======================= S6: 12.4 V check + CTA + loop =======================
  const T_V = 2.35, T_TEST = 3.15, T_CTA = 4.55;
  function meter(ctx, x, y, volts, k, alarm) {
    if (k <= 0) return;
    ctx.save(); ctx.translate(x, y); const e = E.outBackS(k); ctx.scale(e, e);
    const w = 380, h = 520;
    ctx.fillStyle = '#e8b21a'; L.rr(ctx, -w / 2 - 16, -h / 2 - 16, w + 32, h + 32, 46); ctx.fill();
    ctx.fillStyle = '#1b222b'; L.rr(ctx, -w / 2, -h / 2, w, h, 34); ctx.fill();
    const ok = volts >= 12.4, col = ok ? GREEN : RED;
    ctx.fillStyle = '#0a0f0c'; L.rr(ctx, -w / 2 + 28, -h / 2 + 28, w - 56, 160, 18); ctx.fill();
    ctx.fillStyle = ok ? '#c8ffd8' : '#ffc8c8';
    ctx.shadowColor = L.rgba(col, 0.8); ctx.shadowBlur = alarm ? 26 : 12;
    ctx.font = `900 104px ${L.FONT_D}`; ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic';
    ctx.fillText(de(volts, 2), w / 2 - 74, -h / 2 + 148);
    ctx.font = `800 44px ${L.FONT}`; ctx.fillText('V', w / 2 - 40, -h / 2 + 148); ctx.shadowBlur = 0;
    ctx.fillStyle = '#2a3442'; ctx.beginPath(); ctx.arc(0, 80, 100, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#9fb3c8'; ctx.lineWidth = 4; ctx.stroke();
    ctx.save(); ctx.translate(0, 80); ctx.rotate(-0.5);
    ctx.fillStyle = '#c9d5e1'; L.rr(ctx, -12, -92, 24, 64, 10); ctx.fill(); ctx.restore();
    for (const [sx, c] of [[-105, '#1b222b'], [105, '#d94b3d']]) {
      ctx.fillStyle = c; ctx.beginPath(); ctx.arc(sx, h / 2 - 54, 24, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#9fb3c8'; ctx.lineWidth = 3; ctx.stroke();
    }
    ctx.restore();
  }
  function vScale(ctx, x, y, w, volts, k, sc) {       // 11.8 .. 13.0 V with the 12.4 V mark
    if (k <= 0) return;
    const v0 = 11.8, v1 = 13.0, xv = (v) => x + (v - v0) / (v1 - v0) * w;
    ctx.save(); ctx.globalAlpha *= L.clamp(k * 2);
    ctx.fillStyle = L.rgba(RED, 0.85); L.rr(ctx, x, y - 14, xv(12.4) - x, 28, 10); ctx.fill();
    ctx.fillStyle = L.rgba(GREEN, 0.85); L.rr(ctx, xv(12.4), y - 14, x + w - xv(12.4), 28, 10); ctx.fill();
    ctx.strokeStyle = C.white; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(xv(12.4), y - 30); ctx.lineTo(xv(12.4), y + 30); ctx.stroke();
    ctx.fillStyle = C.white; ctx.font = `800 32px ${L.FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    ctx.fillText('12,4 V', xv(12.4), y + 50);
    ctx.textBaseline = 'bottom';
    ctx.fillStyle = GREEN; ctx.fillText(lab(sc, 1), (xv(12.4) + x + w) / 2, y - 24);
    const px = xv(L.clamp(volts, v0, v1));
    ctx.fillStyle = C.white; ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 10;
    ctx.beginPath(); ctx.moveTo(px, y + 16); ctx.lineTo(px - 14, y + 40); ctx.lineTo(px + 14, y + 40); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  function ctaIcon(ctx, x, y, s, lt) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.fillStyle = '#26303c'; ctx.beginPath(); ctx.arc(0, 0, 70, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#3a4656'; ctx.lineWidth = 6; ctx.stroke();
    const k = 0.9 + 0.1 * Math.sin(lt * 5);
    ctx.fillStyle = AMBER; ctx.shadowColor = L.rgba(AMBER, 0.9); ctx.shadowBlur = 20 * k;
    bolt(ctx, 13 * k);
    ctx.restore();
  }
  const S6 = {
    draw(ctx, p, lt, sc) {
      const D = sc.dur;
      const cta = L.clamp((lt - T_CTA) / 0.4);
      const loopK = L.clamp((lt - (D - 0.45)) / 0.45);
      const lk = 1 - cta;
      const volts = 12.72 - 0.42 * E.inOutCubic(L.inv(0.6, T_V, lt));
      const alarm = lt > T_V;
      ctx.save();
      ctx.globalAlpha *= 0.35 + 0.65 * lk;
      const BX = 610, BY = 1110, BW = 420, BH = 240;
      battery(ctx, BX, BY, BW, BH, { lt });
      const mx = 280, my = 790;
      const lk2 = ap(lt, 0.2, 0.6);
      if (lk2 > 0) {                                     // probe leads to the terminals
        ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = 9;
        for (const [sx, tx, col] of [[mx - 105, BX - BW * 0.3, '#56657a'], [mx + 105, BX + BW * 0.3, '#e0574a']]) {
          const P = L.mkPath(L.roundPoly([[sx, my + 206], [sx, my + 250], [tx, my + 250], [tx, BY - BH / 2 - 54]], 30));
          ctx.strokeStyle = col; ctx.beginPath(); L.tracePath(ctx, P, 0, P.len * lk2); ctx.stroke();
        }
        ctx.restore();
      }
      meter(ctx, mx, my, volts, ap(lt, 0.0, 0.5), alarm);
      vScale(ctx, 520, 640, 320, volts, ap(lt, 0.9, 0.5), sc);
      const pk = alarm ? 1 + 0.08 * L.wobble(lt - T_V, 2.2, 4) : 1;
      ctx.save(); ctx.translate(680, 520); ctx.scale(pk, pk); ctx.translate(-680, -520);
      pill(ctx, lab(sc, 0), 680, 520, C.part, ap(lt, 0.3, 0.5), 36);
      ctx.restore();
      chip(ctx, lab(sc, 2), 520, 800, RED, ap(lt, T_TEST, 0.4), lt);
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
      const hits = [[st0('S1') + T_BAT, 14, 7], [st0('S3') + 2.6, 8, 4], [st0('S4') + 1.0, 10, 6], [st0('S6') + T_V, 10, 7]];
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
      const fl = [[st0('S1') + T_BAT, 0.14, 9, '#ff4d4d'], [st0('S4') + 1.0, 0.16, 7, '#ffd9a0'], [st0('S6') + T_V, 0.1, 9, '#ff4d4d']];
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
    'S1>S2': { type: 'zoom', ca: [DON[0], DON[1] + 10], cb: [B2[0], B2[1]] },
    'S2>S3': { type: 'wipe' },
    'S3>S4': { type: 'fade' },
    'S4>S5': { type: 'wipe' },
    'S5>S6': { type: 'zoom', ca: [250, 1130], cb: [610, 1110] },
  };
  window.SCENES = { S1, S2, S3, S4, S5, S6 };
})();
