#!/usr/bin/env python3
"""Sound design ABS: pedal judder at ten beats per second, wet road, locked wheel squeals, sensor ticks until it stops, the music lets go and grips again together with the brake, pump, rubber ducks."""
import os, subprocess, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "pipeline"))
from sfx_lib import *  # noqa: F401,F403
HERE = os.path.dirname(os.path.abspath(__file__)); R = np.random.default_rng(7)
def cut(x, d, rel=.03): n = min(len(x), int(d * SR)); y = x[:n].copy(); q = min(n, int(rel * SR)); y[-q:] *= np.linspace(1, 0, q); return y
def fade(x, a=.02, b=.05): x = x.copy(); p, q = int(a * SR), int(b * SR); x[:p] *= np.linspace(0, 1, p); x[-q:] *= np.linspace(1, 0, q); return norm(x)
def wav(n, c={}):
    if n not in c: c[n] = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", os.path.join(HERE, "quelle", n + ".wav"), "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout, np.float32).astype(float)
    return c[n]
def rs(x, r): return x if r == 1 else np.interp(np.arange(0, len(x) - 1, r), np.arange(len(x)), x)
def clip(n, at, d, rate=1.0, a=.01, rel=.08): x = wav(n); i = int(at * SR); return fade(rs(x[i:i + int(d * rate * SR)], rate), a, rel)
m = Mix(os.path.join(HERE, ".."))
def regen(a, d, g=-31): m.add(clip("398737", 2.2 + (a * 1.7) % 9, d, 1.0, .12, .15), a, g)
def ente(a, n=0, g=-13, rate=1.0, pan=0.0): c = [(.05, .55), (.62, .55), (1.55, .50), (4.85, .75), (5.45, .55)][n % 5]; m.add(clip("201285", c[0], c[1], rate), a, g, pan)
def stoss(a, g=0, r=1.0):                             # one beat of the pedal under the shoe
    m.add(sample("impact-soft-2", 1.1 * r), a, -14 + g); m.add(sample("hit-body-2", 1.25 * r), a, -18 + g); m.add(sample("metal-tick", .75 * r), a + .004, -25 + g); m.add(cut(ping(.10, [95 * r, 142 * r], .035), .10), a, -13 + g)
def rattern(a, n, g=0, hz=10.0):
    for i in range(n): stoss(a + i / hz, g + 1.5 * (i % 2 == 0), 1.0 + .03 * R.random())
def griff(a, g=0, r=1.0):                             # pads grab the disc
    m.add(sample("metal-1", 1.15 * r), a, -17 + g); m.add(sample("switch-1", .8 * r), a, -17 + g); m.add(cut(svf(noise(.06), 2600 * r, .8) * np.linspace(1, 0, int(.06 * SR)), .06), a, -24 + g)
def quietsch(a, at, d, g=-17, rate=1.0, pan=0.0, to=None): m.add(clip("178889", at, d, rate, .03, .10), a, g, pan, pan_to=to)
# S1 slam, judder, glowing brake, kick, pump
m.add(sample("stamp-thud"), .09, -7); m.add(sample("hit-deep-1"), .09, -11); rattern(.24, 2, 0)
regen(.45, .65, -33)
for i in range(6): griff(.48 + i * .1, -3 + (i % 2), .95 + .05 * (i % 3))
quietsch(.50, 4.9, .50, -25); rattern(1.04, 5, -2); m.add(sample("spring-2"), 1.57, -18); rattern(1.58, 6, 2.5)
m.add(sample("whoosh-short"), 2.14, -27); rattern(2.20, 9, -8); m.add(fade(svf(noise(.95), 420, .5) * (.5 + .5 * np.sin(2 * np.pi * 10 * t_(.95))), .05, .08), 2.19, -26)
# S2 car comes at us, the duck says no
regen(3.14, 1.6); quietsch(3.18, 4.6, .98, -21, 1.0, .3, -.2); m.add(sample("swosh-big-1"), 3.35, -25, pan=.5, pan_to=-.3)
ente(4.30, 2, -11, 1.15); ente(4.50, 2, -14, 1.0)
# S3 wheels lock: squeal until the ducks fly
regen(4.72, 4.2); m.add(fade(svf(noise(.66), 700, .6), .04, .03), 4.74, -28); griff(5.40, 4, .8); m.add(sample("hit-body-1"), 5.40, -14)
quietsch(5.42, 4.25, 2.05, -17); quietsch(7.34, 4.55, 1.05, -18, 1.06); m.add(sample("swish-2"), 6.20, -22, pan=0, pan_to=-.6); m.add(sample("swish-3", .9), 6.94, -19, pan=0, pan_to=-.2)
for i, a in enumerate([7.72, 7.92, 8.10]): m.add(sample("swish-4", 1.2), a, -25, .3 * (-1) ** i)
m.add(sample("hit-body-3"), 8.37, -10); m.add(sample("splash-1", 1.2), 8.38, -20)
for i, (a, p, r) in enumerate([(8.38, .1, 1.0), (8.45, -.4, 1.35), (8.53, .4, 1.2), (8.62, -.6, 1.5), (8.72, .5, 1.3)]): ente(a, i, -11 - i * .8, r, p)
m.add(sample("dry-thud"), 8.84, -17)
# S4 sensor: a tick per tooth, slower, silence; brake lets go, grips, ten times
m.add(sample("whoosh-short"), 8.90, -28)
def rot(t): return 2.6 * t if t < .52 else 2.6 * .52 + 2.6 * .11 * (1 - np.exp(-(t - .52) / .11))
last = -1
for k in range(1300):
    t = k * .001; n = int(rot(t) / (2 * np.pi) * 44)
    if n != last: last = n; m.add(cut(ping(.03, [2100, 3300], .006), .03), 8.915 + t, -24 if t < .52 else -19)
