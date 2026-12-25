/* echt.js - realism kit (window.E): scenes lit by a real 360 degree photograph instead of invented lamps.
   E.studio(scene, 'yaris', {turn, blur}) sets surroundings, reflections and background; E.shot(ctx, w, sc, {...}) exposes (dim: .2 = the room lights turned down, for flames and lamps); lightTurn turns only the lights. Every exposure uses 2 of 2n lights
   that were read out of the photograph (median cut), each with its own shadow: soft, coloured, physically consistent. Mirrors see their neighbours (E.probe).
   Light captures: assets/hdri/*.js, made with tools/hdri.py from Poly Haven (CC0). Add the ones you need to index.html. */
(function () {
  const T = THREE, K = window.K, P = window.P, R = K.renderer, V = K.V, TAU = Math.PI * 2, hs = (i, k) => L.hash(i, k), E = window.E = {}, C = T.ShaderChunk, memo = {}, once = (k, f) => memo[k] || (memo[k] = f());
  const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const rep = (k, a, b) => { if (!C[k].includes(a)) throw new Error('echt.js: shader piece changed: ' + k); C[k] = C[k].split(a).join(b); };
  // ---------------------------------------------------------------- shading: diffuse only from the shadowed lights, gloss only from the photograph, darkened where the lights do not reach
  C.lights_physical_pars_fragment = 'float gVis = 0., gVisN = 0., gSv = 1.;\n' + C.lights_physical_pars_fragment;
  C.lights_fragment_begin = C.lights_fragment_begin.replace(/directLight\.color \*= (\( directLight\.visible && receiveShadow \) \? getShadow\( directionalShadowMap[^;]+);/, (m, x) => `
    #ifdef REAL
      gSv = ${x}; directLight.color *= gSv; if (dot(geometryNormal, directLight.direction) > .02) { gVis += gSv; gVisN += 1.; }
    #else
      ${m}
    #endif`);
  rep('lights_fragment_maps', 'irradiance += getIBLIrradiance( geometryNormal );', `
    #ifdef REAL
      irradiance += getIBLIrradiance( geometryNormal )*realFill;
    #else
      irradiance += getIBLIrradiance( geometryNormal );
    #endif`);
  C.lights_fragment_maps += `
    #if defined( REAL ) && defined( RE_IndirectSpecular )
      { float so = realFill > .5 ? 1. : mix(realOcc, 1., gVisN > 0. ? gVis/gVisN : .5); radiance *= so; clearcoatRadiance *= so; }
    #endif`;
  C.lights_fragment_end += `
    #ifdef REAL
      reflectedLight.directSpecular = vec3(0.);
      #ifdef USE_CLEARCOAT
        clearcoatSpecularDirect = vec3(0.);
      #endif
    #endif`;
  const U = E.u = { realFill: { value: 0 }, tS: { value: null }, tM: { value: null }, tG: { value: null } };

  // ---------------------------------------------------------------- wear textures
  const tex = (c, srgb) => { const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = T.SRGBColorSpace; return t; };
  const scratches = () => once('scr', () => { const c = cv(1024, 1024), g = c.getContext('2d'); g.fillStyle = '#808080'; g.fillRect(0, 0, 1024, 1024); for (let i = 0; i < 900; i++) { const x = hs(i, 1) * 1024, y = hs(i, 2) * 1024, a = hs(i, 3) * TAU, l = 30 + 340 * hs(i, 4) ** 3, k = hs(i, 5); g.strokeStyle = k > .35 ? `rgba(20,20,20,${.10 + .5 * hs(i, 6) ** 3})` : `rgba(255,255,255,${.08 + .3 * hs(i, 6) ** 3})`; g.lineWidth = .7 + 1.3 * hs(i, 7) ** 4; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * .5 + 14 * (hs(i, 8) - .5), y + Math.sin(a) * l * .5, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); } return tex(c); });
  const grain = () => once('grn', () => { const S = 512, c = cv(S, S), g = c.getContext('2d'), N = 1500, px = [], im = g.createImageData(S, S), G = 32, cell = Array.from({ length: G * G }, () => []); for (let i = 0; i < N; i++) { const p = [hs(i, 21) * S, hs(i, 22) * S]; px.push(p); cell[(p[1] / S * G | 0) * G + (p[0] / S * G | 0)].push(p); }   // moulded leather grain: cells with grooves between them
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { let a = 1e9, b = 1e9; const cx = x / S * G | 0, cy = y / S * G | 0; for (let j = -2; j < 3; j++) for (let i = -2; i < 3; i++) for (const p of cell[((cy + j + G) % G) * G + (cx + i + G) % G]) { let dx = Math.abs(p[0] - x), dy = Math.abs(p[1] - y); dx = Math.min(dx, S - dx); dy = Math.min(dy, S - dy); const d = Math.hypot(dx, dy); if (d < a) { b = a; a = d; } else if (d < b) b = d; } const v = Math.min(1, (b - a) / 4.2), h = Math.round(255 * (1 - (1 - v) ** 2)), q = (y * S + x) * 4; im.data[q] = im.data[q + 1] = im.data[q + 2] = h; im.data[q + 3] = 255; } g.putImageData(im, 0, 0); return tex(c); });

  // o: colour, metal, rough + scr (scratch depth), smu (fingerprints and grease: uneven gloss), gr (moulded grain depth), gk (grain scale), dust, sk (scale), occ
  E.mat = (o = {}) => { const { scr = .0006, smu = .18, gr = 0, gk = 1.2, dust = 0, sk = .8, occ = .10, metal = 0, rough = .5, color = 0x888888, dustC = 0xb9ab95, ...rest } = o, m = new T.MeshPhysicalMaterial({ color, metalness: metal, roughness: rough, ...rest }); m.defines.REAL = 1;
    m.onBeforeCompile = (s) => { U.tS.value = scratches(); U.tM.value = P.tex('mottle'); U.tG.value = grain(); Object.assign(s.uniforms, U, { kS: { value: new T.Vector4(scr, smu, gr, gk) }, kD: { value: new T.Vector2(dust, sk) }, realOcc: { value: occ }, dustC: { value: new T.Color(dustC) } });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO, vON, vWN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO = position; vON = normal; vWN = mat3(modelMatrix)*normal;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vO, vON, vWN; uniform sampler2D tS, tM, tG; uniform vec4 kS; uniform vec2 kD; uniform vec3 dustC; uniform float realFill, realOcc; vec3 tw; float gM, gS, gDu;
        float tri(sampler2D t, vec3 p){ return texture2D(t, p.yz).r*tw.x + texture2D(t, p.xz).r*tw.y + texture2D(t, p.xy).r*tw.z; }
        float hgt(){ float h = (tri(tS, vO*kD.y)-.5)*kS.x*8.; if (kS.z > 0.) h += tri(tG, vO*kS.w)*kS.z; return h; }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        tw = pow(abs(normalize(vON)), vec3(6.)); tw /= tw.x+tw.y+tw.z; gM = tri(tM, vO*.37)*.6 + tri(tM, vO*1.13+.3)*.4; gS = tri(tS, vO*kD.y); diffuseColor.rgb *= .94 + .12*gM; gDu = kD.x*smoothstep(.15, .95, normalize(vWN).y*.75 + gM*.55); diffuseColor.rgb = mix(diffuseColor.rgb, dustC, gDu);`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + (gM-.5)*kS.y*1.6 + abs(gS-.5)*min(kS.y, kS.x*300.)*.8 + gDu*.5, .02, 1.);').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= 1.-gDu*.9;')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { float h = hgt(); vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition); vec3 r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1); vec3 gr = sign(det)*(dFdx(h)*r1 + dFdy(h)*r2); normal = normalize(abs(det)*normal - gr); }`); };
    m.customProgramCacheKey = () => 'echt'; return m; };
  E.M = { zink: () => once('zink', () => E.mat({ color: 0xc3c4bf, metal: 1, rough: .34, scr: .0004, smu: .16, sk: .42 })), stahl: () => once('stahl', () => E.mat({ color: 0xa9abad, metal: 1, rough: .27, scr: .0007, smu: .26, sk: .5 })), sinter: () => once('sinter', () => E.mat({ color: 0x6d6b68, metal: 1, rough: .5, gr: .0016, gk: 5, smu: .3 })),
    chrom: () => once('chrom', () => E.mat({ color: 0xe9ebee, metal: 1, rough: .045, scr: .00012, smu: .05, sk: .9, occ: .35 })), pom: () => once('pom', () => E.mat({ color: 0xe7e3d6, rough: .40, scr: .0005, smu: .14, sheen: .3, sheenRoughness: .6, sheenColor: new T.Color(1, .95, .85) })),
    gelb: () => once('gelb', () => E.mat({ color: 0xe0a01c, rough: .38, scr: .0006, smu: .14 })), schwarz: () => once('schwarz', () => E.mat({ color: 0x17181a, rough: .46, scr: .0002, smu: .18, gr: .0006, gk: 4, dust: .05 })), narbe: () => once('narbe', () => E.mat({ color: 0x232428, rough: .56, gr: .0042, gk: 1.5, smu: .10, dust: .05 })),
    rot: () => once('rot', () => E.mat({ color: 0xb8160f, rough: .33, scr: .0006, smu: .12, clearcoat: .25, clearcoatRoughness: .3 })) };

  // seat belt webbing: herringbone woven from polyester yarn (height -> normal map, dark gaps, silky gloss)
  E.webbing = (color = 0x24252a) => once('web' + color, () => { const W = 1024, H = 512, B = 7, cw = W / 84, ch = H / 32, h = new Float32Array(W * H), sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const e = Math.min(x, W - 1 - x) / W, col = x / cw | 0, fx = x / cw - col, band = Math.floor(x / W * B), dir = band % 2 ? 1 : -1, row = (y / ch + dir * col * .5) / 4, f = row - Math.floor(row), over = sm(0, .16, f) * (1 - sm(.70, .86, f)), prof = Math.sqrt(Math.max(0, 1 - (2 * fx - 1) ** 2 * .96)), fil = .06 * Math.sin((fx * 5 + f * 1.5) * TAU); h[y * W + x] = (prof * (.35 + .65 * over) * (1 + fil)) * (e < .03 ? .7 + 10 * e : 1); }
    const n = cv(W, H), g = n.getContext('2d'), im = g.createImageData(W, H), c = cv(W, H), gc = c.getContext('2d'), ic = gc.createImageData(W, H), S = 2.6; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const q = y * W + x, dx = (h[y * W + (x + 1) % W] - h[y * W + (x + W - 1) % W]) * S, dy = (h[(y + 1) % H * W + x] - h[(y + H - 1) % H * W + x]) * S, l = Math.hypot(dx, dy, 1); im.data[q * 4] = 127.5 - 127.5 * dx / l; im.data[q * 4 + 1] = 127.5 + 127.5 * dy / l; im.data[q * 4 + 2] = 127.5 + 127.5 / l; im.data[q * 4 + 3] = 255; const v = 70 + 185 * Math.min(1, h[q] * 1.05); ic.data[q * 4] = ic.data[q * 4 + 1] = ic.data[q * 4 + 2] = v; ic.data[q * 4 + 3] = 255; } g.putImageData(im, 0, 0); gc.putImageData(ic, 0, 0);
    const N = tex(n), M = tex(c, true); for (const t of [N, M]) t.repeat.set(1, 2); return E.mat({ color, map: M, normalMap: N, normalScale: new T.Vector2(1, 1), rough: .52, scr: 0, smu: .10, dust: .05, sheen: .8, sheenRoughness: .38, sheenColor: new T.Color(.20, .21, .24), side: T.DoubleSide }); });

  // ---------------------------------------------------------------- the photograph
  const un = (s) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new Uint32Array(u.buffer); };
  const e9 = (o, roll = 0) => { let d = o.raw || (o.raw = un(o.d)); if (roll) { const q = new Uint32Array(d.length), k = ((roll % o.w) + o.w) % o.w; for (let y = 0; y < o.h; y++) for (let x = 0; x < o.w; x++) q[y * o.w + (x + k) % o.w] = d[y * o.w + x]; d = q; } const t = new T.DataTexture(d, o.w, o.h, T.RGBFormat, T.UnsignedInt5999Type); t.colorSpace = T.LinearSRGBColorSpace; t.wrapS = T.RepeatWrapping; t.minFilter = t.magFilter = T.LinearFilter; t.mapping = T.EquirectangularReflectionMapping; t.needsUpdate = true; return t; };
  const im = (src, f) => new Promise((ok, no) => { const i = new Image(); i.onload = () => { f(i); ok(); }; i.onerror = no; i.src = src; }), AS = window.ASSETS || {}, maps = (o) => ['diff', 'nor', 'arm'].filter(k => typeof o[k] === 'string').map(k => im(o[k], i => o[k] = i));
  E.ready = Promise.all([...Object.values(AS.pano || {}).map(o => im(o.jpg, i => o.img = i)), ...Object.values(AS.surf || {}).flatMap(maps), ...Object.values(AS.model || {}).flatMap(m => m.mats.flatMap(maps))]);
  // real objects and surfaces (tools/ph_model.py, Poly Haven, CC0). E.model('covered_car', {only: name => true, mat: {…}}), E.surface('asphalt_02', [4, 4], {…})
  const tx = (i, srgb, flip, rep) => { if (!i) return null; const t = new T.Texture(i); t.flipY = flip; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = T.SRGBColorSpace; if (rep) t.repeat.set(...rep); t.needsUpdate = true; return t; };
  const pbr = (o, flip, rep, x) => { const a = tx(o.arm, false, flip, rep); return E.mat({ color: 0xffffff, map: tx(o.diff, true, flip, rep), normalMap: tx(o.nor, false, flip, rep), normalScale: new T.Vector2(1, flip ? 1 : -1), roughnessMap: a, metalnessMap: a, rough: 1, metal: 1, scr: 0, smu: 0, ...x }); };
  E.surface = (n, rep, x = {}) => once('surf' + n + rep, () => pbr(AS.surf[n], true, rep, x));
  E.model = (n, o = {}) => { const g = new T.Group(), D = AS.model[n], f = (b, C) => { const s = atob(b), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return new C(u.buffer); }; for (const m of D.meshes) { if (o.only && !o.only(m.n, m)) continue; const q = new T.BufferGeometry(); q.setAttribute('position', new T.BufferAttribute(f(m.pos, Float32Array), 3)); q.setAttribute('normal', new T.BufferAttribute(f(m.nor, Float32Array), 3)); q.setAttribute('uv', new T.BufferAttribute(f(m.uv, Float32Array), 2)); q.setIndex(new T.BufferAttribute(f(m.idx, Uint32Array), 1)); const x = K.mesh(q, once(`mod${n}${m.mat}`, () => pbr(D.mats[m.mat], false, null, o.mat || {}))); x.name = m.n; g.add(x); } return g; };
  // large clear title: E.title(ctx, ['WOHER WEISS', 'DEIN *GURT*'], {y, a: seconds since start, size})
  E.title = (ctx, ls, o = {}) => { const f = o.size || 104, a = o.a == null ? 9 : o.a, s = 1 + .06 * Math.exp(-14 * a) * Math.cos(22 * a); ctx.save(); ctx.translate(o.x || 540, o.y || 330); ctx.scale(s, s); ctx.font = `850 ${f}px "Libre Franklin"`; ctx.letterSpacing = '-2.5px'; ctx.textAlign = 'left'; ctx.lineJoin = 'round'; ls.forEach((l, i) => { const w = l.split(' '), p = w.map(q => q.replace(/\*/g, '')), sp = ctx.measureText(' ').width; let x = -(p.reduce((q, r) => q + ctx.measureText(r).width, 0) + sp * (p.length - 1)) / 2; p.forEach((q, k) => { ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 34; ctx.shadowOffsetY = 6; ctx.strokeStyle = 'rgba(8,9,11,.88)'; ctx.lineWidth = f * .12; ctx.strokeText(q, x, i * f * 1.04); ctx.shadowColor = 'transparent'; ctx.fillStyle = w[k].includes('*') ? '#ffc61a' : '#fff'; ctx.fillText(q, x, i * f * 1.04); x += ctx.measureText(q).width + sp; }); }); ctx.restore(); };
  // median cut: m groups of equal energy; each becomes one light
  const cutLights = (name, turn, m) => once(`L${name}${turn}${m}`, () => { const a = turn * TAU, ds = ASSETS.hdri[name].dirs.map(([x, y, z, r, g, b]) => ({ p: [x * Math.cos(a) - z * Math.sin(a), y, x * Math.sin(a) + z * Math.cos(a)], c: [r, g, b], e: r * .2126 + g * .7152 + b * .0722 })), sum = (g) => g.reduce((q, d) => q + d.e, 0); let G = [ds];
    while (G.length < m) { G.sort((x, y) => sum(y) * spread(y) - sum(x) * spread(x)); const g = G.shift(); let ax = 0, bw = -1; for (let k = 0; k < 3; k++) { const v = g.map(d => d.p[k]), w = Math.max(...v) - Math.min(...v); if (w > bw) { bw = w; ax = k; } } g.sort((x, y) => x.p[ax] - y.p[ax]); const half = sum(g) / 2; let s = 0, i = 0; while (i < g.length - 1 && s < half) s += g[i++].e; i = Math.max(1, i); G.push(g.slice(0, i), g.slice(i)); }
    function spread(g) { if (g.length < 2) return 0; let w = 0; for (let k = 0; k < 3; k++) { const v = g.map(d => d.p[k]); w = Math.max(w, Math.max(...v) - Math.min(...v)); } return .15 + w; }
    const o = G.map(g => { const e = sum(g) || 1, d = V(0, 0, 0); g.forEach(q => d.addScaledVector(V(...q.p), q.e / e)); return { d: d.normalize(), c: [0, 1, 2].map(k => g.reduce((s, q) => s + q.c[k], 0)) }; }); return o.map((v, i) => [hs(i, 77), v]).sort((x, y) => x[0] - y[0]).map(v => v[1]); });
  const BG = (o) => new T.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { t: { value: o.t }, s: { value: o.s || null }, box: { value: new T.Vector4(...(o.box || [0, 0, 0, 0])) }, on: { value: o.s ? 1 : 0 }, M: { value: new T.Matrix3() }, pr: { value: new T.Vector2() }, turn: { value: o.turn || 0 }, I: { value: 1 }, df: { value: 0 }, seed: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){ u = position.xy; gl_Position = vec4(position.xy, 1., 1.); }', fragmentShader: `
    varying vec2 u; uniform sampler2D t, s; uniform vec4 box; uniform mat3 M; uniform vec2 pr; uniform float on, turn, I, df, seed;
    vec3 look(vec2 q){ vec3 d = normalize(M*vec3(q, -1.)); vec2 e = vec2(atan(d.z, d.x)/6.2831853 + .5 - turn, asin(clamp(d.y, -1., 1.))/3.14159265 + .5); if (on > .5) { vec2 k = vec2(fract(e.x - box.x)/(box.z-box.x), (1.-e.y-box.y)/(box.w-box.y)); if (k.x < 1. && k.y > 0. && k.y < 1.) return (exp2(textureLod(s, vec2(k.x, 1.-k.y), 0.).rgb*12.)-1.)/64.; } return textureLod(t, vec2(fract(e.x), e.y), 0.).rgb; }
    void main(){ vec2 q = u/pr; vec3 c = vec3(0.); if (df <= 0.) c = look(q); else for (int i=0;i<10;i++){ float a = seed + float(i)*2.39996, r = sqrt((float(i)+.5)/10.)*df; c += look(q + vec2(cos(a), sin(a))*r)*.1; } gl_FragColor = vec4(c*I, 1.); }` });
  // o.turn 0..1 rotates the room, o.blur: 0 = sharp (needs the pano asset), 2.2 or 5 = out of focus
  E.studio = (s, name, o = {}) => { P.studio(s, { window: false }); const turn = o.turn || 0, H = ASSETS.hdri[name], bl = o.blur == null ? 2.2 : o.blur; s.environment = once(`env${name}${turn}`, () => { const pm = new T.PMREMGenerator(R), t = e9(H, Math.round(turn * H.w)); return pm.fromEquirectangular(t).texture; });
    const pa = !bl && ASSETS.pano && ASSETS.pano[name], b = bl ? H.blur[bl.toFixed(1)] || H.blur[String(bl)] : H, m = BG({ t: once(`bg${name}${bl}`, () => e9(b)), turn, box: pa ? pa.box : null, s: pa ? once('pa' + name, () => { const x = new T.Texture(pa.img); x.wrapS = T.ClampToEdgeWrapping; x.minFilter = x.magFilter = T.LinearFilter; x.generateMipmaps = false; x.needsUpdate = true; return x; }) : null });
    const q = new T.Mesh(new T.PlaneGeometry(2, 2), m); q.frustumCulled = false; q.renderOrder = -10; q.onBeforeRender = (r, sc, c) => { m.uniforms.M.value.setFromMatrix4(c.matrixWorld); const e = c.projectionMatrix.elements; m.uniforms.pr.value.set(e[0], e[5]); }; s.add(q); s.userData.E = { name, turn, bg: m }; return s; };
  // mirror for a small shiny part: sees its real neighbours
  let cube = null, pmrem = null, last = null; E.probe = (s, pos, hide, mats) => { if (!cube) { cube = new T.CubeCamera(.02, 60, new T.WebGLCubeRenderTarget(256, { type: T.HalfFloatType })); pmrem = new T.PMREMGenerator(R); } const L0 = s.userData.L, I = [L0.sun.intensity, L0.sky.intensity, L0.hemi.intensity], ac = R.autoClear, sh = R.shadowMap.autoUpdate; L0.sun.intensity = L0.sky.intensity = L0.hemi.intensity = 0; U.realFill.value = .62; s.environmentIntensity = 1; R.shadowMap.autoUpdate = false; hide.forEach(h => h.visible = false); cube.position.copy(pos); s.updateMatrixWorld(true); cube.update(R, s); hide.forEach(h => h.visible = true); U.realFill.value = 0; R.shadowMap.autoUpdate = sh; [L0.sun.intensity, L0.sky.intensity, L0.hemi.intensity] = I; R.autoClear = ac; const t = pmrem.fromCubemap(cube.renderTarget.texture); mats.forEach(m => { m.envMap = t.texture; m.envMapIntensity = 1; m.needsUpdate = !last; }); if (last) last.dispose(); last = t; };
  const N0 = +(new URLSearchParams(location.search).get('n') || 16);
  E.shot = (ctx, w, sc, o = {}) => { const e = w.s.userData.E, n = o.n || N0; const dim = o.dim == null ? 1 : o.dim; e.bg.uniforms.I.value = (o.bg == null ? 1 : o.bg) * dim; e.bg.uniforms.df.value = o.defocus || 0; U.realFill.value = 0;
    if (o.pose && o.probe) o.pose(sc.t); if (o.probe) E.probe(w.s, ...o.probe());
    P.shot(ctx, { scene: w.s, camera: w.cam, t: sc.t, n, focus: w.cam.userData.d, ap: .04, gloss: 1, exposure: 1, sat: 1.10, con: 1.14, grain: .016, vig: .22, ...o, gloss: (o.gloss == null ? 1 : o.gloss) * dim, lights: cutLights(e.name, e.turn + (o.lightTurn || 0), 2 * n).map(q => dim === 1 ? q : ({ d: q.d, c: q.c.map(v => v * dim) })), each: (i) => { e.bg.uniforms.seed.value = i * 2.4 / Math.max(1, n) * 6.1; } }); };
  E.cv = cv; E.tex = tex; E.once = once;
})();
