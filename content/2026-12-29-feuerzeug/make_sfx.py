#!/usr/bin/env python3
"""Sound design Feuerzeug: dry click of the piezo, crackling spark, soft flame, loaded spring, silence in the slow motion, the blow, rising hum with the volts, buzzer beeps. All quiet under the voice."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "pipeline"))
from sfx_lib import *  # noqa: F401,F403
R = np.random.default_rng(29)
def cut(x, d, rel=.03): n = min(len(x), int(d * SR)); y = x[:n].copy(); q = min(n, int(rel * SR)); y[-q:] *= np.linspace(1, 0, q); return y
def fade(x, a=.02, b=.05): p, q = int(a * SR), int(b * SR); x[:p] *= np.linspace(0, 1, p); x[-q:] *= np.linspace(1, 0, q); return norm(x)
def crackle(d, rate=70):                              # spark: train of very short discharges
    x = np.zeros(int(d * SR)); k = 0.0
    while k < d - .01:
        n = int(.0035 * SR); i = int(k * SR); b = R.standard_normal(n) * np.exp(-np.arange(n) / (.0007 * SR)) * (.4 + .6 * R.random()); x[i:i + n] += b[:len(x) - i]; k += (1 / rate) * (.4 + 1.2 * R.random())
    return fade(svf(x, 5200, .5) + .5 * svf(x, 2600, .8), .002, .02)
def fire(d):                                          # flame: soft low rush that settles
    t = t_(d); x = (svf(noise(d), 260, .6) + .35 * svf(noise(d), 900, .5)) * (1.6 * np.exp(-t * 7) + .55 + .2 * np.clip(svf(noise(d), 9, .6) * 6, -1, 1)); return fade(x, .015, min(.12, d / 3))
def gas(d): return fade(svf(noise(d), 6800, .5) + .4 * svf(noise(d), 3900, .6), .04, .08)
def volt(d, f0=90, f1=420): t = t_(d); f = f0 * (f1 / f0) ** (t / d); p = 2 * np.pi * np.cumsum(f) / SR; return fade((np.sin(p) + .5 * np.sin(2 * p) + .25 * np.sin(3.01 * p)) * (.6 + .4 * np.sin(2 * np.pi * 27 * t)), .05, .06)
def buzz(d): t = t_(d); return fade(np.sin(2 * np.pi * 3050 * t) + .25 * np.sin(2 * np.pi * 6100 * t), .004, .012)
m = Mix(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
def klick(a, g=0, pan=.1): m.add(sample("click-sharp", .92), a, -13 + g, pan); m.add(sample("switch-1", 1.25), a, -16 + g, pan); m.add(sample("metal-tick", 1.1), a + .004, -24 + g, pan)
# S1
klick(.235, 2); m.add(crackle(.07, 160), .24, -20); m.add(fire(.62), .28, -21)
for i in range(4): m.add(crackle(.105, 170), .95 + .165 * i, -17, -.1)
m.add(sample("whoosh-short"), .90, -27); klick(1.61 + .474, 1); m.add(fire(.42), 2.13, -21)
# S2 wheel, sparks, flame / nothing
m.add(sample("whoosh-short"), 2.46, -26); m.add(cut(sample("match-1", 1.5), .55, .2), 2.68, -17, .15); m.add(fire(.72), 2.90, -23); m.add(sample("dry-thud", 1.1), 3.65, -21)
# S3 front half flies off, hammer, spring is loaded, latch
m.add(sample("click-sharp", .8), 4.42, -18); m.add(sample("swosh-big-1", 1.15), 4.44, -18, pan=0, pan_to=-.6); m.add(sample("impact-soft-1", 1.2), 5.735, -22); m.add(sample("metal-1", 1.3), 5.74, -29)
m.add(sample("whoosh-short"), 6.90, -27)
for i in range(11): m.add(click(1500 + 70 * i), 7.18 + .205 * i, -29 + .35 * i, .1)
m.add(cut(sample("spring-1", .62), 1.1, .3), 7.15, -25); m.add(cut(sample("creak-1", 1.35), 1.05, .25), 8.25, -25); m.add(sample("whoosh-short"), 9.24, -27); m.add(cut(sample("wood-squeak", 1.6), .4, .12), 9.52, -28)
klick(9.95, -1, .1); m.add(cut(sample("wind-1", .8), 1.06, .05), 9.96, -23)
# S4 the blow (11.00), squeeze, charges, volts
m.add(sample("hit-deep-1"), 11.00, -11); m.add(sample("metal-1", .75), 11.00, -14); m.add(sample("impact-soft-2"), 11.00, -14); m.add(ping(1.2, [1870, 2790, 4310], .35), 11.01, -27)
m.add(sample("whoosh-short"), 11.62, -27); m.add(sample("whoosh-soft"), 13.05, -27); m.add(cut(sample("creak-1", .8), .5, .12), 13.27, -21); m.add(boom(.5, 80, 40), 13.52, -21)
m.add(sample("whoosh-short"), 13.70, -26); m.add(sample("impact-soft-3"), 13.90, -21); m.add(volt(.9, 110, 180), 14.98, -31); m.add(crackle(.6, 60), 15.86, -27); m.add(sample("whoosh-short"), 15.80, -27)
m.add(volt(.95), 16.60, -23); m.add(crackle(.9, 90), 16.64, -26); m.add(sample("impact-soft-1"), 17.53, -17); m.add(sample("dry-thud"), 17.54, -19)
# S5 along the wire, spark in the gas, flame
m.add(volt(.62, 200, 900), 18.02, -26); m.add(sample("whoosh-short"), 18.05, -26, pan=.4, pan_to=-.2); m.add(gas(.98), 18.62, -31); m.add(crackle(.90, 130), 18.68, -18); m.add(fire(1.05), 19.46, -16); m.add(boom(.45, 110, 50), 19.46, -20)
# S6 the other way round, buzzer
m.add(sample("whoosh-soft"), 20.42, -25); m.add(sample("plop-1"), 20.95, -23); m.add(sample("whoosh-short"), 21.66, -27); m.add(volt(1.0, 320, 340), 21.85, -31); m.add(cut(buzz(.98), .98), 22.80, -35); m.add(crackle(.95, 45), 22.80, -31)
for b, g in ((23.98, -33), (24.42, -34), (24.86, -29)): m.add(buzz(.25), b, g)
m.cut_whooshes(); m.room(); m.glue()
m.music("sleep-funk", [dict(at=0.0, bar=4, until=9.95, end="stop"), dict(at=11.0, bar=12)], db_under=-14.0, db_gap=-10.0)
m.save(peak_db=-6)
