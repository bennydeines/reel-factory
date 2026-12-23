"""Own surfaces from numpy noise (no third-party material): table wood, slate board, brushed plaster, chipped enamel, kraft paper. -> assets/tex.js"""
import numpy as np, base64, io, json, sys
from PIL import Image
rng = np.random.default_rng(7); S = 2048
def fbm(s, beta=2., ax=1., ay=1., lo=0):              # tileable noise, 1/f^beta, stretched by ax, ay
    f = np.fft.fftfreq(s) * s; fx, fy = np.meshgrid(f * ax, f * ay); r = np.hypot(fx, fy); r[0, 0] = 1
    sp = np.fft.fft2(rng.standard_normal((s, s))) * r ** (-beta / 2 - .0) * (r > lo); x = np.fft.ifft2(sp).real; return (x - x.mean()) / x.std()
def lut(v, stops):
    v = np.clip(v, 0, 1); xs = [a for a, _ in stops]; cs = np.array([[int(c[i:i + 2], 16) for i in (1, 3, 5)] for _, c in stops], float)
    return np.stack([np.interp(v, xs, cs[:, k]) for k in range(3)], -1)
def enc(a, q=90):
    im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)); f = io.BytesIO(); im.save(f, 'JPEG', quality=q, subsampling=0); return 'data:image/jpeg;base64,' + base64.b64encode(f.getvalue()).decode()
out = {}
# ---- table: five boards of old beech, oiled dark, with pores, scratches, ink and ring stains
y, x = np.mgrid[0:S, 0:S] / S; NB = 5; col = np.zeros((S, S, 3)); hgt = np.zeros((S, S)); bid = np.minimum((y * NB).astype(int), NB - 1)
warp = fbm(S, 4.2, 2.2, 1) * .035; warp2 = fbm(S, 3., 4., .5) * .0035; fib = fbm(S, 1.1, 1, .03); fib2 = fbm(S, .6, 1, .012); big = fbm(S, 3)
for b in range(NB):
    m = bid == b; cx, cy = rng.uniform(-.4, 1.4), rng.uniform(-.55, .55) + (1 if rng.random() < .5 else -.6)
    r = np.hypot((x - cx) * .10, (y - (b + .5) / NB) * 1.3 - cy * .5 + warp + warp2) * 34 + rng.uniform(0, 9)
    ring = r % 1; late = np.exp(-((ring - .86) / .13) ** 2) * .9 + ring * .35
    v = .50 - .30 * late + .055 * fib + .035 * fib2 + rng.uniform(-.07, .07) + .03 * big
    col[m] = lut(v, [(0, '#2a1a10'), (.25, '#4d3220'), (.5, '#7a5538'), (.75, '#9c7450'), (1, '#b89068')])[m]; hgt[m] = (.5 - .25 * late + .1 * fib2)[m]
pore = (fbm(S, .25, 1, .045) > 2.3); col[pore] *= .62; hgt[pore] -= .5
e = np.abs(((y * NB + .5) % 1) - .5) / NB * S; gap = np.exp(-(e / 2.6) ** 2); col *= (1 - .85 * gap)[..., None]; hgt -= 1.6 * gap
sc = np.zeros((S, S))
from PIL import ImageDraw, ImageFilter
im = Image.new('L', (S, S)); dr = ImageDraw.Draw(im)
for i in range(120):
    a = rng.normal(0, .5) + (np.pi / 2 if rng.random() < .15 else 0); l = rng.exponential(170) + 15; px, py = rng.uniform(0, S, 2); k = rng.normal(0, .06)
    pts = [(px + np.cos(a + k * t) * l * t, py + np.sin(a + k * t) * l * t) for t in np.linspace(0, 1, 9)]; dr.line(pts, fill=int(rng.uniform(40, 190)), width=int(rng.choice([1, 1, 1, 2, 3])))
