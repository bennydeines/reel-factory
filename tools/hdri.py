#!/usr/bin/env python3
"""hdri.py IN.hdr OUT.js NAME [--size 1024] [--blur 2.2,5] [--wb 0.8] [--preview OUT.jpg] | --crop u0,v0,u1,v1: a real 360 degree light capture (Poly Haven, CC0) as a JS asset for parts/echt.js.
Packs the picture as RGB9E5 (window.ASSETS.hdri[NAME] = {w, h, d: base64, dirs: importance-sampled light directions}). Run with python3 -I."""
import base64, json, sys
import numpy as np


def read_hdr(path):
    f = open(path, "rb"); assert f.readline().startswith(b"#?")
    while f.readline().strip(): pass
    a = f.readline().split(); h, w = int(a[1]), int(a[3]); b = np.frombuffer(f.read(), np.uint8); out = np.zeros((h, w, 4), np.uint8); i = 0
    for y in range(h):
        assert b[i] == 2 and b[i + 1] == 2; i += 4
        for c in range(4):
            x = 0
            while x < w:
                n = int(b[i]); i += 1
                if n > 128: out[y, x:x + n - 128, c] = b[i]; i += 1; x += n - 128
                else: out[y, x:x + n, c] = b[i:i + n]; i += n; x += n
    e = np.ldexp(1.0, out[..., 3].astype(int) - 136)[..., None]
    return (out[..., :3] * e).astype(np.float32)


def shrink(x, w):
    k = x.shape[1] // w
    return x if k <= 1 else x[: x.shape[0] // k * k, : w * k].reshape(x.shape[0] // k, k, w, k, 3).mean((1, 3))


def rgb9e5(x):
    m = np.clip(x, 0, 65408).max(-1); e = np.maximum(-16, np.floor(np.log2(np.maximum(m, 1e-9)))) + 16; d = np.exp2(e - 24)
    up = np.floor(m / d + .5) >= 512; e = np.where(up, e + 1, e); d = np.exp2(e - 24)[..., None]
    q = np.minimum(np.floor(np.clip(x, 0, 65408) / d + .5), 511).astype(np.uint32)
    return (e.astype(np.uint32) << 27) | (q[..., 2] << 18) | (q[..., 1] << 9) | q[..., 0]


def lights(x, n=256):
    """n directions, drawn in proportion to brightness x solid angle (stratified); colour = energy each one carries (irradiance units)"""
    s = shrink(x, 256); h, w, _ = s.shape; th = (np.arange(h) + .5) / h * np.pi; sa = (np.sin(th) * (np.pi / h) * (2 * np.pi / w))[:, None]; L = s @ [.2126, .7152, .0722]
    L0 = L + .25 * L.mean(); p = (L0 * sa).ravel(); P = p.sum(); c = np.cumsum(p) / P; r = np.random.default_rng(4); out = []
    for i in range(n):
        k = min(int(np.searchsorted(c, (i + r.random()) / n)), h * w - 1); y, z = divmod(k, w); ph = (z + r.random()) / w * 2 * np.pi; t = (y + r.random()) / h * np.pi
        d = (-np.cos(ph) * np.sin(t), np.cos(t), -np.sin(ph) * np.sin(t)); e = s[y, z] * float(sa[y, 0]) / (p[k] / P) / n      # matches three.js equirectUv: u = atan(z, x)/2pi + .5
        out.append([round(float(v), 5) for v in (*d, *e)])
    return [out[i] for i in r.permutation(n)]


def tonemap(x, ex=None):
    ex = ex or .18 / np.exp(np.log(x @ [.2126, .7152, .0722] + 1e-4).mean()); y = x * ex; y = y * (2.51 * y + .03) / (y * (2.43 * y + .59) + .14)
    return (np.clip(y, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)


def bokeh(x, deg):
    """out-of-focus version of the panorama: true disc blur of the light (not of the picture), so lamps turn into discs"""
    h, w, _ = x.shape; r = deg / 360 * w; yy, xx = np.mgrid[-h:h, -w // 2:w - w // 2]; k = np.clip(r + .5 - np.hypot(yy, xx), 0, 1); k /= k.sum(); K = np.fft.rfft2(np.fft.ifftshift(k)); pad = np.concatenate([x, x[::-1]], 0)
    return np.stack([np.fft.irfft2(np.fft.rfft2(pad[..., c]) * K, s=k.shape)[:h] for c in range(3)], -1).clip(0).astype(np.float32)


def logjpg(x, q=93):
    """sharp part of a panorama as a small JPEG with logarithmic brightness: v = log2(1 + 64 x) / 12"""
    import io
    from PIL import Image
    b = io.BytesIO(); Image.fromarray((np.clip(np.log2(1 + 64 * x) / 12, 0, 1) * 255 + .5).astype(np.uint8)).save(b, "JPEG", quality=q, subsampling=0); return "data:image/jpeg;base64," + base64.b64encode(b.getvalue()).decode()


if __name__ == "__main__":
    a = sys.argv; g = lambda k, d: a[a.index(k) + 1] if k in a else d
    x = read_hdr(a[1])
    if "--wb" in a:                                 # neutral white balance (0..1): takes out the colour cast of lamps
        m = np.exp(np.log(x + 1e-3).mean((0, 1))); x = (x * (m @ [.2126, .7152, .0722] / m) ** float(g("--wb", 1))).astype(np.float32)
    if "--tint" in a: x = (x * np.array([float(v) for v in g("--tint", "1,1,1").split(",")], np.float32)).astype(np.float32)      # after --wb: warmer or cooler, e.g. 1.12,1,.82
    if "--preview" in a:
        from PIL import Image
        Image.fromarray(tonemap(shrink(x, 1024))).save(g("--preview", ""), quality=88)
    if "--crop" in a:                               # --crop u0,v0,u1,v1 (0..1, v from the top; u1 may pass 1): sharp piece for shots where the room is recognisable
        u0, v0, u1, v1 = map(float, g("--crop", "").split(",")); h, w, _ = x.shape; c = np.take(x, np.arange(int(u0 * w), int(u1 * w)), 1, mode="wrap")[int(v0 * h):int(v1 * h)]
        open(a[2], "w").write("(window.ASSETS=window.ASSETS||{}).pano=Object.assign(ASSETS.pano||{},{" + json.dumps(a[3]) + ":" + json.dumps({"box": [u0, v0, u1, v1], "jpg": logjpg(c)}) + "});\n"); print(c.shape); sys.exit()
    if a[2] != "-":
        y = shrink(x, int(g("--size", 1024))); d = base64.b64encode(rgb9e5(y[::-1]).tobytes()).decode()
        open(a[2], "w").write("(window.ASSETS=window.ASSETS||{}).hdri=Object.assign(ASSETS.hdri||{},{" + json.dumps(a[3]) + ":" + json.dumps({"w": y.shape[1], "h": y.shape[0], "dirs": lights(x, 1024), "d": d, "blur": {k: (lambda b: {"w": b.shape[1], "h": b.shape[0], "d": base64.b64encode(rgb9e5(b[::-1]).tobytes()).decode()})(bokeh(shrink(x, 1024), k)) for k in map(float, g("--blur", "2.2,5").split(","))}}) + "});\n")
