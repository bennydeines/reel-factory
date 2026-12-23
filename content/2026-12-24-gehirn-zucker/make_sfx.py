#!/usr/bin/env python3
"""Sound design "Gehirn und Zucker" (version 3): real recordings (CC0, assets/sfx) layered on the moments the pictures show
(anim/events.json from scenes.js -> SCENE_EVENTS), and a real funk track that stops, goes muffled and drops back in with the story.
Run: reel.py sfx WORK   (other track for comparison: TRACK=funked-up reel.py sfx WORK)"""
import json, os, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__)); W = os.path.join(HERE, "..")
sys.path.insert(0, os.path.join(W, "..", "..", "pipeline"))
from sfx_lib import *  # noqa: F401,F403

EV = os.path.join(W, "anim/events.json")
if not os.path.exists(EV) or os.environ.get("EVENTS"):
    subprocess.run(["node", "render.mjs", "--timeline", "timeline.json", "--events", EV, "--preview"], cwd=os.path.join(W, "anim"), check=True)
m = Mix(W); r = np.random.default_rng(11); E = sorted(json.load(open(EV)), key=lambda e: e[1])
def first(kind): return next(t for k, t in E if k == kind)
def cut(x, d, rel=.03): n = min(len(x), int(d * SR)); y = x[:n].copy(); q = min(n, int(rel * SR)); y[-q:] *= np.linspace(1, 0, q); return y
def punch(t, g=-3, kind="hit-body-1"):             # layered hit: body recording + short low drop + click; dies away in 0.25 s, nothing hums
    m.add(cut(sample(kind), .8, .3), t, g); m.add(norm(sweep(.24, 170, 95) * expdec(.24, .06)), t, g - 2); m.add(click(3200), t, g - 18)
SW = ["swish-1", "swish-2", "swish-3", "swish-4"]
def fly(t, k, g=-7, big=False):                    # something flies past the lens: from one ear to the other
    s = 1 if k % 2 else -1; m.add(sample("swosh-big-1" if big else SW[k % 4], (.85 if big else .8) + .07 * (k % 3)), t - (.10 if big else .02), g, -.8 * s, .8 * s)

# ---- opening: the avalanche. One hit on picture 1, then real things tumbling, left and right
punch(0.03, -3, "hit-deep-2"); m.add(sample("whoosh-medium-1s", 1.5), 0.0, -13, -.6, .6)
for i, (n, t, sp, g) in enumerate([("fall-1", .10, .9, -4), ("fall-3", .28, 1.0, -5), ("fall-4", .46, 1.1, -4), ("fall-5", .62, .95, -6), ("fall-2", .80, 1.15, -5), ("fall-1", .98, 1.2, -6), ("fall-4", 1.16, .95, -7), ("fall-2", 1.45, 1.1, -8), ("fall-3", 1.75, 1.2, -9), ("fall-4", 2.1, 1.25, -9), ("fall-2", 2.45, 1.0, -10)]):
    m.add(sample(n, sp), t, g, (-.6, .5, -.2, .7, -.7, .2, .6, -.4)[i % 8])
