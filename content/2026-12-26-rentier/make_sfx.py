#!/usr/bin/env python3
"""Sound design "Rentieraugen": every time the eye shines blue the same glass chord answers (leading sound), real wind, snow, sleigh bells,
cat, chalk (CC0, assets/sfx) on the moments the pictures show (anim/events.json <- SCENE_EVENTS in scenes.js). Music goes under the snow in
the dark weeks and comes back when the mirror turns blue. Run: reel.py sfx WORK"""
import json, os, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__)); W = os.path.join(HERE, "..")
sys.path.insert(0, os.path.join(W, "..", "..", "pipeline"))
from sfx_lib import *  # noqa: F401,F403
EV = os.path.join(W, "anim/events.json")
if not os.path.exists(EV) or os.environ.get("EVENTS"):
    subprocess.run(["node", "render.mjs", "--timeline", "timeline.json", "--events", EV, "--preview"], cwd=os.path.join(W, "anim"), check=True)
m = Mix(W); r = np.random.default_rng(26); E = sorted(json.load(open(EV)), key=lambda e: e[1]); S = m.S; first = lambda k: next(t for q, t in E if q == k)
def cut(x, d, rel=.03, fi=0): n = min(len(x), int(d * SR)); y = x[:n].copy(); q = min(n, int(rel * SR)); y[-q:] *= np.linspace(1, 0, q); a = int(fi * SR); y[:a] *= np.linspace(0, 1, a) if a else 1; return y
def loop(name, d, sp=1.0, fi=.12, rel=.2):
    x = sample(name, sp); o = int(.4 * SR); n = int(d * SR); y = x.copy()
    while len(y) < n: y = np.concatenate([y[:-o], y[-o:] * np.linspace(1, 0, o) + x[:o] * np.linspace(0, 1, o), x[o:]])
    return cut(y, d, rel, fi)
def punch(t, g=-3, kind="hit-body-1"): m.add(cut(sample(kind), .8, .3), t, g); m.add(norm(sweep(.24, 170, 95) * expdec(.24, .06)), t, g - 2); m.add(click(3200), t, g - 18)
def fly(t, k, g=-9): s = 1 if k % 2 else -1; m.add(sample(("swosh-big-1", "swosh-big-2")[k % 2], .85 + .07 * (k % 3)), t - .10, g, -.8 * s, .8 * s)
def chord(t, g=0, steps=(0, 7, 12, 16, 23, 28), base=.62, dt=.035, hit=True):    # the eye: glass, quickly upwards from left to right, long tail
    for q, st in enumerate(steps): m.add(cut(sample("glass-1", base * 2 ** (st / 12)), .55, .4), t + dt * q, g - 9 - q, -.7 + 1.4 * q / len(steps)); m.add(cut(sample("bell-1", 1.2 * base * 2 ** (st / 12)), 1.1, .9), t + dt * q, g - 21, .7 - 1.4 * q / len(steps))
    if hit: punch(t, g - 4, "hit-deep-2"); m.add(sample("swosh-big-1", .9), t - .06, g - 7, -.5, .5)
