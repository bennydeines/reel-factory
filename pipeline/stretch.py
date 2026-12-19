#!/usr/bin/env python3
"""Slow a narration take down (or speed it up) without changing the pitch.

  python3 pipeline/stretch.py work/gem/X work/gem/XS 0.90

Reads X.wav + X.align.json and writes XS.wav + XS.align.json. Tempo below 1 means slower.
Every time in the alignment is scaled by 1/tempo. Uses ffmpeg rubberband, which keeps the
voice natural down to about 0.88.
"""
import json, subprocess, sys

src, dst, tempo = sys.argv[1], sys.argv[2], float(sys.argv[3])
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", src + ".wav",
                "-af", f"rubberband=tempo={tempo}:pitchq=quality", "-ar", "48000", dst + ".wav"], check=True)
al = json.load(open(src + ".align.json", encoding="utf-8"))
f = 1.0 / tempo
a = al["alignment"]
for k in ("character_start_times_seconds", "character_end_times_seconds"):
    a[k] = [round(t * f, 4) for t in a[k]]
if "sentence_spans" in al:
    al["sentence_spans"] = [[round(s * f, 4), round(e * f, 4)] for s, e in al["sentence_spans"]]
al["tempo"] = tempo
json.dump(al, open(dst + ".align.json", "w", encoding="utf-8"), ensure_ascii=False)
print(dst + ".wav", "tempo", tempo)
