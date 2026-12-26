#!/usr/bin/env python3
"""Sound design Sektkorken: a real-sounding pop at every bang (one loud, the others quieter), hiss of the gas, tyres, bubbles, glasses. Quiet under the voice."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "pipeline"))
from sfx_lib import *  # noqa: F401,F403
def cut(x, d, rel=.03): n = min(len(x), int(d * SR)); y = x[:n].copy(); q = min(n, int(rel * SR)); y[-q:] *= np.linspace(1, 0, q); return y
def pop(k=0):                                        # cork: short air column (rises a little), hard front, thump
    d = .32; t = t_(d); f = 430 + 260 * np.minimum(1, t / .05); ph = 2 * np.pi * np.cumsum(f) / SR
    return norm(np.sin(ph) * np.exp(-t / .045) + .45 * np.sin(2.7 * ph) * np.exp(-t / .018) + .9 * svf(noise(d), 1500, .6) * np.exp(-t / .012) + .5 * sweep(d, 160, 70) * np.exp(-t / .07))
def hiss(d, a=.02, f=3600):                          # gas streaming out, getting weaker
    t = t_(d); return norm(svf(noise(d), f * (.55 + .45 * np.exp(-t / (d * .4))), .5) * np.minimum(1, t / a) * np.exp(-t / (d * .38)) * np.minimum(1, (d - t) / .05))
def jet(d):                                          # rocket: broad air stream without any tone
    t = t_(d); w = .8 + .2 * svf(noise(d), 9, .7) / .2; return norm((svf(noise(d), 700, .4) + .5 * svf(noise(d), 2400, .5)) * np.minimum(1, t / .10) * np.minimum(1, (d - t) / .22) * np.clip(w, .4, 1.4))
def clink(f, d=.7): t = t_(d); return norm(sum(a * np.sin(2 * np.pi * f * r * t) * np.exp(-t / (.22 / r)) for r, a in ((1, 1), (2.32, .6), (4.25, .35))))
m = Mix(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
def bang(a, g=0, h=.9): m.add(pop(), a, -10 + g, 0); m.add(hiss(h), a + .02, -20 + g, 0)
bang(0.0, 1, 1.1); m.add(hiss(.8), 1.05, -26); m.add(hiss(.9), 2.09, -27)
m.add(sample("swosh-big-1"), 3.36, -20, pan=-.6, pan_to=.5); m.add(sample("whoosh-short"), 4.52, -19, pan=-.8, pan_to=0); m.add(sample("whoosh-short"), 5.72, -19, pan=0, pan_to=.8)
m.add(pop(), 6.23, -17); m.add(hiss(.7), 6.25, -25)
m.add(cut(sample("bubbles-1", .8), 1.45, .4), 7.02, -23, 0)
m.add(sample("creak-1"), 8.52, -24); m.add(sample("metal-tick"), 8.86, -22)
for i, a in enumerate((10.23, 10.49, 10.75)): m.add(sample("dry-thud", .9 - .04 * i), a, -15, pan=.25)
m.add(sample("metal-tick"), 11.22, -23)
m.add(sample("wood-squeak", 1.3), 12.42, -24); bang(12.885, -2, .8); m.add(hiss(.8), 13.30, -26)
m.add(jet(1.35), 14.02, -19, pan=0)
m.add(hiss(1.6, .3, 5200), 15.25, -28); m.add(sample("glass-1", 1.6), 16.0, -30)
m.add(sample("whoosh-soft"), 17.24, -26); bang(19.09, -4, 1.0)
for i in range(9): m.add(clink(2300 + 370 * ((i * 5) % 7), .5), 21.12 + .13 * i, -33 - (i % 3), pan=(-1) ** i * .5)
bang(22.86, -1, .7); m.add(sample("impact-soft-2"), 23.60, -20); m.add(sample("impact-soft-2"), 24.02, -23); m.add(sample("impact-soft-2"), 24.44, -25)
for i, f in enumerate((1850, 2140, 1620)): m.add(clink(f, .9), 25.08 + .05 * i, -21 - i, pan=(-.5, .5, 0)[i])
bang(26.10, -4, .6)
m.add(sample("wood-squeak", 1.2), 27.35, -23)
m.music("coins", [dict(at=0.0, bar=16)], db_under=-14.5, db_gap=-10.5)
m.save(peak_db=-6)
