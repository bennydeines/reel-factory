#!/usr/bin/env python3
"""Sound design "Klack": the leading sound is the real click-off of a real kettle (kettle-klack, CC0, Freesound 171248).
All effects are recordings from assets/sfx on the moments the pictures show (anim/events.json <- SCENE_EVENTS in scenes.js).
Music holds its breath before the disc jumps and drops back in exactly on the Klack. Run: reel.py sfx WORK"""
import json, os, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__)); W = os.path.join(HERE, "..")
sys.path.insert(0, os.path.join(W, "..", "..", "pipeline"))
from sfx_lib import *  # noqa: F401,F403
EV = os.path.join(W, "anim/events.json")
if not os.path.exists(EV) or os.environ.get("EVENTS"):
    subprocess.run(["node", "render.mjs", "--timeline", "timeline.json", "--events", EV, "--preview"], cwd=os.path.join(W, "anim"), check=True)
m = Mix(W); r = np.random.default_rng(25); E = sorted(json.load(open(EV)), key=lambda e: e[1]); S = m.S
def cut(x, d, rel=.03, fi=0): n = min(len(x), int(d * SR)); y = x[:n].copy(); q = min(n, int(rel * SR)); y[-q:] *= np.linspace(1, 0, q); a = int(fi * SR); y[:a] *= np.linspace(0, 1, a) if a else 1; return y
def loop(name, d, sp=1.0, fi=.12, rel=.2):
    x = sample(name, sp); o = int(.25 * SR); n = int(d * SR); y = x.copy()
    while len(y) < n: y = np.concatenate([y[:-o], y[-o:] * np.linspace(1, 0, o) + x[:o] * np.linspace(0, 1, o), x[o:]])
    return cut(y, d, rel, fi)
def punch(t, g=-3, kind="hit-body-1"):             # hit: body recording + short low drop, dies away in 0.25 s (nothing hums)
    m.add(cut(sample(kind), .8, .3), t, g); m.add(norm(sweep(.24, 170, 95) * expdec(.24, .06)), t, g - 2); m.add(click(3200), t, g - 18)
def klack(t, g=0, big=False):                      # THE sound: the real switch, a metal snap on top, body underneath
    m.add(sample("kettle-klack"), t - .010, g - 1); m.add(cut(sample("metal-tick", .75), .12), t, g - 9, .15); m.add(sample("click-sharp"), t, g - 8); m.add(cut(sample("wood-1", .8), .14), t, g - 9, -.1)
    if big: punch(t, g - 3, "hit-body-2"); m.add(cut(sample("metal-1", 1.35), .55, .4), t + .004, g - 10, .3)