m.add(sample("error-buzz-soft"), 9.69, -19)
m.add(sample("whoosh-medium-1s", 1.2), 10.32, -27); m.add(sample("steam-2", 1.5)[:int(.45 * SR)] * np.linspace(1, 0, int(.45 * SR)) if len(sample("steam-2", 1.5)) >= int(.45 * SR) else sample("steam-2"), 11.63, -20); m.add(sample("toggle", .8), 11.63, -13); m.add(sample("metal-tick", .8), 11.64, -15)
m.add(fade(svf(noise(1.0), 1500, .5) * (.6 + .4 * np.sin(2 * np.pi * 9 * t_(1.0))), .25, .02), 11.68, -36)
griff(12.70, -3, .8); m.add(sample("hit-deep-2"), 12.90, -14)
for i in range(10): griff(13.335 + i * .1, 0, .9 + .035 * i); stoss(13.335 + i * .1, -3); m.add(cut(ping(.08, [620 * 2 ** (i / 12), 930 * 2 ** (i / 12)], .03), .08), 13.335 + i * .1, -21)
regen(13.09, 1.5, -33)
# S5 pump, fluid running, rod, pedal
m.add(sample("whoosh-short"), 14.56, -28); rattern(14.62, 24, -7); rattern(17.02, 9, -5); rattern(17.92, 9, 0)
m.add(fade(svf(noise(3.0), 380, .6) * (.55 + .45 * np.sin(2 * np.pi * 10 * t_(3.0))), .2, .3), 14.62, -25); m.add(cut(sample("bubbles-1"), 1.5, .3), 15.9, -24, pan=.4, pan_to=-.4); m.add(sample("whoosh-long-2s", 1.2), 15.6, -28, pan=.5, pan_to=-.5)
# S6 the ducks jump, foot stays on, car steers around them
regen(18.87, 1.6)
for i, a in enumerate([19.715, 19.75, 19.79, 19.82, 19.86]): ente(a, i, -12 - 2 * (i > 0) - .6 * i, 1.0 + .13 * i, (-.15 * i))
for i in range(4): m.add(sample("impact-soft-3", 1.4), 20.05 + .035 * i, -22, -.15 * i)
m.add(sample("stamp-thud"), 20.47, -12); rattern(20.50, 12, 1)
regen(21.69, 1.4); quietsch(21.72, 4.8, .9, -24, 1.0, .5, -.3); m.add(sample("swosh-big-2"), 21.95, -19, pan=.5, pan_to=-.7); m.add(sample("splash-1"), 22.30, -19, -.2); ente(22.72, 0, -14, 1.25, .3); ente(22.90, 1, -17, 1.5, -.3)
m.cut_whooshes(); m.room(); m.glue()
m.music("sleep-funk", [dict(at=0.0, bar=8, until=4.26, end="stop"), dict(at=4.73, bar=16, until=11.62, end="stop"), dict(at=12.95, bar=24)], db_under=-15.0, db_gap=-11.0)
m.save(peak_db=-6)
