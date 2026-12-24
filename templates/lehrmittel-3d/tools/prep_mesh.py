"""Any downloaded model (.glb) -> light mesh asset for the collection: split into connected parts, decimate, ambient occlusion per vertex, pack.
Setup once, in its own environment:  python3 -m venv /tmp/mesh && /tmp/mesh/bin/pip install numpy scipy trimesh fast_simplification embreex
  /tmp/mesh/bin/python -I prep_mesh.py model.glb --list                                   # shows the parts with size and position
  /tmp/mesh/bin/python -I prep_mesh.py model.glb --out anim/assets/tier.js --name tier --parts body=0:90000 horn=3,4:14000
In the scene: P.geo(ASSETS.tier.body) + P.plaster({...}) or LM.fur(geo, {...}) for hair. Downloaded files are untrusted: run with -I, only mesh data is read.
Licence: take CC0 or CC BY only, keep author + title + link for the caption."""
import argparse, base64, json, numpy as np, trimesh, fast_simplification as fs
a = argparse.ArgumentParser(); a.add_argument("glb"); a.add_argument("--list", action="store_true"); a.add_argument("--out"); a.add_argument("--name", default="mesh"); a.add_argument("--parts", nargs="*", default=[]); a.add_argument("--rays", type=int, default=64); a = a.parse_args()
sc = trimesh.load(a.glb, process=False)
m = trimesh.util.concatenate([sc.geometry[g].copy().apply_transform(M) for n in sc.graph.nodes_geometry for M, g in [sc.graph.get(n)]]) if isinstance(sc, trimesh.Scene) else sc
m.visual = trimesh.visual.ColorVisuals(m); m.merge_vertices(merge_tex=True, merge_norm=True)
cc = sorted(trimesh.graph.connected_components(m.face_adjacency, min_len=50), key=len, reverse=True)
if a.list or not a.parts:
    for i, c in enumerate(cc[:60]): v = m.vertices[np.unique(m.faces[c])]; print(i, len(c), "faces", v.min(0).round(3).tolist(), v.max(0).round(3).tolist())
    raise SystemExit
P = {}
for s in a.parts:
    k, r = s.split("="); ids, n = r.split(":"); q = m.submesh([np.concatenate([cc[int(i)] for i in ids.split(",")])], append=True); q.merge_vertices(merge_tex=True, merge_norm=True)
    v, f = fs.simplify(q.vertices.astype(np.float32), q.faces.astype(np.int32), target_count=min(int(n), len(q.faces) - 10)); q = trimesh.Trimesh(v, f, process=True); trimesh.repair.fix_normals(q); P[k] = q
al = trimesh.util.concatenate(list(P.values())); D = .17 * float(np.max(al.extents)); r = np.random.default_rng(3); b = lambda x: base64.b64encode(x.tobytes()).decode(); out = {}
for k, q in P.items():
    n = q.vertex_normals; h = np.zeros(len(n))
    for _ in range(a.rays):
        d = r.normal(size=(len(n), 3)); d /= np.linalg.norm(d, axis=1)[:, None]; d += n * 1.001; d /= np.linalg.norm(d, axis=1)[:, None]; o = q.vertices + n * D * .012
        loc, ir, _t = al.ray.intersects_location(o, d, multiple_hits=False); z = np.full(len(n), 9e9); z[ir] = np.linalg.norm(loc - o[ir], axis=1); h += np.clip(z / D, 0, 1)
    h /= a.rays; lo, hi = q.vertices.min(0), q.vertices.max(0)
    out[k] = dict(lo=lo.tolist(), hi=hi.tolist(), p=b(np.round((q.vertices - lo) / (hi - lo + 1e-9) * 65535).astype(np.uint16)), n=b(np.round(n * 127).astype(np.int8)), a=b(np.round(h * 255).astype(np.uint8)), i=b(q.faces.astype(np.uint32))); print(k, len(q.faces), "faces, mean light", h.mean().round(2), lo.round(3), hi.round(3))
open(a.out, "w").write(f"(window.ASSETS=window.ASSETS||{{}}).{a.name}=" + json.dumps(out) + ";\n")