last = {}; build = 0; gulp = 0; wheel = 0; nib = 0; tap = 0
n_set = sum(k == "set" for k, _ in E); n_gulp = sum(k == "gulp" for k, _ in E); n_wheel = sum(k == "wheel" for k, _ in E)
for i, (kind, t) in enumerate(E):
    p = float(r.uniform(-.7, .7))
    if kind == "clack":                            # single cubes: short knocks of stones and wood, tuned up to "sugar"
        if t < 2.8 and t - last.get("clack", -1) < .022: continue
        m.add(cut(sample(("stone-1", "stone-2", "wood-2")[i % 3], 1.5 + .5 * r.random()), .16), t, (-9 if t < 2.8 else -5) + r.uniform(-3, 1), p); m.add(clack(i), t, -21, p)
    elif kind == "set":                            # wall builds itself: every knock a little higher, like a slot machine
        u = build / max(1, n_set - 1); build += 1
        m.add(cut(sample("wood-1", 1.0 + 1.1 * u), .14), t, -10 + 3 * u, -.6 + 1.2 * u); m.add(cut(sample("stone-1", 1.7), .08), t, -17, -.6 + 1.2 * u)
        if build == n_set: punch(t + .02, -5, "hit-body-3")
    elif kind == "pin": m.add(sample("swish-4", 1.3), t - .06, -11, .5, 0); m.add(pin(i % 3), t, -9); m.add(cut(sample("bell-1", 1.25), .5, .3), t, -19)
    elif kind == "whoosh": fly(t, i, -8, big=True)
    elif kind == "open":                           # the brain cracks open
        m.add(cut(sample("crack-1", .95), .9, .3), t - .03, -5); m.add(cut(sample("crack-2", 1.2), .6, .3), t + .04, -11, -.4); punch(t + .02, -7, "hit-deep-2"); m.add(sample("swosh-big-2", .9), t - .12, -9, -.5, .5)
    elif kind == "gulp":                           # it swallows cube after cube, each plop a step higher (major scale)
        st = (0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17)[gulp % 11]; gulp += 1
        m.add(sample("plop-1", .8 * 2 ** (st / 12)), t, -8, .5 * (-1) ** gulp); m.add(cut(sample("swallow-1", 1.1 + .05 * gulp), .2), t + .02, -12)
    elif kind == "snap": punch(t, -3, "hit-body-2"); m.add(sample("wood-slam"), t, -6)
    elif kind == "scale": m.add(cut(sample("metal-1", .9), .7, .4), t, -4); m.add(sample("plate-1", .85), t + .01, -11); m.add(sample("spring-3", 1.3), t + .06, -15)
    elif kind == "thud": punch(t, -4, ("hit-body-1", "hit-body-3")[i % 2])
    elif kind == "spring": m.add(sample("spring-1", 1.0), t, -4, -.2); m.add(sample("swosh-big-1", 1.2), t + .03, -7, -.6, .7); m.add(sample("send-whoosh-up", 1.1), t + .02, -13)
    elif kind == "hop": m.add(sample("plop-2", 1.2), t, -8, .2)
    elif kind == "chalk3":
        for q in range(3): m.add(chalk(.11, i + q), t + .11 * q, -15, .4)
    elif kind == "chalk2":
        for q in range(2): m.add(chalk(.10, i + q), t + .13 * q, -20, -.5 + .2 * (tap % 6))
        tap += 1
    elif kind == "sofa": punch(t, -3, "hit-body-1"); m.add(puff(), t, -6); m.add(sample("spring-2", .9), t + .07, -9, .3); m.add(sample("wood-squeak", .9), t + .28, -14, -.3)
    elif kind == "wheel":                          # spokes run past a tongue, faster and brighter
        u = wheel / max(1, n_wheel - 1); wheel += 1; m.add(cut(sample("metal-tick", .9 + .8 * u), .09), t, -8 + 4 * u, .35 * (-1) ** wheel); m.add(cut(sample("wood-3", 1.6 + .5 * u), .05), t, -16)
    elif kind == "brake": punch(t, -4, "hit-body-3"); m.add(sample("wood-squeak", .8), t - .03, -7); m.add(sample("swosh-big-2", 1.0), t + .05, -7, -.7, .8); m.add(sample("spring-3", .9), t + .12, -9, .5)
    elif kind == "needle":
        for q in range(6): m.add(cut(sample("metal-tick", 1.5 + .06 * q), .04), t + .05 * q, -17 - q)
    elif kind == "night": m.add(sample("whoosh-long-2s", 1.5), t - .1, -14, .7, -.7)
    elif kind == "cap": m.add(sample("plop-1", .65), t, -5); m.add(puff(.2), t, -11)
    elif kind == "sheep": m.add(sample("plop-3", 1.25 + .2 * (t > 20.5)), t, -12, -.5 if t < 20.5 else .5)
    elif kind == "dream":                          # inside it lights up: heartbeat and glass, one step higher each time
        for q in range(2): m.add(sample("heartbeat", 1.5)[:int(.9 * SR)], t + .95 * q, -4)
        for q, st in enumerate((0, 4, 7, 12, 16, 19, 24)): m.add(cut(sample("glass-1", .62 * 2 ** (st / 12)), .3, .2), t + .12 * q, -15, -.7 + .23 * q)
    elif kind == "bite": m.add(sample(("bite-1", "bite-2", "bite-3", "bite-4")[nib % 4], .95 + .05 * (nib % 3)), t, -3, .3 * (-1) ** nib); nib += 1
    elif kind == "bite2": m.add(cut(sample(("bite-5", "bite-1", "bite-2")[nib % 3], 1.25 + .06 * (nib % 4)), .32, .1), t, -5, .5 * (-1) ** nib); m.add(sample("plop-1", 1.1 + .1 * (nib % 6)), t + .02, -13); nib += 1
    last[kind] = t
m.add(sample("snore-2"), 19.75, -9, .2)            # the sleeping brain snores while the Z's rise
m.add(sample("reverse-cymbal-2s"), first("bite") - 2.32, -13)          # pulls into the drop at the biscuits
m.add(sample("whoosh-reverse-1s"), m.total - 1.02, -10, .6, -.6)       # pulls into picture 1 (loop)
m.room(-16); m.glue(2.5, -4)

# ---- music: stops like a held record at "Leider nein", muffled in the night, full again at the biscuits
S6, S7 = m.S["S6"], m.S["S7"]; stop = first("brake"); again = next(t for k, t in E if k == "thud" and t > stop)
A = {"make-funk": (20, 24, 40, -12.5), "funked-up": (3, 9, 15, -13.0)}[os.environ.get("TRACK", "make-funk")]
m.music(os.environ.get("TRACK", "make-funk"), [
    dict(at=0.0, bar=A[0], until=stop, end="stop"),
    dict(at=again, bar=A[1], until=S6),
    dict(at=S6, until=S7, lp=420, open=1.1, db=1.5),
    dict(at=S7, bar=A[2])], db_under=A[3], db_gap=A[3] + 5)
m.save(peak_db=-6)
