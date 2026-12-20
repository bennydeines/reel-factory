#!/usr/bin/env python3
"""Synthesized sound design for the airbag reel (no samples, no licences needed).

  python3 sfx/make_sfx.py          -> sfx/sfx.wav (effects) and sfx/bed.wav (quiet beat, ducked under the voice)
Times come from anim/timeline.json, so cuts stay in sync when the voice changes.
"""
import json, os, subprocess, wave
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SR = 48000
rng = np.random.default_rng(7)
tl = json.load(open(os.path.join(ROOT, "anim/timeline.json"), encoding="utf-8"))
TOTAL = tl.get("total", tl["scenes"][-1]["end"])
S = {s["id"]: s["start"] for s in tl["scenes"]}
DUR = {s["id"]: s["end"] - s["start"] for s in tl["scenes"]}
N = int(TOTAL * SR) + SR
fx = np.zeros(N)


def db(x):
    return 10 ** (x / 20)


def noise(d):
    return rng.standard_normal(int(d * SR))


def t_(d):
    return np.arange(int(d * SR)) / SR


def svf(x, fc, q=0.7, mode="bp"):
    """state-variable filter; fc may be an array (per sample)"""
    fc = np.broadcast_to(np.asarray(fc, dtype=float), x.shape)
    f = 2 * np.sin(np.pi * np.clip(fc, 20, SR / 6) / SR)
    damp = 1 / q
    lo = bp = 0.0
    out = np.empty_like(x)
    for i in range(len(x)):
        hi = x[i] - lo - damp * bp
        bp += f[i] * hi
        lo += f[i] * bp
        out[i] = bp if mode == "bp" else (lo if mode == "lp" else hi)
    return out


def norm(x):
    m = np.max(np.abs(x)) or 1
    return x / m


def add(sig, at, gain_db=0.0):
    i = int(at * SR)
    if i < 0:
        sig, i = sig[-i:], 0
    j = min(N, i + len(sig))
    fx[i:j] += sig[:j - i] * db(gain_db)


def env(d, a=0.005, r=None, curve=4.0):
    t = t_(d)
    e = np.clip(t / max(a, 1e-4), 0, 1)
    if r is None:
        r = d - a
    rel = np.clip((d - t) / max(r, 1e-4), 0, 1) ** (curve / 4)
    return e * np.minimum(1, rel)


def expdec(d, tau, a=0.002):
    t = t_(d)
    return np.clip(t / a, 0, 1) * np.exp(-t / tau)


def sweep(d, f0, f1, shape="sine", curve=1.0):
    t = t_(d)
    f = f0 + (f1 - f0) * (t / d) ** curve
    ph = 2 * np.pi * np.cumsum(f) / SR
    if shape == "square":
        return np.sign(np.sin(ph)) * 0.6
    if shape == "saw":
        return 2 * ((ph / (2 * np.pi)) % 1) - 1
    return np.sin(ph)


def whoosh(d, f0, f1, q=1.2, peak=0.55):
    t = t_(d)
    fc = f0 * (f1 / f0) ** (t / d)
    x = svf(noise(d), fc, q)
    e = np.where(t < peak * d, (t / (peak * d)) ** 2, ((d - t) / ((1 - peak) * d)) ** 1.5)
    return norm(x * e)


def ping(d, freqs, tau, amps=None):
    t = t_(d)
    amps = amps or [1] * len(freqs)
    return norm(sum(a * np.sin(2 * np.pi * f * t) * np.exp(-t / (tau * (1 - 0.15 * k)))
                    for k, (f, a) in enumerate(zip(freqs, amps))))


def click(freq=4200, d=0.03):
    return norm(svf(noise(d), freq, 3) * expdec(d, 0.004) + 0.5 * ping(d, [freq * 0.7], 0.006))


