#!/usr/bin/env python3
"""Sound design: Notbremsassistent. Times = scene start + the scene-time constants in anim/scenes.js.
Run: python3 pipeline/reel.py sfx WORK"""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "pipeline"))
from sfx_lib import *  # noqa: F401,F403

m = Mix(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
m.cut_whooshes()
S = m.S


def screech(d, f=2900):
    """tyre squeal: narrow noise band + wobbling tone"""
    t = t_(d)
    wob = 1 + 0.035 * np.sin(2 * np.pi * 7 * t) + 0.02 * np.sin(2 * np.pi * 13 * t)
    tone = np.sin(2 * np.pi * np.cumsum(f * wob) / SR)
    band = svf(noise(d), f * wob, 6)
    return norm((0.55 * tone + norm(band)) * env(d, 0.04, d * 0.45))


# S1: car passes, radar sees the pedestrian, squealing auto brake, stop
m.add(whoosh(1.1, 200, 900, peak=0.4), S["S1"] + 0.0, -15)
for k in range(5):
    m.add(tick(3200), S["S1"] + 0.25 + 0.2 * k, -24)
m.add(beep(1480, 0.12), S["S1"] + 0.72, -17)
m.add(screech(1.15), S["S1"] + 1.2, -13)
m.add(boom(0.6, 80, 40), S["S1"] + 2.3, -9)
m.add(ping(0.9, [1760, 2637], 0.25), S["S1"] + 3.2, -21)
# S2: radar pings, camera click, gap, speed chip
for k in range(12):
    m.add(tick(2800 if k % 2 else 2200), S["S2"] + 0.85 + 0.24 * k, -26)
m.add(click(5200), S["S2"] + 1.6, -15)
m.add(click(3800), S["S2"] + 2.95, -17)
m.add(click(4400), S["S2"] + 3.5, -18)
# S3: computer starts, countdown ticks, alarm on "knallen"
m.add(riser(0.5, 400, 2000), S["S3"] + 0.0, -20)
for k in range(5):
    m.add(tick(1800 + 120 * k), S["S3"] + 0.9 + 0.28 * k, -18)
m.add(beep(1250, 0.14), S["S3"] + 2.3, -14)
m.add(beep(1250, 0.14), S["S3"] + 2.5, -14)
m.add(boom(0.5, 70, 40), S["S3"] + 2.3, -14)
# S4: warning beeps, partial brake hiss, full brake
for k in range(3):
    m.add(beep(1900, 0.11), S["S4"] + 1.2 + 0.2 * k, -15)
for k in range(2):
    m.add(beep(1900, 0.11), S["S4"] + 2.2 + 0.2 * k, -19)
m.add(whoosh(0.7, 300, 120, q=0.8, peak=0.2), S["S4"] + 3.55, -16)
m.add(screech(0.55, 3100), S["S4"] + 5.6, -17)
m.add(boom(0.7, 75, 35), S["S4"] + 5.6, -10)
# S5: stopwatch, freeze, 14 m
for k in range(10):
    m.add(tick(2600), S["S5"] + 1.2 + 0.18 * k, -19)
m.add(click(4800), S["S5"] + 3.0, -12)
m.add(ping(0.8, [1046, 1568], 0.2), S["S5"] + 3.0, -18)
m.add(click(4400), S["S5"] + 3.75, -18)
m.add(riser(0.5, 500, 2500), S["S5"] + 4.85, -21)
m.add(ping(1.0, [1318, 1976], 0.3), S["S5"] + 5.35, -15)
m.add(beep(520, 0.25), S["S5"] + 6.0, -20)
# S6: mandatory badge, detections, CTA chime
m.add(ping(0.8, [1568, 2093], 0.22), S["S6"] + 1.4, -16)
m.add(beep(1760, 0.09), S["S6"] + 2.2, -16)
m.add(beep(1320, 0.09), S["S6"] + 3.0, -16)
m.add(ping(1.2, [1318, 1760, 2093], 0.4), S["S6"] + 4.6, -15)
m.save(bed=True, bpm=104)
