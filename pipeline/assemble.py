#!/usr/bin/env python3
"""Caption helpers and the final audio mix.

  python3 pipeline/assemble.py mux        (run inside work/<slug>/ or set REEL_WORK)
Env for mux: SFX (default sfx/sfx.wav), SFX_GAIN (0.6), BED (e.g. sfx/bed.wav, empty = no beat),
BED_GAIN (1.0), REEL_OUT (default out/reel.mp4). Needs out/video_noaudio.mp4, voice/placements.json
and anim/timeline.json (written by pipeline/assemble_single.py).
The old per-scene voice mode was removed: it produced audible cuts (one take per reel instead).
"""
import json, os, re, subprocess, sys

ROOT = os.path.abspath(os.environ.get("REEL_WORK") or os.getcwd())
KEYWORDS = []      # highlight words; assemble_single.py uses the script's "keywords"


def sh(cmd, **kw):
    return subprocess.run(cmd, shell=isinstance(cmd, str), check=True,
                          capture_output=True, text=True, **kw)


def duration(path):
    out = sh(["ffprobe", "-v", "error", "-show_entries", "format=duration",
              "-of", "default=nw=1:nk=1", path]).stdout
    return float(out.strip())


def chunk_caption(text, max_words=8):
    """Split one sentence into balanced caption chunks (<= ~max_words each)."""
    pieces = re.split(r"(?<=[,;:])\s+", text.strip())
    merged = []
    for p in pieces:                       # glue tiny comma fragments ("There,") to the next part
        if merged and len(merged[-1].split()) < 3:
            merged[-1] = merged[-1] + " " + p
        else:
            merged.append(p)
    if len(merged) > 1 and len(merged[-1].split()) < 3:
        last = merged.pop()                # pop first: the old one-liner overwrote the wrong element
        merged[-1] = merged[-1] + " " + last
    stop = {"mehr", "sehr", "ist", "sind", "wird", "und", "oder", "die", "der", "das", "auf", "den", "dem", "ein", "eine",
            "the", "a", "an", "to", "of", "on", "onto", "and", "so", "in", "from"}
    chunks = []
    for p in merged:
        words = p.split()
        n_parts = max(1, -(-len(words) // max_words))
        size = -(-len(words) // n_parts)
        parts = [words[i:i + size] for i in range(0, len(words), size)]
        for a, b in zip(parts, parts[1:]):  # never end a line on a function word
            while len(a) > 2 and a[-1].lower() in stop:
                b.insert(0, a.pop())
        chunks += [" ".join(x) for x in parts if x]
    return chunks


def highlight(chunk):
    for kw in KEYWORDS:
        pat = re.compile(r"(?<![\w*])(" + re.escape(kw) + r")(\w*)", re.IGNORECASE)
        if pat.search(chunk):
            return pat.sub(r"*\1\2*", chunk, count=1)
    return chunk


LIMIT = ",aresample=192000,alimiter=limit=0.78:level=false:attack=3:release=60,aresample=48000"   # oversampled: true peaks stay below 0 after AAC
STEREO = "pan=stereo|c0=c0|c1=c0"      # mono on both ears at full level (ffmpeg's own mono->stereo takes 3 dB off)


def channels(path):
    return int(subprocess.run(["ffprobe", "-v", "error", "-select_streams", "a:0", "-show_entries", "stream=channels", "-of", "csv=p=0", path],
                              capture_output=True, text=True, check=True).stdout.strip().strip(","))


def cmd_mux():
    """voice + optional sound-design tracks (env SFX, BED: wav paths; SFX_GAIN, BED_GAIN: linear),
    two-pass loudnorm to -14 LUFS (linear gain, no pumping). Output: env REEL_OUT."""
    placements = json.load(open(os.path.join(ROOT, "voice/placements.json")))
    tl = json.load(open(os.path.join(ROOT, "anim/timeline.json"), encoding="utf-8"))
    TOTAL = tl.get("total", tl["scenes"][-1]["end"])
    video = os.path.join(ROOT, "out/video_noaudio.mp4")
    out = os.path.join(ROOT, os.environ.get("REEL_OUT", "out/reel.mp4"))
    inputs, filters, labels = [], [], []
    for i, p in enumerate(placements):
        inputs += ["-i", os.path.join(ROOT, p["wav"])]
        ms = int(p["at"] * 1000)
        filters.append(f"[{i + 1}:a]aresample=48000,{STEREO},adelay={ms}|{ms}[v{i}]")
        labels.append(f"[v{i}]")
    n = len(placements)
    extra = [(os.environ.get("SFX", "sfx/sfx.wav"), float(os.environ.get("SFX_GAIN", "0.6"))),
             (os.environ.get("BED", ""), float(os.environ.get("BED_GAIN", "1.0")))]
    if not os.environ.get("RAW_LEVELS"):             # sounds and music stay clearly below the voice (pipeline/levels.py)
        import levels
        g1, g2, st = levels.fit(ROOT, extra[0][1], extra[1][1], extra[0][0], extra[1][0])
        extra = [(extra[0][0], g1), (extra[1][0], g2)]
        print("levels relative to the voice:", st, "gains", g1, g2)
    have_sfx = False
    for k, (path, gain) in enumerate(extra):
        if path and os.path.exists(os.path.join(ROOT, path)):
            inputs += ["-i", os.path.join(ROOT, path)]
            n += 1
            lay = "aformat=channel_layouts=stereo" if channels(os.path.join(ROOT, path)) == 2 else STEREO
            filters.append(f"[{n}:a]aresample=48000,{lay},highpass=f=90,highpass=f=90,volume={gain}[x{k}]")   # no low rumble/hum
            labels.append(f"[x{k}]")
            have_sfx = have_sfx or k == 0
    if not have_sfx:                      # fallback: soft whoosh at each scene cut
        for j, c in enumerate([s["start"] for s in tl["scenes"][1:]]):
            k = n + j + 1
            inputs += ["-f", "lavfi", "-t", "0.45", "-i", "anoisesrc=color=pink:amplitude=0.5:sample_rate=48000"]
            ms = max(0, int((c - 0.22) * 1000))
            filters.append(f"[{k}:a]highpass=f=400,lowpass=f=5000,afade=t=in:d=0.2,afade=t=out:st=0.2:d=0.25,"
                           f"volume=0.10,{STEREO},adelay={ms}|{ms}[w{j}]")
            labels.append(f"[w{j}]")
    mix = "".join(labels) + f"amix=inputs={len(labels)}:normalize=0,apad,atrim=0:{TOTAL}"
    target = "I=-14:TP=-1.5:LRA=11"
    probe = subprocess.run(["ffmpeg", "-hide_banner", "-i", video] + inputs +
                           ["-filter_complex", ";".join(filters + [mix + f",loudnorm={target}:print_format=json[aout]"]),
                            "-map", "[aout]", "-f", "null", "-"], capture_output=True, text=True)
    m = json.loads(probe.stderr[probe.stderr.rindex("{"):probe.stderr.rindex("}") + 1])
    ln = (f"loudnorm={target}:measured_I={m['input_i']}:measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}:"
          f"measured_thresh={m['input_thresh']}:offset={m['target_offset']}:linear=true")
    cmd = (["ffmpeg", "-v", "error", "-y", "-i", video] + inputs +
           ["-filter_complex", ";".join(filters + [mix + "," + ln + LIMIT + "[aout]"]),
            "-map", "0:v", "-map", "[aout]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-aac_pns", "0", "-ar", "48000",   # PNS turned hard consonants into clicks (+2 dBFS)
            "-t", str(TOTAL), "-movflags", "+faststart", out])
    subprocess.run(cmd, check=True)
    print(out, duration(out), "measured input", m["input_i"], "LUFS")


if __name__ == "__main__":
    if sys.argv[1:] != ["mux"]:
        sys.exit("usage: python3 pipeline/assemble.py mux")
    cmd_mux()
