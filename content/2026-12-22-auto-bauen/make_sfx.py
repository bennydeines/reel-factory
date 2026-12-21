#!/usr/bin/env python3
"""Sound design: Du willst ein Auto bauen? (3D). Engine hits use the same crank speed as anim/scenes.js, so the engine
audibly dies at the traffic light and revs up in S3. Only short events, no drone (reads as hum on phones).
Run: python3 pipeline/reel.py sfx WORK"""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "pipeline"))
from sfx_lib import *  # noqa: F401,F403

m = Mix(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
S, END = m.S, m.total
HZ = 2000


def smooth(a, b, x):
    k = np.clip((x - a) / (b - a), 0, 1)
    return k * k * (3 - 2 * k)


def firings(ts, deg):
    k = np.floor((deg - 353) / 180)
    return ts[1:][np.diff(k) > 0]


def hit(i, d=0.17):
    f = 235 + 14 * (i % 4)
    body = sweep(d, f, f * 0.5, curve=0.5) * expdec(d, 0.04)
    crack = svf(noise(d), 1500 + 180 * (i % 4), 0.9) * expdec(d, 0.016)
    return norm(body + 0.75 * crack)


def run(t0, t1, rate, gain, start=243.0):
    """engine from t0 to t1; rate(ts) = crank speed in deg/s"""
    ts = np.arange(t0, t1, 1 / HZ)
    r = rate(ts)
    dg = start + np.cumsum(r) / HZ
    for i, t in enumerate(firings(ts, dg)):
        v = float(np.interp(t, ts, r))
        m.add(hit(i, 0.17 if v < 1500 else 0.11), t, gain - (3.0 if v > 1500 else 0) - (2.5 if v > 2600 else 0))


def clank(k=0, d=0.35):
    """metal on metal: a few inharmonic partials"""
    f = [620, 1130, 1790, 2680, 4100]
    return norm(ping(d, [x * (1 + 0.05 * k) for x in f], 0.07, [1, .8, .6, .45, .3]) + 0.5 * svf(noise(d), 2600, 0.8) * expdec(d, 0.012))


def slam(t, g=0.0, k=0):
    m.add(sample("impact-soft-%d" % (1 + k % 3), 0.95), t, -6 + g)
    m.add(boom(0.5, 210, 115), t, -10 + g)
    m.add(clank(k), t + 0.004, -13 + g)


# ---- S1: taken apart, engine idles; parts are thrown out, engine in, wheels on, done
run(0, 4.6, lambda t: np.full_like(t, 900.0), -15)
m.add(whoosh(0.75, 500, 3600, peak=0.6), 2.25, -12)
m.add(sample("slide-1"), 2.32, -16)
m.add(whoosh(0.45, 2600, 500, peak=0.75), 2.98, -13)
slam(3.36, 1.5)
for i, t in enumerate([3.66, 3.76, 3.86, 3.96]):
    m.add(sample("pop-1", 0.85 + 0.09 * i), t, -13)
    m.add(clank(i, 0.22), t, -13)
slam(4.22, -1, 1)
m.add(sample("success-bell"), 4.24, -15)

# ---- S2: wrong. The car rolls up to the light, the engine stutters and dies
m.add(sample("error-buzz-soft"), 4.68, -12)
m.add(sample("stamp-thud"), 4.66, -8)


def rpm2(t):
    v = 1 - smooth(5.6, 7.95, t)
    j = np.where(v < .25, .28 * np.maximum(0, np.sin(t * 26)) * smooth(7.0, 7.6, t) * (1 - smooth(8.05, 8.25, t)), 0)
    return np.where(t > 8.25, 0, v * 2.6 + j) * 330


run(4.66, 8.3, rpm2, -14)
m.add(tick(1800), 5.35, -14)
for i, t in enumerate([7.45, 7.68, 7.88, 8.05]):          # shaking before it stalls
    m.add(sample("dry-thud", 1.1 - 0.08 * i), t, -16 + i)
m.add(norm(svf(sweep(0.55, 900, 140, "saw", 0.6), 1500, 0.8, "lp") * env(0.55, 0.01, 0.4)), 8.12, -19)
m.add(norm(svf(noise(1.0), 2600, 0.6) * env(1.0, 0.04, 0.8)), 8.27, -23)
m.add(sample("dry-thud", 0.8), 8.27, -9)
# clutch flies together, then the pedal separates it
m.add(whoosh(0.8, 500, 3400, peak=0.7), 8.92, -11)
m.add(clank(1), 9.86, -11); m.add(sample("impact-soft-2"), 9.86, -11)
m.add(sample("switch-1"), 10.02, -9)
m.add(norm(svf(sweep(0.5, 1400, 300, "sine", 0.7), 1200, 0.7) * env(0.5, 0.01, 0.35)), 10.0, -22)
m.add(sample("pop-2"), 10.18, -14)

# ---- S3: rev counter climbs through the green band; gears drop in, 1-2-3
RP = [(10.9, .9), (11.6, 1.2), (12.45, 2.3), (13.3, 3.9), (13.85, 4.2), (14.25, 6.9)]


def rpm3(t):
    out = np.full_like(t, RP[0][1])
    for (a, x), (b, y) in zip(RP, RP[1:]):
        out = np.where(t >= a, x + (y - x) * smooth(a, b, t), out)
    return out * 300


m.add(whoosh(0.4, 700, 3800, peak=0.7), 10.72, -13)
run(10.95, 14.22, rpm3, -14)
m.add(riser(1.3, 420, 1500), 12.25, -21)
m.add(ping(0.6, [1318, 1976], 0.16), 13.62, -17)
m.add(whoosh(0.35, 900, 4200, peak=0.8), 13.98, -13)
for i, t in enumerate([14.52, 14.62, 14.72, 14.82, 14.92]):
    m.add(clank(i, 0.3), t, -11); m.add(sample("impact-soft-%d" % (1 + i % 3), 1.1 + 0.05 * i), t, -12)
for i, t in enumerate([15.05, 15.45, 15.95]):
    m.add(sample("switch-1", 0.95 + 0.08 * i), t - 0.03, -8); m.add(clank(i + 2, 0.2), t, -13)
    m.add(norm(svf(sweep(0.4, 520 + 160 * i, 700 + 200 * i), 1500, 0.8) * env(0.4, 0.02, 0.25)), t, -25)

# ---- S4: the bend: tyres, metre counter; differential
m.add(whoosh(0.45, 2800, 600, peak=0.4), 16.14, -13)
m.add(norm(svf(noise(2.6), 1900, 1.6) * env(2.6, 0.5, 1.2) * (1 + .4 * np.sin(2 * np.pi * 7 * t_(2.6)))), 17.0, -27)
for k in range(22):
    m.add(tick(1500 + 40 * k), 17.1 + 0.125 * k, -26)
m.add(ping(0.6, [1175, 1568], 0.16), 19.86, -17)
m.add(whoosh(0.7, 500, 3600, peak=0.72), 20.36, -11)
slam(21.12, -3, 2)
for k in range(9):
    m.add(clank(k % 3, 0.12), 21.3 + 0.115 * k, -25)
m.add(sample("pop-2"), 21.42, -15)

# ---- S5: clutch, gearbox, shaft, differential snap in; light on, go
for i, t in enumerate([22.62, 22.76, 22.90, 23.04]):
    m.add(clank(i, 0.28), t, -10); m.add(sample("impact-soft-%d" % (1 + i % 3), 1.0 + 0.06 * i), t, -9)
m.add(whoosh(0.5, 900, 5200, peak=0.6), 23.0, -14)
m.add(sample("toggle"), 23.44, -9)


def rate5(t):
    return 520 + 46 * smooth(23.45, 24.6, t) / 2.1 * 37 / 11 * 26 / 18 * 21 / 23 * 57.3 * .55


run(22.46, 25.75, rate5, -14)
m.add(whoosh(1.1, 380, 2600, peak=0.45), 23.45, -9)
m.add(sample("whoosh-medium-1s"), 24.0, -13)

# ---- S6: red light ahead, no brake: everything freezes; part 2; falls apart into frame 0
m.add(tick(1800), 25.0, -15); m.add(sample("error-buzz-soft", 1.15), 25.25, -15)
cym = sample("reverse-cymbal-2s"); cym = cym[-int(0.75 * SR):] * np.linspace(0, 1, int(0.75 * SR))
m.add(cym, 25.02, -14)
m.add(sample("downlifter-2s", 1.5), 25.75, -14)
m.add(sample("impact-soft-1", 0.8), 25.78, -7)
m.add(sample("pop-1"), 26.08, -13)
for k in range(3):
    m.add(sample("clock-tick"), 26.25 + 0.5 * k, -16)
m.add(sample("stamp-thud"), 26.80, -10)
m.add(whoosh(0.35, 800, 3000), 28.36, -17)
m.add(whoosh(0.7, 500, 3800, peak=0.45), 28.9, -10)
slam(28.95, -2, 1)
m.add(click(4500), 29.2, -8); m.add(ping(0.9, [1318, 1760], 0.28), 29.24, -16)
run(29.3, END, lambda t: np.full_like(t, 900.0), -16, start=243 + (29.3 - END) * 900)
m.save(bed=True, bpm=112)
