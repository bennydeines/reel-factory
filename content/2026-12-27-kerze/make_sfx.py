import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); W = os.path.join(HERE, "..")
sys.path.insert(0, os.path.join(W, "..", "..", "pipeline"))
from sfx_lib import *  # noqa: F401,F403
json.dump([{"wav": "voice/take.wav", "at": 0.0}], open(os.path.join(W, "voice/placements.json"), "w"))
def cut(x, d, rel=.03): n = min(len(x), int(d * SR)); y = x[:n].copy(); q = min(n, int(rel * SR)); y[-q:] *= np.linspace(1, 0, q); return y
def run(d):                                          # fire running down the smoke: soft air, getting faster and brighter
    t = t_(d); return norm(svf(noise(d), 260 + 620 * (t / d) ** 2, .7) * (t / d) ** 1.3 * np.minimum(1, (d - t) / .03))
def fup():                                           # flame catches: short soft "fup"
    d = .34; t = t_(d); return norm(svf(noise(d), 240 + 380 * np.exp(-t / .06), .6) * np.minimum(1, t / .012) * np.exp(-t / .085) + .35 * sweep(d, 150, 80) * np.exp(-t / .06))
def blow(d=.46):                                     # breath over the candle
    t = t_(d); return norm(svf(noise(d), 900 + 500 * np.sin(np.pi * t / d), .5) * np.sin(np.pi * np.minimum(1, t / d)) ** 1.4)
def crackle(d, k=0):                                 # a few tiny crackles of the wick
    x = np.zeros(int(d * SR)); r = np.random.default_rng(k)
    for a in r.uniform(0, d - .03, int(d * 7)): c = click(r.uniform(2500, 5200), .012) * r.uniform(.2, 1); i = int(a * SR); x[i:i + len(c)] += c[:len(x) - i]
    return norm(x)
m = Mix(W)                                           # quiet, dry
def front(a, b, g=0): m.add(run(b - a), a, -16 + g, 0); m.add(fup(), b - .01, -11 + g, 0)
front(.46, .80); front(1.42, 2.20, -1); front(6.34, 7.00, 1); front(7.42, 7.72, -2); front(17.72, 18.52, 0); m.add(fup(), 18.79, -12)
m.add(blow(), 3.42, -14, -.2); m.add(blow(), 14.04, -16, .2); m.add(blow(.42), 19.45, -17, -.2)
m.add(crackle(.9, 1), 4.45, -27); m.add(crackle(1.3, 2), 10.0, -28); m.add(crackle(.9, 3), 16.3, -28)
m.add(cut(sample("bubbles-1", .8), 1.4, .5), 9.95, -25, 0)
m.music("sleep-funk", [dict(at=0.0, bar=24)], db_under=-14.5, db_gap=-10.5)
m.save(peak_db=-6)
