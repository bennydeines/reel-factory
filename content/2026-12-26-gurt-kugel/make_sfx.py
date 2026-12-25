import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); W = os.path.join(HERE, "..")
sys.path.insert(0, os.path.join(W, "..", "..", "pipeline"))
from sfx_lib import *  # noqa: F401,F403
json.dump([{"wav": "voice/take.wav", "at": 0.0}], open(os.path.join(W, "voice/placements.json"), "w"))
def cut(x, d, rel=.03): n = min(len(x), int(d * SR)); y = x[:n].copy(); q = min(n, int(rel * SR)); y[-q:] *= np.linspace(1, 0, q); return y
def klack(m, t, g=0, pan=.1): m.add(cut(sample("metal-tick", .75), .12), t, -6 + g, pan); m.add(sample("click-sharp"), t, -6 + g); m.add(cut(sample("wood-1", .8), .14), t, -9 + g)
m = Mix(W)                                          # few, dry, quiet: every sound belongs to something you see
klack(m, .44, -4, 0)                                                              # tongue snaps into the buckle
m.add(cut(sample("squeak-1", .75), .42, .25), 1.52, -20, -.2)                     # brakes
m.add(cut(sample("wood-2", .7), .16), 3.24, -15, -.2); m.add(sample("swish-1", .9), 3.26, -18, -.4)   # trim comes off
m.add(cut(sample("squeak-1", .72), .5, .3), 5.68, -20, .2)                        # brakes
m.add(cut(sample("stone-1", 1.2), 1.5, .6), 6.6, -20, -.1, .25)                   # ball rolls
klack(m, 11.16)                                                                   # KLACK
m.add(sample("swish-2", .9), 11.72, -19, -.1, .5)                                 # belt goes tight
for t in (13.0, 13.42, 13.82): m.add(puff(.22), t, -13, -.1)                      # tugging at the stuck belt
m.add(cut(sample("stone-1", 1.1), .6, .3), 15.56, -20, .2)                        # ball rolls downhill
m.add(cut(sample("stone-1", 1.3), .5, .3), 16.86, -21, 0)                         # and back
m.add(cut(sample("metal-tick", .9), .06), 17.24, -17, 0)
m.add(sample("swish-3", .9), 19.12, -20, 0)
m.music("make-funk", [dict(at=0.0, bar=28)], db_under=-14.0, db_gap=-10.0)
m.save(peak_db=-6)