def fly(t, k, g=-8, big=True): s = 1 if k % 2 else -1; m.add(sample(("swosh-big-1", "swosh-big-2")[k % 2] if big else f"swish-{k % 4 + 1}", .85 + .07 * (k % 3)), t - (.10 if big else .02), g, -.8 * s, .8 * s)
n = {}
for i, (kind, t) in enumerate(E):
    k = n[kind] = n.get(kind, -1) + 1; p = float(r.uniform(-.5, .5))
    if kind == "klack": klack(t, 0 if k in (0, 1) else -3, big=k in (0, 1))
    elif kind == "whoosh": fly(t, i, -9)
    elif kind == "ride": m.add(sample("whoosh-medium-1s", 1.0), t, -13, -.6, .7); m.add(sample("steam-1", 1.1), t + .1, -21, -.5, .6)
    elif kind == "pop": m.add(cut(sample("plate-1", 1.1), .5, .3), t, -6); m.add(sample("plop-2", .8), t, -9)
    elif kind == "lidrattle":
        for q in range(7): m.add(cut(sample("metal-tick", .8 + .15 * r.random()), .07), t + .052 * q, -15 - 1.2 * abs(q - 3), .2 + p * .4); m.add(cut(sample("plate-1", 1.5), .08), t + .052 * q, -21, .2)
    elif kind == "splash": m.add(sample("splash-1", .9), t, -3); m.add(sample("glass-1", .9)[:int(.25 * SR)], t + .01, -17, .3)
    elif kind == "fling": m.add(sample("spring-1", 1.1), t, -7, .2); m.add(sample("splash-1", 1.35), t + .01, -9, -.3); m.add(sample("swosh-big-1", 1.1), t + .03, -8, -.2, .9)
    elif kind == "steam": m.add(cut(sample("steam-1", .9 if k else 1.0), 1.4, .5), t, -14 if not k else -8, -.4, .3)
    elif kind == "puff": m.add(puff(.25), t, -13, .2); m.add(cut(sample("steam-2", 1.3), .5, .3), t, -19, .2)
    elif kind == "metal": m.add(cut(sample("metal-1", (.9, 1.12)[k % 2]), .8, .4), t, -5, (-.3, .3)[k % 2]); punch(t, -8, "hit-body-3")
    elif kind == "flame": m.add(sample("match-1"), t, -6, -.1)
    elif kind == "stretch": m.add(sample("wood-squeak", .62), t, -14, .3); m.add(cut(sample("send-whoosh-up", .55), .8, .3), t + .2, -18, .0, .6)
    elif kind == "bend": m.add(sample("spring-2", .8), t, -7, .2); m.add(sample("spring-3", .7), t + .05, -12, -.2)
    elif kind == "rattle":                         # the disc gets nervous on the hot mug, faster and faster
        q, dt = 0.0, .075
        while q < .33: m.add(cut(sample("metal-tick", 1.0 + r.random() * .3), .05), t + q, -13 + 18 * q, float(r.uniform(-.4, .4))); q += dt; dt *= .84
    elif kind == "land": m.add(cut(sample("plate-1", .9), .6, .3), t, -6, .2); m.add(cut(sample("metal-1", 1.6), .3, .2), t + .09, -14, .3)
    elif kind == "spark": m.add(cut(sample("match-1", 1.9), .22, .1), t, -10)
    elif kind == "thud": punch(t, -3, "hit-body-1"); m.add(sample("snow-step-2", .7), t, -5); m.add(sample("metal-1", 1.5)[:int(.4 * SR)], t + .01, -15)
    elif kind == "thud2": punch(t, -5, "hit-body-3"); m.add(sample("wood-2"), t, -8, -.4)
    elif kind == "rise":
        for q, st in enumerate((0, 2, 4, 5, 7, 9, 11, 12)): m.add(cut(sample("glass-1", .5 * 2 ** (st / 12)), .22, .15), t + .19 * q, -17, -.5 + .1 * q)
    elif kind == "ding": m.add(cut(sample("bell-1", 1.0), 1.2, .6), t, -8)
    elif kind == "pin": m.add(pin(k), t, -9, -.2)
    elif kind == "lid": m.add(cut(sample("metal-1", 1.05), .7, .4), t, -5, .2); punch(t, -7, "hit-body-3"); m.add(sample("spring-3", 1.2), t + .02, -13, .4)
    elif kind == "tap": m.add(cut(sample("wood-3", 1.2), .1), t, -13, -.3); m.add(sample("clock-tick"), t, -12, .3)
    elif kind == "slam": punch(t, -3, "hit-body-2"); m.add(cut(sample("metal-1", .8), .5, .3), t, -4)
# real boiling under every shot that shows the water: loud and close, quiet through the wall, gone where nothing boils
def boil(a, b, g, sp=1.0, pan=0): m.add(loop("kettle-boil", b - a, sp), a, g, pan); m.add(loop("bubbles-1", b - a, 1.15 * sp), a, g - 5, -pan)
c = lambda s: S[s]; t2 = next(t for k, t in E if k == "steam"); t3 = [t for k, t in E if k == "puff"][0]
boil(0, .86, -16); boil(.86, 2.45, -18); boil(2.45, c("S2"), -14); boil(c("S2"), t2, -12); boil(t2, c("S3"), -10, 1.05); boil(c("S3"), t3, -18); boil(t3, c("S4"), -23); boil(c("S6"), c("S6") + 1.45, -15); boil(c("S6") + 1.45, c("S6") + 2.1, -23); boil(c("S6") + 2.1, m.total, -16)
th = [t for k, t in E if k.startswith("thud")]; m.add(loop("wind-1", 2.6, 1.2, .1, .4), th[0] + .1, -13, -.5, .5); m.add(sample("steam-jet", 1.1)[:int(.7 * SR)], th[0] + .75, -24, -.3)     # wind on the summit
m.add(loop("steam-jet", 2.0, .9), t2 + .1, -25, -.4, .4); m.add(loop("steam-jet", 3.2, .85, .2, .6), c("S6") + .35, -21, -.3, .3)
m.add(sample("whoosh-reverse-1s"), m.total - 1.02, -12, .6, -.6)       # pulls into picture 1 (loop)
m.room(-17); m.glue(2.5, -4)
K2 = [t for k, t in E if k == "klack"][1]; SL = next(t for k, t in E if k == "slam"); S6 = c("S6")
m.music(os.environ.get("TRACK", "sleep-funk"), [
    dict(at=0.0, bar=8, until=K2 - .46, end="stop"),
    dict(at=K2, bar=20, until=S6 + 1.42),
    dict(at=S6 + 1.42, until=SL - .02, lp=380, db=2),
    dict(at=SL, bar=8 - (m.total - SL) / 2.0)], db_under=-13.5, db_gap=-8.5)
m.save(peak_db=-6)
