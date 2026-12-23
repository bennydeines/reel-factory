#!/usr/bin/env node
// sim_fall.mjs OUT.js '{"n":33,"a":0.165,...}' : real rigid-body physics (Rapier, Apache-2.0) for things that tumble onto the table and the brain model.
// Writes window.SIM.<name> = {n, frames:[[x,y,z,qx,qy,qz,qw]*n, ...]} at 12 pictures/s. Needs: npm i @dimforge/rapier3d-compat (in work/sim), run with RAPIER=/path/to/node_modules
import { createRequire } from 'module'; import fs from 'fs'; import path from 'path';
const req = createRequire(path.join(process.env.RAPIER || process.cwd(), 'x.js')), R = req('@dimforge/rapier3d-compat'); await R.init();
const o = Object.assign({ name: 'fall', n: 33, a: .165, seed: 3, pour: [-.45, 1.5], secs: 4.5, h: [3.2, 4.6], rx: .95, rz: .75, cx: 0, cz: .1, brain: null, spin: 7, mu: .9, e: .06, ad: 1.6 }, JSON.parse(process.argv[3] || '{}'));
let s = o.seed * 7919 + 13; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
const w = new R.World({ x: 0, y: -9.81 * 1.15, z: 0 }), DT = 1 / 240; w.timestep = DT;
w.createCollider(R.ColliderDesc.cuboid(9, .5, 9).setTranslation(0, -.5, 0).setFriction(o.mu).setRestitution(o.e));
if (o.brain) {   // compound of hulls: each half of the model, cerebellum and stem (points of brain.glb)
  const b = fs.readFileSync(o.brain.glb), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n)), bin = b.subarray(28 + n), [px, py, pz] = o.brain.p, q = o.brain.ry || 0, e = o.brain.tilt || 0, [sy, cy, sx, cx] = [Math.sin(q / 2), Math.cos(q / 2), Math.sin(e / 2), Math.cos(e / 2)];
  const body = w.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(px, py, pz).setRotation({ x: cy * sx, y: sy * cx, z: -sy * sx, w: cy * cx }));
  for (const m of j.meshes) { if (/white|deep|insula|callosum|nerve/.test(m.name)) continue; const ac = j.accessors[m.primitives[0].attributes.POSITION], bv = j.bufferViews[ac.bufferView], st = bv.byteStride || 12, of = (bv.byteOffset || 0) + (ac.byteOffset || 0), pts = [];
    for (let i = 0; i < ac.count; i += 7) for (let k = 0; k < 3; k++) pts.push(bin.readFloatLE(of + i * st + k * 4));
    const h = R.ColliderDesc.convexHull(new Float32Array(pts)); if (h) w.createCollider(h.setFriction(o.mu).setRestitution(o.e), body); }
}
const B = []; for (let i = 0; i < o.n; i++) { const t0 = o.pour[0] + (o.pour[1] - o.pour[0]) * (i + rnd() * .6) / o.n, r = Math.sqrt(rnd()), an = rnd() * 6.283; B.push({ t0, p: [o.cx + r * Math.cos(an) * o.rx, o.h[0] + rnd() * (o.h[1] - o.h[0]), o.cz + r * Math.sin(an) * o.rz], av: [rnd() - .5, rnd() - .5, rnd() - .5].map(v => v * o.spin), b: null }); }
const frames = [], T0 = Math.min(0, o.pour[0]) - .75, steps = Math.round((o.secs - T0) / DT); let next = 0;     // the pour starts before picture 0, so things are already in the air
for (let k = 0; k <= steps; k++) { const t = T0 + k * DT;
  for (const c of B) if (!c.b && t >= c.t0 - .55) { c.b = w.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(...c.p).setAngvel({ x: c.av[0], y: c.av[1], z: c.av[2] }).setLinvel(0, -1.5, 0).setCcdEnabled(true).setAngularDamping(o.ad).setLinearDamping(.05)); w.createCollider(R.ColliderDesc.roundCuboid(o.a * .93, o.a * .93, o.a * .93, o.a * .07).setDensity(1).setFriction(o.mu).setRestitution(o.e), c.b); }
  if (t >= next / 12 - 1e-6) { frames.push(B.flatMap(c => { if (!c.b) return [0, -9, 0, 0, 0, 0, 1]; const p = c.b.translation(), q = c.b.rotation(); return [p.x, p.y, p.z, q.x, q.y, q.z, q.w].map(v => +v.toFixed(4)); })); next++; }
  w.step(); }
fs.writeFileSync(process.argv[2], `window.SIM = window.SIM || {}; window.SIM.${o.name} = ${JSON.stringify({ n: o.n, a: o.a, frames })};\n`);
const L = frames[frames.length - 1], f0 = frames[0]; const cnt = (f, g) => { let c = 0; for (let i = 0; i < o.n; i++) if (g(f[i * 7], f[i * 7 + 1], f[i * 7 + 2])) c++; return c; };
console.log(`${frames.length} pictures; picture 0: ${cnt(f0, (x, y) => y > -5)} spawned, ${cnt(f0, (x, y) => y > .4)} in the air; end: ${cnt(L, (x, y) => y > .25)} lying on others or on the brain, spread x ${Math.min(...Array.from({ length: o.n }, (_, i) => L[i * 7])).toFixed(1)}..${Math.max(...Array.from({ length: o.n }, (_, i) => L[i * 7])).toFixed(1)}`);
