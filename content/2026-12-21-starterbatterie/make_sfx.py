#!/usr/bin/env python3
"""Sound design: Starterbatterie im Winter. Times = scene start + the scene-time constants in anim/scenes.js.
Run: python3 pipeline/reel.py sfx WORK"""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "pipeline"))
from sfx_lib import *  # noqa: F401,F403

m = Mix(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
m.cut_whooshes()
S = m.S


def crackle(d, n=40, seed=3):
    """ice crackling: scattered tiny clicks"""
    r = np.random.default_rng(seed)
    out = np.zeros(int(d * SR))
    for _ in range(n):
        c = click(int(r.uniform(3000, 7000)), 0.02) * r.uniform(0.3, 1.0)
        i = int(r.uniform(0, d - 0.03) * SR)
        out[i:i + len(c)] += c
    return norm(out)


def grind(d, rate=14):
    """starter motor struggling: low pulsed buzz"""
    t = t_(d)
    pulse = (np.sin(2 * np.pi * rate * t) > 0).astype(float) * 0.7 + 0.3
    body = sweep(d, 95, 70, shape="saw") * pulse
    return norm(svf(body, 400, 0.8, "lp") * env(d, 0.03, 0.25))


def sizzle(d):
    t = t_(d)
    return norm(svf(noise(d), 6000, 0.7, "hp") * (0.6 + 0.4 * np.sin(2 * np.pi * 3 * t)) * env(d, 0.3, 0.5))


# S1: donut fills, battery dies, winter arrives
m.add(riser(1.9, 300, 1800), S["S1"] + 0.4, -22)
for k in range(9):
    m.add(tick(1600 + 90 * k), S["S1"] + 0.45 + 0.2 * k, -24)
m.add(boom(0.5, 110, 60), S["S1"] + 3.3, -13)
m.add(sweep(0.6, 220, 70, shape="square") * env(0.6, 0.01, 0.3) * 0.5, S["S1"] + 3.45, -20)
m.add(whoosh(1.8, 150, 600, q=0.7, peak=0.5), S["S1"] + 4.8, -19)
m.add(ping(1.2, [2093, 2637, 3136], 0.35), S["S1"] + 5.0, -22)
# S2: freezing chemistry, power fades
m.add(crackle(2.4, 36), S["S2"] + 0.2, -22)
m.add(sweep(1.2, 420, 90) * env(1.2, 0.05, 0.6), S["S2"] + 3.4, -19)
# S3: thick oil, struggling starter, more power needed
m.add(ping(0.6, [180, 270], 0.18), S["S3"] + 1.7, -16)
m.add(grind(1.8), S["S3"] + 2.6, -14)
m.add(riser(0.7, 400, 1600), S["S3"] + 3.6, -21)
# S4: rewind to summer, heat, aging
m.add(sweep(1.2, 300, 2400, shape="saw") * env(1.2, 0.05, 0.3) * 0.35, S["S4"] + 0.3, -22)
m.add(whoosh(1.0, 2000, 300, q=1.0, peak=0.2), S["S4"] + 1.0, -17)
m.add(ping(1.2, [1318, 1976, 2637], 0.4), S["S4"] + 2.3, -19)
m.add(sizzle(2.2), S["S4"] + 4.6, -24)
for k in range(6):
    m.add(tick(900 + 60 * k), S["S4"] + 5.9 + 0.13 * k, -21)
# S5: engine start drains, short trip trickles back
m.add(boom(0.45, 130, 70), S["S5"] + 0.35, -14)
m.add(beep(330, 0.22), S["S5"] + 0.4, -20)
m.add(ping(0.5, [1568], 0.12), S["S5"] + 1.3, -20)
# S6: multimeter
m.add(beep(2200, 0.07), S["S6"] + 0.05, -18)
for k in range(8):
    m.add(tick(2400), S["S6"] + 0.6 + 0.22 * k, -24)
m.add(beep(700, 0.16), S["S6"] + 2.35, -14)
m.add(beep(700, 0.16), S["S6"] + 2.55, -14)
m.add(click(4400), S["S6"] + 3.15, -16)
m.add(ping(1.2, [1318, 1760, 2093], 0.4), S["S6"] + 4.6, -15)
m.save(bed=True, bpm=98)
