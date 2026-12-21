"""Sound design: synthesized building blocks (numpy) plus CC0 recordings from assets/sfx (`sample("impact-soft-1")`).

Use in work/<slug>/sfx/make_sfx.py (created by `pipeline/reel.py new`):

    from sfx_lib import *
    m = Mix(WORK)                       # reads anim/timeline.json and voice/placements.json
    m.cut_whooshes()                    # soft whoosh at every scene cut
    m.add(click(4500), m.S["S6"] + 3.05, -7)
    m.save(bed=True, bpm=100)           # -> sfx/sfx.wav (effects) + sfx/bed.wav (ducked beat)

Times always come from the timeline, so effects stay in sync when the voice changes.
Building blocks: noise, svf (state-variable filter), env, expdec, sweep, whoosh, ping,
click, boom (impact), riser, tick, beep. Gains in dB, 0 dB = full scale before normalising.
"""
import json, os, subprocess, wave
import numpy as np

SR = 48000
rng = np.random.default_rng(7)

__all__ = ["SR", "Mix", "db", "noise", "t_", "svf", "norm", "env", "expdec", "sweep", "whoosh",
           "ping", "click", "boom", "riser", "tick", "beep", "sample", "np"]


def db(x):
    return 10 ** (x / 20)


def noise(d):
    return rng.standard_normal(int(d * SR))


def t_(d):
    return np.arange(int(d * SR)) / SR


def _svf_loop(x, f, damp, mode):
    lo = bp = 0.0
    out = np.empty_like(x)
    for i in range(len(x)):
        hi = x[i] - lo - damp * bp
        bp += f[i] * hi
        lo += f[i] * bp
        out[i] = bp if mode == 0 else (lo if mode == 1 else hi)
    return out


try:                                        # ~100x faster; plain Python still works without numba
    from numba import njit
    _svf_loop = njit(cache=True)(_svf_loop)
except ImportError:
    pass


def svf(x, fc, q=0.7, mode="bp"):
    """state-variable filter; fc may be an array (per sample). mode bp | lp | hp"""
    fc = np.broadcast_to(np.asarray(fc, dtype=float), x.shape)
    f = 2 * np.sin(np.pi * np.clip(fc, 20, SR / 6) / SR)
    return _svf_loop(np.asarray(x, dtype=np.float64), np.ascontiguousarray(f), 1 / q, {"bp": 0, "lp": 1, "hp": 2}[mode])


