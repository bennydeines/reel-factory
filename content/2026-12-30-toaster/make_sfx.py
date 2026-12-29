#!/usr/bin/env python3
"""Sound design Toaster: the pop, humming wires, plug, lever that jumps back up, ticking clock, power off (music stops), armature lets go, big clack. All quiet under the voice."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "pipeline"))
from sfx_lib import *  # noqa: F401,F403
R = np.random.default_rng(30)
def cut(x, d, rel=.03): n = min(len(x), int(d * SR)); y = x[:n].copy(); q = min(n, int(rel * SR)); y[-q:] *= np.linspace(1, 0, q); return y
def fade(x, a=.02, b=.05): p, q = int(a * SR), int(b * SR); x[:p] *= np.linspace(0, 1, p); x[-q:] *= np.linspace(1, 0, q); return norm(x)
def hum(d): t = t_(d); return fade((np.sin(2 * np.pi * 100 * t) + .6 * np.sin(2 * np.pi * 200 * t) + .25 * np.sin(2 * np.pi * 300 * t)) * (.85 + .15 * np.sin(2 * np.pi * 3 * t)) + .25 * svf(noise(d), 3200, .5), .08, .10)
def krumen(d, rate=60):                               # crumbs: many tiny dry ticks
    x = np.zeros(int(d * SR)); k = 0.0
    while k < d - .01:
        n = int(.006 * SR); i = int(k * SR); b = R.standard_normal(n) * np.exp(-np.arange(n) / (.0010 * SR)) * (.2 + .8 * R.random() ** 2); x[i:i + n] += b[:len(x) - i]; k += (1 / rate) * (.3 + 1.4 * R.random())
    return fade(svf(x, 4200, .6) + .5 * svf(x, 2300, .8), .002, .03)
def aus(d=.55): t = t_(d); f = 210 * (38 / 210) ** (t / d); p = 2 * np.pi * np.cumsum(f) / SR; return fade((np.sin(p) + .45 * np.sin(2 * p) + .2 * np.sin(3 * p)) * np.exp(-t * 3.2), .004, .1)
m = Mix(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
def klack(a, g=0, pan=0.0):                           # carriage hits the stop: latch + sheet metal + spring
    m.add(sample("kettle-klack"), a, -13 + g, pan); m.add(sample("metal-1", 1.35), a, -19 + g, pan); m.add(sample("click-sharp", .8), a - .012, -17 + g, pan); m.add(cut(sample("spring-2", 1.25), .30, .15), a, -23 + g, pan); m.add(ping(.5, [1240, 2130, 3460], .11), a, -29 + g, pan)
def land(a, g=0): m.add(sample("dry-thud", 1.35), a, -22 + g); m.add(sample("metal-tick", .9), a + .01, -27 + g); m.add(krumen(.25, 70), a, -31 + g)
def runter(a, b, g=0): m.add(cut(sample("slide-1", 1.4), b - a, .05), a, -27 + g, .3); m.add(sample("switch-1", .9), b, -16 + g, .3)
# S1 two pops
klack(.0, 1); m.add(krumen(.7, 60), .05, -29); land(.77); m.add(sample("whoosh-short"), 1.30, -27); klack(1.615, 0, .2); m.add(krumen(.5, 50), 1.75, -31); land(1.95, -1)
# S2 wires, bread burns, no
m.add(sample("whoosh-soft"), 3.02, -27); m.add(hum(2.75), 3.10, -29); m.add(krumen(.95, 90), 4.85, -29); m.add(sample("impact-soft-1"), 5.36, -17); m.add(sample("dry-thud"), 5.37, -19)
# S3 plug, lever twice, front off, magnet
m.add(sample("impact-wood-light", 1.4), 6.10, -27); m.add(sample("impact-wood-light", 1.55), 6.30, -28); m.add(sample("switch-1", .7), 6.52, -13, .1); m.add(sample("pop-2", .8), 6.53, -21); m.add(sample("whoosh-short"), 6.55, -25, pan=0, pan_to=-.5)
runter(7.46, 7.92); klack(8.235, -1, .25); land(8.46, -2); runter(8.82, 9.04); klack(9.21, 0, .25)
m.add(sample("click-sharp", .8), 9.62, -19); m.add(sample("swosh-big-1", 1.15), 9.64, -19, pan=0, pan_to=-.6); m.add(hum(1.65), 9.75, -27); m.add(sample("metal-1", 1.5), 10.60, -25); m.add(ping(.8, [990, 1480], .25), 10.60, -30)
# S4 clock, power off, silence, armature, clack
m.add(sample("whoosh-short"), 11.28, -27)
for i in range(10): m.add(sample("clock-tick", 1.0 if i % 2 else 1.08), 11.74 + .182 * i, -20 + .3 * i, .15 if i % 2 else -.15)
m.add(ping(.7, [2093, 4186], .16), 13.55, -23); m.add(hum(.72), 13.45, -29); m.add(aus(), 14.18, -15); m.add(sample("switch-1", .8), 14.19, -17); m.add(sample("whoosh-short"), 14.86, -28)
m.add(sample("metal-tick", .7), 15.50, -17); m.add(cut(sample("spring-1", .7), .55, .1), 15.52, -23); m.add(cut(sample("creak-1", 1.5), .5, .12), 15.52, -28)
klack(16.09, 5); m.add(sample("impact-soft-2"), 16.09, -17); m.add(krumen(.4, 60), 16.15, -28)
# S5 pale, burnt, two rounds, same clock, hot inside, loop
klack(16.82, -3); land(17.40, -2); klack(17.76, -2); m.add(krumen(.4, 80), 17.85, -27); land(18.34, -2)
m.add(sample("whoosh-short"), 18.42, -28); m.add(sample("impact-wood-light"), 18.72, -17, -.1); m.add(krumen(.2, 80), 18.72, -29); m.add(sample("impact-wood-light", .88), 19.52, -15, .1); m.add(krumen(.3, 110), 19.52, -26)
m.add(sample("whoosh-short"), 20.94, -28)
for i in range(9): m.add(sample("clock-tick", 1.15), 21.03 + .093 * i, -21, .3 * (-1) ** i)
m.add(ping(.6, [2093, 4186], .14), 21.84, -25); runter(22.05, 22.37, 1); m.add(hum(1.0), 22.38, -25); m.add(krumen(.8, 45), 22.5, -31); m.add(sample("impact-soft-3"), 22.60, -21); m.add(sample("whoosh-soft"), 23.28, -28); klack(23.815, 1)
m.cut_whooshes(); m.room(); m.glue()
m.music("make-funk", [dict(at=0.0, bar=4, until=14.18, end="stop"), dict(at=16.09, bar=12)], db_under=-14.0, db_gap=-10.0)
m.save(peak_db=-6)
