#!/usr/bin/env python3
"""Sound design Auto bauen 4 (all-wheel drive): snow under the wheels, dry metal clicks when parts dock, snow on the lens, snowman. No engine hum, all quiet under the voice."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "pipeline"))
from sfx_lib import *  # noqa: F401,F403
def cut(x, d, rel=.03): n = min(len(x), int(d * SR)); y = x[:n].copy(); q = min(n, int(rel * SR)); y[-q:] *= np.linspace(1, 0, q); return y
def spin(d, f=1500, fl=17, a=.05, up=0):              # wheel spinning in snow: grainy hiss with a flutter, no tone
    t = t_(d); w = .55 + .45 * np.maximum(0, np.sin(2 * np.pi * (fl * t + up * t * t))) ** 1.5; g = np.clip(svf(noise(d), 60, .5) * 4, -.6, .6)
    return norm((svf(noise(d), f, .7) + .55 * svf(noise(d), f * 2.6, .6)) * w * (1 + g) * np.minimum(1, t / a) * np.minimum(1, (d - t) / .12))
def scrape(d, f=2300): t = t_(d); return norm(svf(noise(d), f, 1.0) * (1 + .5 * np.sin(2 * np.pi * 27 * t)) * np.minimum(1, t / .03) * np.exp(-t / (d * .6)))
def fump(d=.5, f=900): t = t_(d); return norm(svf(noise(d), f, .5) * np.exp(-t / .07) + .5 * svf(noise(d), 3200, .5) * np.exp(-t / .16) + .5 * sweep(d, 150, 60) * np.exp(-t / .08))   # soft lump of snow
def groan(d): t = t_(d); return norm(svf(noise(d), 330 + 260 * t / d, 7) * (.5 + .5 * np.abs(np.sin(2 * np.pi * (6 * t + 5 * t * t)))) * np.minimum(1, t / .1) * np.minimum(1, (d - t) / .1))
m = Mix(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
def dock(a, g=0, pan=0): m.add(sample("metal-tick", .85), a, -15 + g, pan); m.add(sample("dry-thud", 1.2), a, -18 + g, pan)
m.add(spin(1.1, 900, 9, .05), 0.0, -21, pan=-.3, pan_to=.6); m.add(sample("swosh-big-1"), .55, -22, pan=0, pan_to=.8)
m.add(scrape(.42), 1.30, -20); m.add(sample("whoosh-short"), 1.80, -25); m.add(sample("snow-step-2", .8), 1.95, -20); m.add(sample("snow-step-3", .8), 2.25, -21)
m.add(spin(.86, 1500, 15), 2.60, -18, pan=.3); m.add(fump(), 3.47, -16); m.add(cut(sample("wind-1"), 1.0, .5), 3.45, -27)
m.add(spin(.90, 1250, 13, .05, 4), 4.36, -19, pan=-.3); m.add(spin(.78, 1700, 19, .03, 6), 5.23, -17, pan=.2); m.add(fump(.6), 5.97, -11); m.add(sample("snow-step-1", .7), 6.05, -18)
m.add(cut(sample("squeak-1", .8), .24, .1), 6.42, -23, -.5, .5); m.add(sample("swish-2", .9), 6.40, -18, -.6, .6); m.add(sample("whoosh-soft"), 6.62, -25); m.add(sample("metal-tick", 1.1), 7.02, -23, .3)
m.add(spin(1.12, 1500, 18, .03, 2), 8.42, -18, pan=.2)
for a, g, p in ((9.90, -6, -.2), (10.05, -4, .1), (10.27, -3, .3)): m.add(sample("whoosh-short", 1.2), a - .22, -27, p); dock(a, g, p)
dock(10.795, 3); m.add(sample("hit-deep-1", 1.1), 10.795, -20)
m.add(cut(sample("snow-walk"), 1.3, .3), 11.45, -23, pan=.4, pan_to=-.2); m.add(cut(sample("snow-walk", 1.1), 1.2, .3), 12.95, -22)
for i in range(16): m.add(sample("metal-tick", 1.25 + .02 * i), 14.62 + .045 * i, -25 - .3 * i, pan=.5 - .06 * i)
dock(15.89, 2); m.add(scrape(.35, 3400), 15.90, -25)
m.add(groan(1.15), 16.40, -20); m.add(sample("creak-1", 1.2), 16.62, -23)
m.add(sample("snow-step-4", .8), 17.75, -21); m.add(sample("crack-1", 1.2), 18.62, -23); m.add(spin(.80, 2300, 21, .03), 19.05, -20, pan=.2)
m.add(sample("whoosh-soft"), 19.80, -26); m.add(sample("switch-1"), 20.73, -21)
for i in range(4): m.add(click(3400 if i % 2 else 2700), 21.50 + .11 * i, -24)
m.add(spin(1.12, 2300, 21, .03), 22.20, -22); m.add(sample("metal-1", 1.1), 23.33, -19); m.add(scrape(.30, 2900), 23.32, -19)
m.add(spin(.95, 1400, 16, .05, 9), 23.93, -18, pan=.3); m.add(fump(.8, 700), 24.93, -9); m.add(sample("hit-deep-2"), 24.93, -17); m.add(sample("swosh-big-2"), 24.98, -18, pan=-.2, pan_to=.5)
for i in range(6): m.add(fump(.3, 1300 + 150 * i), 25.20 + .10 * i, -24 - i, pan=(-1) ** i * .5)
m.add(scrape(.9, 1300), 25.95, -20); m.add(scrape(.8, 1000), 26.85, -23, pan=-.3); m.add(scrape(.7, 1200), 27.55, -21)
m.add(fump(.8, 600), 28.26, -8); m.add(sample("plop-1", .8), 28.27, -18); m.add(fump(.6, 1100), 28.46, -11); m.add(sample("snow-step-1", .7), 28.55, -19)
m.music("make-funk", [dict(at=0.0, bar=36)], db_under=-14.0, db_gap=-10.0)
m.save(peak_db=-6)
