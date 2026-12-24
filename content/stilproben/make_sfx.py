import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); W = os.path.join(HERE, "..")
sys.path.insert(0, os.path.join(W, "..", "..", "pipeline"))
from sfx_lib import *  # noqa: F401,F403
json.dump([{"wav": "voice/take.wav", "at": round(7.2 * k, 3)} for k in range(4)], open(os.path.join(W, "voice/placements.json"), "w"))
def cut(x, d, rel=.03): n = min(len(x), int(d * SR)); y = x[:n].copy(); q = min(n, int(rel * SR)); y[-q:] *= np.linspace(1, 0, q); return y
m = Mix(W)
for k in range(4):                                  # few, dry, quiet: brake, ball, KLACK, helmet
    t = 7.2 * k
    m.add(cut(sample("squeak-1", .8), .35, .2), t + 3.02, -15, -.2)
    m.add(cut(sample("stone-1", 1.1), .5, .3), t + 3.95, -16, -.3, .3)
    m.add(cut(sample("metal-tick", .75), .12), t + 5.25, -5, .1); m.add(sample("click-sharp"), t + 5.25, -5); m.add(cut(sample("wood-1", .8), .14), t + 5.25, -7)
    m.add(sample("swish-2", .9), t + 5.66, -14, -.1, .7)
    m.add(sample("plop-2", .9), t + 6.22, -13, .4)
m.music("make-funk", [dict(at=0.0, bar=20)], db_under=-14.0, db_gap=-10.0)
m.save(peak_db=-6)
