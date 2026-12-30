#!/usr/bin/env python3
"""Sound design Blinker: tick-tock of the indicator, silent lamp, relay close up, total silence at the chip, the same click out of a loudspeaker, snapping twigs in the forest, twig instead of click at the end."""
import os, subprocess, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "pipeline"))
from sfx_lib import *  # noqa: F401,F403
HERE = os.path.dirname(os.path.abspath(__file__)); R = np.random.default_rng(31)
def cut(x, d, rel=.03): n = min(len(x), int(d * SR)); y = x[:n].copy(); q = min(n, int(rel * SR)); y[-q:] *= np.linspace(1, 0, q); return y
def fade(x, a=.02, b=.05): p, q = int(a * SR), int(b * SR); x[:p] *= np.linspace(0, 1, p); x[-q:] *= np.linspace(1, 0, q); return norm(x)
def clip(n, at, d, rate=1.0, pre=.006, rel=.08): x = wav(n); i = max(0, int((at - pre) * SR)); return norm(rs(cut(x[i:], d * rate, rel), rate))
def wav(n, c={}):
    if n not in c: c[n] = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", os.path.join(HERE, "quelle", n + ".wav"), "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout, np.float32).astype(float)
    return c[n]
def rs(x, r): return x if r == 1 else np.interp(np.arange(0, len(x) - 1, r), np.arange(len(x)), x)
def hum(d): t = t_(d); return fade((np.sin(2 * np.pi * 100 * t) + .5 * np.sin(2 * np.pi * 200 * t) + .2 * np.sin(2 * np.pi * 300 * t)) * (.85 + .15 * np.sin(2 * np.pi * 3 * t)), .10, .06)
def wald(d): return fade(svf(noise(d), 900, .5) * (.6 + .4 * np.sin(2 * np.pi * .35 * t_(d))), .3, .15)
m = Mix(os.path.join(HERE, ".."))
def tick(a, on, g=0, pan=0.0):                        # indicator in the cockpit: two different pitches
    r = 1.0 if on else .82; m.add(sample("click-sharp", r), a, -15 + g, pan); m.add(sample("toggle", 1.25 * r), a, -21 + g, pan); m.add(cut(ping(.09, [2350 * r, 3900 * r], .016), .09), a, -23 + g, pan)
def relais(a, on, g=0):                               # the same thing close up: contact, plate, spring
    r = 1.0 if on else .84; m.add(sample("switch-1", .95 * r), a, -11 + g); m.add(sample("click-sharp", .8 * r), a, -14 + g); m.add(sample("metal-tick", .9 * r), a, -16 + g); m.add(ping(.35, [1850 * r, 3120 * r, 4700 * r], .06), a, -25 + g); m.add(sample("metal-tick", 1.3 * r), a + .052, -25 + g)
def box(a, on, g=0):                                  # out of the little loudspeaker: band-passed, with a puff of the cone
    r = 1.0 if on else .82; x = svf(sample("click-sharp", r), 1700, .9); m.add(norm(x), a, -13 + g); m.add(sample("toggle", 1.1 * r), a, -19 + g); m.add(sample("impact-soft-1", 1.6 * r), a, -25 + g)
def krach(a, n=0, g=0, rate=1.0, pan=0.0):            # one of the recorded twigs
    c = [("82802", .92, .40), ("354102", .34, .35), ("144890", 1.10, .50), ("319230", .65, .35), ("319231", .69, .30), ("319231", .44, .22)][n % 6]; m.add(clip(c[0], c[1], c[2], rate), a, -12 + g, pan)
# S1 tick, tock
for i in range(9): tick(i * .35, i % 2 == 0, -1 if i else 1)
m.add(sample("toggle", .8), 1.11, -15, -.2); m.add(sample("whoosh-short"), 2.02, -29)
# S2 the lamp: nothing but a breath of air
m.add(sample("whoosh-soft"), 3.10, -28); m.add(sample("impact-soft-1"), 4.05, -18)
# S3 relay: cap off, coil, klick, klack
m.add(sample("whoosh-short"), 5.90, -28); m.add(sample("pop-2", .8), 6.58, -20); m.add(sample("whoosh-medium-1s", 1.3), 6.58, -27, pan=0, pan_to=-.5); m.add(hum(1.35), 8.05, -25)
relais(9.46, 1, 3); relais(10.58, 0, 3)
# S4 relay flies away, chip, silence
m.add(sample("whoosh-medium-1s", 1.2), 11.42, -25, pan=0, pan_to=.6); m.add(sample("impact-soft-2"), 12.50, -20)
# S5 clicks from the loudspeaker
m.add(sample("whoosh-medium-1s", 1.25), 14.60, -26, pan=0, pan_to=-.6)
for i, a in enumerate([14.36, 14.71, 15.06, 15.41, 15.72, 16.07, 16.42, 16.77, 17.12, 17.47, 17.82, 18.17]): box(a, i % 2 == 0, -5 if a < 14.6 else (-2 if a < 15.6 else (1 if a < 16.7 else -2)))
m.add(sample("pop-1"), 16.98, -21)
# S6 forest, twig bends, snaps, 300 of them, once more, and into the cockpit
m.add(wald(4.6), 18.35, -33); m.add(cut(sample("creak-1", 1.2), 1.0, .2), 19.15, -25); m.add(cut(sample("wood-squeak", .9), .6, .1), 19.62, -28)
krach(20.24, 0, 6); krach(20.245, 1, 2, .8); m.add(sample("impact-soft-1", 1.2), 20.24, -20)
for i in range(18): krach(20.98 + 1.02 * (i / 18) ** .8, 1 + int(R.integers(5)), -8 - 3 * R.random(), .85 + .5 * R.random(), .8 * (R.random() - .5))
m.add(sample("impact-wood-light", .9), 21.98, -20); m.add(cut(sample("creak-1", 1.6), .4, .1), 22.05, -27); krach(22.46, 2, 5); krach(22.465, 4, 0)
m.add(sample("whoosh-short"), 22.90, -29); krach(22.95, 3, -4, 1.15); krach(23.22, 5, -4, 1.0)
m.cut_whooshes(); m.room(); m.glue()
m.music("sleep-funk", [dict(at=0.0, bar=4, until=13.06, end="stop"), dict(at=15.72, bar=12)], db_under=-15.0, db_gap=-11.0)
m.save(peak_db=-6)
