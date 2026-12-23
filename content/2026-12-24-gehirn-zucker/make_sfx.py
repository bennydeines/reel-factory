#!/usr/bin/env python3
"""Sound design "Gehirn und Zucker": dry hand-made sounds of a school desk, exactly at the moments the pictures show (anim/events.json,
written by scenes.js -> SCENE_EVENTS, sugar knocks come from the physics simulation). Plucked-string bed, no hum. Run: reel.py sfx WORK"""
import json, os, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__)); W = os.path.join(HERE, "..")
sys.path.insert(0, os.path.join(W, "..", "..", "pipeline"))
from sfx_lib import *  # noqa: F401,F403

EV = os.path.join(W, "anim/events.json")
subprocess.run(["node", "render.mjs", "--timeline", "timeline.json", "--events", EV, "--preview"], cwd=os.path.join(W, "anim"), check=True)
m = Mix(W); k = 0
def boing(d=.5):                                   # ruler that snaps and swings out
    t = t_(d); return norm(np.sin(2 * np.pi * (150 * t + 26 * np.sin(2 * np.pi * 17 * t) / 17)) * expdec(d, .13) + .35 * svf(noise(d), 1500, .8) * expdec(d, .012))
def thud(d=.4): return norm(sample("impact-soft-2")[:int(d * SR)] * expdec(d, .16) + .6 * sweep(d, 210, 120) * expdec(d, .05))
WH = ["whoosh-short", "whoosh-soft", "slide-1", "slide-2"]
for kind, t in sorted(json.load(open(EV)), key=lambda e: e[1]):
    k += 1
    if kind == "clack": m.add(clack(k), t, -7 - 5 * ((k * 7) % 5) / 5)
    elif kind == "set": m.add(clack(k, .7), t, -10)
    elif kind == "pin": m.add(pin(k % 3), t, -7)
    elif kind == "whoosh": m.add(sample(WH[k % 4], 1.0 + .1 * (k % 3)), t, -15)
    elif kind == "open":                           # brain comes apart: seven light wooden clicks and air
        for i in range(7): m.add(ping(.07, [820 + 130 * i, 1900 + 170 * i], .010), t + .022 * i, -11)
        m.add(sample("whoosh-medium-1s", 1.6), t - .05, -15)
    elif kind == "gulp": m.add(norm(sweep(.10, 260 + 22 * (k % 6), 620 + 40 * (k % 6)) * env(.10, .008, .05)), t, -15); m.add(sample("pop-2", 1.0 + .06 * (k % 5)), t + .02, -17)
    elif kind == "snap": m.add(sample("impact-wood-light"), t, -4); m.add(thud(), t, -8); m.add(clack(3), t + .02, -8)
    elif kind == "scale":
        m.add(sample("impact-soft-1"), t, -5); m.add(ping(0.6, [410, 655, 1033, 1580], 0.13, [1, .7, .5, .3]), t, -13)
        for i, g in enumerate((-19, -23, -27)): m.add(ping(0.16, [930, 1490], 0.03), t + .12 + .18 * i, g)
    elif kind == "thud": m.add(thud(), t, -5)
    elif kind == "spring": m.add(boing(), t, -10); m.add(sample("send-whoosh-up", 1.3), t + .02, -15)
    elif kind == "hop": m.add(norm(sweep(.16, 240, 560) * env(.16, .01, .07)), t, -14)
    elif kind == "chalk3":
        for i in range(3): m.add(chalk(.11, k + i), t + .11 * i, -14)
    elif kind == "chalk2":
        for i in range(2): m.add(chalk(.10, k + i), t + .13 * i, -17)
    elif kind == "sofa": m.add(puff(), t, -3); m.add(norm(sweep(.18, 330, 470) * env(.18, .02, .09)), t + .10, -23); m.add(norm(sweep(.16, 420, 300) * env(.16, .02, .08)), t + .28, -26)
    elif kind == "wheel": m.add(ping(.06, [1250 + 60 * (k % 5), 2650], .009), t, -16); m.add(norm(svf(noise(.09), 1300, .8) * env(.09, .01, .05)), t, -21)
    elif kind == "brake": m.add(norm(svf(noise(.22), 2300, 2.2) * env(.22, .01, .10)), t, -15); m.add(sample("impact-wood-light", 1.1), t + .02, -10)
    elif kind == "needle":
        for i in range(6): m.add(tick(2600 + 90 * i), t + .05 * i, -17 - i)
    elif kind == "night": m.add(sample("whoosh-long-2s", 1.7), t, -19)
    elif kind == "cap": m.add(sample("pop-1", .8), t, -9); m.add(puff(.2), t, -13)
    elif kind == "sheep": m.add(norm(sweep(.13, 300, 520) * env(.13, .01, .07)), t, -19)
    elif kind == "dream":
        for i, f in enumerate((659.3, 784.0, 987.8, 1174.7, 1318.5, 1568.0)): m.add(ping(.7, [f, f * 2.01], .16, [1, .25]), t + .12 * i, -19)
    elif kind == "bite": m.add(crunch(k), t, -4)
    elif kind == "bite2": m.add(crunch(k, .20), t, -5); m.add(sample("pop-2", 1.1 + .07 * (k % 4)), t, -16)
m.save(bed=True, bpm=112, pizz=True)
