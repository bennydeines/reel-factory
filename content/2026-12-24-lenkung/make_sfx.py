#!/usr/bin/env python3
"""Sound design: Auto bauen, Teil 3: Lenkung (3D). Crash through chevron boards, tyre scrub, ratchet of the rack, electric motor as short whirrs.
Only short events, no drone. Times = W in anim/scenes.js. Run: python3 pipeline/reel.py sfx WORK"""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "pipeline"))
from sfx_lib import *  # noqa: F401,F403
from sfx_lib import boxcar

m = Mix(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
END = m.total
HZ = 2000
rng = np.random.default_rng(31)
W = dict(hit0=.11, out=.86, brake=1.62, curve=2.6, hit1=4.02, easy=4.72, land=5.86, fertig=6.4, falsch=7.2, hit2=7.62, swing=8.0, rack=9.92, mesh=10.42, wide=11.2,
         circ=12.07, trap=14.86, ang=16.72, stand=18.43, scrub=19.95, motor=21.6, dock=22.28, go=24.26, out5=25.55, next=26.79, com=28.5, back=30.42)


def smooth(a, b, x):
    k = np.clip((x - a) / (b - a), 0, 1)
    return k * k * (3 - 2 * k)


def hit(i, d=0.17):
    f = 235 + 14 * (i % 4)
    body = sweep(d, f, f * 0.5, curve=0.5) * expdec(d, 0.04)
    crack = svf(noise(d), 1500 + 180 * (i % 4), 0.9) * expdec(d, 0.016)
    return norm(body + 0.75 * crack)


def run(t0, t1, rate, gain, start=243.0):
    """engine from t0 to t1; rate(ts) = crank speed in deg/s"""
    ts = np.arange(t0, t1, 1 / HZ)
    r = rate(ts)
    k = np.floor((start + np.cumsum(r) / HZ - 353) / 180)
    for i, t in enumerate(ts[1:][np.diff(k) > 0]):
        v = float(np.interp(t, ts, r))
        m.add(hit(i, 0.17 if v < 1500 else 0.11), t, gain - (3.0 if v > 1500 else 0))


def const(v):
    return lambda t: np.full_like(t, float(v))


def clank(k=0, d=0.35):
    f = [620, 1130, 1790, 2680, 4100]
    return norm(ping(d, [x * (1 + 0.05 * k) for x in f], 0.07, [1, .8, .6, .45, .3]) + 0.5 * svf(noise(d), 2600, 0.8) * expdec(d, 0.012))


def slam(t, g=0.0, k=0):
    m.add(sample("impact-soft-%d" % (1 + k % 3), 0.95), t, -6 + g)
    m.add(boom(0.5, 210, 115), t, -10 + g)
    m.add(clank(k), t + 0.004, -13 + g)


def pss(d=0.4, fc=3800, r=None):
    """short hiss: brake fluid / vacuum / steam"""
    return norm(svf(noise(d), fc, 0.7) * env(d, 0.015, r or d * 0.7))


def grind(d, f=2900):
    """lining on the disc: band noise with a rough flutter"""
    n = svf(noise(d), f, 1.8) * (1 + .5 * np.sin(2 * np.pi * 23 * t_(d)))
    return norm(n * env(d, 0.04, 0.25))


def squeal(d, f0=1050, f1=820, a=0.03, r=0.25):
    """tyre on the road: two detuned tones with noise in the pitch"""
    t = t_(d)
    jit = np.cumsum(boxcar(noise(d), 900)) / SR * 2 * np.pi * 900
    f = f0 + (f1 - f0) * t / d
    ph = 2 * np.pi * np.cumsum(f) / SR
    s = np.sin(ph + jit) + .6 * np.sin(1.49 * ph + 1.3 * jit) + .35 * svf(noise(d), 1700, 1.5)
    return norm(s * env(d, a, r))


def rain(t0, t1, n, gain=-27):
    """single drops instead of a noise carpet"""
    for t in np.sort(rng.uniform(t0, t1, n)):
        d = 0.05
        m.add(norm(svf(noise(d), rng.uniform(2600, 6200), 2.0) * expdec(d, 0.008)), float(t), gain + rng.uniform(-5, 2))


def sheet(t, g=0.0, k=0):
    """sheet metal board torn off its posts"""
    d = 0.5
    f = [x * (1 + 0.07 * k) for x in (310, 505, 830, 1270, 1910, 2750)]
    m.add(norm(ping(d, f, 0.10, [1, .9, .8, .6, .45, .3]) + 0.7 * svf(noise(d), 1900, 0.7) * expdec(d, 0.03)), t, -8 + g)
    m.add(sample("impact-soft-1", 0.9 + 0.06 * k), t, -4 + g)
    m.add(sample("dry-thud", 1.2 - 0.08 * k), t + 0.03, -9 + g)


def rattle(t, n, gain=-19):
    """bits of metal falling down"""
    for i in range(n):
        m.add(clank(i % 5, 0.12), t + 0.09 * i + rng.uniform(0, 0.05), gain - 1.2 * i)


def whirr(t, d, f0, f1, gain):
    """short electric motor run, tonal, with soft start and stop"""
    x = 0.6 * sweep(d, f0, f1, "saw") + 0.5 * sweep(d, f0 * 2.01, f1 * 2.01)
    m.add(norm(svf(x, 1500, 0.8) * env(d, d * 0.35, d * 0.45)), t, gain)


def ratchet(t0, t1, n, gain=-19, up=1):
    for i in range(n):
        m.add(norm(ping(0.05, [2100 + 60 * up * i, 3300], 0.012)), t0 + (t1 - t0) * i / n, gain)


# ---- S1: crash first; drives, brakes; the bend; crash again
run(0, 0.8, const(1300), -17)
sheet(W["hit0"], 0, 0); rattle(W["hit0"] + 0.2, 6); m.add(boom(0.6, 190, 90), W["hit0"], -8)
m.add(whoosh(0.4, 700, 3600, peak=0.6), W["out"] - 0.2, -13)
run(W["out"], W["brake"], const(1400), -17)
m.add(sample("pop-1"), 0.95, -14)
m.add(squeal(0.85, 1120, 860, 0.04, 0.5), W["brake"] + 0.03, -20); m.add(sample("dry-thud", 0.85), W["brake"], -10); m.add(sample("pop-1", 1.15), W["brake"] + 0.02, -14)
m.add(whoosh(0.35, 900, 3400, peak=0.6), W["curve"] - 0.15, -14)
run(W["curve"], 4.0, const(1500), -18)
m.add(sample("error-buzz-soft", 1.2), 2.8, -17)
for i in range(4):                                          # navigation: turn left, turn left
    m.add(ping(0.16, [1568 if i % 2 else 1175], 0.05), 3.0 + 0.2 * i, -18)
sheet(W["hit1"], 1, 1); sheet(W["hit1"] + 0.09, -4, 3); rattle(W["hit1"] + 0.25, 6); m.add(boom(0.6, 190, 90), W["hit1"], -8); m.add(sample("stamp-thud"), W["hit1"] + 0.02, -9)
# ---- S2: steering wheel flies in, done - wrong; wheels swing; rack and pinion
m.add(whoosh(0.7, 2400, 600, peak=0.85), W["land"] - 0.68, -12)
slam(W["land"], -2); m.add(sample("switch-1"), W["land"] + 0.06, -9)
m.add(sample("stamp-thud"), W["fertig"], -8); m.add(sample("success-bell"), W["fertig"] + 0.03, -15)
ratchet(6.8, 7.6, 16, -20)                                 # the wheel spins freely
m.add(sample("error-buzz-soft"), W["falsch"] - 0.02, -12); m.add(sample("stamp-thud"), W["falsch"] - 0.02, -9)
run(6.9, 7.6, const(1500), -18)
sheet(W["hit2"], 0, 2); rattle(W["hit2"] + 0.12, 4)
for i in range(3):
    m.add(whoosh(0.5, 500 + 80 * i, 1900, peak=0.5), W["swing"] + 0.05 + 0.6 * i, -16); m.add(sample("dry-thud", 1.4), W["swing"] + 0.32 + 0.6 * i, -17)
m.add(whoosh(0.45, 800, 3600, peak=0.85), W["mesh"] - 0.42, -13)
slam(W["mesh"], -2, 1); m.add(clank(2, 0.4), W["mesh"], -11)
ratchet(W["mesh"] + 0.12, 11.15, 12, -15); ratchet(11.2, 11.95, 14, -17, -1)
m.add(sample("pop-1"), 11.02, -12)
# ---- S3: two tracks, trapezoid, both angles, one common point
m.add(whoosh(0.5, 700, 3200, peak=0.6), W["circ"] - 0.2, -14)
run(W["circ"], 14.8, const(1100), -20)
m.add(riser(1.5, 420, 980), 12.35, -23)
m.add(sample("pop-1"), 12.75, -12); m.add(sample("pop-2"), 13.1, -12)
m.add(whoosh(0.4, 900, 3600, peak=0.6), W["trap"] - 0.2, -14)
for i in range(4):
    m.add(ping(0.35, [988 * (1 + 0.125 * i)], 0.09), 15.0 + 0.09 * i, -16)
m.add(sample("pop-1"), 15.52, -12); ratchet(15.35, 16.1, 10, -19)
m.add(whoosh(0.35, 3000, 900, peak=0.4), W["ang"] - 0.12, -15)
for k in range(17):                                         # degrees count up
    m.add(tick(1500 + 45 * k), 16.85 + 0.048 * k, -19)
m.add(ping(0.9, [1318, 1976, 2637], 0.24, [1, .6, .3]), 17.72, -12); m.add(sample("pop-2"), 17.72, -12)
# ---- S4: hard work while standing; motor docks and helps
m.add(whoosh(0.35, 800, 2800, peak=0.6), W["stand"] - 0.12, -15)
for i in range(6):                                          # creaking of the wheel
    d = 0.16
    m.add(norm(svf(sweep(d, 210 + 18 * i, 260 + 18 * i, "saw"), 900, 1.0) * env(d, 0.03, 0.08)), 18.75 + 0.21 * i, -19)
m.add(squeal(0.7, 620, 540, 0.08, 0.35), W["scrub"] + 0.05, -20); m.add(squeal(0.75, 560, 640, 0.1, 0.35), W["scrub"] + 0.8, -20)
for i in range(9):                                          # rubber stutters over the asphalt
    d = 0.10
    m.add(norm(svf(noise(d), 700 + 60 * (i % 3), 1.2) * expdec(d, 0.025)), W["scrub"] + 0.08 + 0.17 * i, -14)
m.add(whoosh(0.7, 500, 3000, peak=0.85), W["dock"] - 0.68, -12)
slam(W["dock"], -1, 2); m.add(clank(1, 0.4), W["dock"], -12); m.add(sample("switch-1"), W["dock"] + 0.1, -9)
m.add(sample("pop-1"), 22.57, -12); m.add(sample("success-bell"), 22.75, -17)
for i, (t, u) in enumerate(((22.45, 1), (23.0, 0), (23.65, 1))):
    whirr(t, 0.5, 420 if u else 640, 640 if u else 420, -20)
m.add(sample("pop-2"), 23.72, -15)
# ---- S5: through the bend
m.add(whoosh(0.5, 600, 3400, peak=0.6), W["go"] - 0.2, -13)
run(W["go"], 26.7, lambda x: 1200 + 260 * (x - 24.26), -16)
for i in range(4):                                          # boards rush past
    m.add(whoosh(0.28, 2600, 900, peak=0.4), 24.45 + 0.27 * i, -17)
for i in range(3):
    m.add(sample("pop-1", 1 + 0.1 * i), 24.95 + 0.16 * i, -14)
m.add(squeal(0.6, 980, 900, 0.1, 0.35), 25.05, -25)
m.add(whoosh(0.4, 900, 3600, peak=0.6), W["out5"] - 0.18, -14)
m.add(sample("stamp-thud"), 25.8, -8); m.add(sample("success-bell"), 25.83, -12)
# ---- S6: apart; ideas; comment; back to the start
m.add(sample("impact-soft-1", 1.0), W["next"] + 0.06, -8); m.add(whoosh(0.8, 500, 3400, peak=0.4), W["next"], -12); rattle(W["next"] + 0.1, 5, -20)
for i in range(3):
    m.add(sample("pop-1", 0.95 + 0.12 * i), 27.35 + 0.3 * i, -12)
m.add(sample("pop-2"), W["com"], -13)
for i in range(11):
    m.add(tick(1900 + 130 * (i % 3)), 28.87 + 0.055 * i, -17)
m.add(click(4500), 29.75, -8); m.add(sample("send-whoosh-up"), 29.77, -12)
m.add(whoosh(0.45, 2400, 700, peak=0.7), 30.0, -14)
m.add(sample("whoosh-reverse-1s"), W["back"] - 0.15, -13)
run(W["back"], END - 0.02, const(1300), -18)
m.save(bed=True, bpm=112)
