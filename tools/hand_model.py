#!/usr/bin/env python3
"""hand_model.py IN.glb OUT.js [--levels 2] : rigged hand (25 WebXR joints) -> window.HAND for parts/roentgen.js.
Welds the seams, smooths with Loop subdivision (skin weights go along) and stores positions in cm, 4 weights per vertex, bind poses.
Source of the model: npm @webxr-input-profiles/assets 1.0.20, dist/profiles/generic-hand/right.glb, MIT, Copyright (c) 2019 Amazon."""
import argparse, base64, json, struct
import numpy as np
ap = argparse.ArgumentParser(); ap.add_argument("src"); ap.add_argument("dst"); ap.add_argument("--levels", type=int, default=2); a = ap.parse_args()
b = open(a.src, "rb").read(); n = struct.unpack("<I", b[12:16])[0]; j = json.loads(b[20:20 + n]); B = b[20 + n + 8:]
def acc(i):
    q = j["accessors"][i]; v = j["bufferViews"][q["bufferView"]]; o = v.get("byteOffset", 0) + q.get("byteOffset", 0); c = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}[q["type"]]; t = {5126: "<f4", 5123: "<u2", 5121: "u1", 5125: "<u4"}[q["componentType"]]
    x = np.frombuffer(B, t, q["count"] * c, o).reshape(-1, c); return x / np.iinfo(x.dtype).max if q.get("normalized") else x
pr = j["meshes"][0]["primitives"][0]; A = pr["attributes"]; P = acc(A["POSITION"]).astype(float) * 100; J = acc(A["JOINTS_0"]).astype(int); Wt = acc(A["WEIGHTS_0"]).astype(float); F = acc(pr["indices"]).astype(int).reshape(-1, 3)
sk = j["skins"][0]; nj = len(sk["joints"]); W = np.zeros((len(P), nj)); np.add.at(W, (np.repeat(np.arange(len(P)), 4), J.ravel()), Wt.ravel())
_, first, inv = np.unique(np.round(P * 1e3).astype(int), axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); P, W, F = P[first], W[first], inv[F]; F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]
X = np.hstack([P, W])
for _ in range(a.levels):                              # Loop subdivision
    E = np.sort(np.vstack([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1); u, ei = np.unique(E, axis=0, return_inverse=True); ei = ei.ravel(); m = len(F); op = np.concatenate([F[:, 2], F[:, 0], F[:, 1]])
    s = np.zeros((len(u), X.shape[1])); np.add.at(s, ei, X[op]); cnt = np.bincount(ei); assert (cnt == 2).all(), "mesh is not closed"
    new = .375 * (X[u[:, 0]] + X[u[:, 1]]) + .125 * s; ns = np.zeros_like(X); np.add.at(ns, u[:, 0], X[u[:, 1]]); np.add.at(ns, u[:, 1], X[u[:, 0]]); d = np.bincount(u.ravel(), minlength=len(X)); be = (.625 - (.375 + .25 * np.cos(2 * np.pi / d)) ** 2) / d
    X2 = X * (1 - d * be)[:, None] + ns * be[:, None]; o = len(X); e = ei.reshape(3, m) + o; F = np.vstack([np.c_[F[:, 0], e[0], e[2]], np.c_[F[:, 1], e[1], e[0]], np.c_[F[:, 2], e[2], e[1]], np.c_[e[0], e[1], e[2]]]); X = np.vstack([X2, new])
P, W = X[:, :3], X[:, 3:]; k = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, k, 1); w /= w.sum(1, keepdims=True)
def mat(nd):
    x, y, z, q = nd.get("rotation", [0, 0, 0, 1]); M = np.eye(4); M[:3, :3] = [[1 - 2 * (y * y + z * z), 2 * (x * y - z * q), 2 * (x * z + y * q)], [2 * (x * y + z * q), 1 - 2 * (x * x + z * z), 2 * (y * z - x * q)], [2 * (x * z - y * q), 2 * (y * z + x * q), 1 - 2 * (x * x + y * y)]]; M[:3, 3] = np.array(nd.get("translation", [0, 0, 0])) * 100; return M
bind = []
for q, i in enumerate(sk["joints"]):
    I = acc(sk["inverseBindMatrices"])[q].reshape(4, 4).T.astype(float).copy(); M = np.linalg.inv(I); M[:3, 3] *= 100; bind.append([round(float(v), 6) for v in M.T.ravel()]); d = np.abs(M - mat(j["nodes"][i])).max()
    if d > .05: print("bind pose differs from the node", j["nodes"][i]["name"], round(d, 3))
e = lambda x, t: base64.b64encode(np.asarray(x).astype(t).tobytes()).decode()
open(a.dst, "w").write("/* hand model: npm @webxr-input-profiles/assets 1.0.20 (generic-hand/right.glb), MIT License, Copyright (c) 2019 Amazon; welded and subdivided by tools/hand_model.py */\nwindow.HAND = " + json.dumps(dict(n=len(P), p=e(P, "<f4"), j=e(k, "u1"), w=e(w, "<f4"), f=e(F, "<u4"), names=[j["nodes"][i]["name"] for i in sk["joints"]], bind=bind)) + ";\n")
print(len(P), "vertices", len(F), "triangles", "size", P.min(0).round(2), P.max(0).round(2))