# ---------------- S1: approach, crash, slow motion, scan ----------------
s1 = S["S1"]
TI = s1 + 0.7
d = 0.72
t = t_(d)
rush = svf(noise(d), 500 + 1800 * (t / d), 0.8, "lp") * (0.25 + 0.75 * (t / d) ** 1.5)
eng = sweep(d, 85, 125, "saw") * (0.3 + 0.7 * t / d)
eng = svf(eng, 400, 0.7, "lp")
add(norm(rush) * 0.7 + norm(eng) * 0.35, s1 - 0.0, -9)
# impact
d = 1.6
boom = sweep(d, 75, 32, curve=0.5) * expdec(d, 0.38)
crunch = svf(noise(d), 2200, 0.9) * expdec(d, 0.18) * (1 + 0.8 * (rng.random(int(d * SR)) > 0.985))
clank = ping(d, [410, 1130, 2210, 3470, 5120], 0.35, [1, 0.8, 0.6, 0.4, 0.3])
add(norm(boom), TI, -3)
add(norm(crunch), TI, -7)
add(clank, TI + 0.004, -14)
glass = np.zeros(int(1.2 * SR))
for k in range(26):                                   # glass tinkles, spread in slow motion
    at = rng.uniform(0.02, 1.1) ** 1.6
    p = ping(0.12, [rng.uniform(3500, 8000), rng.uniform(5000, 9500)], 0.03)
    i = int(at * SR)
    glass[i:i + len(p)] += p[:len(glass) - i] * rng.uniform(0.2, 0.7) * (1 - at / 1.2)
add(norm(glass), TI + 0.01, -16)
# airbag pop
d = 0.25
pop = svf(noise(d), 1800, 0.6) * expdec(d, 0.012) + 0.8 * sweep(d, 160, 60) * expdec(d, 0.05)
add(norm(pop), TI + 0.08, -8)
add(whoosh(0.35, 600, 3000, peak=0.2), TI + 0.07, -15)
# slow-motion drone (low rumble + reverse swell)
d = 3.1
t = t_(d)
drone = svf(noise(d), 140, 0.9, "lp") * env(d, 0.4, 1.2)
drone += 0.5 * np.sin(2 * np.pi * 46 * t) * env(d, 0.6, 1.4)
add(norm(drone), TI + 0.25, -17)
add(ping(0.5, [2350, 3520], 0.12), s1 + 2.05, -22)               # eye appears
# x-ray scan
d = 1.35
t = t_(d)
scan = sweep(d, 260, 1300, curve=1.4) * (0.6 + 0.4 * np.sin(2 * np.pi * 28 * t)) * env(d, 0.15, 0.35)
scan += 0.4 * norm(svf(noise(d), 4000 + 3000 * t / d, 2)) * env(d, 0.2, 0.4)
add(norm(scan), s1 + 3.85, -19)

# ---------------- S2: sensors, threshold alarm, decision ----------------
s2 = S["S2"]
blip = lambda f=1320: ping(0.18, [f, f * 1.5], 0.04)
add(blip(880), s2 + 0.25, -21)
add(blip(1320), s2 + 0.55, -21)
add(blip(990), s2 + 0.85, -21)
for k in range(2):                                                 # alarm when the threshold is crossed
    b = sweep(0.11, 1650, 1650, "square") * env(0.11, 0.004, 0.03)
    add(norm(svf(b, 2500, 0.8, "lp")), s2 + 2.6 + k * 0.16, -19)
for k, at in enumerate([2.6, 2.9]):                                # signal zaps
    z = sweep(0.22, 2400, 500, "saw", 0.5) * expdec(0.22, 0.07)
    add(norm(svf(z, 3000, 0.7, "lp")), s2 + at, -20)
