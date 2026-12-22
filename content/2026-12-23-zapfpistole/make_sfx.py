#!/usr/bin/env python3
"""Sound design: Zapfpistole (3D). Fuel = many short gurgles and drops (no noise carpet, no drone), air = soft hisses,
the KLACK is the loudest event and gets a moment of silence before it. Times = W in anim/scenes.js.
Run: python3 pipeline/reel.py sfx WORK"""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "pipeline"))
from sfx_lib import *  # noqa: F401,F403

m = Mix(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
END = m.total
W = dict(loch=5.0, luft=7.2, rise=8.1, zu=9.82, sog=10.6, mem=11.7, hoch=12.75, klack=13.36, ventil=14.0, el=15.9, send=17.75, tap=18.45, again=18.75, spill=19.45, back=20.95)
rng = np.random.default_rng(7)


def blub(f, d=0.09):
    """one bubble: short sine that glides up"""
    return norm(sweep(d, f, f * rng.uniform(1.35, 1.9), curve=0.8) * env(d, 0.006, d * 0.8))


def gurgle(t0, t1, dens=17, gain=-20, lo=340, hi=1150):
    t = t0
    while t < t1:
        m.add(blub(rng.uniform(lo, hi), rng.uniform(0.05, 0.12)), t, gain + rng.uniform(-5, 2))
        if rng.random() < 0.7:
            d = rng.uniform(0.04, 0.10)
            m.add(norm(svf(noise(d), rng.uniform(1600, 4200), 1.1) * env(d, 0.01, d * 0.7)), t + 0.02, gain - 7 + rng.uniform(-4, 1))
        t += rng.exponential(1 / dens)


def clank(k=0, d=0.35):
    f = [620, 1130, 1790, 2680, 4100]
    return norm(ping(d, [x * (1 + 0.05 * k) for x in f], 0.07, [1, .8, .6, .45, .3]) + 0.5 * svf(noise(d), 2600, 0.8) * expdec(d, 0.012))


def hiss(d=0.5, fc=3600):
    return norm(svf(noise(d), fc, 0.7) * env(d, d * 0.35, d * 0.5))


# ---- S1: fuel runs, litre counter ticks, camera dives in
gurgle(0, 4.1, 18, -19)
for k in range(17):
    m.add(tick(1500), 0.18 + 0.2 * k, -24)
m.add(whoosh(1.3, 500, 2600, peak=0.6), 1.7, -15)
# ---- S2: the small hole sucks in air
m.add(whoosh(0.35, 900, 3800, peak=0.7), 4.0, -14)
gurgle(4.1, 8.0, 13, -23)
m.add(ping(0.7, [1318, 1976], 0.18), W["loch"] + 0.05, -15); m.add(sample("pop-1"), W["loch"], -12)
for t in (5.55, 6.15, 6.75, 7.3):
    m.add(hiss(0.55), t, -21)
m.add(sample("pop-2"), W["luft"] - 0.3, -13)
# ---- S3: level rises, hole closed, suction, diaphragm, KLACK
m.add(whoosh(0.4, 700, 3000, peak=0.6), 7.85, -15)
gurgle(8.0, 9.8, 19, -20, 420, 1400)
m.add(riser(1.6, 380, 1250), 8.2, -22)
m.add(sample("error-buzz-soft", 1.2), W["zu"] + 0.02, -15); m.add(blub(300, 0.2), W["zu"], -10); m.add(sample("pop-1", 0.7), W["zu"], -11)
gurgle(9.95, 12.7, 9, -26, 260, 620)
m.add(whoosh(1.2, 420, 3400, peak=0.75), W["sog"] - 0.1, -12)
m.add(norm(svf(sweep(1.5, 260, 760, "saw", 1.4), 1400, 0.9) * env(1.5, 0.5, 0.25)), W["mem"] - 0.1, -25)
for k in range(5):                                          # diaphragm is pulled up in small steps
    m.add(sample("dry-thud", 1.3 + 0.1 * k), W["mem"] + 0.1 + 0.2 * k, -18 + k)
K = W["klack"]
m.add(sample("switch-1", 0.72), K - 0.015, -3); m.add(clank(0, 0.45), K, -5); m.add(sample("impact-soft-1", 0.95), K, -3); m.add(boom(0.5, 220, 110), K, -9)
m.add(clank(3, 0.2), K + 0.075, -12); m.add(sample("stamp-thud"), K + 0.03, -9)
for k in range(5):                                          # the last fuel drains
    m.add(blub(620 - 70 * k, 0.1), K + 0.25 + 0.11 * k, -20 - 2 * k)
m.add(sample("success-bell"), W["ventil"], -15)
# ---- S4: no electronics; send; someone keeps pulling the trigger: it spills; rewind to the start
m.add(whoosh(0.7, 2600, 600, peak=0.4), 15.0, -15)
for i in range(3):
    m.add(sample("pop-1", 0.95 + 0.1 * i), W["el"] + 0.18 * i, -13)
m.add(whoosh(0.35, 800, 3000), W["send"] - 0.05, -17)
m.add(click(4500), W["tap"], -8); m.add(sample("send-whoosh-up"), W["tap"] + 0.02, -11)
m.add(sample("switch-1", 0.9), W["again"] - 0.02, -8); m.add(clank(1, 0.2), W["again"], -13)
gurgle(W["again"], 20.5, 21, -18, 380, 1300)
m.add(sample("impact-soft-3", 0.8), W["spill"], -9); m.add(sample("error-buzz-soft"), W["spill"] + 0.1, -12); m.add(sample("stamp-thud"), W["spill"] + 0.1, -10)
for k in range(16):                                         # splashes on the car
    d = 0.09
    m.add(norm(svf(noise(d), rng.uniform(900, 2600), 1.2) * expdec(d, 0.02)), W["spill"] + 0.05 + 0.06 * k, -17 + rng.uniform(-4, 1))
m.add(sample("whoosh-reverse-1s"), 20.35, -13)
gurgle(21.0, END - 0.02, 18, -20)
m.save(bed=True, bpm=112)
