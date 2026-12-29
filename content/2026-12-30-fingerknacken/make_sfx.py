#!/usr/bin/env python3
"""Sound design Fingerknacken: synthetic knuckle cracks (short dry double click with a small body), bone knocks, deep plunge into the joint, bubbling gas, pressure drop, silence before the crack, clock, counter. All quiet under the voice."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "pipeline"))
from sfx_lib import *  # noqa: F401,F403
R = np.random.default_rng(31)
def cut(x, d, rel=.03): n = min(len(x), int(d * SR)); y = x[:n].copy(); q = min(n, int(rel * SR)); y[-q:] *= np.linspace(1, 0, q); return y
def fade(x, a=.02, b=.05): p, q = int(a * SR), int(b * SR); x[:p] *= np.linspace(0, 1, p); x[-q:] *= np.linspace(1, 0, q); return norm(x)
def knack(k=1.0):                                     # joint crack: two very short bursts, dull body around 200-500 Hz, bright edge
    d = .16; t = t_(d); x = np.zeros(len(t))
    for o, g in ((0, 1.0), (.0065 + .003 * R.random(), .7), (.019 + .004 * R.random(), .25)):
        i = int(o * SR); q = t[:len(t) - i]; b = R.standard_normal(len(q)); x[i:] += g * (svf(b, 2700 * k, .8) * np.exp(-q / .0022) * 1.2 + svf(b, 950 * k, .9) * np.exp(-q / .0055) + .9 * np.sin(2 * np.pi * 310 * k * q) * np.exp(-q / .010) + .5 * np.sin(2 * np.pi * 150 * k * q) * np.exp(-q / .016))
    return fade(x, .0005, .03)
def fall(d): t = t_(d); f = 420 * (70 / 420) ** (t / d); p = 2 * np.pi * np.cumsum(f) / SR; return fade((np.sin(p) + .3 * np.sin(2 * p)) * (.5 + .5 * t / d) + .35 * svf(noise(d), 700, .6), .06, .08)
def perlen(d, rate=26, up=True):                      # tiny gas beads: soft rising sine blips
    x = np.zeros(int(d * SR)); k = .01
    while k < d - .08: n = int(.05 * SR); q = np.arange(n) / SR; f = 900 + 1500 * R.random(); i = int(k * SR); b = np.sin(2 * np.pi * (f * q + (4200 if up else -4200) * q * q)) * np.exp(-q / .012) * (.25 + .75 * R.random()); x[i:i + n] += b[:len(x) - i]; k += (1 / rate) * (.3 + 1.4 * R.random())
    return fade(x, .01, .05)
m = Mix(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
def crack(a, g=0, pan=0., k=1.): m.add(knack(k), a, -9 + g, pan); m.add(sample("crack-1", 1.5), a, -23 + g, pan)
# S1
crack(.035, 3); m.add(boom(.5, 95, 40), .035, -20); m.add(sample("whoosh-short"), .81, -27)
for i, a in enumerate((1.04, 1.39, 1.74, 2.09)): crack(a, 0, -.35 + .24 * i, 1.06 - .05 * i)
# S2 bone on bone, wrong, plunge into the joint
for a in (2.98, 3.32): m.add(sample("impact-wood-light", 1.5), a, -17); m.add(ping(.2, [1450, 2280], .04), a, -28)
m.add(sample("impact-soft-1"), 3.80, -16); m.add(sample("dry-thud"), 3.81, -19); m.add(sample("whoosh-soft"), 4.50, -24); m.add(boom(.9, 70, 38), 4.58, -21); m.add(perlen(1.5, 8), 4.9, -33); m.add(ping(.7, [660, 990], .22), 5.46, -29)
m.add(sample("whoosh-short"), 6.34, -28); m.add(perlen(1.5, 34), 6.55, -25)
# S3 pull, pressure falls, bubble, crack
m.add(sample("whoosh-short"), 8.04, -28); m.add(cut(sample("creak-1", 1.1), .75, .2), 8.22, -25); m.add(fall(1.08), 9.02, -22); m.add(perlen(1.0, 40), 9.05, -28)
crack(10.13, 1, 0, .8); m.add(sample("plop-1", .8), 10.135, -13); m.add(boom(.7, 85, 36), 10.13, -16); m.add(perlen(.6, 30), 10.2, -30); m.add(sample("whoosh-short"), 11.54, -28); crack(12.20, 3); m.add(boom(.5, 95, 40), 12.20, -19)
# S4 nothing happens, twenty minutes
for a in (12.98, 13.38): m.add(cut(sample("creak-1", 1.5), .22, .08), a, -22); m.add(sample("dry-thud", 1.3), a + .05, -24)
m.add(sample("error-buzz-soft"), 13.95, -23); m.add(sample("whoosh-short"), 14.60, -28)
for i in range(13): m.add(sample("clock-tick", 1.1), 14.80 + .105 * i, -21, .3 * (-1) ** i)
m.add(perlen(1.2, 30, False), 14.95, -29); m.add(ping(.5, [2093, 4186], .12), 16.15, -27)
# S5 fifty years in the left hand
m.add(sample("whoosh-soft"), 16.25, -25); m.add(sample("impact-soft-2"), 16.52, -19); m.add(sample("whoosh-short"), 17.22, -26, -.5); m.add(sample("impact-soft-3"), 17.52, -24, -.5); m.add(sample("whoosh-short"), 17.33, -26, .5); m.add(sample("impact-soft-3"), 17.63, -24, .5)
for i in range(13): crack(18.24 + .135 * i, -7 + .25 * i, -.45, .92 + .16 * ((i * 5) % 4) / 3)
crack(20.02, 1, -.3); crack(20.32, 1, -.15, 1.1); m.add(sample("whoosh-soft"), 20.60, -26); crack(21.36, 0, -.55)
# S6
m.add(sample("whoosh-short"), 21.90, -28); m.add(ping(.9, [392, 588], .3), 22.56, -28); m.add(sample("whoosh-short"), 23.30, -28)
for a, p in ((23.50, -.4), (23.86, .4)): m.add(sample("stamp-thud"), a, -15, p); m.add(ping(.6, [1318, 1976], .18), a, -24, p)
for i, a in enumerate((24.20, 24.30, 24.39, 24.49)): crack(a, -9, -.3 + .2 * i, 1.1)
m.cut_whooshes(); m.room(); m.glue()
m.music("funked-up", [dict(at=0.0, bar=2, until=9.95, end="stop"), dict(at=12.20, bar=8)], db_under=-14.0, db_gap=-10.0)
m.save(peak_db=-6)
