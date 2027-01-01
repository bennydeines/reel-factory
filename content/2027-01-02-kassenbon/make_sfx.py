#!/usr/bin/env python3
"""Sound design Kassenbon: a real receipt printer, laser that gets crossed out, heater dots, melting grains and one deep hit for black, fingernail on paper, the writing fades to silence, toaster, empty receipt."""
import os, subprocess, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "pipeline"))
from sfx_lib import *  # noqa: F401,F403
HERE = os.path.dirname(os.path.abspath(__file__)); R = np.random.default_rng(12)
def cut(x, d, rel=.03): n = min(len(x), int(d * SR)); y = x[:n].copy(); q = min(n, int(rel * SR)); y[-q:] *= np.linspace(1, 0, q); return y
def fade(x, a=.02, b=.05): x = x.copy(); p, q = int(a * SR), int(b * SR); x[:p] *= np.linspace(0, 1, p); x[-q:] *= np.linspace(1, 0, q); return norm(x)
def wav(n, c={}):
    if n not in c: c[n] = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", os.path.join(HERE, "quelle", n + ".wav"), "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout, np.float32).astype(float)
    return c[n]
def rs(x, r): return x if r == 1 else np.interp(np.arange(0, len(x) - 1, r), np.arange(len(x)), x)
def clip(n, at, d, rate=1.0, a=.01, rel=.06): x = wav(n); i = int(at * SR); return fade(rs(x[i:i + int(d * rate * SR)], rate), a, rel)
m = Mix(os.path.join(HERE, ".."))
def druck(a, d, g=-13, at=0.0, rate=1.0, pan=0.0): m.add(clip("345057", at, d, rate), a, g, pan)
def kratz(a, d, g=-12, rate=1.0, pan=0.0, to=None):   # fingernail on paper: bright short rub
    m.add(fade(svf(noise(d), 3400 * rate, .9) * (.55 + .45 * np.sin(2 * np.pi * 46 * t_(d)) ** 2), .012, .04), a, g - 4, pan, pan_to=to); m.add(clip("10419", .03, min(d, .6), .9 * rate, .01, .05), a, g - 5, pan, pan_to=to)
# S1 the printer fires, lid up, no ink, letters come out of the dot line
m.add(sample("hit-deep-2"), .02, -13); druck(.02, .66, -10); druck(.66, .54, -12, .7)
m.add(sample("switch-1", .8), 1.23, -12); m.add(sample("whoosh-short"), 1.24, -26); m.add(sample("plop-1"), 1.30, -14); m.add(sample("error-buzz-soft"), 1.52, -18)
druck(2.18, 1.20, -11, 1.3)
# S2 laser, no, head, dots
d = .86; t = t_(d); m.add(fade(np.sin(2 * np.pi * (188 + 7 * np.sin(2 * np.pi * 5 * t)) * t) + .5 * svf(noise(d), 2900, 1.5), .04, .05), 3.41, -23, -.4, pan_to=.4)
m.add(sample("error-buzz-soft", .9), 4.30, -12); m.add(sample("hit-deep-1"), 4.32, -14)
m.add(sample("whoosh-short"), 4.80, -26); m.add(sample("metal-tick"), 4.86, -20)
for i in range(20): m.add(cut(ping(.05, [1500 * 2 ** (i / 16), 2250 * 2 ** (i / 16)], .014), .05), 5.14 + i * .038, -23, -.7 + 1.4 * i / 19)
druck(6.02, 1.14, -14, 2.2)
for i in range(18): m.add(cut(ping(.04, [1900 + 260 * R.integers(5), 3100], .010), .04), 6.02 + i / 16, -26, .8 * (R.random() - .5))
# S3 blank sheet, cut through it, colour goes invisible
m.add(clip("382654", 14.85, .55), 7.20, -16, .4, pan_to=-.2); m.add(sample("whoosh-long-2s", 1.5), 8.15, -27)
for i in range(9): m.add(sample("stone-1", 1.7 + .5 * R.random()), 8.55 + i * .09 + .03 * R.random(), -29 - 2 * R.random(), R.random() - .5)
m.add(sample("whoosh-reverse-1s", 1.3), 9.45, -28); m.add(sample("success-chime", .8), 10.20, -24)
# S4 two kinds of grain, hot pad, melting, black
m.add(sample("pop-1"), 11.50, -17, -.3); m.add(sample("pop-2"), 11.86, -17, .3); m.add(sample("whoosh-short"), 12.42, -27)
m.add(sample("impact-soft-1"), 13.235, -12); m.add(cut(sample("steam-2"), .9, .2), 13.24, -22); m.add(cut(sample("bubbles-1"), .95, .15), 13.50, -19); m.add(sample("riser-short-2s", 2.0)[-int(.95 * SR):], 13.57, -24)
m.add(sample("hit-deep-1"), 14.545, -6); m.add(sample("impact-soft-2"), 14.55, -13); m.add(sample("splash-1", .7), 14.56, -22)
druck(15.20, .62, -11, 3.1)
# S5 finger, scratching: two eyes, the mouth
m.add(sample("whoosh-short"), 15.80, -24); m.add(sample("swish-4", 1.2), 16.06, -25, .2); m.add(sample("swish-4", 1.3), 16.28, -25, -.2)
kratz(16.84, .22, -9, 1.05, -.2); kratz(17.24, .22, -9, 1.15, .2); kratz(17.90, .68, -8, .95, -.3, .3); m.add(sample("success-bell", 1.1), 18.66, -20)
# S6 sun, fading, nothing left; toaster; receipt; empty
m.add(sample("whoosh-long-2s"), 19.15, -28); m.add(sample("downlifter-2s", 1.0), 20.10, -23); m.add(sample("clock-tick"), 19.75, -24); m.add(sample("clock-tick"), 20.25, -25); m.add(sample("clock-tick"), 20.75, -27); m.add(sample("clock-tick"), 21.25, -30)
m.add(sample("spring-3"), 22.04, -12); m.add(sample("kettle-klack"), 22.04, -13); m.add(cut(sample("steam-1"), .7, .25), 22.06, -25); m.add(sample("impact-wood-light", 1.2), 22.66, -19); m.add(sample("dry-thud", 1.3), 22.70, -22)
m.add(sample("swish-1"), 22.92, -20, -.5, pan_to=.1); m.add(clip("382654", 14.9, .5, 1.1), 22.95, -19); m.add(sample("swish-2", 1.1), 23.58, -18); m.add(clip("382654", 14.95, .35, 1.3), 23.60, -18)
m.add(sample("impact-soft-3"), 23.82, -14); m.add(sample("impact-soft-1", 1.3), 24.25, -17, -.4); m.add(sample("duck-1", 1.0), 24.40, -14, -.4)
m.cut_whooshes(); m.room(); m.glue()
m.music("coins", [dict(at=0.0, bar=4, until=4.28, end="stop"), dict(at=4.80, bar=8, until=13.22, end="stop"), dict(at=14.545, bar=16, until=23.80, end="stop")], db_under=-15.0, db_gap=-11.0)
m.save(peak_db=-6)
