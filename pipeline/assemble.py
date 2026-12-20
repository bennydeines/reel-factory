#!/usr/bin/env python3
"""Assemble the reel: per-scene TTS -> exact timeline.json -> render -> mux audio.

Usage:
  python3 assemble.py voice      # synthesize per-scene WAVs, write anim/timeline.json
  python3 assemble.py mux        # mix narration + sfx, mux onto out/video_noaudio.mp4
Env:
  TTS_CMD  command template with {text_file} and {out}, e.g.
           'bash voice/tools/tts.sh --file {text_file} --out {out}'
"""
import json, os, re, shlex, subprocess, sys

ROOT = os.path.dirname(os.path.abspath(__file__))
TOTAL = 30.0
LEAD_IN = 0.2      # silence before first word
GAP = 0.20          # pause between scenes
TAIL = 0.45         # min hold after last word
KEYWORDS = ["Bremskraftverstärker", "Hauptbremszylinder", "Bremsflüssigkeit",
            "Bremssattel", "Bremsscheibe", "Bremsbeläge", "ABS", "Reibung",
            "Wärme", "hundert Grad", "lenkbar", "Fuß", "Druck"]  # priority order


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
        merged[-2] = merged[-2] + " " + merged.pop()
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


def cmd_voice():
    script = json.load(open(os.path.join(ROOT, "script/script.json"), encoding="utf-8"))
    tmpl = os.environ.get("TTS_CMD")
    if not tmpl and not os.environ.get("SKIP_TTS"):
        sys.exit("set TTS_CMD")
    vdir = os.path.join(ROOT, "voice/scenes")
    os.makedirs(vdir, exist_ok=True)
    scenes = script["scenes"]
    durs = []
    for s in scenes:
        txt = os.path.join(vdir, f"{s['id']}.txt")
        wav = os.path.join(vdir, f"{s['id']}.wav")
        open(txt, "w", encoding="utf-8").write(s["vo"])
        if not os.environ.get("SKIP_TTS"):
          sh(tmpl.format(text_file=shlex.quote(txt), out=shlex.quote(wav)), cwd=ROOT)
        durs.append(duration(wav))
    speech = sum(durs)
    needed = LEAD_IN + speech + GAP * (len(scenes) - 1) + TAIL
    print(f"speech {speech:.2f}s, needed {needed:.2f}s of {TOTAL}s")
    if needed > TOTAL:
        print("WARNING: narration too long for 30 s; shorten text or raise rate")
    # distribute spare time: half to the last scene (CTA hold), rest evenly
    spare = max(0.0, TOTAL - needed)
    extra = [spare * 0.5 / (len(scenes) - 1)] * (len(scenes) - 1) + [spare * 0.5]

    t = 0.0
    tl_scenes, captions, placements = [], [], []
    for i, (s, d) in enumerate(zip(scenes, durs)):
        start = t
        vo_start = start + (LEAD_IN if i == 0 else GAP / 2)
        end = vo_start + d + (GAP / 2 if i < len(scenes) - 1 else TAIL) + extra[i]
        if i == len(scenes) - 1:
            end = TOTAL
        tl_scenes.append({"id": s["id"], "start": round(start, 3), "end": round(end, 3)})
        placements.append({"id": s["id"], "wav": f"voice/scenes/{s['id']}.wav",
                           "at": round(vo_start, 3), "dur": round(d, 3)})
        meta = json.load(open(os.path.join(vdir, f"{s['id']}.wav.json"), encoding="utf-8"))
        for sen in meta["sentences"]:
            chunks = chunk_caption(sen["text"])
            weights = [len(c) + 4 for c in chunks]
            ct = vo_start + sen["start"]
            span = sen["end"] - sen["start"]
            for c, w in zip(chunks, weights):
                cd = span * w / sum(weights)
                captions.append({"start": round(ct, 3), "end": round(ct + cd, 3),
                                 "text": highlight(c)})
                ct += cd
        t = end

    for a, b in zip(captions, captions[1:]):
        if 0 < b["start"] - a["end"] < 0.6:
            a["end"] = b["start"]
    captions[-1]["end"] = round(min(TOTAL, captions[-1]["end"] + 0.5), 3)

    # Labels are positional in the animation (see anim report), so map them explicitly.
    labels = {
        "S1": [],
        "S2": ["Bremskraftverstärker", "Bremspedal", "Fußkraft", "verstärkt"],
        "S3": ["Hauptbremszylinder", "Bremsflüssigkeit", "Bremsleitungen"],
        "S4": ["Bremssattel", "Bremsbeläge", "Bremsscheibe", "Kolben"],
        "S5": ["mehrere hundert °C"],
        "S6": ["ABS-Einheit", "Rad dreht weiter", "lenkbar", "Folge für mehr *Technik*"],
    }
    onscreen = {
        "S1": "WIE *BREMST* EIN AUTO?",
        "S2": "KLEINER TRITT, *GROSSE KRAFT*",
        "S3": "*DRUCK* ÜBERALL GLEICH",
        "S4": "BELÄGE *PACKEN ZU*",
        "S5": "BEWEGUNGSENERGIE → *WÄRME*",
        "S6": "*ABS*: BREMSEN UND LENKEN",
    }
    tl = {"fps": 30, "scenes": tl_scenes, "captions": captions,
          "onscreen": onscreen, "labels": labels}
    json.dump(tl, open(os.path.join(ROOT, "anim/timeline.json"), "w", encoding="utf-8"),
              ensure_ascii=False, indent=2)
    json.dump(placements, open(os.path.join(ROOT, "voice/placements.json"), "w"), indent=2)
    for sc in tl_scenes:
        print(sc)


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
        filters.append(f"[{i + 1}:a]aresample=48000,adelay={ms}|{ms}[v{i}]")
        labels.append(f"[v{i}]")
    n = len(placements)
    extra = [(os.environ.get("SFX", "sfx/sfx.wav"), float(os.environ.get("SFX_GAIN", "0.6"))),
             (os.environ.get("BED", ""), float(os.environ.get("BED_GAIN", "1.0")))]
    have_sfx = False
    for k, (path, gain) in enumerate(extra):
        if path and os.path.exists(os.path.join(ROOT, path)):
            inputs += ["-i", os.path.join(ROOT, path)]
            n += 1
            filters.append(f"[{n}:a]aresample=48000,volume={gain}[x{k}]")
            labels.append(f"[x{k}]")
            have_sfx = have_sfx or k == 0
    if not have_sfx:                      # fallback: soft whoosh at each scene cut
        for j, c in enumerate([s["start"] for s in tl["scenes"][1:]]):
            k = n + j + 1
            inputs += ["-f", "lavfi", "-t", "0.45", "-i", "anoisesrc=color=pink:amplitude=0.5:sample_rate=48000"]
            ms = max(0, int((c - 0.22) * 1000))
            filters.append(f"[{k}:a]highpass=f=400,lowpass=f=5000,afade=t=in:d=0.2,afade=t=out:st=0.2:d=0.25,"
                           f"volume=0.10,adelay={ms}|{ms}[w{j}]")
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
           ["-filter_complex", ";".join(filters + [mix + "," + ln + ",alimiter=limit=0.84:level=false[aout]"]),
            "-map", "0:v", "-map", "[aout]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-ar", "48000",
            "-t", str(TOTAL), "-movflags", "+faststart", out])
    subprocess.run(cmd, check=True)
    print(out, duration(out), "measured input", m["input_i"], "LUFS")


if __name__ == "__main__":
    {"voice": cmd_voice, "mux": cmd_mux}[sys.argv[1]]()
