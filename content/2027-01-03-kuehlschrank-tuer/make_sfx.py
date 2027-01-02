#!/usr/bin/env python3
"""Sound design Kühlschranktür: a real fridge door that slams, lights out, tugging with rattling bottles, magnet clack, door opens, cold air falls, warm air streams in, chattering milk, needle drops, air pushes, hiss of the seal, door opens, slams again."""
import os, subprocess, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "pipeline"))
from sfx_lib import *  # noqa: F401,F403
HERE = os.path.dirname(os.path.abspath(__file__)); R = np.random.default_rng(33)
def cut(x, d, rel=.03): n = min(len(x), int(d * SR)); y = x[:n].copy(); q = min(n, int(rel * SR)); y[-q:] *= np.linspace(1, 0, q); return y
def fade(x, a=.02, b=.05): x = x.copy(); p, q = int(a * SR), int(b * SR); x[:p] *= np.linspace(0, 1, p); x[-q:] *= np.linspace(1, 0, q); return norm(x)
def wav(n, c={}):
    if n not in c: c[n] = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", os.path.join(HERE, "quelle", n + ".wav"), "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout, np.float32).astype(float)
    return c[n]
def rs(x, r): return x if r == 1 else np.interp(np.arange(0, len(x) - 1, r), np.arange(len(x)), x)
def clip(n, at, d, rate=1.0, a=.004, rel=.06): x = wav(n); i = int(at * SR); return fade(rs(x[i:i + int(d * rate * SR)], rate), a, rel)
m = Mix(os.path.join(HERE, ".."))
def zu(a, g=-5): m.add(clip("426363", .11, .7, .95, .002, .3), a, g); m.add(clip("212956", 5.18, 1.0, 1.0, .002, .4), a, g - 7, .2); m.add(sample("hit-deep-1"), a, g - 4)
def auf(a, g=-9, r=1.0): m.add(clip("427089", 1.18, .75, r, .004, .2), a - .03, g); m.add(clip("344364", .55, .30, r, .004, .1), a - .04, g - 2)
def ruck(a, g=-10, r=1.0, pan=0.0): m.add(clip("212956", 5.35, .26, 1.15 * r, .004, .12), a, g, pan); m.add(sample("dry-thud", 1.0 * r), a, g - 2, pan); m.add(cut(sample("creak-1", 1.3 * r), .22, .08), a, g - 7, pan)
def blinz(a, g=-20, r=1.4): m.add(cut(sample("pop-1", r), .1), a, g)
# S1 slam, lights out, tugging
m.add(sample("whoosh-medium-1s", 1.25), .02, -15, -.5, pan_to=.3); m.add(sample("swish-2"), .42, -17); m.add(sample("duck-1", 1.5), .10, -24, .2); zu(.86, -4)
m.add(sample("switch-1"), 1.14, -11); blinz(1.46, -15); blinz(1.66, -15, 1.6); m.add(sample("swish-4", 1.3), 1.86, -25)
for i, a in enumerate((2.20, 2.54, 2.88, 3.20)): ruck(a, -9 + .8 * i, 1 + .05 * i)
for i, a in enumerate((3.47, 3.79, 4.11)): ruck(a, -9, 1.1 + .05 * i, -.3); m.add(cut(sample("squeak-1", .8 + .1 * i), .2, .05), a + .02, -19, .3)
# S2 the magnet: clack, and the same clack again
m.add(sample("whoosh-short", 1.3), 4.44, -22); m.add(sample("kettle-klack"), 4.675, -8); m.add(clip("344364", 3.15, .4, 1.1, .002, .1), 4.675, -9); m.add(sample("metal-tick"), 4.68, -17)
for a in (5.745, 6.125): m.add(sample("kettle-klack", 1.06), a, -11); m.add(clip("344364", 3.15, .3, 1.15, .002, .1), a, -11)
# S3 open, cold air drops to the floor, warm air comes in
auf(6.84, -6); m.add(sample("whoosh-long-2s", 1.2), 6.90, -19, .4, pan_to=-.3); d = 2.4; t = t_(d); m.add(fade(svf(noise(d), 900 - 600 * t / d, 1.0), .2, .4), 7.3, -18)
for i in range(46): q = i / 46; m.add(cut(ping(.06, [1150 * 2 ** (-.9 * q + .3 * R.random()), 2900], .016), .06), 7.5 + q * 2.35, -24 - 3 * R.random(), 1.2 * (R.random() - .5))
m.add(sample("impact-soft-1", .8), 8.50, -17); d = 1.35; t = t_(d); m.add(fade(svf(noise(d), 500 + 1500 * t / d, 1.2), .1, .15), 9.96, -16)
for i in range(26): q = i / 26; m.add(cut(ping(.05, [620 * 2 ** (.8 * q + .3 * R.random())], .016), .05), 10.0 + q * 1.2, -24, 1.2 * (R.random() - .5))
# S4 shut, cooling down, shivering milk, needle drops
m.add(sample("whoosh-short"), 11.50, -19); zu(11.77, -6)
for i in range(24): m.add(cut(sample("ice-crack-1", 1.4 + 1.1 * R.random()), .12), 12.55 + i * .062 + .03 * R.random(), -25 + 5 * i / 24, R.random() - .5)
for i in range(30): m.add(cut(ping(.03, [2100 + 300 * (i % 2), 3600], .006), .03), 13.02 + i * .037, -24 + 5 * min(1, i / 12), .35)
m.add(sample("downlifter-2s", 1.9), 14.50, -14); m.add(sample("hit-deep-2"), 14.80, -8); m.add(sample("metal-tick", .9), 14.82, -16)
# S5 nobody holds, the air pushes
m.add(sample("swish-1"), 15.68, -19); m.add(sample("pop-2"), 15.78, -15); m.add(cut(sample("squeak-1", 1.3), .12), 15.98, -23)
for i in range(6): m.add(sample("swish-4", 1.2 + .06 * i), 17.20 + i * .05, -19, -.8)
m.add(sample("hit-deep-1", .9), 17.40, -5); m.add(sample("impact-soft-2", .8), 17.41, -10); m.add(cut(sample("creak-1", .7), .9, .2), 17.50, -15)
m.add(sample("swosh-big-1", 1.1), 18.44, -18); m.add(sample("hit-deep-1"), 18.58, -8); m.add(sample("impact-soft-2"), 19.06, -12)
# S6 hiss through the seal, one finger opens, hooray, slam, dark again
d = .95; m.add(fade(svf(noise(d), 4200, .9), .08, .08), 19.66, -19)
for i in range(14): m.add(cut(ping(.05, [800 * 2 ** (.05 * i)], .014), .05), 19.72 + i * .06, -25, .5 * (R.random() - .5))
m.add(sample("success-chime", 1.0), 21.08, -20); auf(21.16, -8, 1.05); m.add(sample("whoosh-soft"), 21.25, -22)
for a in (22.02, 22.30, 22.58): m.add(sample("spring-3", 1.3), a, -19); m.add(sample("plop-1", 1.3), a + .24, -19)
m.add(sample("duck-1", 1.35), 22.06, -17); m.add(sample("whoosh-short", 1.1), 22.80, -18); zu(23.005, -4); m.add(sample("switch-1"), 23.03, -14)
blinz(23.62, -15, 1.3); m.add(cut(sample("squeak-2", .7), .35, .1), 23.86, -21); m.add(sample("switch-1", 1.1), 24.385, -10); m.add(clip("427089", 1.18, .2, 1.2, .004, .1), 24.37, -13)
m.cut_whooshes(); m.room(); m.glue()
m.music("funked-up", [dict(at=0.0, bar=4, until=.86, end="stop"), dict(at=2.20, bar=5, until=4.40, end="stop"), dict(at=4.675, bar=8, until=11.77, end="stop"), dict(at=17.40, bar=16, until=23.0, end="stop")], db_under=-15.0, db_gap=-11.0)
m.save(peak_db=-6)
