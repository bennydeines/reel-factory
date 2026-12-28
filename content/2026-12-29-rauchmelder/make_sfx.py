#!/usr/bin/env python3
"""Sound design Rauchmelder: soft drifting smoke, cover pops off, dark chamber hum, flash ticks, silence when the eye sees nothing, photons, alarm; at the end a sleeper snores, clock ticks, alarm. All quiet under the voice."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "pipeline"))
from sfx_lib import *  # noqa: F401,F403
R = np.random.default_rng(30)
def cut(x, d, rel=.03): n = min(len(x), int(d * SR)); y = x[:n].copy(); q = min(n, int(rel * SR)); y[-q:] *= np.linspace(1, 0, q); return y
def fade(x, a=.02, b=.05): p, q = int(a * SR), int(b * SR); x[:p] *= np.linspace(0, 1, p); x[-q:] *= np.linspace(1, 0, q); return norm(x)
def rauch(d, f=520): t = t_(d); return fade((svf(noise(d), f, .7) + .4 * svf(noise(d), f * 2.6, .6)) * (.7 + .3 * np.sin(2 * np.pi * .9 * t + 1)), min(.25, d / 3), min(.3, d / 3))
def buzz(d): t = t_(d); return fade(np.sin(2 * np.pi * 3050 * t) + .25 * np.sin(2 * np.pi * 6100 * t), .004, .012)
def hum(d, f=62): t = t_(d); return fade(np.sin(2 * np.pi * f * t) + .5 * np.sin(2 * np.pi * f * 2.01 * t) + .22 * np.sin(2 * np.pi * f * 3.02 * t), .12, .12)
def strahl(d, f=440): t = t_(d); return fade((np.sin(2 * np.pi * f * t) + .5 * np.sin(2 * np.pi * f * 1.5 * t)) * (.8 + .2 * np.sin(2 * np.pi * 8 * t)), .03, .06)
m = Mix(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
def blitz(a, g=0): m.add(sample("click-sharp", 1.5), a, -21 + g); m.add(ping(.35, [2100, 3150], .09), a, -26 + g)
def alarm(ts, g=0):
    for b in ts: m.add(buzz(.27), b, -24 + g)
# S1
m.add(rauch(2.5), 0, -26); m.add(ping(.25, [1800], .06), .50, -32); m.add(sample("whoosh-soft"), 1.10, -25); m.add(rauch(1.2, 900), 1.2, -26)
# S2 cover, dark, lamp, eye
m.add(sample("click-sharp", .8), 2.42, -17); m.add(sample("pop-1", .8), 2.43, -20); m.add(sample("swosh-big-1", 1.1), 2.45, -18); m.add(sample("whoosh-short"), 3.12, -26)
m.add(hum(1.2), 3.27, -23); m.add(cut(sample("downlifter-2s", 1.5), 1.0, .3), 3.30, -27)
for a in (4.71, 5.02, 5.33): blitz(a)
m.add(sample("whoosh-short"), 5.30, -27); m.add(cut(sample("squeak-2", .6), .35, .1), 5.82, -31); m.add(sample("toggle", .8), 6.31, -22)
# S3 nothing / past it
m.add(hum(1.75, 48), 6.86, -24); m.add(sample("dry-thud", .8), 8.10, -19); m.add(sample("impact-soft-1"), 8.70, -18)
for a in (8.76, 9.04, 9.32): blitz(a, 1)
m.add(sample("whoosh-short"), 9.28, -27); m.add(strahl(1.2, 392), 9.45, -33); m.add(sample("swish-1"), 9.55, -25, pan=-.4, pan_to=.5); m.add(sample("impact-soft-3"), 10.27, -21)
# S4 smoke, particles, eye, alarm
m.add(rauch(1.1, 800), 10.68, -20); m.add(sample("whoosh-soft"), 11.52, -26); m.add(rauch(1.2, 420), 11.65, -22); m.add(strahl(1.0, 392), 11.75, -33); m.add(sample("whoosh-short"), 12.62, -26)
k = 12.80
while k < 14.05: m.add(ping(.22, [1200 + 1500 * R.random()], .05), k, -27 - 4 * R.random(), pan=1.2 * R.random() - .6); k += .055 + .07 * R.random()
m.add(sample("whoosh-reverse-1s", 1.5), 13.92, -25); m.add(strahl(1.05, 523), 14.14, -30); m.add(sample("toggle", .7), 14.80, -20); m.add(boom(.45, 120, 55), 14.82, -21)
m.add(sample("impact-soft-2"), 15.17, -18); alarm((15.20, 15.60, 16.00))
# S5
m.add(rauch(1.2, 600), 16.10, -29); m.add(sample("chalk-2", 1.2), 16.90, -19); m.add(sample("whoosh-short"), 17.12, -26); m.add(sample("impact-soft-1"), 17.25, -19); m.add(strahl(1.2, 523), 17.30, -33); m.add(rauch(1.2, 420), 17.3, -27)
# S6 night
m.add(cut(sample("snore-1"), 1.2, .3), 18.62, -20)
for i in range(5): m.add(sample("clock-tick"), 19.45 + .5 * i, -23 if i < 3 else -30)
m.add(rauch(1.9, 420), 19.5, -29); m.add(cut(sample("snore-2"), .9, .25), 20.72, -23); m.add(sample("impact-soft-2"), 21.54, -17); alarm((21.56, 21.98, 22.40), 1); m.add(sample("switch-1"), 22.44, -18)
m.cut_whooshes(); m.room(); m.glue()
m.music("coins", [dict(at=0.0, bar=4, until=6.84, end="stop"), dict(at=8.70, bar=8, until=18.585, end="stop")], db_under=-14.0, db_gap=-10.0)
m.save(peak_db=-6)