add(whoosh(0.4, 500, 2500, peak=0.7), s2 + 4.2, -21)               # ECU highlight
add(whoosh(0.35, 3000, 800, peak=0.3), s2 + 5.4, -21)              # switch slides in
d = 7.75 - 6.0                                                     # suspense riser
t = t_(d)
riser = svf(noise(d), 400 * (3000 / 400) ** (t / d), 3) * (t / d) ** 2
riser += 0.5 * sweep(d, 180, 720, curve=2) * (t / d) ** 2
add(norm(riser), s2 + 6.0, -17)
add(click(3000, 0.04), s2 + 7.75, -10)                             # snap
add(ping(1.0, [784, 988, 1175, 1568], 0.25, [1, 0.8, 0.7, 0.4]), s2 + 7.77, -13)
add(norm(sweep(0.4, 90, 45) * expdec(0.4, 0.1)), s2 + 7.75, -11)

# ---------------- S3: ignition, burn, gas blast ----------------
s3 = S["S3"]
add(whoosh(0.45, 300, 2600, peak=0.8), s3 - 0.32, -15)             # zoom into the module
d = 0.62
t = t_(d)
buzz = sweep(d, 120, 160, "square") * (0.3 + 0.7 * t / d)
crack = svf(noise(d), 5000, 0.7, "hp") * (rng.random(int(d * SR)) > 0.97) * (0.2 + 0.8 * t / d)
add(norm(svf(buzz, 1800, 0.7, "lp")) * 0.6 + norm(crack) * 0.5, s3 + 0.2, -18)
TG = s3 + 0.8
add(norm(svf(noise(0.12), 3500, 0.6, "hp") * expdec(0.12, 0.015)), TG, -8)
add(norm(sweep(0.9, 95, 38, curve=0.5) * expdec(0.9, 0.22)), TG, -8)
d = 2.7
t = t_(d)
mod = np.interp(t, np.linspace(0, d, 40), rng.uniform(0.6, 1.0, 40))
roar = svf(noise(d), 700, 0.7, "lp") * mod * env(d, 0.15, 0.6) * (0.5 + 0.5 * t / d)
add(norm(roar), TG + 0.05, -15)
TB = s3 + 3.4
add(whoosh(1.9, 700, 5000, q=0.8, peak=0.08), TB - 0.03, -6)
add(norm(sweep(1.0, 70, 30, curve=0.5) * expdec(1.0, 0.3)), TB, -6)
d = 2.0
t = t_(d)
hiss = svf(noise(d), 3500, 0.6) * env(d, 0.02, 1.5)
add(norm(hiss), TB + 0.05, -17)

# ---------------- S4: slow-motion inflation, ms ticks, lock ----------------
s4 = S["S4"]
add(whoosh(0.5, 3000, 300, peak=0.4), s4 - 0.3, -16)               # zoom out
for k in range(30):
    add(click(2600 + 40 * k, 0.02), s4 + 0.3 + k * 0.1, -25 + 0.15 * k)
d = 3.1
t = t_(d)
infl = svf(noise(d), 250 * (2600 / 250) ** (t / d) ** 0.7, 1.2) * (0.25 + 0.75 * np.sqrt(t / d)) * env(d, 0.08, 0.25)
add(norm(infl), s4 + 0.25, -14)
add(ping(1.4, [1568, 2352, 3136], 0.35, [1, 0.5, 0.3]), s4 + 3.3, -12)
add(norm(sweep(0.35, 120, 55) * expdec(0.35, 0.08)), s4 + 3.3, -12)

# ---------------- S5: venting, soft catch ----------------
s5 = S["S5"]
for k in range(3):
    add(blip(1760), s5 + 0.45 + k * 0.5, -25)
d = 3.9
t = t_(d)
flutter = 0.7 + 0.3 * np.sin(2 * np.pi * 11 * t) * np.sin(2 * np.pi * 0.7 * t)
vent = svf(noise(d), 2800 + 1200 * np.sin(2 * np.pi * 0.4 * t), 0.9) * flutter * env(d, 0.3, 0.8)
add(norm(vent), s5 + 1.6, -16)
add(norm(svf(noise(0.5), 160, 0.8, "lp") * expdec(0.5, 0.12)), s5 + 1.7, -12)   # head meets the bag
add(ping(1.0, [1046, 1318, 1568], 0.3), s5 + 4.5, -17)

