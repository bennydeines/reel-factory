#!/usr/bin/env python3
"""Sound design: Auto bauen, Teil 2: Bremsen (3D). Same engine and metal sounds as part 1, plus brake hiss, tyre squeal,
rain (short drops, no carpet of noise), ABS rattle. Times = W in anim/scenes.js. Only short events, no drone.
Run: python3 pipeline/reel.py sfx WORK"""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "pipeline"))
from sfx_lib import *  # noqa: F401,F403
from sfx_lib import boxcar

m = Mix(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
END = m.total
HZ = 2000
W = dict(easy=3.05, disc=4.12, cal=4.98, fertig=5.52, falsch=6.52, foot=7.0, hyd=8.4, clamp=9.35, boost=9.95, full=10.55, brake=13.05,
         heat=15.3, cool=16.88, wet=19.02, lock=20.45, slide=21.12, hit=22.08, abs=22.66, stop=25.35, curve=26.2, frz=27.55, teil=28.05, TX=30.95)
rng = np.random.default_rng(23)


def smooth(a, b, x):
    k = np.clip((x - a) / (b - a), 0, 1)
    return k * k * (3 - 2 * k)


def hit(i, d=0.17):
    f = 235 + 14 * (i % 4)
    body = sweep(d, f, f * 0.5, curve=0.5) * expdec(d, 0.04)
    crack = svf(noise(d), 1500 + 180 * (i % 4), 0.9) * expdec(d, 0.016)
    return norm(body + 0.75 * crack)


def run(t0, t1, rate, gain, start=243.0):
    """engine from t0 to t1; rate(ts) = crank speed in deg/s"""
    ts = np.arange(t0, t1, 1 / HZ)
    r = rate(ts)
    k = np.floor((start + np.cumsum(r) / HZ - 353) / 180)
    for i, t in enumerate(ts[1:][np.diff(k) > 0]):
        v = float(np.interp(t, ts, r))
        m.add(hit(i, 0.17 if v < 1500 else 0.11), t, gain - (3.0 if v > 1500 else 0))


def const(v):
    return lambda t: np.full_like(t, float(v))


def clank(k=0, d=0.35):
    f = [620, 1130, 1790, 2680, 4100]
    return norm(ping(d, [x * (1 + 0.05 * k) for x in f], 0.07, [1, .8, .6, .45, .3]) + 0.5 * svf(noise(d), 2600, 0.8) * expdec(d, 0.012))


def slam(t, g=0.0, k=0):
    m.add(sample("impact-soft-%d" % (1 + k % 3), 0.95), t, -6 + g)
    m.add(boom(0.5, 210, 115), t, -10 + g)
    m.add(clank(k), t + 0.004, -13 + g)


def pss(d=0.4, fc=3800, r=None):
    """short hiss: brake fluid / vacuum / steam"""
    return norm(svf(noise(d), fc, 0.7) * env(d, 0.015, r or d * 0.7))


def grind(d, f=2900):
    """lining on the disc: band noise with a rough flutter"""
    n = svf(noise(d), f, 1.8) * (1 + .5 * np.sin(2 * np.pi * 23 * t_(d)))
    return norm(n * env(d, 0.04, 0.25))


def squeal(d, f0=1050, f1=820, a=0.03, r=0.25):
    """tyre on the road: two detuned tones with noise in the pitch"""
    t = t_(d)
    jit = np.cumsum(boxcar(noise(d), 900)) / SR * 2 * np.pi * 900
    f = f0 + (f1 - f0) * t / d
    ph = 2 * np.pi * np.cumsum(f) / SR
    s = np.sin(ph + jit) + .6 * np.sin(1.49 * ph + 1.3 * jit) + .35 * svf(noise(d), 1700, 1.5)
    return norm(s * env(d, a, r))


def rain(t0, t1, n, gain=-27):
    """single drops instead of a noise carpet"""
    for t in np.sort(rng.uniform(t0, t1, n)):
        d = 0.05
        m.add(norm(svf(noise(d), rng.uniform(2600, 6200), 2.0) * expdec(d, 0.008)), float(t), gain + rng.uniform(-5, 2))


# ---- S1: brake in pieces beside the running car, parts fly off, red light; disc, calliper, wheel
run(0, 3.0, const(900), -15)
m.add(whoosh(0.75, 500, 3800, peak=0.55), 1.15, -11)
m.add(clank(1, 0.25), 1.42, -17)
m.add(sample("dry-thud", 1.1), 1.95, -11)
m.add(tick(1800), 2.2, -15); m.add(sample("error-buzz-soft", 1.15), 2.42, -17)
m.add(whoosh(0.6, 2400, 600, peak=0.8), W["disc"] - 0.62, -13)
m.add(ping(0.8, [980, 1630, 2510], 0.22, [1, .5, .3]), W["disc"], -13); slam(W["disc"], -3)
m.add(whoosh(0.42, 700, 3400, peak=0.8), W["cal"] - 0.4, -14)
slam(W["cal"], -2, 1); m.add(sample("switch-1"), W["cal"] + 0.05, -10)
m.add(sample("stamp-thud"), W["fertig"], -8); m.add(sample("success-bell"), W["fertig"] + 0.03, -15)

# ---- S2: wrong; the foot; fluid, calliper closes; booster
m.add(sample("error-buzz-soft"), W["falsch"] - 0.02, -12); m.add(sample("stamp-thud"), W["falsch"] - 0.04, -9)
m.add(whoosh(0.7, 900, 2600, peak=0.45), 6.3, -13)
run(6.28, 6.98, const(1300), -17)
m.add(sample("dry-thud", 1.1), 7.18, -12)
for i in range(6):                                          # pushing hard, hardly anything happens
    m.add(norm(svf(sweep(0.12, 520 + 30 * i, 430, "saw"), 900, 1.4) * env(0.12, 0.01, 0.08)), 7.55 + 0.13 * i, -24)
m.add(whoosh(0.5, 600, 3000, peak=0.7), 8.3, -15)
m.add(pss(0.6, 2400), 8.75, -18)
m.add(sample("impact-soft-2"), W["clamp"], -8); m.add(clank(0), W["clamp"], -14)
m.add(grind(0.6), W["clamp"] + 0.02, -19)
m.add(sample("pop-1"), 9.22, -14)
m.add(whoosh(0.4, 800, 3800, peak=0.8), W["boost"] - 0.03, -12)
slam(W["boost"] + 0.36, -3, 2)
m.add(pss(0.75, 1500), W["boost"] + 0.4, -15)
m.add(riser(0.7, 380, 1300), W["boost"] + 0.15, -21)
m.add(ping(0.6, [1318, 1976], 0.16), W["full"] + 0.12, -16)

# ---- S3: 100 km/h, full braking, disc glows, air through the channels
run(11.15, W["brake"], const(1500), -16)
m.add(whoosh(0.6, 700, 3600, peak=0.6), 11.0, -13)
m.add(squeal(1.5, 1120, 860, 0.05, 0.9), W["brake"] + 0.04, -21)
m.add(sample("dry-thud", 0.8), W["brake"], -9)
m.add(boom(0.6, 190, 110), W["brake"], -12)
for k in range(12):                                         # power meter counts up
    m.add(tick(1300 + 70 * k), W["brake"] + 0.08 + 0.042 * k, -23)
m.add(whoosh(0.4, 900, 4200, peak=0.75), W["heat"] - 0.3, -13)
m.add(grind(1.5, 3100), W["heat"], -17)
m.add(riser(1.1, 420, 1700), W["heat"] + 0.05, -20)
m.add(whoosh(0.35, 3400, 900, peak=0.3), W["cool"] - 0.05, -14)
m.add(sample("slide-1"), 17.0, -16)
m.add(pss(1.5, 2100, 0.9), 17.2, -19)
m.add(whoosh(1.2, 500, 2600, peak=0.4), 17.3, -17)
m.add(sample("pop-2"), 17.5, -14)
m.add(ping(0.7, [1568, 2093], 0.2), 18.55, -20)

# ---- S4: rain, wheels lock, straight over the line through the cones; ABS rattles
rain(19.0, 22.66, 170)
m.add(whoosh(0.7, 1500, 3400, peak=0.35), 18.98, -15)
run(19.05, 20.4, const(900), -18)
m.add(sample("switch-1", 0.8), W["lock"] - 0.02, -9); m.add(sample("dry-thud", 0.85), W["lock"], -8)
m.add(squeal(1.65, 900, 720, 0.03, 0.5), W["lock"] + 0.02, -19)
m.add(norm(svf(noise(1.7), 1500, 0.8) * env(1.7, 0.1, 0.7)), W["lock"], -24)
m.add(sample("impact-soft-3"), W["hit"], -6)
for k in range(5):
    m.add(sample("pop-1", 0.7 + 0.07 * k), W["hit"] + 0.02 + 0.05 * k, -12)
m.add(sample("stamp-thud"), W["hit"] + 0.02, -10); m.add(sample("error-buzz-soft", 0.95), W["hit"] + 0.06, -14)
m.add(whoosh(0.35, 900, 4200, peak=0.7), W["abs"] - 0.15, -14)
t = 23.0
while t < 24.3:                                             # the typical ABS rattle: 7 pulses per second, as in the picture
    m.add(sample("dry-thud", 1.5), t, -13); m.add(clank(3, 0.09), t + 0.01, -21); m.add(pss(0.07, 3000), t + 0.05, -23)
    t += 1 / 7
m.add(sample("pop-2"), 23.78, -14)

# ---- S5: it stops right at the line
rain(24.3, 26.12, 80)
t = 24.42
while t < W["stop"] - 0.05:
    m.add(sample("dry-thud", 1.4), t, -15); m.add(pss(0.07, 3000), t + 0.05, -24)
    t += 1 / 7
m.add(squeal(0.5, 1250, 980, 0.06, 0.3), W["stop"] - 0.48, -25)
m.add(sample("impact-soft-1", 0.9), W["stop"], -8); m.add(pss(0.5, 3200), W["stop"] + 0.05, -16)
for i in range(3):
    m.add(sample("pop-1", 0.95 + 0.1 * i), W["stop"] - 0.03 + 0.12 * i, -14)
m.add(sample("success-bell"), W["stop"] + 0.12, -14)

# ---- S6: the curve, straight on, freeze; part 3; falls apart into frame 0
m.add(whoosh(0.5, 700, 3000, peak=0.5), 26.02, -14)
run(26.15, 27.45, const(900), -18)
m.add(squeal(0.55, 1000, 840, 0.05, 0.2), 27.0, -24)
m.add(sample("stamp-thud"), 27.42, -9); m.add(sample("error-buzz-soft", 1.1), 27.45, -15)
m.add(sample("downlifter-2s", 1.5), W["frz"], -16)
m.add(sample("pop-1"), 27.95, -13)
for k in range(4):
    m.add(sample("clock-tick"), 28.1 + 0.5 * k, -17)
m.add(whoosh(0.35, 800, 3000), 30.28, -17)
m.add(whoosh(0.8, 500, 3800, peak=0.5), W["TX"] - 0.1, -10)
slam(W["TX"] + 0.02, -3, 1)
m.add(click(4500), 31.1, -8); m.add(ping(0.9, [1318, 1760], 0.28), 31.14, -16)
run(31.15, END, const(900), -16, start=243 + (31.15 - END) * 900)
m.save(bed=True, bpm=112)