sc = np.asarray(im.filter(ImageFilter.GaussianBlur(.7)), float) / 255; col = col * (1 - .1 * sc[..., None]) + np.array([188, 158, 124]) * (.42 * sc[..., None]); hgt -= .5 * sc
for cx, cy, R, dk in [(.70, .30, .085, .30), (.22, .71, .10, .22)]:                                   # cup rings
    rr = np.hypot(x - cx, y - cy) + .0016 * fbm(S, 2.4); q = np.exp(-((rr - R) / .0032) ** 2) * np.clip(.6 + .5 * fbm(S, 3), 0, 1) + .12 * (rr < R); col *= (1 - dk * q)[..., None]
col *= (1 + .05 * big)[..., None]
out['wood'] = enc(col); rough = 118 + 26 * fib2 + 24 * fbm(S, 2.6) + 60 * sc + 60 * gap; out['woodH'] = enc(128 + 60 * (hgt - hgt.mean()), 88); out['woodR'] = enc(rough[::2, ::2], 85)
# ---- slate board with wiped chalk
s = 1024; w = fbm(s, 2.6, 1, .35); w2 = fbm(s, 1.5, .5, .1); v = .30 + .10 * w + .06 * w2 + .02 * fbm(s, .5)
c = lut(v, [(0, '#1d2723'), (.3, '#2b3731'), (.6, '#46534b'), (1, '#7e8981')]); out['board'] = enc(c, 92)
# ---- plaster: thousands of short brush strokes in changing directions + pinholes (height)
im = Image.new('L', (s * 3, s * 3), 128); dr = ImageDraw.Draw(im, 'L'); dirn = fbm(s, 3.4)
lay = np.full((s, s), 128.); acc_ = np.zeros((s, s))
for k in range(5):
    im = Image.new('L', (s, s), 128); dr = ImageDraw.Draw(im)
    for i in range(2600):
        px, py = rng.uniform(0, s, 2); an = dirn[int(py), int(px)] * .9 + k * .35 + rng.normal(0, .15); l = rng.uniform(14, 70); cv_ = rng.normal(0, .35); v = int(np.clip(rng.normal(128, 34), 0, 255))
        for ox in (-s, 0, s):
            for oy in (-s, 0, s):
                if -90 < px + ox < s + 90 and -90 < py + oy < s + 90: dr.line([(px + ox + np.cos(an + cv_ * q) * l * q, py + oy + np.sin(an + cv_ * q) * l * q) for q in (0, .25, .5, .75, 1)], fill=v, width=int(rng.choice([1, 2, 2, 3, 5])))
    acc_ += np.asarray(im.filter(ImageFilter.GaussianBlur(.9 + .5 * k)), float) - 128
b2 = fbm(s, 1.4); pin = Image.new('L', (s, s)); dr = ImageDraw.Draw(pin)
for i in range(300): r = rng.exponential(1.2) + .6; px, py = rng.uniform(0, s, 2); dr.ellipse([px - r, py - r, px + r, py + r], fill=int(rng.uniform(90, 255)))
pin = np.asarray(pin.filter(ImageFilter.GaussianBlur(.6)), float); out['plaster'] = enc(128 + .62 * acc_ + 8 * b2 - .5 * pin, 93)
# ---- mottling for painted surfaces, enamel chips, paper fibres, fine grain
out['mottle'] = enc(128 + 34 * fbm(s, 2.4), 90)
ch = fbm(s, 1.9); out['chips'] = enc(255 * np.clip((ch - 1.75) * 5, 0, 1), 92)
p = 232 + 7 * fbm(s, 1.1) + 5 * fbm(s, .2); out['paper'] = enc(p, 92)
json.dump(out, open('/dev/null', 'w')); open(sys.argv[1], 'w').write('(window.ASSETS=window.ASSETS||{}).tex=' + json.dumps(out) + ';\n')
Image.fromarray(np.clip(col, 0, 255).astype(np.uint8)).resize((900, 900)).save(sys.argv[2])
