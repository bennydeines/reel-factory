/* scenes.js - 3D start example (runs as is; replace the world and the shots for your reel).
   draw(ctx, p, lt, sc): p = scene progress 0..1, lt = seconds since scene start, sc.t = global time, sc.labels / sc.onscreen from script.json.
   RULES
   - Everything is a pure function of t (frames are rendered by parallel workers). Random = L.hash(i, seed), never Math.random().
   - Build a world once per worker (lazy), animate only in `pose(x)`; x is the sub-frame time when motion blur (mb) is on.
   - 1 unit = about 10 cm works well with K.stage. Text safe zone: y 230-1440, x 60-850; captions sit at y 1330, title at y 268.
   - Quality list and budget (render time!): docs/QUALITAET.md. Ready parts: parts/engine.js (Engine.build), parts/drivetrain.js (Drive.*: clutch, gearbox, differential, wheels, x-ray car).
     Full examples: content/2026-12-22-viertakt/scenes.js, content/2026-12-22-auto-bauen/scenes.js (whole car: car(), poseCar())
   TOOLS  K.mesh/cyl/box/lathe/extrude/tubeGeo/gear/spring/instances  K.csg(base, [['sub'|'add'|'and', mesh], ...])  K.M.* materials
          K.points/dust/sprite  K.camPath(cam, [[t, pos, look, fov]], t, {shake})  K.project(vec3, cam) -> screen x, y for L.callout */
(function () {
  const C = L.COL, T = K.T, V = K.V, cl = L.clamp;
  const lab = (sc, i) => String((sc.labels || [])[i] || '').replace(/\*/g, '');
  const ap = (t, t0, d = .6) => cl((t - t0) / d);

  // ---- world: a gear pair on two shafts, on a dark studio floor
  let _w = null;
  const world = () => { if (_w) return _w;
    const s = K.stage({ floorY: -1.3, shadow: 3, glow: 1.2 }), pair = new T.Group(); s.add(pair);
    const holes = (n, r, R) => Array.from({ length: n }, (_, i) => K.circle(Math.cos(i / n * L.TAU) * R, Math.sin(i / n * L.TAU) * R, r));
    const mk = (x, r, teeth, mat) => { const g = new T.Group(); g.position.x = x; g.add(K.gear(r, teeth, .16, .34, mat, { holes: holes(6, r * .17, r * .56) })); g.add(K.cyl(r * .3, .46, K.M.aluMach, { r: [Math.PI / 2, 0, 0] })); g.add(K.cyl(r * .17, 1.5, K.M.polished, { r: [Math.PI / 2, 0, 0] })); pair.add(g); return g; };
    const a = mk(-.62, 1.0, 24, K.M.steel), b = mk(.98, .5, 12, K.M.brass), d = K.dust(90, [5, 4, 4, -1.2]); s.add(d);
    return _w = { s, a, b, d, cam: K.cam(30) }; };

  function shot(ctx, t, keys, o = {}) { const w = world();
    K.shot(ctx, { scene: w.s, camera: w.cam, t, mb: o.mb, dof: o.dof || null, exposure: 1.05, bloom: { strength: .15, threshold: 3.2 },
      pose: (x) => { w.a.rotation.z = x * 1.2; w.b.rotation.z = -x * 2.4 + Math.PI / 12; w.d.userData.pose(x); K.camPath(w.cam, keys, x, { shake: o.shake || 0 }); } });
    return w; }
  // dark band behind the title so it stays readable on bright metal
  function head(ctx, title, k) { const g = ctx.createLinearGradient(0, 120, 0, 480); g.addColorStop(0, 'rgba(4,7,14,0)'); g.addColorStop(.35, 'rgba(4,7,14,.7)'); g.addColorStop(1, 'rgba(4,7,14,0)'); ctx.fillStyle = g; ctx.fillRect(0, 120, 1080, 360); L.title(ctx, title, k, { size: 92 }); }
  const call = (ctx, cam, p3, o, k) => { const q = K.project(p3, cam); L.callout(ctx, { ax: q[0], ay: q[1], size: 38, ...o }, k); };

  // ---- shots: a new view every 2-4 s, camera always moving a little
  const VIEWS = [[[-3.4, 1.7, 8.6], [1.6, 1.0, 7.2]], [[2.6, .9, 4.6], [1.0, .5, 3.8]], [[-4.6, 3.0, 5.6], [-2.4, 1.8, 6.6]]];
  const SCENES = {};
  for (let i = 0; i < 8; i++) { const [p0, p1] = VIEWS[i % VIEWS.length];                   // S1 .. S8 (TL exists only inside draw)
    SCENES['S' + (i + 1)] = { draw(ctx, p, lt, sc) {
      const w = shot(ctx, sc.t, [[sc.start, p0, [.1, 0, 0], 32], [sc.end, p1, [.1, 0, 0], 30]]);
      head(ctx, sc.onscreen || '', i ? .15 + ap(lt, 0, .5) : 1);               // first frame: title is already complete
      if (lab(sc, 0)) call(ctx, w.cam, V(.98, .5, .2), { lx: 830, ly: 1130, side: 'right', elbow: 'v', text: lab(sc, 0), color: C.fluid }, ap(lt, .4, .5));
    } }; }
  window.SCENES = SCENES;
  window.SCENE_TRANS = {};                                                     // default: hard cut; e.g. { 'S1>S2': { type: 'flash', color: '#bfe0ff' } }
})();
