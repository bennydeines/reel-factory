#!/usr/bin/env python3
"""Sound design Flugzeugfenster: cabin hum, wind whistling through the hole, ice, a duck that gets sucked in, duct tape, three clacks for three panes, a needle on glass, air filling the gap, creaking load, shattering, squeaky duck."""
import os, subprocess, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "pipeline"))
from sfx_lib import *  # noqa: F401,F403
HERE = os.path.dirname(os.path.abspath(__file__)); R = np.random.default_rng(21)
def cut(x, d, rel=.03): n = min(len(x), int(d * SR)); y = x[:n].copy(); q = min(n, int(rel * SR)); y[-q:] *= np.linspace(1, 0, q); return y
def fade(x, a=.02, b=.05): x = x.copy(); p, q = int(a * SR), int(b * SR); x[:p] *= np.linspace(0, 1, p); x[-q:] *= np.linspace(1, 0, q); return norm(x)
def wav(n, c={}):
    if n not in c: c[n] = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", os.path.join(HERE, "quelle", n + ".wav"), "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout, np.float32).astype(float)
    return c[n]
def rs(x, r): return x if r == 1 else np.interp(np.arange(0, len(x) - 1, r), np.arange(len(x)), x)
def clip(n, at, d, rate=1.0, a=.01, rel=.06): x = wav(n); i = int(at * SR); return fade(rs(x[i:i + int(d * rate * SR)], rate), a, rel)
m = Mix(os.path.join(HERE, ".."))
def kabine(a, d, g=-23): m.add(clip("415925", .8, d, .8, .03, .08), a, g)
def pfiff(a, d, g=-20, f=1.0): t = t_(d); x = svf(noise(d), 1900 * f * (1 + .06 * np.sin(2 * np.pi * 2.3 * t)), 14); m.add(fade(x, .05, .08), a, g); m.add(clip("422864", 1.6, d, 1.3, .05, .1), a, g + 2)
def glas(a, g=-16, f=1.0, pan=0.0): m.add(cut(ping(.5, [2350 * f, 3920 * f, 6100 * f], .10), .4, .1), a, g, pan)
# S1 window, hole, whistle, ice, sucked in
m.add(sample("hit-deep-2"), .02, -12); kabine(0, 3.5); m.add(sample("whoosh-medium-1s", 1.3), .10, -21); pfiff(0, .74, -22); m.add(sample("impact-soft-1"), .75, -15); pfiff(.74, 1.24, -15, 1.15)
for i in range(11): m.add(cut(sample("ice-crack-1", 1.5 + 1.1 * R.random()), .12), .80 + i * .10 + .04 * R.random(), -24 - 4 * R.random(), R.random() - .5)
m.add(sample("whoosh-reverse-1s", 2.2), 1.96, -15); pfiff(1.98, 1.5, -15, .85); m.add(sample("plop-1", .8), 2.38, -8); m.add(sample("hit-body-1"), 2.38, -13); m.add(sample("duck-1", 1.25), 2.42, -12)
for i in range(7): m.add(cut(sample("squeak-1", 1.5 + .5 * R.random()), .09), 2.66 + i * .115, -24, .3 * (R.random() - .5)); m.add(cut(sample("pop-1", 1.6 + .5 * R.random()), .08), 2.45 + i * .14, -25, R.random() - .5)
# S2 tape, no, ripped off, drilled on purpose
kabine(3.5, 1.03, -25); m.add(sample("stamp-thud", 1.1), 3.64, -9); m.add(clip("223373", .03, .22, 1.2), 3.62, -14); m.add(sample("error-buzz-soft"), 4.19, -13); m.add(clip("223373", .03, .36, .85), 4.24, -7); m.add(sample("swish-2"), 4.40, -18)
m.add(sample("metal-tick"), 4.53, -15); glas(4.55, -19); m.add(sample("success-chime", 1.0), 4.84, -19); pfiff(4.53, 1.0, -24, 1.15)
# S3 three panes: clack, clack, clack; needle
m.add(sample("whoosh-soft"), 5.58, -24); m.add(sample("riser-short-2s", 2.0)[-int(.9 * SR):], 6.05, -27)
for a, f, p in ((6.96, .9, -.5), (7.18, 1.05, 0), (7.40, 1.22, .5)): m.add(sample("kettle-klack", f), a, -9, p); glas(a + .01, -17, f, p)
m.add(sample("swish-1", 1.2), 8.33, -19); m.add(sample("pop-1", 1.2), 8.41, -16); m.add(sample("swish-4", 1.3), 8.62, -19, .4, pan_to=-.1); glas(8.96, -10, .8); glas(9.22, -16, .8)
for a, g in ((9.54, -13), (9.88, -11), (10.22, -10)): glas(a, g, .8); m.add(cut(sample("slide-1", 1.5), .16, .05), a - .19, -24)
# S4 air streams through the hole, the gap fills, the outer pane takes the load
d = 3.1; t = t_(d); m.add(fade(svf(noise(d), 900 + 1500 * t / d, 1.6), .15, .05), 10.62, -19); pfiff(10.62, 1.5, -22, 1.3)
for i in range(46): q = i / 46; m.add(cut(ping(.05, [900 * 2 ** (q * 1.1 + .2 * R.random())], .016), .05), 10.70 + q * 2.9, -25, .6 * (R.random() - .5))
m.add(sample("whoosh-short"), 12.12, -24); m.add(sample("hit-deep-1"), 13.82, -7); m.add(sample("impact-soft-2"), 13.83, -13); m.add(cut(sample("creak-1", .8), 1.1, .2), 13.95, -15)
for i in range(5): m.add(sample("swish-4", 1.3 + .08 * i), 13.80 + i * .035, -25, -.4 + .2 * i)
m.add(sample("hit-deep-2"), 14.90, -13)
# S5 cracks, burst, the middle one holds
m.add(sample("crack-1"), 15.62, -9); glas(15.63, -15, .7)
for i in range(13): m.add(cut(sample("crack-2" if i % 2 else "ice-crack-1", 1.2 + .7 * R.random()), .10), 15.74 + .40 * (i / 13) ** .8, -17 + 4 * i / 13, R.random() - .5)
m.add(clip("389804", .29, .70, .9, .002, .2), 16.14, -4); m.add(clip("389804", .30, .5, 1.35, .002, .2), 16.19, -11, .5); m.add(sample("hit-deep-1", .9), 16.14, -6); m.add(sample("swosh-big-1"), 16.14, -15)
m.add(sample("impact-soft-2", .85), 16.52, -6); m.add(sample("hit-deep-2"), 16.53, -10); m.add(cut(sample("creak-1", .7), 1.0, .2), 16.62, -15); m.add(sample("success-bell", .9), 17.10, -22)
# S6 duck on the glass, breath, rubbing, caught
m.add(sample("swish-2"), 17.96, -20); m.add(sample("plop-2"), 18.24, -9); m.add(sample("duck-2", 1.1), 18.26, -15); d = 1.2; m.add(fade(svf(noise(d), 700, .8) * np.sin(np.pi * t_(d) / d) ** 1.5, .2, .3), 18.48, -21)
kabine(19.80, 3.0, -25)
for a, r in ((19.92, .9), (20.22, 1.02), (20.55, .94), (20.84, 1.08)): m.add(cut(sample("squeak-1", r), .2, .05), a, -20, .2)
m.add(sample("whoosh-short", .9), 21.14, -17); m.add(sample("squeak-2", 1.1), 21.18, -14); m.add(sample("plop-1", 1.1), 21.40, -14); m.add(sample("duck-1", 1.0), 22.18, -9)
m.cut_whooshes(); m.room(); m.glue()
m.music("make-funk", [dict(at=0.0, bar=4, until=4.19, end="stop"), dict(at=4.84, bar=8, until=16.14, end="stop"), dict(at=16.52, bar=16, until=21.12, end="stop")], db_under=-15.0, db_gap=-11.0)
m.save(peak_db=-6)
