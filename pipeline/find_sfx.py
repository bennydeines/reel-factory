#!/usr/bin/env python3
"""Find real CC0 recordings (Freesound clips in FSD50K, licence checked per clip).
  python3 pipeline/find_sfx.py boil kettle          # list clips whose title/tags contain ALL words
  python3 pipeline/find_sfx.py --get 203538 --out /tmp/x   # download one clip as wav
Afterwards: cut, high-pass (no hum!), save as mono 48 kHz in assets/sfx and add a row to assets/sfx/LICENSES.md."""
import argparse, json, os, signal, subprocess; signal.signal(signal.SIGPIPE, signal.SIG_DFL)
B = "https://huggingface.co/datasets/Fhrozen/FSD50k/resolve/main/"; C = os.path.expanduser("~/.cache/fsd50k"); os.makedirs(C, exist_ok=True)
a = argparse.ArgumentParser(); a.add_argument("words", nargs="*"); a.add_argument("--get"); a.add_argument("--out", default="."); a = a.parse_args()
def load(part):
    p = f"{C}/{part}.json"
    if not os.path.exists(p): subprocess.run(["curl", "-sfL", "-m", "90", "-o", p, f"{B}metadata/{part}_clips_info_FSD50K.json"], check=True)
    return json.load(open(p))
I = {k: (v, s) for s in ("dev", "eval") for k, v in load(s).items()}
cc0 = lambda v: "publicdomain/zero" in v.get("license", "")
if a.get:
    v, s = I[a.get]
    if not cc0(v): raise SystemExit(f"{a.get} is not CC0: {v['license']}")
    os.makedirs(a.out, exist_ok=True); subprocess.run(["curl", "-sfL", "-m", "90", "-o", f"{a.out}/{a.get}.wav", f"{B}clips/{s}/{a.get}.wav"], check=True); print(f'https://freesound.org/s/{a.get}/ ("{v["title"]}" by {v["uploader"]} on Freesound)')
else:
    for k, (v, s) in I.items():
        t = (v["title"] + " " + " ".join(v["tags"])).lower()
        if cc0(v) and all(w.lower() in t for w in a.words): print(k, "|", v["title"][:70], "|", ",".join(v["tags"][:8]))
