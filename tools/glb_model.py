#!/usr/bin/env python3
"""glb_model.py IN.glb OUT.js NAME --body "Hatchback Body" [--wheel Wheel] [--tex 2048] : one car out of a GLB pack as a JS asset with separate wheels. Run with python3 -I (downloaded files are untrusted data).
window.ASSETS.car[NAME] = {body: [{n, pos, nor, uv, idx, mat, box}], wheels: [{at: [x, y, z], mesh}], mats: {name: {diff, arm, color}}}; metres, x = width, y = up, z = length. Used by parts/allrad.js (CAR.car). Mind the licence of the model and credit it in the caption."""
import base64, io, json, struct, sys, os
import numpy as np
from PIL import Image

a = sys.argv[1:]; g = lambda k, d: a[a.index(k) + 1] if k in a else d
src, out, name, body, wh, size = a[0], a[1], a[2], g("--body", ""), g("--wheel", "Whe"), int(g("--tex", 2048)); B = open(src, "rb").read(); assert B[:4] == b"glTF"
n = struct.unpack("<I", B[12:16])[0]; G = json.loads(B[20:20 + n]); BIN = B[28 + n:]; CT = {5121: np.uint8, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}; NC = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}
def acc(i):
    A = G["accessors"][i]; v = G["bufferViews"][A["bufferView"]]; t, k = CT[A["componentType"]], NC[A["type"]]; o = v.get("byteOffset", 0) + A.get("byteOffset", 0); sz = np.dtype(t).itemsize * k; st = v.get("byteStride", sz)
    return np.lib.stride_tricks.as_strided(np.frombuffer(BIN, np.uint8, (A["count"] - 1) * st + sz, o), (A["count"], sz), (st, 1)).copy().view(t).reshape(-1, k)
def mat(m): return np.array(m["matrix"], float).reshape(4, 4).T if "matrix" in m else np.eye(4)
N = []
def walk(i, P):
    q = G["nodes"][i]; M = P @ mat(q); N.append((q, M))
    for c in q.get("children", []): walk(c, M)
for r in G["scenes"][G.get("scene", 0)]["nodes"]: walk(r, np.eye(4))
C = np.array([[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0], [0, 0, 0, 1]], float) * [[.001], [.001], [.001], [1]]      # body space in mm (x, length, up) -> metres (x, up, -length)
b64 = lambda x: base64.b64encode(x.tobytes()).decode(); mats = {}
def img(t):
    if t is None: return None
    v = G["bufferViews"][G["images"][G["textures"][t["index"]]["source"]]["bufferView"]]; o = v.get("byteOffset", 0); im = Image.open(io.BytesIO(BIN[o:o + v["byteLength"]])).convert("RGB"); im.thumbnail((size, size), Image.LANCZOS); b = io.BytesIO(); im.save(b, "JPEG", quality=92); return "data:image/jpeg;base64," + b64(np.frombuffer(b.getvalue(), np.uint8))
def meshes(q, T):
    o = []
    for c in [q] + [G["nodes"][k] for k in q.get("children", [])]:
        if "mesh" not in c: continue
        for p in G["meshes"][c["mesh"]]["primitives"]:
            A = p["attributes"]; pos = acc(A["POSITION"]) @ T[:3, :3].T + T[:3, 3]; nor = acc(A["NORMAL"]) @ np.linalg.inv(T[:3, :3]); nor /= np.maximum(1e-9, np.linalg.norm(nor, axis=1, keepdims=True)); uv = acc(A["TEXCOORD_0"]).astype(np.float32); m = G["materials"][p["material"]]
            if m["name"] not in mats: r = m.get("pbrMetallicRoughness", {}); mats[m["name"]] = dict(diff=img(r.get("baseColorTexture")), arm=img(r.get("metallicRoughnessTexture")), color=r.get("baseColorFactor", [1, 1, 1, 1]))
            o.append(dict(n=c.get("name", ""), pos=b64(pos.astype(np.float32)), nor=b64(nor.astype(np.float32)), uv=b64(uv), idx=b64(acc(p["indices"]).astype(np.uint32)), mat=m["name"], box=[pos.min(0).round(3).tolist(), pos.max(0).round(3).tolist()]))
    return o
bq, bM = next((q, M) for q, M in N if q.get("name") == body); inv = np.linalg.inv(bM); W = []
for q, M in N:
    if q.get("name", "").startswith(wh) and "children" in q: T = C @ inv @ M; W.append((np.linalg.norm(T[[0, 2], 3]), T[:3, 3].round(4).tolist(), q, T))
W = sorted(W, key=lambda w: w[0])[:4]; wheels = []
for _, at, q, T in W: T = T.copy(); T[:3, 3] = 0; wheels.append(dict(at=at, mesh=meshes(q, T)))
o = dict(body=meshes(bq, C), wheels=wheels, mats=mats)
open(out, "w").write("(window.ASSETS=window.ASSETS||{}).car=window.ASSETS.car||{};window.ASSETS.car[%s]=%s;\n" % (json.dumps(name), json.dumps(o, separators=(",", ":"))))
print(name, [(m["n"], m["mat"], m["box"]) for m in o["body"]], [w["at"] for w in wheels], list(mats), round(os.path.getsize(out) / 1e6, 1), "MB")