# ---------------- S6: belt, click, CTA ----------------
s6 = S["S6"]
add(whoosh(0.4, 900, 3500, peak=0.5), s6 - 0.2, -16)
d = 1.85
t = t_(d)
rat = svf(noise(d), 2200, 1.5) * (0.55 + 0.45 * np.sign(np.sin(2 * np.pi * (22 + 18 * t / d) * t))) * env(d, 0.1, 0.25)
add(norm(rat), s6 + 0.35, -17)
TC = s6 + 3.05
add(click(4500, 0.03), TC, -7)
add(click(2900, 0.03), TC + 0.045, -8)
add(ping(0.9, [988, 1318], 0.25), TC + 0.1, -16)
cta = s6 + max(4.4, DUR["S6"] - 3.0)
add(norm(sweep(0.12, 300, 900) * expdec(0.12, 0.04)), cta + 0.05, -14)
add(ping(1.2, [1318, 1760, 2093], 0.4, [1, 0.7, 0.5]), cta + 0.12, -16)

fx = fx[:int(TOTAL * SR)]


# ---------------- quiet beat, ducked under the voice ----------------
def beat_bed():
    bpm = 100
    beat = 60 / bpm
    bed = np.zeros(len(fx))
    start = S["S1"] + 0.95
    kick = norm(sweep(0.3, 130, 48, curve=0.4) * expdec(0.3, 0.09))
    hat = norm(svf(noise(0.05), 9000, 0.7, "hp") * expdec(0.05, 0.012))
    tt = start
    k = 0
    while tt < TOTAL - 0.2:
        i = int(tt * SR)
        seg = kick[:len(bed) - i]
        bed[i:i + len(seg)] += seg * (1.0 if k % 4 == 0 else 0.75)
        j = int((tt + beat / 2) * SR)
        if j < len(bed):
            seg = hat[:len(bed) - j]
            bed[j:j + len(seg)] += seg * 0.25
        tt += beat
        k += 1
    # low pad (A minor-ish), filtered
    t = np.arange(len(bed)) / SR
    pad = sum(np.sin(2 * np.pi * f * t + p) for f, p in [(55, 0), (82.4, 1), (110, 2), (130.8, 0.5)])
    pad = svf(pad, 300, 0.7, "lp") * 0.35
    bed = bed + pad
    fade_in = np.clip((t - start) / 1.5, 0, 1)
    fade_out = np.clip((TOTAL - t) / 1.2, 0, 1)
    bed *= fade_in * fade_out
    # duck under the voice
    pl = json.load(open(os.path.join(ROOT, "voice/placements.json")))[0]
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", os.path.join(ROOT, pl["wav"]), "-ac", "1", "-ar", str(SR),
                          "-f", "f32le", "-"], capture_output=True, check=True).stdout
    v = np.frombuffer(raw, dtype=np.float32).astype(float)
    off = int(pl["at"] * SR)
    vv = np.zeros(len(bed))
    vv[off:off + len(v)] = np.abs(v[:len(bed) - off])
    win = int(0.08 * SR)
    envv = np.convolve(vv, np.ones(win) / win, mode="same")
    envv = np.convolve(envv, np.ones(int(0.25 * SR)) / int(0.25 * SR), mode="same")   # smooth release
    duck = 1 - 0.55 * np.clip(envv / (np.percentile(envv[envv > 0], 70) + 1e-9), 0, 1)
    return norm(bed * duck)


def write(path, x, peak_db):
    x = x / (np.max(np.abs(x)) or 1) * db(peak_db)
    pcm = (np.clip(x, -1, 1) * 32767).astype(np.int16)
    with wave.open(path, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
    print(path, f"{len(x) / SR:.2f}s")


write(os.path.join(ROOT, "sfx/sfx.wav"), fx, -3.0)
write(os.path.join(ROOT, "sfx/bed.wav"), beat_bed(), -22.0)
