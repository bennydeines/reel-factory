#!/usr/bin/env python3
"""Sound design Heizung auf 5: ratchet of the dial, water rushing through the valve (as loud as it is open), dry clack when it shuts, hob, window. All quiet under the voice."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "pipeline"))
from sfx_lib import *  # noqa: F401,F403
R = np.random.default_rng(28)
def cut(x, d, rel=.03): n = min(len(x), int(d * SR)); y = x[:n].copy(); q = min(n, int(rel * SR)); y[-q:] *= np.linspace(1, 0, q); return y
def flow(d, pts, f=950):                              # water in a pipe: soft rush with gurgle; pts = [(time, 0..1)] opening
    t = t_(d); v = np.interp(t, [p[0] for p in pts], [p[1] for p in pts]); g = 1 + .55 * np.clip(svf(noise(d), 11, .6) * 6, -1, 1)
    x = (svf(noise(d), f, .6) + .6 * svf(noise(d), f * 2.3, .7) + .35 * svf(noise(d), 330, 1.4)) * v ** 1.3 * g
    q = int(.03 * SR); x[:q] *= np.linspace(0, 1, q); x[-q:] *= np.linspace(1, 0, q); return norm(x)
def hum(d): t = t_(d); return norm(svf(noise(d), 420, .6) * np.minimum(1, t / .5) * np.minimum(1, (d - t) / .1))
def sizzle(d): t = t_(d); return norm(svf(noise(d), 5200, .6) * (1 + .8 * np.clip(svf(noise(d), 24, .5) * 5, -1, 1)) * np.minimum(1, t / .2) * np.minimum(1, (d - t) / .12))
def rattle(a, d, g):                                  # lid of the pot dancing
    k = a
    while k < a + d: m.add(sample("plate-1", 2.1 + .3 * R.random()), k, g - 3 * R.random(), pan=.3 * R.random() - .15); k += .085 + .05 * R.random()
m = Mix(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
def notch(a, g=0, pan=.2, s=1.0): m.add(click(2300 * s), a, -23 + g, pan); m.add(sample("metal-tick", 1.5 * s), a, -27 + g, pan)
def snap(a, g=0, pan=.2): m.add(sample("switch-1", .85), a, -15 + g, pan); m.add(sample("dry-thud", 1.3), a, -18 + g, pan)
# S1 dial 3.7 -> 5
for i, a in enumerate((.02, .10, .19, .29, .40, .53, .67)): notch(a, i * .5, s=1 + .03 * i)
snap(.80, 3); m.add(sample("whoosh-soft"), 1.24, -25); m.add(cut(sample("wind-1"), 1.25, .3), 1.39, -31)
# S2 hob
for i in range(5): notch(2.86 + .13 * i, -3, 0, .8)
snap(3.65, -1, 0); m.add(hum(1.25), 2.80, -27); m.add(sample("whoosh-short"), 3.90, -26); m.add(sizzle(1.2), 4.06, -29); m.add(cut(sample("boil-1"), 1.2, .2), 4.06, -23); rattle(4.35, .85, -30)
# S3 open, bellows, pin, valve shuts
m.add(sample("whoosh-soft"), 5.15, -26); m.add(sample("click-sharp"), 5.98, -17); m.add(sample("swosh-big-1", 1.1), 5.98, -18, pan=0, pan_to=.5)
m.add(flow(5.40, [(0, 0), (.25, .9), (.6, 1), (.75, .35), (3.8, .35), (4.2, .42), (4.60, .8), (5.05, .55), (5.25, 0), (5.4, 0)]), 6.02, -21)
m.add(sample("whoosh-short"), 6.55, -27); m.add(sample("spring-2", .6), 6.72, -30)
m.add(cut(sample("creak-1", 1.3), 1.0, .3), 8.75, -24); m.add(sample("whoosh-short"), 9.72, -27); m.add(cut(sample("spring-1", .8), .6, .2), 10.02, -23); m.add(cut(sample("wood-squeak", 1.7), .5, .15), 10.55, -28)
m.add(sample("whoosh-short"), 10.52, -27); snap(11.27, 4, 0); m.add(sample("impact-soft-1"), 11.27, -17)
# S4 cold, valve opens, everything rushes
m.add(cut(sample("wind-1"), 1.05, .15), 11.50, -21); snap(12.62, -1, -.1); m.add(sample("splash-1", 1.2), 12.66, -25)
m.add(flow(2.12, [(0, 0), (.08, .5), (.35, 1), (2.0, .9), (2.12, .5)]), 12.60, -19); m.add(cut(sample("bubbles-1"), 1.9, .3), 12.72, -27); m.add(sample("whoosh-short"), 13.45, -26)
# S5 both run, 3 shuts, 5 keeps running
m.add(sample("impact-soft-2"), 14.66, -23); m.add(flow(3.98, [(0, .9), (1.9, .9), (2.4, 1), (2.68, 1), (2.74, .55), (3.1, .6), (3.7, .45), (3.98, .1)]), 14.66, -21); m.add(sample("whoosh-short"), 16.40, -26)
snap(17.36, 4, -.3); m.add(sample("whoosh-short"), 17.62, -26); m.add(cut(sample("creak-1", 1.5), .7, .2), 17.85, -27)
m.add(sample("switch-1", .7), 18.70, -20, .1); m.add(sample("squeak-2", .8), 18.86, -28); m.add(cut(sample("wind-1", .9), .75, .25), 18.95, -23)
# S6 back to 3, 20 degrees, and up again
for i in range(5): notch(19.58 + .085 * i, 0, .1, 1.15 - .04 * i)
snap(20.02, 3, .1); m.add(sample("whoosh-soft"), 20.45, -26); m.add(cut(sample("wind-1", 1.1), 1.2, .4), 20.62, -32); m.add(sample("whoosh-short"), 21.72, -27)
for a in (21.98, 22.42, 23.02): notch(a, 4, .1, .9); m.add(cut(sample("squeak-1", .7), .16, .06), a, -31, .1)
for i, a in enumerate((23.96, 24.05, 24.11)): notch(a, i, .2)
m.cut_whooshes(); m.room(); m.glue()
m.music("funked-up", [dict(at=0.0, bar=4, until=11.27, end="stop"), dict(at=12.62, bar=12)], db_under=-14.0, db_gap=-10.0)
m.save(peak_db=-6)
