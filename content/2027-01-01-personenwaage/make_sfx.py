#!/usr/bin/env python3
"""Sound design Personenwaage: bare feet on tile, racing digits, screws out, hollow box, metal creaks, tiny current that slows down, rubber duck, silence on the Moon."""
import os, subprocess, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "pipeline"))
from sfx_lib import *  # noqa: F401,F403
HERE = os.path.dirname(os.path.abspath(__file__)); R = np.random.default_rng(34)
def cut(x, d, rel=.03): n = min(len(x), int(d * SR)); y = x[:n].copy(); q = min(n, int(rel * SR)); y[-q:] *= np.linspace(1, 0, q); return y
def fade(x, a=.02, b=.05): p, q = int(a * SR), int(b * SR); x[:p] *= np.linspace(0, 1, p); x[-q:] *= np.linspace(1, 0, q); return norm(x)
def wav(n, c={}):
    if n not in c: c[n] = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", os.path.join(HERE, "quelle", n + ".wav"), "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout, np.float32).astype(float)
    return c[n]
def rs(x, r): return x if r == 1 else np.interp(np.arange(0, len(x) - 1, r), np.arange(len(x)), x)
def clip(n, at, d, rate=1.0, pre=.006, rel=.08): i = max(0, int((at - pre) * SR)); return norm(rs(cut(wav(n)[i:], d * rate, rel), rate))
def tritt(a, g=0, k=0, pan=0.0): m.add(clip("197401", [.18, .60, 1.68, 2.90][k], .22), a, -12 + g, pan); m.add(sample("impact-soft-2"), a, -15 + g, pan)
def ziffern(a, d, g=0, up=True):                      # racing digits
    k, i = 0.0, 0
    while k < d: u = k / d; m.add(tick(1500 + (1500 * u if up else 0)), a + k, -25 + g, .2 * (-1) ** i); k += .034 + .05 * u ** 2; i += 1
def strom(a, d, r0, r1, g=0):                         # little charges running past
    x = np.zeros(int(d * SR)); k = 0.0
    while k < d - .03:
        u = k / d; n = int(.022 * SR); i = int(k * SR); t = np.arange(n) / SR; f = 900 + 700 * R.random(); x[i:i + n] += (np.sin(2 * np.pi * f * t + 6 * np.exp(-t / .004)) * np.exp(-t / .006) * (.4 + .6 * R.random()))[:len(x) - i]; k += R.exponential(1 / (r0 + (r1 - r0) * u))
    m.add(fade(x, .04, .10), a, -25 + g, pan=-.4, pan_to=.4)
def quietsch(a, g=0, rate=1.0, k=0): m.add(clip("201285", [.24, .46, 1.68][k], [.20, .24, .30][k], rate), a, -17 + g, .35)
m = Mix(os.path.join(HERE, ".."))
# S1 on the scale, digits race, toes, display
m.add(sample("whoosh-short", 1.4), .0, -30); tritt(.16, 3); ziffern(.20, .70, 2); m.add(ping(.7, [1568, 3136], .18), .92, -20); m.add(sample("whoosh-short"), .98, -28); m.add(sample("swish-2", 1.2), 1.30, -29); m.add(sample("swish-3", 1.2), 1.72, -30, .3); m.add(sample("whoosh-short"), 2.34, -28); m.add(sample("pop-1"), 2.50, -23)
for i in range(9): m.add(tick(2100), 2.67 + i / 6, -31)
# S2 upside down, four screws, cover off, hollow, dive to the foot
m.add(sample("whoosh-medium-1s", 1.3), 3.98, -25, pan=-.4, pan_to=.2); m.add(sample("dry-thud"), 4.20, -15)
for i, a in enumerate([4.36, 4.52, 4.68, 4.84]): m.add(clip("265311", 28.2, .15, 1.2 + .1 * i), a - .02, -21, .3 * (-1) ** i); m.add(sample("metal-tick", 1 + .07 * i), a + .16, -19, .3 * (-1) ** i)
m.add(sample("swosh-big-1", 1.2), 5.14, -20, pan=.3, pan_to=-.5); m.add(sample("impact-wood-light", .7), 5.17, -17); m.add(sample("pop-2", .7), 5.37, -18); m.add(sample("drop-item"), 5.80, -26, .3); m.add(sample("whoosh-medium-1s", 1.1), 6.10, -25); m.add(sample("pop-1", .9), 7.16, -21)
# S3 foot unscrews, steel plate, bending creak, step
m.add(clip("265311", 28.2, .25, .9), 8.10, -22); m.add(sample("plop-2", .8), 8.14, -17); m.add(ping(1.2, [1244, 2790, 4430], .30), 8.64, -20); m.add(sample("metal-tick", .8), 8.64, -17); m.add(sample("whoosh-short"), 9.66, -27); m.add(sample("hit-deep-1"), 10.12, -17); m.add(clip("172407", 1.0, .95, 1.35, rel=.25), 10.14, -17); m.add(sample("pop-1", .8), 10.40, -21); m.add(sample("whoosh-short"), 11.10, -28); tritt(11.62, 1, 1); m.add(sample("pop-1", 1.2), 11.58, -24)
# S4 foil, charges run, stretched, slower
m.add(sample("whoosh-short"), 12.84, -28); m.add(ping(1.0, [2093, 3136, 5274], .30), 13.00, -26); m.add(sample("chalk-2", 1.2), 13.80, -22); m.add(sample("whoosh-short"), 14.44, -28); strom(14.60, 1.75, 60, 80); m.add(sample("pop-1", 1.1), 14.62, -23); m.add(sample("whoosh-short"), 16.14, -29); strom(16.30, .55, 80, 80, -1); m.add(clip("330247", .30, .62, .95, rel=.15), 16.56, -17); ziffern(16.60, .55, -1); m.add(sample("pop-1"), 16.68, -22); strom(16.95, 1.72, 34, 9, 3); m.add(sweep(.8, 520, 180), 17.0, -29); m.add(sample("whoosh-short"), 17.36, -29); m.add(sample("pop-2", .75), 17.50, -20)
# S5 pressing: foot and duck, then the Moon: nearly silent
m.add(sample("whoosh-short"), 18.62, -28); tritt(19.12, -2, 2); quietsch(19.33, 0); ziffern(19.0, .35, -2); m.add(sample("pop-1", .9), 19.31, -23); ziffern(19.8, .32, -2); m.add(sample("whoosh-short"), 20.04, -28); tritt(20.14, -1, 3); quietsch(20.18, -3, .9, 1); ziffern(20.45, .35, -2)
m.add(sample("whoosh-long-2s", 1.3), 20.72, -25, pan=-.5, pan_to=.5); m.add(boom(1.1, 70, 32), 21.55, -14); m.add(svf(noise(1.6), 240, .5) * np.linspace(1, .2, int(1.6 * SR)), 21.25, -38); m.add(ping(1.5, [784, 1175, 1568], .45), 22.05, -23)
# S6 hop, duck hops too, home
m.add(sample("whoosh-reverse-1s", 1.1), 22.40, -27); m.add(sample("spring-1", .7), 23.0, -23); quietsch(23.14, -3, .75, 2); m.add(ping(1.2, [1568, 2349], .35), 23.46, -26); m.add(sample("whoosh-medium-1s", 1.1), 23.95, -25); tritt(24.72, 1, 0); ziffern(24.76, .34, 0)
m.cut_whooshes(); m.room(); m.glue()
m.music("funked-up", [dict(at=0.0, bar=0, until=21.20, end="stop"), dict(at=22.90, bar=8)], db_under=-15.0, db_gap=-11.0)
m.save(peak_db=-6)
