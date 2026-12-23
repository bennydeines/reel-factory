#!/usr/bin/env python3
"""tighten.py IN.wav OUT.wav [--max 0.42] [--keep "1.2-2.0,..."] : shortens long pauses of a narration, speech itself is never sped up.
Each pause longer than --max loses its quiet middle; both sides are joined with a 30 ms crossfade inside the silence, so no cut is audible."""
import argparse, subprocess, wave
import numpy as np
ap = argparse.ArgumentParser(); ap.add_argument("src"); ap.add_argument("dst"); ap.add_argument("--max", type=float, default=.42); ap.add_argument("--db", type=float, default=-40); ap.add_argument("--lead", type=float, default=.06); a = ap.parse_args()
SR = 48000; x = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", a.src, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout, np.float32).copy()
h = SR // 100; e = np.sqrt((x[:len(x) // h * h].reshape(-1, h) ** 2).mean(1)); th = max(np.percentile(e, 99) * 10 ** (a.db / 20), np.percentile(e, 3) * 1.6); q = e < th
runs, i = [], 0
while i < len(q):
    if q[i]:
        j = i
        while j < len(q) and q[j]: j += 1
        runs.append((i * h, j * h)); i = j
    else: i += 1
out, pos, cut, f = np.zeros(0, np.float32), 0, 0., int(.03 * SR)
for s, t in runs:
    lim = a.max if s > 0 and t < len(q) * h else a.lead
    if (t - s) / SR <= lim + .03: continue
    keep = int(lim * SR); l = 0 if s == 0 else int(keep * .55); r = keep - l            # keep the tail of the last word and the breath before the next one
    A, B = (x[pos:s + l + f] if s else np.zeros(0, np.float32)), t - r; seg = A
    if len(out): w = np.linspace(0, 1, f); m = min(f, len(seg), len(out)); out[-m:] = out[-m:] * (1 - w[:m]) + seg[:m] * w[:m]; seg = seg[m:]
    out = np.concatenate([out, seg]); pos = max(0, B - (f if len(out) else 0)); cut += (t - s) / SR - lim
seg = x[pos:]
if len(out): w = np.linspace(0, 1, f); m = min(f, len(seg), len(out)); out[-m:] = out[-m:] * (1 - w[:m]) + seg[:m] * w[:m]; seg = seg[m:]
out = np.concatenate([out, seg]); pcm = (np.clip(out, -1, 1) * 32767).astype(np.int16)
with wave.open(a.dst, "wb") as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
print(f"{len(x) / SR:.2f} s -> {len(out) / SR:.2f} s, {sum((t - s) / SR > a.max + .03 for s, t in runs)} pauses shortened")