def boxcar(x, n):
    """moving average, same result as np.convolve(x, ones(n)/n, "same") but O(len)"""
    c = np.cumsum(np.concatenate([[0.0], np.pad(x, (n - 1 - (n - 1) // 2, (n - 1) // 2 + 0))]))
    return (c[n:] - c[:-n]) / n


def norm(x):
    m = np.max(np.abs(x)) or 1
    return x / m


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


def boom(d=0.9, f0=90, f1=35):
    """impact: pitched-down sine thump + filtered noise crack"""
    body = sweep(d, f0, f1, curve=0.4) * expdec(d, d / 4)
    crack = svf(noise(0.25), 1800, 0.8) * expdec(0.25, 0.03)
    out = body.copy()
    out[:len(crack)] += 0.6 * crack
    return norm(out)


def riser(d=1.2, f0=300, f1=2400):
    """tension build-up into a cut"""
    t = t_(d)
    x = svf(noise(d), f0 * (f1 / f0) ** (t / d), 2.0) + 0.3 * sweep(d, f0 / 2, f1 / 2)
    return norm(x * (t / d) ** 2)


def tick(freq=2000):
    return norm(ping(0.05, [freq], 0.008))


def sample(name, speed=1.0, reverse=False):
    """CC0 recording from assets/sfx (mono 48 kHz), normalised; speed < 1 = deeper and longer"""
    with wave.open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "assets", "sfx", name + ".wav")) as w:
        assert w.getframerate() == SR and w.getnchannels() == 1 and w.getsampwidth() == 2, name
        x = np.frombuffer(w.readframes(w.getnframes()), "<i2").astype(float)
    if speed != 1.0:
        x = np.interp(np.arange(0, len(x) - 1, speed), np.arange(len(x)), x)
    return norm(x[::-1] if reverse else x)


def beep(freq=880, d=0.18):
    return norm(np.sin(2 * np.pi * freq * t_(d)) * env(d, 0.004, 0.06))


class Mix:
    def __init__(self, work):
        self.work = os.path.abspath(work)
        tl = json.load(open(os.path.join(self.work, "anim/timeline.json"), encoding="utf-8"))
        self.tl = tl
        self.total = tl.get("total", tl["scenes"][-1]["end"])
        self.S = {s["id"]: s["start"] for s in tl["scenes"]}
        self.E = {s["id"]: s["end"] for s in tl["scenes"]}
        self.DUR = {s["id"]: s["end"] - s["start"] for s in tl["scenes"]}
        self.n = int(self.total * SR) + SR
        self.fx = np.zeros(self.n)

    def add(self, sig, at, gain_db=0.0):
        i = int(at * SR)
        if i < 0:
            sig, i = sig[-i:], 0
        j = min(self.n, i + len(sig))
        if j > i:
            self.fx[i:j] += sig[:j - i] * db(gain_db)

    def cut_whooshes(self, gain_db=-18):
        for s in self.tl["scenes"][1:]:
            self.add(whoosh(0.45, 700, 3200, peak=0.6), s["start"] - 0.27, gain_db)

    def _voice_envelope(self, length):
        pl = json.load(open(os.path.join(self.work, "voice/placements.json")))[0]
        raw = subprocess.run(["ffmpeg", "-v", "error", "-i", os.path.join(self.work, pl["wav"]), "-ac", "1",
                              "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
        v = np.frombuffer(raw, dtype=np.float32).astype(float)
        off = int(pl["at"] * SR)
        vv = np.zeros(length)
        seg = np.abs(v[:max(0, length - off)])
        vv[off:off + len(seg)] = seg
        return boxcar(boxcar(vv, int(0.08 * SR)), int(0.25 * SR))

    def beat_bed(self, bpm=100, start=None):
        """quiet kick/hat/pluck bed, ducked under the voice.
        No sustained tones: a held low chord (the old 55-130 Hz pad) sounds like a hum on phones.
        Everything is high-passed at 90 Hz, notes decay within ~0.3 s."""
        length = int(self.total * SR)
        beat = 60 / bpm
        bed = np.zeros(length)
        start = self.tl["scenes"][0]["start"] + 0.95 if start is None else start
        kick = norm(sweep(0.16, 170, 85, curve=0.5) * expdec(0.16, 0.045))
        hat = norm(svf(noise(0.05), 9000, 0.7, "hp") * expdec(0.05, 0.012))
        notes = [440.0, 523.3, 659.3, 523.3, 392.0, 523.3, 587.3, 493.9]   # A4 C5 E5 C5 G4 C5 D5 B4

        def pluck(f, d=0.32):
            tt = t_(d)
            return norm((np.sin(2 * np.pi * f * tt) + 0.3 * np.sin(4 * np.pi * f * tt)) * expdec(d, 0.09, 0.003))
        tt, k = start, 0
        while tt < self.total - 0.2:
            i = int(tt * SR)
            seg = kick[:length - i]
            bed[i:i + len(seg)] += seg * (0.8 if k % 4 == 0 else 0.55)
            j = int((tt + beat / 2) * SR)
            if j < length:
                seg = hat[:length - j]
                bed[j:j + len(seg)] += seg * 0.3
                if k % 2 == 0:
                    seg = pluck(notes[(k // 2) % len(notes)])[:length - j]
                    bed[j:j + len(seg)] += seg * 0.22
            tt += beat
            k += 1
        bed = svf(bed, 90, 0.7, "hp")
        t = np.arange(length) / SR
        bed *= np.clip((t - start) / 1.5, 0, 1) * np.clip((self.total - t) / 1.2, 0, 1)
        e = self._voice_envelope(length)
        duck = 1 - 0.55 * np.clip(e / (np.percentile(e[e > 0], 70) + 1e-9), 0, 1)
        return norm(bed * duck)

    @staticmethod
    def write(path, x, peak_db):
        x = x / (np.max(np.abs(x)) or 1) * db(peak_db)
        pcm = (np.clip(x, -1, 1) * 32767).astype(np.int16)
        with wave.open(path, "wb") as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
        print(path, f"{len(x) / SR:.2f}s")

    def save(self, bed=True, bpm=100):
        os.makedirs(os.path.join(self.work, "sfx"), exist_ok=True)
        self.write(os.path.join(self.work, "sfx/sfx.wav"), self.fx[:int(self.total * SR)], -3.0)
        if bed:
            self.write(os.path.join(self.work, "sfx/bed.wav"), self.beat_bed(bpm), -22.0)
