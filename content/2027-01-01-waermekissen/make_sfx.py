#!/usr/bin/env python3
"""Sound design Wärmekissen: metal disc clicks, crystals crackle across the pack, snow, spinning disc on wood, jelly wobble, cracks in the metal, boiling pot, plop, click."""
import os, subprocess, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "pipeline"))
from sfx_lib import *  # noqa: F401,F403
HERE = os.path.dirname(os.path.abspath(__file__)); R = np.random.default_rng(33)
def cut(x, d, rel=.03): n = min(len(x), int(d * SR)); y = x[:n].copy(); q = min(n, int(rel * SR)); y[-q:] *= np.linspace(1, 0, q); return y
def fade(x, a=.02, b=.05): p, q = int(a * SR), int(b * SR); x[:p] *= np.linspace(0, 1, p); x[-q:] *= np.linspace(1, 0, q); return norm(x)
def wav(n, c={}):
    if n not in c: c[n] = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", os.path.join(HERE, "quelle", n + ".wav"), "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout, np.float32).astype(float)
    return c[n]
def rs(x, r): return x if r == 1 else np.interp(np.arange(0, len(x) - 1, r), np.arange(len(x)), x)
def clip(n, at, d, rate=1.0, pre=.006, rel=.08): i = max(0, int((at - pre) * SR)); return norm(rs(cut(wav(n)[i:], d * rate, rel), rate))
def boil(d, g=1.0): x = wav("379829"); n = int(d * SR); i = int(.4 * SR); return fade(svf(x[i:i + n], 900, .4) + .8 * x[i:i + n], .08, .15) * g
def klack(a, g=0, pan=0.0): m.add(sample("click-sharp", .82), a, -9 + g, pan); m.add(sample("metal-tick", .9), a + .004, -13 + g, pan); m.add(ping(.5, [2350, 3910, 6120], .09), a, -21 + g, pan); m.add(sample("click-sharp", 1.15), a + .085, -20 + g, pan)
def knister(a, d, g=0, dens=1.0):                    # crystals race through the liquid: a dense, rising crackle
    x = np.zeros(int(d * SR)); k = 0.0
    while k < d - .02:
        u = k / d; n = int((.004 + .010 * R.random()) * SR); i = int(k * SR); f = (1500 + 1900 * u) * (1 + 2.2 * R.random()); t = np.arange(n) / SR; b = (np.sin(2 * np.pi * f * t) + .8 * R.standard_normal(n)) * np.exp(-t / .0016) * (.12 + .88 * R.random() ** 4); x[i:i + n] += b[:len(x) - i]; k += R.exponential(1 / ((70 + 420 * u) * dens))
    m.add(fade(x, .01, .10), a, -20 + g, pan=-.35, pan_to=.35)
def eis(a, g=0, rate=1.0, pan=0.0): m.add(clip("262635", .06 if rate >= 1 else .60, .45, rate), a, -16 + g, pan)
m = Mix(os.path.join(HERE, ".."))
# S1 click, crystals, heat, thermal camera, into the snow
klack(.02, 2); knister(.06, 1.62, 3); m.add(sample("whoosh-short"), 1.0, -29); eis(.52, -4); eis(1.36, -5, 1.2, .3); m.add(riser(.9, 260, 1500), 1.12, -30); m.add(ping(.6, [1568, 2349], .16), 2.02, -22); m.add(sample("whoosh-short", 1.2), 2.08, -28); m.add(sample("glitch-soft-1"), 2.14, -24); m.add(beep(1320, .06), 2.24, -27); m.add(beep(1320, .06), 2.36, -28)
m.add(sample("whoosh-medium-1s", 1.3), 3.0, -27); m.add(sample("snow-step-1"), 3.34, -11); m.add(sample("impact-soft-2"), 3.34, -17); m.add(sample("steam-1"), 3.62, -24)
# S2 zoom to the disc, disc spins on the table
m.add(sample("whoosh-soft"), 4.46, -26); m.add(sample("pop-1", .9), 4.82, -21); m.add(sample("whoosh-short"), 5.66, -28); m.add(clip("218912", .10, .5), 5.98, -15); m.add(clip("63521", 3.2, 1.15, rel=.25), 6.02, -18)
# S3 melts, wobbles, cools, molecules
m.add(sample("whoosh-short"), 7.08, -28); m.add(sample("bubbles-1"), 7.45, -23); m.add(sample("pop-2", .8), 8.06, -21); m.add(sample("whoosh-short"), 8.64, -29); m.add(sample("plop-3", .55), 8.78, -13); m.add(sample("plop-2", .5), 9.05, -20, .3); m.add(sample("plop-3", .48), 9.32, -25, -.3); m.add(ping(1.0, [1900, 2850], .30), 9.70, -28); m.add(sample("snow-step-2"), 9.84, -19); m.add(sample("pop-1", .8), 10.55, -21); m.add(sample("whoosh-medium-1s", 1.2), 11.10, -26)
for i in range(16): m.add(sample("plop-1", 1.3 + .9 * R.random()), 11.28 + .083 * i, -29, R.random() * 1.4 - .7)
m.add(sample("pop-1"), 11.72, -20)
# S4 disc, dive into the crack, glitter
m.add(sample("whoosh-short"), 12.58, -28); m.add(ping(1.2, [2093, 3136, 4186], .35), 12.75, -28); m.add(sample("pop-1", .9), 13.92, -21); m.add(sample("whoosh-medium-1s", .9), 13.70, -24, pan=-.4, pan_to=.2); eis(14.48, -5, .8); m.add(sample("creak-1", .8), 14.60, -27); m.add(sample("pop-1", 1.1), 15.12, -20)
for i in range(14): m.add(ping(.5, [2600 + 2400 * R.random(), 5200 + 1800 * R.random()], .07), 14.75 + .165 * i + .05 * R.random(), -30, R.random() * 1.6 - .8)
m.add(sample("whoosh-short"), 15.64, -28)
# S5 click, free, everything sets, tock, pot, heat out
klack(17.41, 3); m.add(boom(.7, 110, 45), 17.42, -19); eis(17.43, 0); knister(17.50, .55, -4, 1.4); m.add(sample("whoosh-short", 1.2), 17.94, -26); knister(18.02, .72, -1, 1.3); m.add(sample("pop-1"), 18.07, -21); knister(18.80, .95, 2, 1.2); m.add(sample("impact-wood-light", 1.1), 19.42, -13); m.add(sample("stamp-thud"), 19.42, -19)
m.add(sample("whoosh-short"), 19.94, -28); m.add(boil(1.42), 20.0, -19); m.add(sample("bubbles-1", 1.1), 20.35, -24); m.add(sample("pop-1", .9), 20.52, -21); m.add(sample("glitch-soft-1"), 21.40, -24); m.add(riser(.7, 240, 1300), 21.42, -29); m.add(ping(.6, [1568, 2349], .16), 22.14, -24)
# S6 plop into the pot, click
m.add(boil(1.74), 22.48, -21); m.add(sample("whoosh-short", .9), 22.62, -25); m.add(sample("splash-1"), 23.04, -12); m.add(clip("386440", .62, .6), 23.05, -15); m.add(sample("plop-3", .6), 23.05, -14); m.add(sample("whoosh-short"), 24.14, -28); m.add(sample("snow-step-3", 1.4), 24.45, -30); klack(24.99, 2); knister(25.04, .86, 2)
m.cut_whooshes(); m.room(); m.glue()
m.music("make-funk", [dict(at=0.0, bar=4, until=17.10, end="stop"), dict(at=18.0, bar=12)], db_under=-15.0, db_gap=-11.0)
m.save(peak_db=-6)