n = {}
for i, (kind, t) in enumerate(E):
    k = n[kind] = n.get(kind, -1) + 1
    if kind == "blue": chord(t, 0)
    elif kind == "blue2": chord(t, -5, hit=False)
    elif kind == "gold": chord(t, -4, (0, 4, 7, 12, 16), .5, hit=False)
    elif kind == "whoosh": fly(t, i)
    elif kind == "dive": m.add(sample("whoosh-medium-1s", 1.0), t, -7, -.5, .5); m.add(sample("send-whoosh-up", .6), t + .2, -14)
    elif kind == "open": punch(t, -9, "hit-body-3"); m.add(sample("swish-2", .7), t - .04, -8, -.4, .3); m.add(cut(sample("glass-1", .8), .4, .3), t, -14)
    elif kind == "flag": m.add(sample("swish-4", 1.3), t - .06, -12, .5, 0); m.add(pin(k), t + .10, -8, (-.3, .3)[k % 2])
    elif kind == "ray":                            # beads of light run in and out again
        for q in range(16): m.add(cut(sample("plop-1", 1.7 + .05 * (q if q < 8 else 16 - q)), .09), t + .064 * q, -17 + 5 * np.sin(np.pi * q / 15), -.8 + (1.4 * q / 8 if q < 8 else 1.4 * (16 - q) / 8))
    elif kind == "ping": m.add(cut(sample("bell-1", 1.5), .9, .6), t, -8, .4); m.add(cut(sample("glass-1", 1.2), .4, .3), t, -8, .4); punch(t, -10, "hit-body-3")
    elif kind == "cat": m.add(sample("meow-1", 1.0 if not k else 1.18), t + .02, -7, .1 if not k else -.4); chord(t, -9, (0, 5, 12), .7, hit=False); m.add(sample("click-sharp"), t, -6)
    elif kind == "cat2": m.add(sample("meow-1", 1.45), t + .02, -8, .3); chord(t, -9, (4, 9, 16), .7, hit=False); m.add(sample("click-sharp"), t, -6)
    elif kind == "summer": fly(t, i, -10); m.add(cut(sample("success-bell"), 1.0, .6), t + .05, -16)
    elif kind == "sink": m.add(cut(sample("downlifter-2s", 1.5), 1.1, .3), t, -13); m.add(sample("creak-1", 1.3), t + .1, -13, .5)
    elif kind == "tally":                          # weeks as chalk strokes, faster and faster
        for q in range(30): m.add(cut(sample(f"chalk-{q % 4 + 1}", 1.1 + .25 * r.random()), .10, .04), t + .037 * q, -11 + float(r.uniform(-3, 1)), -.6 + 1.2 * (q % 10) / 10)
    elif kind == "fib": m.add(sample("whoosh-soft"), t - .05, -10, .5, -.5)
    elif kind == "squeeze": m.add(sample("creak-1", 1.05), t, -5, .4, -.2); m.add(sample("creak-1", .72), t + .15, -10, -.4, .2); m.add(sample("riser-short-2s", 1.55), t, -17)
    elif kind == "lock":
        punch(t, -3, "hit-body-2"); m.add(sample("wood-slam"), t, -7)
        for q in range(8): m.add(cut(sample("wood-2", 1.2 + .12 * q), .08), t - .16 + .02 * q, -14, -.5 + .13 * q)
    elif kind == "dark": m.add(sample("whoosh-reverse-1s", 1.3), t - .5, -13)
    elif kind == "see": m.add(sample("swell-soft-3s", 2.2), t, -12); m.add(cut(sample("heartbeat", 1.3), .9, .2), t + .05, -6)
    elif kind == "caught": m.add(sample("spring-1", 1.25), t, -5, -.2); m.add(sample("squeak-2", .9), t + .02, -9, -.1); punch(t, -7, "hit-body-3"); m.add(sample("snow-step-2"), t + .33, -6, -.1)
    elif kind == "torch": m.add(sample("switch-1"), t, -7, -.6); m.add(sample("whoosh-soft", .8), t + .05, -12, -.7, .4)
    elif kind == "nose":                           # nose blinks, sleigh bells
        m.add(sample("sleigh-hit"), t, -8); m.add(loop("sleigh-1", 1.25, 1.05, .02, .15), t, -13, -.3, .3)
        for q in range(3): m.add(beep(880, .09) * .5, t + .39 * q, -17); m.add(cut(sample("pop-1", .9), .1), t + .39 * q, -14)
    elif kind == "pull": m.add(sample("squeak-1", .85), t, -9, .2); m.add(cut(sample("wood-squeak", 1.4), .35, .1), t + .02, -17, .2)
    elif kind == "pop": m.add(sample("plop-2", .75), t, -1, .2); m.add(sample("squeak-2", 1.1), t + .02, -5, .3); m.add(sample("swosh-big-1", 1.3), t + .03, -10, .1, .7)
    elif kind == "bounce": m.add(sample("squeak-1", 1.35)[:int(.22 * SR)], t, -6, .5); m.add(sample("snow-step-1", 1.2), t, -6, .5); m.add(sample("plop-3", 1.2), t + .02, -10, .5)
    elif kind == "off": m.add(sample("kettle-klack", .9), t, -3); m.add(cut(sample("downlifter-2s", 3.0), .5, .2), t, -14)
# snow and wind under the winter pictures (high-passed, nothing hums), steps of the animal
def wind(a, b, g, pan=0, sp=1.0): m.add(loop("wind-1", b - a, sp, .08, .25), a, g, -pan, pan)
q = first("dark"); wind(0, S["S2"], -17, .4, 1.1); wind(first("storm"), S["S2"], -17, .5, 1.35); wind(S["S3"], first("tally"), -24, .3); wind(first("tally"), first("fib") + .1, -9, .6, 1.35); wind(first("whoosh") if False else S["S4"] + 1.18, q, -14, .5, 1.2); wind(q, S["S5"], -21, .2, .9); wind(first("off"), m.total, -13, .5, 1.25)
for t0 in (1.25, 1.62, S["S3"] + 1.45, S["S3"] + 1.80, S["S3"] + 2.15): k = int(t0 * 10) % 4 + 1; m.add(sample(f"snow-step-{k}", .85), t0, -11, .1)
m.add(sample("whoosh-reverse-1s"), m.total - 1.02, -12, .6, -.6)
m.room(-15); m.glue(2.5, -4)
DK, BL, OFF = first("tally"), S["S4"] + .50, first("off"); b = 240 / 90
m.music(os.environ.get("TRACK", "coins"), [
    dict(at=0.12, bar=8, until=DK),
    dict(at=DK, until=BL - .30, lp=420, db=1.5, end="stop"),
    dict(at=BL, bar=18, until=OFF, end="stop"),
    dict(at=OFF + .28, bar=8 - (m.total - OFF - .28 + .12) / b)], db_under=-13, db_gap=-8)
m.save(peak_db=-6)
