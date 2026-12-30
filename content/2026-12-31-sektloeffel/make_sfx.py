#!/usr/bin/env python3
"""Sound design Sektlöffel: spoon rings in the neck, fridge door, fizz, clinking test glasses, silence before the result, gas that hisses past the handle, warm glass left / cold glass right, spoon into the cake."""
import os, subprocess, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "pipeline"))
from sfx_lib import *  # noqa: F401,F403
HERE = os.path.dirname(os.path.abspath(__file__)); R = np.random.default_rng(32)
def cut(x, d, rel=.03): n = min(len(x), int(d * SR)); y = x[:n].copy(); q = min(n, int(rel * SR)); y[-q:] *= np.linspace(1, 0, q); return y
def fade(x, a=.02, b=.05): p, q = int(a * SR), int(b * SR); x[:p] *= np.linspace(0, 1, p); x[-q:] *= np.linspace(1, 0, q); return norm(x)
def wav(n, c={}):
    if n not in c: c[n] = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", os.path.join(HERE, "quelle", n + ".wav"), "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout, np.float32).astype(float)
    return c[n]
def rs(x, r): return x if r == 1 else np.interp(np.arange(0, len(x) - 1, r), np.arange(len(x)), x)
def clip(n, at, d, rate=1.0, pre=.006, rel=.08): i = max(0, int((at - pre) * SR)); return norm(rs(cut(wav(n)[i:], d * rate, rel), rate))
def fizz(d, dens=1.0):                                # tiny bubbles that burst + a soft hiss
    x = np.zeros(int(d * SR)); k = 0.0
    while k < d - .01:
        n = int(.005 * SR); i = int(k * SR); f = 3000 + 5000 * R.random(); t = np.arange(n) / SR; b = np.sin(2 * np.pi * f * t) * np.exp(-t / .0011) * (.15 + .85 * R.random() ** 3); x[i:i + n] += b[:len(x) - i]; k += R.exponential(1 / (420 * dens))
    return fade(norm(x) + .30 * norm(svf(noise(d), 6500, .4)), .05, .12)
def gas(d): t = t_(d); return fade(svf(noise(d), 2600, .5) * (.6 + .4 * np.sin(2 * np.pi * 1.6 * t) ** 2) + .5 * svf(noise(d), 5200, .7), .12, .25)
def kling(a, g=0, rate=1.0, pan=0.0): m.add(clip("404477", .13, .60, rate), a, -13 + g, pan); m.add(ping(.7, [2960 * rate, 5130 * rate, 7300 * rate], .16), a, -25 + g, pan)
def tuer(a, g=0): m.add(clip("426363", .18, .80), a, -9 + g); m.add(sample("impact-soft-2"), a, -18 + g)
m = Mix(os.path.join(HERE, ".."))
# S1 spoon in, rattles, fridge shuts
m.add(sample("whoosh-short", 1.3), .02, -29); kling(.24, 2); m.add(clip("406427", .03, .40), .245, -17); kling(.36, -8, 1.06); kling(.47, -13, 1.1); m.add(sample("whoosh-short"), 1.0, -30); m.add(clip("401620", .0, .6), 1.04, -25, .4)
m.add(cut(wav("413566")[SR:], .95, .1) * 30, 2.0, -34); m.add(sample("whoosh-medium-1s", 1.2), 2.14, -27, pan=-.5, pan_to=0); tuer(2.88)
# S2 door opens, fizz, spoon again
m.add(sample("swish-1"), 3.12, -17); m.add(sample("impact-wood-light", 1.5), 3.13, -24); m.add(sample("pop-2", .7), 3.60, -20); m.add(sample("whoosh-medium-1s", 1.3), 3.61, -27, pan=0, pan_to=-.5); m.add(norm(cut(wav("413566")[SR:], .7, .2)), 3.62, -32)
m.add(fizz(1.62), 4.20, -22); m.add(clip("386438", .78, 1.4, rel=.3), 4.24, -27); m.add(sample("whoosh-short"), 5.68, -29); kling(5.76, -4, .96); m.add(fizz(.9, .3), 6.6, -33)
# S3 bottles, fridge with the clock, blind tasting
m.add(sample("whoosh-short"), 7.78, -28); m.add(clip("401620", .0, .8), 7.90, -20, -.3); m.add(clip("401620", .0, .7, 1.08), 8.46, -23, .3); m.add(sample("pop-1"), 8.82, -22); m.add(sample("whoosh-short"), 9.34, -29); kling(9.98, -5); m.add(sample("impact-soft-1"), 10.58, -20, .2)
m.add(sample("whoosh-short"), 10.93, -29); m.add(norm(cut(wav("413566")[SR:], 1.6, .2)), 10.98, -32); k, dt = 11.12, .19
while k < 12.44: m.add(sample("clock-tick", 1.0 + .10 * (int(k * 100) % 2)), k, -20, .15 * (-1) ** int(k * 9)); dt = max(.065, dt * .90); k += dt
m.add(ping(.7, [2093, 4186], .16), 12.50, -24); m.add(sample("whoosh-short"), 12.60, -29); m.add(clip("433721", .16, .9), 13.36, -17); m.add(clip("104815", .22, .5), 13.72, -24, .3)
# S4 two equal glasses, then the gas
m.add(clip("104815", .22, .20), 14.40, -19, -.4); m.add(clip("104815", .22, .20), 14.60, -19, .4); m.add(sample("pop-1", .9), 14.67, -17); m.add(sample("whoosh-short"), 15.30, -29); m.add(gas(2.15), 15.38, -26, pan=-.2, pan_to=.3); m.add(fizz(2.1, .5), 15.40, -31); m.add(sample("whoosh-short"), 16.42, -30); m.add(sample("swish-2"), 17.02, -26, pan=-.3, pan_to=.5)
# S5 cold: glassy shimmer, drops; warm glass left loud, cold glass right almost silent
m.add(sample("whoosh-soft"), 17.52, -28); m.add(ping(1.3, [3136, 4699, 6272], .40), 18.18, -26); m.add(sample("impact-soft-2"), 18.18, -20)
for i in range(7): m.add(sample("plop-1", 1.6 + .5 * R.random()), 18.05 + .11 * i, -31, R.random() - .5)
m.add(fizz(2.0, 1.8), 18.88, -21, -.75); m.add(fizz(2.0, .15), 18.88, -33, .75); m.add(sample("pop-1", 1.1), 19.87, -23)
# S6 fridge, cake, back to the bottle
m.add(sample("whoosh-short"), 20.92, -28); m.add(sample("impact-soft-3"), 21.50, -19); m.add(clip("401620", .0, .5, .92), 21.50, -21); m.add(sample("whoosh-medium-1s", 1.2), 21.86, -27, pan=-.5, pan_to=0); tuer(22.62, -1)
m.add(sample("whoosh-short", 1.2), 23.05, -27); m.add(sample("bite-2"), 23.30, -14); m.add(sample("plop-2", .8), 23.30, -17); m.add(clip("406430", .05, .35), 23.31, -22); m.add(crunch(2, .25), 23.32, -26); m.add(sample("swish-3"), 24.44, -24, pan=0, pan_to=.3); m.add(sample("whoosh-short"), 24.88, -28)
m.cut_whooshes(); m.room(); m.glue()
m.music("coins", [dict(at=0.0, bar=4, until=14.02, end="stop"), dict(at=14.66, bar=12)], db_under=-15.0, db_gap=-11.0)
m.save(peak_db=-6)
