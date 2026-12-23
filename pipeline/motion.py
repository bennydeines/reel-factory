#!/usr/bin/env python3
"""motion.py VIDEO [--sheet out.jpg] : is there enough going on? Counts cuts and lists stretches in which the picture hardly changes.

Every 1/6 s the picture is compared with the one before (108 px wide, grey, caption area ignored). A stretch is "quiet" when the change stays
below --quiet for longer than --min seconds. Goal since 2026-12-23: a new shot every 1-1.5 s, no quiet stretch. --sheet writes 6 pictures per second."""
import argparse, subprocess
import numpy as np
ap = argparse.ArgumentParser(); ap.add_argument("video"); ap.add_argument("--sheet"); ap.add_argument("--quiet", type=float, default=2.0); ap.add_argument("--min", type=float, default=.65); a = ap.parse_args()
W, H, R = 108, 192, 6
raw = subprocess.run(["ffmpeg", "-v", "error", "-threads", "1", "-i", a.video, "-vf", f"fps={R},scale={W}:{H}:flags=area,format=gray", "-f", "rawvideo", "-"], capture_output=True, check=True).stdout
x = np.frombuffer(raw, np.uint8).reshape(-1, H, W).astype(np.float32); y = np.delete(x, slice(int(H * .66), int(H * .74)), axis=1)
d = np.abs(y[1:] - y[:-1]).mean((1, 2)); corr = np.array([np.corrcoef(p.ravel(), q.ravel())[0, 1] for p, q in zip(y[:-1], y[1:])])
cuts = [i for i in range(len(d)) if corr[i] < .62 and d[i] > 14 and (i == 0 or corr[i - 1] >= .62)]
print(f"{len(x) / R:.1f} s, {len(cuts) + 1} shots, one every {len(x) / R / (len(cuts) + 1):.2f} s, mean change {d.mean():.1f} (median {np.median(d):.1f})")
i, q = 0, d < a.quiet
while i < len(q):
    if q[i]:
        j = i
        while j < len(q) and q[j]: j += 1
        if (j - i) / R >= a.min: print(f"  quiet {i / R:5.1f}-{j / R:5.1f} s")
        i = j
    else: i += 1
if a.sheet:
    n = 13; rows = -(-len(x) // n)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-threads", "1", "-i", a.video, "-vf", f"fps={R},scale=150:-2,tile={n}x{rows}", "-frames:v", "1", "-q:v", "4", a.sheet], check=True); print("sheet", a.sheet)
