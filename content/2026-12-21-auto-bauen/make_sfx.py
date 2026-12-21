#!/usr/bin/env python3
"""Sound design: Du willst ein Auto bauen? Times = scene start + the scene-time constants in anim/scenes.js.
Only short events, no sustained low tones (they read as hum on phones). Run: python3 pipeline/reel.py sfx WORK"""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "pipeline"))
from sfx_lib import *  # noqa: F401,F403

m = Mix(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
m.cut_whooshes()
S = m.S


def clunk(d=0.35):
    """part lands: mid thump + metal knock"""
    t = t_(d)
    thump = sweep(d, 260, 120) * expdec(d, 0.05)
    knock = sum(np.sin(2 * np.pi * f * t) * np.exp(-t / 0.06) for f in (620, 1130, 1710))
    return norm(thump + 0.5 * knock + 0.3 * svf(noise(d), 2500, 1.0) * expdec(d, 0.02))


def pop(f=700):
    d = 0.14
    return norm(sweep(d, f * 1.6, f) * expdec(d, 0.035))


def buzzer(d=0.38):
    t = t_(d)
    return norm(svf(np.sign(np.sin(2 * np.pi * 196 * t)) + 0.6 * np.sign(np.sin(2 * np.pi * 233 * t)), 1600, 0.8, "lp") * env(d, 0.005, 0.08))


def squeal(d=0.6, f=1900):
    t = t_(d)
    ph = 2 * np.pi * np.cumsum(f + 120 * np.sin(2 * np.pi * 23 * t)) / SR
    return norm((np.sin(ph) + 0.3 * svf(noise(d), f, 3.0)) * env(d, 0.04, 0.25))


def sputter(d=0.8):
    """engine stalls: pulses slow down and fade"""
    out = np.zeros(int(d * SR)); tt, gap = 0.0, 0.05
    while tt < d - 0.06:
        b = svf(noise(0.05), 500, 1.2) * expdec(0.05, 0.015)
        i = int(tt * SR); out[i:i + len(b)] += b * (1 - tt / d)
        tt += gap; gap *= 1.22
    return norm(out)


def rev(d, f0, f1):
    """engine rev: moving saw tone, band-limited (no sub)"""
    return norm(svf(sweep(d, f0, f1, shape="saw", curve=0.8), 1400, 0.7, "lp") * env(d, 0.08, 0.3))


def snap():
    d = 0.4; t = t_(d)
    return norm(sum(np.sin(2 * np.pi * f * t) * np.exp(-t / 0.08) for f in (1450, 2380, 3720)) + svf(noise(d), 4000, 0.8) * expdec(d, 0.01))


chime = lambda: ping(0.7, [1568, 2093], 0.18)

# S1: blueprint draws, engine drops, wheels pop, rigid shaft, stamp
m.add(whoosh(0.9, 300, 2200, q=0.9, peak=0.4), S["S1"] + 0.0, -24)
m.add(whoosh(0.55, 1800, 300, q=1.0, peak=0.5), S["S1"] + 2.55, -19)
m.add(clunk(), S["S1"] + 3.1, -12)
for k in range(4):
    m.add(pop(620 + 90 * k), S["S1"] + 3.9 + 0.1 * k, -18)
m.add(chime(), S["S1"] + 3.15, -24)
m.add(chime(), S["S1"] + 4.35, -24)
m.add(sweep(0.35, 500, 1400) * env(0.35, 0.01, 0.15), S["S1"] + 4.45, -24)
m.add(clunk(0.25), S["S1"] + 4.9, -16)
# S2: wrong, brake, stall, snap, clutch, restart
m.add(buzzer(), S["S2"] + 0.26, -15)
m.add(squeal(0.5), S["S2"] + 2.45, -23)
m.add(sputter(0.8), S["S2"] + 2.95, -15)
m.add(snap(), S["S2"] + 4.0, -17)
m.add(whoosh(0.5, 1800, 300, q=1.0, peak=0.5), S["S2"] + 4.1, -20)
m.add(clunk(), S["S2"] + 4.65, -13)
m.add(chime(), S["S2"] + 4.8, -18)
m.add(rev(0.6, 180, 420), S["S2"] + 4.85, -24)
# S3: tacho, rpm sweep, gearbox, shifting
m.add(whoosh(0.5, 400, 1800, q=0.9, peak=0.4), S["S3"] + 0.1, -21)
m.add(rev(2.7, 150, 520), S["S3"] + 0.9, -24)
m.add(whoosh(0.5, 1800, 300, q=1.0, peak=0.5), S["S3"] + 4.0, -20)
m.add(clunk(), S["S3"] + 4.55, -13)
m.add(chime(), S["S3"] + 4.7, -18)
for k in range(3):
    m.add(click(2600, 0.03), S["S3"] + 4.6 + 0.32 * k, -16)
    m.add(click(1700, 0.03), S["S3"] + 4.64 + 0.32 * k, -18)
# S4: car into the curve, scrubbing tyre, differential
m.add(whoosh(1.2, 500, 1500, q=0.8, peak=0.5), S["S4"] + 0.3, -22)
m.add(squeal(1.3, 1650), S["S4"] + 2.8, -24)
m.add(whoosh(0.5, 1800, 300, q=1.0, peak=0.5), S["S4"] + 4.4, -20)
m.add(clunk(), S["S4"] + 4.95, -13)
m.add(chime(), S["S4"] + 5.1, -18)
# S5: success
m.add(svf(noise(0.12), 3000, 0.7) * expdec(0.12, 0.03), S["S5"] + 0.4, -17)
m.add(ping(1.4, [1046, 1318, 1568, 2093], 0.45), S["S5"] + 0.42, -15)
for k in range(6):
    m.add(tick(3000 + 300 * k), S["S5"] + 0.6 + 0.09 * k, -26)
m.add(ping(0.9, [1568, 1976, 2349], 0.3), S["S5"] + 1.75, -19)
# S6: body lands, paper plane, sign, CTA
m.add(whoosh(0.5, 1600, 250, q=1.0, peak=0.5), S["S6"] + 0.15, -19)
m.add(clunk(0.4), S["S6"] + 0.65, -14)
m.add(whoosh(1.1, 600, 3000, q=0.8, peak=0.45), S["S6"] + 0.55, -21)
m.add(pop(900), S["S6"] + 1.3, -17)
m.add(ping(1.2, [1318, 1760, 2093], 0.4), S["S6"] + 2.6, -15)
m.save(bed=True, bpm=104)
