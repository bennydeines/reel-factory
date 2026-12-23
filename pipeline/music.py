#!/usr/bin/env python3
"""Real music for reels: CC0 tracks from assets/music (played by people), cut on the bar like a DJ would.

In work/<slug>/sfx/make_sfx.py:
    m.music("make-funk", [                                   # sections: at/until = seconds in the reel
        dict(at=0.0,   bar=8, until=14.30, end="stop"),      # start at bar 8 of the track, "stop" = tape stop, then silence
        dict(at=15.10, bar=16, until=18.86),                 # comes back exactly on a downbeat
        dict(at=18.86, until=23.28, lp=600, open=1.2),       # no bar = music runs on; lp = muffled (night), open = filter opens again
        dict(at=23.28, bar=8)], db_under=-15, db_gap=-10)    # level against the voice, while it speaks / in the gaps
Writes sfx/bed.wav (stereo). A section with `bar` starts on that downbeat, so a cut in the picture and a beat meet.

  python3 pipeline/music.py list            # tracks with tempo, length, mood, source
"""
import json, os, subprocess, sys, wave
import numpy as np

SR = 48000
LIB = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "assets", "music")


def tracks():
    return json.load(open(os.path.join(LIB, "tracks.json"), encoding="utf-8"))


def load(name, tempo=1.0):
    """stereo float array (n, 2); tempo changes the speed without changing the pitch"""
    t = tracks()[name]
    cmd = ["ffmpeg", "-v", "error", "-i", os.path.join(LIB, t["file"]), "-ac", "2", "-ar", str(SR)]
    if abs(tempo - 1) > 1e-4:
        cmd += ["-af", f"atempo={tempo:.5f}"]
    raw = subprocess.run(cmd + ["-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).astype(float), t


def _filt(x, kind, f):
    """zero-phase filter on the spectrum: smooth 12 dB/oct edge, no ringing worth hearing"""
    n = len(x)
    if n < 16:
        return x
    X = np.fft.rfft(x, axis=0); fr = np.fft.rfftfreq(n, 1 / SR)[:, None] + 1e-9
    r = (fr / f) ** 4 if kind == "lp" else (f / fr) ** 4
    return np.fft.irfft(X / (1 + r), n, axis=0)


def band(x, a, b):
    return _filt(_filt(x, "hp", a), "lp", b)


def tape_stop(x, d=0.42):
    """the record is held: speed falls to zero within d seconds"""
    n = int(d * SR); u = np.arange(n) / n; pos = np.cumsum((1 - u) ** 1.4)
    pos = pos[pos < len(x) - 1]; i = pos.astype(int); w = (pos - i)[:, None]
    return (x[i] * (1 - w) + x[i + 1] * w) * np.interp(np.arange(len(pos)), [0, len(pos) * .75, len(pos)], [1, .8, 0])[:, None]


def arrange(name, sections, total, tempo=1.0, hp=75):
    x, t = load(name, tempo); bar = 4 * 60 / (t["bpm"] * tempo); down = t["downbeat"] / tempo
    n = int(total * SR); out = np.zeros((n + SR, 2)); src = 0.0; prev_end = None
    for k, s in enumerate(sections):
        at = s["at"]; until = s.get("until", total); d = until - at
        if "bar" in s:
            src = down + s["bar"] * bar + s.get("beat", 0) * bar / 4
        a = int(round(src * SR)); fade = int(.004 * SR); seg = x[a:a + int(d * SR) + SR].copy()
        if len(seg) < d * SR:                                  # track too short: loop on whole bars
            seg = np.concatenate([seg, x[int((down + s.get("loop", 0) * bar) * SR):]])
        L = int(d * SR); body = seg[:L]
        if s.get("lp"):
            m = _filt(seg[:L], "lp", s["lp"]) * 1.25; mixw = np.zeros(L)
            if s.get("open"):
                o = int(s["open"] * SR); mixw[-o:] = np.linspace(0, 1, o) ** 2.2
            body = m * (1 - mixw[:, None]) + body * mixw[:, None]
        body = body * 10 ** (s.get("db", 0) / 20)
        i = int(at * SR)
        if "bar" in s and i > 0:
            body[:fade] *= np.linspace(0, 1, fade)[:, None]
        if s.get("end") == "stop":
            body = np.concatenate([body, tape_stop(seg[L:L + SR // 2])])
        elif k + 1 < len(sections) and "bar" in sections[k + 1] or until < total - .01:
            body[-fade * 3:] *= np.linspace(1, 0, fade * 3)[:, None]
        j = min(len(out), i + len(body)); out[i:j] += body[:j - i]; src += d
    return _filt(out[:n], "hp", hp)


def lufs(x):
    """integrated loudness (ffmpeg ebur128) of a stereo array"""
    p = subprocess.run(["ffmpeg", "-hide_banner", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-", "-af", "ebur128", "-f", "null", "-"],
                       input=x.astype(np.float32).tobytes(), capture_output=True)
    s = p.stderr.decode(); return float(s[s.rindex("I:") + 2:].split("LUFS")[0])


def voice_track(work, total):
    pl = json.load(open(os.path.join(work, "voice/placements.json")))[0]
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", os.path.join(work, pl["wav"]), "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"],
                         capture_output=True, check=True).stdout
    v = np.frombuffer(raw, np.float32).astype(float); out = np.zeros(int(total * SR)); o = int(pl["at"] * SR); v = v[:len(out) - o]; out[o:o + len(v)] = v
    return out


def bed(work, name, sections, total, tempo=1.0, db_under=-15.0, db_gap=-10.0, hp=75):
    """arrange + duck: whole music down while the voice speaks, and its 1-5 kHz (consonants) a bit more"""
    x = arrange(name, sections, total, tempo, hp); v = voice_track(work, total)
    k = int(.05 * SR); e = np.convolve(np.abs(v), np.ones(k) / k, "same"); on = (e > .06 * np.percentile(e, 98)).astype(float)
    a, r = int(.09 * SR), int(.28 * SR)                       # quick down, slower up, looks 90 ms ahead
    on = np.maximum.reduce([np.roll(on, -a), on, np.roll(on, int(.06 * SR))]); c = np.concatenate([[0], np.cumsum(np.pad(on, r // 2, mode="edge"))]); w = (c[r:] - c[:-r])[:len(x)] / r
    mid = band(x, 900, 5200); ref = lufs(np.stack([v, v], 1)); act = x[np.abs(x).max(1) > 1e-4]; g = ref - lufs(act)
    under = 10 ** ((g + db_under) / 20); gap = 10 ** ((g + db_gap) / 20); w = w[:, None]
    y = x * (gap * (1 - w) + under * w) - mid * under * w * .38
    print(f"music {name}: voice {ref:.1f} LUFS, bed {lufs(y):.1f} LUFS"); return y


def write(path, x):
    pk = np.abs(x).max()
    if pk > .98:
        print(f"music: peak {pk:.2f} limited"); x = np.tanh(x / pk * 1.1) / np.tanh(1.1) * .98
    with wave.open(path, "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype("<i2").tobytes())
    print(path, f"{len(x) / SR:.2f}s stereo")


if __name__ == "__main__":
    for k, t in tracks().items():
        print(f"{k:18} {t['bpm']:6.1f} bpm  {t['length']:5.0f} s  {t['mood']}  | {t['title']} – {t['author']} ({t['source']})")
