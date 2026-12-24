import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); W = os.path.join(HERE, "..")
sys.path.insert(0, os.path.join(W, "..", "..", "pipeline"))
from sfx_lib import *  # noqa: F401,F403
json.dump([{"wav": "voice/take.wav", "at": 0.0}], open(os.path.join(W, "voice/placements.json"), "w"))
def cut(x, d, rel=.03): n = min(len(x), int(d * SR)); y = x[:n].copy(); q = min(n, int(rel * SR)); y[-q:] *= np.linspace(1, 0, q); return y
m = Mix(W)                                          # few, dry, quiet: buckle clicks in, brakes, ball rolls, KLACK, belt goes tight
m.add(cut(sample("metal-tick", .8), .10), .44, -9, 0); m.add(sample("click-sharp", .8), .445, -8)
m.add(cut(sample("squeak-1", .75), .45, .25), 3.0, -17, -.2)
m.add(cut(sample("stone-1", 1.2), .9, .5), 3.85, -17, -.3, .3)
m.add(cut(sample("metal-tick", .75), .12), 5.25, -5, .1); m.add(sample("click-sharp"), 5.25, -5); m.add(cut(sample("wood-1", .8), .14), 5.25, -8)
m.add(sample("swish-2", .9), 5.52, -15, -.1, .7)
m.music("make-funk", [dict(at=0.0, bar=20)], db_under=-14.0, db_gap=-10.0)
m.save(peak_db=-6)
