#!/usr/bin/env python3
"""Sound design: 100 Zündungen pro Sekunde (3D). Ignition hits are computed from the same crank-angle functions as
anim/scenes.js (degA, degC), so every hit lands on its flame. Only short events, no drone (reads as hum on phones).
Run: python3 pipeline/reel.py sfx WORK"""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "pipeline"))
from sfx_lib import *  # noqa: F401,F403

m = Mix(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
S, END = m.S, m.total
RPS, T_BR, T_CUT4, D0, T_SPARK = 2.5, 3.75, 20.38, 243, 12.42


def deg_a(t):
    u = np.maximum(0, t - T_BR)
    return D0 + np.minimum(t, T_BR) * RPS * 360 + RPS * 360 * (1 - np.exp(-2.6 * u)) / 2.6 + 12 * u


def smooth(a, b, x):
    k = np.clip((x - a) / (b - a), 0, 1)
    return k * k * (3 - 2 * k)


def firings(ts, deg):
    """times where one of the four cylinders ignites (every 180 degrees at 353)"""
    k = np.floor((deg - 353) / 180)
    return ts[1:][np.diff(k) > 0]


def hit(i, d=0.17):
    """one ignition: punchy mid thump with a crack, slightly different per cylinder"""
    f = 235 + 14 * (i % 4)
    body = sweep(d, f, f * 0.5, curve=0.5) * expdec(d, 0.04)
    crack = svf(noise(d), 1500 + 180 * (i % 4), 0.9) * expdec(d, 0.016)
    return norm(body + 0.75 * crack)


def clack(i):
    return norm(ping(0.06, [2300 + 170 * (i % 4), 3900], 0.009) + 0.4 * svf(noise(0.06), 5200, 1.5) * expdec(0.06, 0.006))


def air(d, f0, f1, q=0.9, a=0.25):
    t = t_(d)
    n = svf(noise(d), f0 * (f1 / f0) ** (t / d), q)
    flutter = 1 + 0.25 * np.sin(2 * np.pi * 11 * t) * np.sin(2 * np.pi * 2.3 * t)
    return norm(n * flutter * env(d, a * d, 0.45 * d))


def zap(d=0.34):
    t = t_(d)
    gate = (np.random.default_rng(7).random(int(d * 240) + 2)[(t * 240).astype(int)] > 0.42).astype(float)
    buzz = np.sign(np.sin(2 * np.pi * 1320 * t + 5 * np.sin(2 * np.pi * 170 * t)))
    return norm((svf(noise(d), 5200, 0.8, "hp") + 0.35 * svf(buzz, 3400, 1.2)) * gate * expdec(d, 0.11))


def roar(d, f0=900, f1=420):
    t = t_(d)
    x = svf(noise(d), f0 * (f1 / f0) ** (t / d), 0.7) * (1 + 0.35 * np.sin(2 * np.pi * 17 * t + 3 * np.sin(2 * np.pi * 5 * t)))
    return norm(x * expdec(d, d / 2.6, 0.02))


# S1: running engine, then time slows down (the hits themselves stretch out)
ts = np.arange(0, S["S2"], 1 / 2000)
for i, t in enumerate(firings(ts, deg_a(ts))):
    slow = smooth(T_BR, T_BR + 1.0, t)
    m.add(hit(i, 0.17 + 0.25 * slow), t, -11 - 3 * slow)
for i, t in enumerate(firings(ts, deg_a(ts) + 95)):
    m.add(clack(i), t, -24)
m.add(norm(svf(sweep(1.1, 1500, 180, "saw", 0.6), 2200, 0.7, "lp") * env(1.1, 0.03, 0.7)), T_BR + 0.08, -23)
m.add(whoosh(1.0, 3600, 420, peak=0.25), T_BR + 0.05, -14)
m.add(whoosh(0.5, 600, 4200, peak=0.75), S["S2"] - 0.38, -13)

# S2: valve opens, air and fuel rush in
m.add(clack(1), S["S2"] + 0.22, -14)
m.add(air(2.5, 700, 2100), S["S2"] + 0.25, -15)
for k in range(9):
    m.add(tick(3000 + 350 * (k % 5)), S["S2"] + 0.7 + 0.21 * k, -27)

# S3: both valves shut, pressure rises, ten cells go out one by one
m.add(clack(2), S["S3"] + 0.10, -12)
m.add(riser(2.9, 260, 2600), S["S3"] + 0.35, -15)
for k in range(9):
    m.add(tick(900 + 160 * k), S["S3"] + 0.75 + 2.35 * (1 - (1 - (k + 1) / 9.5) ** 0.75), -19 + 0.6 * k)

cym = sample("reverse-cymbal-2s")
m.add(cym, T_SPARK - 0.12 - len(cym) / SR, -17)
# S4: silence for a blink, spark, ignition, heat, power stroke
m.add(zap(), T_SPARK - 0.10, -8)
m.add(boom(1.0, 190, 70), T_SPARK + 0.05, -4)
m.add(sample("impact-soft-2", 0.9), T_SPARK + 0.04, -7)
m.add(roar(2.3), T_SPARK + 0.08, -14)
for k in range(14):
    m.add(tick(1500 + 70 * k), 13.05 + 0.07 * k, -25)
m.add(ping(0.5, [1318, 1976], 0.12), 14.08, -19)
m.add(whoosh(1.5, 2600, 300, peak=0.3), 15.0, -10)
m.add(boom(0.7, 210, 80), 15.05, -8)
m.add(roar(1.7, 1100, 350), 15.05, -15)

# S5: exhaust valve opens, gas hisses out; then all four cylinders in slow motion
m.add(clack(3), S["S5"] + 0.12, -12)
m.add(air(2.7, 2400, 650, 0.8, 0.12), S["S5"] + 0.16, -15)
m.add(whoosh(0.45, 700, 4200, peak=0.7), T_CUT4 - 0.32, -12)
m.add(sample("impact-soft-1"), T_CUT4, -9)
tc = np.arange(T_CUT4, END, 1 / 2000)
rate = 0.30 + (RPS - 0.30) * smooth(24.0, 27.0, tc)
dc = D0 - (np.sum(rate) / 2000 - np.cumsum(rate) / 2000) * 360
for i, t in enumerate(firings(tc, dc)):
    slow = 1 - smooth(24.0, 27.0, t)
    m.add(hit(i, 0.17 + 0.25 * slow), t, -13 + 3 * slow - (2.5 if t > 28 else 0))
for i, t in enumerate(firings(tc, dc + 95)):
    m.add(clack(i), t, -25)

# S6: the counter pays off, CTA
m.add(whoosh(0.5, 500, 3000, peak=0.6), 23.05, -15)
for k in range(24):
    m.add(tick(2100 if k % 2 else 1700), 23.4 + 0.085 * k, -29)
m.add(sample("success-chime"), 25.32, -15)
m.add(ping(0.9, [1047, 1568, 2093], 0.25), 25.35, -15)
m.add(whoosh(0.4, 800, 3000), 28.0, -18)
m.add(click(4500), 30.2, -9)
m.add(ping(1.0, [1318, 1760], 0.3), 30.24, -17)
m.save(bed=True, bpm=104)
