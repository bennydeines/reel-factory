#!/usr/bin/env python3
"""Sound design: Wankelmotor (3D, short). Every ignition = short thump with crackle; rotor = soft swishes; crosses = buzz + stamp.
Only short events, no drone. Times = W in anim/scenes.js. Run: python3 pipeline/reel.py sfx WORK"""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "pipeline"))
from sfx_lib import *  # noqa: F401,F403
from sfx_lib import boxcar

m = Mix(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
END = m.total
HZ = 2000
rng = np.random.default_rng(37)
W = dict(pist=1.05, noCyl=1.75, valve=3.0, noVal=3.36, tri=4.12, seat=4.95, suck=5.55, fire=7.36, out=8.15, same=9.45, turn=10.56, car=13.26, fuel=16.0, oil=17.72, vote=19.18, back=21.1)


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


def fire(t, g=0.0, k=0):
    """one ignition: spark, thump, burning gas"""
    m.add(click(5200), t - 0.03, -12 + g)
    m.add(boom(0.42, 210 + 12 * k, 95), t, -6 + g)
    m.add(sample("impact-soft-1", 1.0 + 0.06 * k), t, -7 + g)
    d = 0.5
    m.add(norm(svf(noise(d), np.linspace(2600, 700, int(d * SR)), 0.6) * expdec(d, 0.12, 0.01)), t, -15 + g)


def spin(t0, t1, om, th0, gain):
    """rotor running: a soft swish and a small thump at every ignition (th = 2 pi n)"""
    n = int(np.ceil((om * t0 + th0) / (2 * np.pi)))
    while True:
        t = (2 * np.pi * n - th0) / om
        if t >= t1:
            break
        d = 0.24
        m.add(norm(sweep(d, 180, 105) * expdec(d, 0.06, 0.004) + 0.35 * svf(noise(d), 1500, 0.7) * expdec(d, 0.05)), t, gain)
        m.add(whoosh(0.3, 700, 1900, peak=0.5), t + 0.15, gain - 9)
        n += 1


VR = 11.5
# ---- S1: rotor on fire; piston engine crossed out, valve crossed out; triangle slides in
spin(0, 1.0, VR, 2.75, -9)
m.add(sample("impact-soft-1"), 0.0, -9)
m.add(whoosh(0.4, 700, 3400, peak=0.6), W["pist"] - 0.18, -12)
run(W["pist"], 3.0, const(1500), -17)
m.add(sample("error-buzz-soft"), W["noCyl"], -12); m.add(sample("stamp-thud"), W["noCyl"], -8); m.add(whoosh(0.2, 2600, 1200, peak=0.3), W["noCyl"] - 0.05, -13)
m.add(whoosh(0.3, 900, 3600, peak=0.6), W["valve"] - 0.12, -14)
for i in range(6):                                          # valve ticking
    m.add(clank(i % 2, 0.07), W["valve"] + 0.08 + 0.19 * i, -22)
m.add(sample("error-buzz-soft", 1.1), W["noVal"], -12); m.add(sample("stamp-thud", 1.05), W["noVal"], -8); m.add(whoosh(0.2, 2600, 1200, peak=0.3), W["noVal"] - 0.05, -13)
m.add(whoosh(0.35, 700, 3000, peak=0.5), W["tri"] - 0.1, -13)
m.add(ping(0.8, [784, 1175, 1568], 0.22, [1, .6, .3]), W["tri"] + 0.08, -15)
m.add(whoosh(0.6, 500, 2800, peak=0.85), W["seat"] - 0.55, -12); slam(W["seat"], 0); m.add(clank(1, 0.4), W["seat"], -11)
# ---- S2: suck, fire, push out - at the same time
m.add(pss(0.9, 1500), W["suck"] + 0.15, -15); m.add(sample("pop-1"), 5.82, -13)
m.add(riser(0.7, 360, 900), W["fire"] - 0.72, -22)
fire(W["fire"], 2); m.add(sample("pop-1", 1.1), W["fire"] - 0.08, -14)
m.add(pss(0.8, 950), W["out"], -14); m.add(sample("pop-2"), W["out"], -13)
m.add(whoosh(0.38, 600, 3800, peak=0.9), W["same"] - 0.36, -12)
fire(W["same"], 3, 1); m.add(sample("success-bell"), W["same"] + 0.03, -16)
for i in range(3):
    m.add(sample("pop-1", 1 + 0.12 * i), W["same"] + 0.05 + 0.06 * i, -13)
# ---- S3: one turn, three fires
m.add(whoosh(0.35, 700, 3200, peak=0.6), W["turn"] - 0.15, -14)
for i, t in enumerate((10.92, 11.72, 12.52)):
    fire(t, 2 + i, i); m.add(ping(0.5, [659 * (1.26 ** i), 988 * (1.26 ** i)], 0.14), t + 0.02, -14)
    m.add(whoosh(0.6, 500, 1700, peak=0.6), t + 0.16, -19)
# ---- S4: in the car; thirsty; burns oil; vote; loop
m.add(whoosh(0.7, 2600, 600, peak=0.4), W["car"] - 0.1, -13)
spin(W["car"] + 0.1, W["fuel"], 9.0, 0.0, -15)
m.add(sample("pop-2"), 14.3, -13)
m.add(whoosh(0.35, 800, 3200, peak=0.6), W["fuel"] - 0.12, -14)
t = W["fuel"] + 0.1
while t < W["oil"] - 0.05:                                  # gulping
    f = rng.uniform(260, 700)
    m.add(norm(sweep(0.1, f, f * 1.7, curve=0.8) * env(0.1, 0.006, 0.08)), t, -16 + rng.uniform(-4, 2)); t += rng.uniform(0.035, 0.09)
for k in range(14):
    m.add(tick(1100 + 60 * k), 16.45 + 0.05 * k, -20)
m.add(sample("error-buzz-soft", 1.2), 17.35, -16)
m.add(whoosh(0.3, 900, 3600, peak=0.6), W["oil"] - 0.1, -14)
for i in range(26):                                         # oil crackles
    d = 0.05
    m.add(norm(svf(noise(d), rng.uniform(1800, 5200), 1.4) * expdec(d, 0.008)), W["oil"] + 0.1 + rng.uniform(0, 1.25), -19 + rng.uniform(-6, 2))
m.add(sample("pop-1"), 17.97, -13); m.add(sample("stamp-thud"), 18.35, -11)
m.add(whoosh(0.35, 800, 3000, peak=0.6), W["vote"] - 0.12, -14)
spin(W["vote"], END - 0.02, VR, 2.75 - VR * END, -12)
m.add(sample("pop-1"), 19.37, -10); m.add(click(4500), 19.7, -9); m.add(sample("success-bell"), 19.4, -17)
m.add(sample("pop-2"), 20.37, -10); m.add(click(4200), 20.8, -9); m.add(sample("error-buzz-soft", 1.15), 20.4, -18)
m.add(sample("whoosh-reverse-1s"), W["back"] - 0.1, -13)
m.save(bed=True, bpm=112)
