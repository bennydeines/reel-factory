#!/usr/bin/env python3
"""levels.py WORK [--sfx-gain G] [--bed-gain G]: how loud are the sounds and the music compared with the voice?
Momentary loudness (EBU R128, 400 ms) of each stem exactly as it enters the mix. Rule of the owner (24.12.2026): sounds must not be loud,
too many stimuli tire the viewer. Limits relative to the voice: see LIM (loudest sound, 95 % of the time, music). `assemble.py mux` lowers the
stems until they fit (it never raises them); `reel.py verify` prints the result."""
import json, os, re, subprocess, sys

LIM = {"max": -12.0, "p95": -16.0, "bed": -10.0}      # Zapfpistole, the first reel over 1000 views: -13.8 / -16.2 / -21.3


def momentary(path, chain="anull"):
    r = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", path, "-af",
                        f"aresample=48000,{chain},ebur128=metadata=1,ametadata=print:key=lavfi.r128.M:file=-", "-f", "null", "-"],
                       capture_output=True, text=True)
    return [float(x) for x in re.findall(r"lavfi\.r128\.M=(-?[\d.]+)", r.stdout)]


def voice_level(root):
    v = []
    for p in json.load(open(os.path.join(root, "voice/placements.json"))):
        v += [x for x in momentary(os.path.join(root, p["wav"]), "pan=stereo|c0=c0|c1=c0") if x > -45]
    v.sort()
    return v[len(v) // 2]                      # median while speaking


def stats(root, sfx_gain=0.6, bed_gain=2.2, sfx="sfx/sfx.wav", bed="sfx/bed.wav", voice=None):
    V = voice if voice is not None else voice_level(root)
    out = {"voice": round(V, 1)}
    p = os.path.join(root, sfx)
    if os.path.exists(p):
        m = sorted(momentary(p, f"highpass=f=90,highpass=f=90,volume={sfx_gain}"))
        out["sfx_max"] = round(m[-1] - V, 1); out["sfx_p95"] = round(m[int(len(m) * .95)] - V, 1); out["sfx_median"] = round(m[len(m) // 2] - V, 1)
    p = os.path.join(root, bed)
    if bed and os.path.exists(p):
        m = sorted(momentary(p, f"highpass=f=90,highpass=f=90,volume={bed_gain}")); out["bed"] = round(m[int(len(m) * .9)] - V, 1)
    return out


def fit(root, sfx_gain=0.6, bed_gain=2.2, sfx="sfx/sfx.wav", bed="sfx/bed.wav"):
    """-> (sfx_gain, bed_gain, stats): the given gains, lowered until the limits hold (never raised)."""
    V = voice_level(root); a = stats(root, sfx_gain, bed_gain, sfx, bed, V)
    over = max(a.get("sfx_max", -99) - LIM["max"], a.get("sfx_p95", -99) - LIM["p95"], 0); over2 = max(a.get("bed", -99) - LIM["bed"], 0)
    g1, g2 = sfx_gain * 10 ** (-over / 20), bed_gain * 10 ** (-over2 / 20)
    return round(g1, 3), round(g2, 3), stats(root, g1, g2, sfx, bed, V)


if __name__ == "__main__":
    a = sys.argv[1:]; g = lambda k, d: float(a[a.index(k) + 1]) if k in a else d
    print(json.dumps(stats(a[0], g("--sfx-gain", .6), g("--bed-gain", 2.2))))
