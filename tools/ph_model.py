#!/usr/bin/env python3
"""ph_model.py ASSET OUT.js [--res 1k] [--tex 1024] [--dir CACHE] [--texture]: a Poly Haven model (CC0, real scanned or hand-made objects without brands) as a JS asset.
window.ASSETS.model[ASSET] = {meshes: [{n, pos, nor, uv, idx, m, mat}], mats: [{diff, nor, arm}]}; build it with E.model('ASSET') from parts/echt.js. --texture: a surface (asphalt, wood …) as ASSETS.surf[ASSET], use E.surface('ASSET', repeat). Run with python3 -I."""
import base64, io, json, os, struct, sys, urllib.request
import numpy as np
from PIL import Image

a = sys.argv[1:]; g = lambda k, d: a[a.index(k) + 1] if k in a else d
name, out, res, size = a[0], a[1], g("--res", "1k"), int(g("--tex", 1024)); cache = os.path.join(g("--dir", "/tmp/ph_model"), name); os.makedirs(cache, exist_ok=True)
def get(u, to=None):
    if to and os.path.exists(to): return open(to, "rb").read()
    assert u.startswith(("https://api.polyhaven.com/", "https://dl.polyhaven.org/")); b = urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "reel-tools/1.0"}), timeout=120).read()
    if to: os.makedirs(os.path.dirname(to), exist_ok=True); open(to, "wb").write(b)
    return b
if "--texture" in a:
    F = json.loads(get(f"https://api.polyhaven.com/files/{name}")); o = {}
    for k, q in (("diff", "Diffuse"), ("nor", "nor_gl"), ("arm", "arm")):
        im = Image.open(io.BytesIO(get(F[q][res]["jpg"]["url"], os.path.join(cache, k + ".jpg")))).convert("RGB"); im.thumbnail((size, size), Image.LANCZOS); b = io.BytesIO(); im.save(b, "JPEG", quality=88); o[k] = "data:image/jpeg;base64," + base64.b64encode(b.getvalue()).decode()
    open(out, "w").write("(window.ASSETS=window.ASSETS||{}).surf=window.ASSETS.surf||{};window.ASSETS.surf[%s]=%s;\n" % (json.dumps(name), json.dumps(o))); print(name, round(os.path.getsize(out) / 1e6, 1), "MB"); sys.exit()
f = json.loads(get(f"https://api.polyhaven.com/files/{name}"))["gltf"][res]["gltf"]; G = json.loads(get(f["url"], os.path.join(cache, "m.gltf"))); files = {}
for k, v in f["include"].items():
    assert ".." not in k and not k.startswith("/"); files[k] = get(v["url"], os.path.join(cache, k))
BUF = [files[b["uri"]] for b in G["buffers"]]; CT = {5121: np.uint8, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}; NC = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}
def acc(i):
    A = G["accessors"][i]; v = G["bufferViews"][A["bufferView"]]; t, n = CT[A["componentType"]], NC[A["type"]]; o = v.get("byteOffset", 0) + A.get("byteOffset", 0); st = v.get("byteStride", 0); sz = np.dtype(t).itemsize * n
    if st and st != sz: return np.stack([np.frombuffer(BUF[v["buffer"]], t, n, o + st * k) for k in range(A["count"])])
    return np.frombuffer(BUF[v["buffer"]], t, A["count"] * n, o).reshape(-1, n)
def mat(n):
    if "matrix" in n: return np.array(n["matrix"], float).reshape(4, 4).T
    M = np.eye(4); x, y, z, w = n.get("rotation", [0, 0, 0, 1]); M[:3, :3] = np.array([[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)], [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)], [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]]) @ np.diag(n.get("scale", [1, 1, 1])); M[:3, 3] = n.get("translation", [0, 0, 0]); return M
b64 = lambda x: base64.b64encode(x.tobytes()).decode(); mesh = []
def walk(i, P):
    n = G["nodes"][i]; M = P @ mat(n)
    if "mesh" in n:
        for p in G["meshes"][n["mesh"]]["primitives"]:
            A = p["attributes"]; pos = acc(A["POSITION"]) @ M[:3, :3].T + M[:3, 3]; nor = acc(A["NORMAL"]) @ np.linalg.inv(M[:3, :3]); nor /= np.maximum(1e-9, np.linalg.norm(nor, axis=1, keepdims=True)); uv = acc(A["TEXCOORD_0"]).astype(np.float32) if "TEXCOORD_0" in A else np.zeros((len(pos), 2), np.float32)
            mesh.append(dict(n=n.get("name", ""), pos=b64(pos.astype(np.float32)), nor=b64(nor.astype(np.float32)), uv=b64(uv), idx=b64(acc(p["indices"]).astype(np.uint32)), mat=p.get("material", 0), box=[pos.min(0).round(4).tolist(), pos.max(0).round(4).tolist()]))
    for c in n.get("children", []): walk(c, M)
for i in G["scenes"][G.get("scene", 0)]["nodes"]: walk(i, np.eye(4))
def img(t):
    if t is None: return None
    im = Image.open(io.BytesIO(files[G["images"][G["textures"][t["index"]]["source"]]["uri"]])).convert("RGB"); im.thumbnail((size, size), Image.LANCZOS); b = io.BytesIO(); im.save(b, "JPEG", quality=90); return "data:image/jpeg;base64," + base64.b64encode(b.getvalue()).decode()
mats = []
for m in G["materials"]:
    p = m.get("pbrMetallicRoughness", {}); mats.append(dict(n=m.get("name", ""), diff=img(p.get("baseColorTexture")), arm=img(p.get("metallicRoughnessTexture")), nor=img(m.get("normalTexture")), alpha=m.get("alphaMode", "OPAQUE")))
open(out, "w").write("(window.ASSETS=window.ASSETS||{}).model=window.ASSETS.model||{};window.ASSETS.model[%s]=%s;\n" % (json.dumps(name), json.dumps(dict(meshes=mesh, mats=mats), separators=(",", ":"))))
print(name, [(m["n"], m["box"], m["mat"]) for m in mesh], "mats", [m["n"] for m in mats], round(os.path.getsize(out) / 1e6, 1), "MB")
