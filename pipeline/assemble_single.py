#!/usr/bin/env python3
"""Build anim/timeline.json + voice/placements.json from ONE continuous take
(gem_tts.py or el_tts.py: take.wav + take.align.json with character times).

  cd work/<slug> && python3 ../../pipeline/assemble_single.py el/take [script/script.json]
  (or set REEL_WORK=work/<slug>; paths are relative to the work folder)
Scene cuts fall into the pause between two scenes' speech; reel length = end of speech +
hold_after_speech (script, default 2.2 s). onscreen/labels/ui from the script go into the timeline.
"""
import json, os, re, sys

ROOT = os.path.abspath(os.environ.get("REEL_WORK") or os.getcwd())
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from assemble import chunk_caption, highlight  # noqa: E402

LEAD_IN = 0.05   # voice almost at once: the first second decides whether people swipe away
take = sys.argv[1]
script_path = sys.argv[2] if len(sys.argv) > 2 else "script/script.json"
al = json.load(open(os.path.join(ROOT, take + ".align.json"), encoding="utf-8"))
text = al["text"]
a = al["alignment"]
chars, st, en = a["characters"], a["character_start_times_seconds"], a["character_end_times_seconds"]
if "".join(chars) != text:
    sys.exit("alignment characters do not match the text; cannot map scenes")

SCRIPT = json.load(open(os.path.join(ROOT, script_path), encoding="utf-8"))
scenes = SCRIPT["scenes"]
if "keywords" in SCRIPT:                      # language-specific highlight words
    def highlight(chunk, _kws=SCRIPT["keywords"]):
        for kw in _kws:
            m = re.search(r"(?<![\w*])(" + re.escape(kw) + r"\w*)", chunk, re.IGNORECASE)   # whole word
            if m:
                return chunk[:m.start()] + "*" + m.group(1) + "*" + chunk[m.end():]
        return chunk


def span(i0, i1):
    """time span of text[i0:i1], ignoring surrounding spaces"""
    while i0 < i1 and text[i0].isspace():
        i0 += 1
    while i1 > i0 and text[i1 - 1].isspace():
        i1 -= 1
    return st[i0], en[i1 - 1]


pos, spans, caps = 0, [], []
for s in scenes:
    i0 = text.index(s["vo"], pos)
    i1 = i0 + len(s["vo"])
    spans.append(span(i0, i1))
    # captions: sentence -> balanced chunks -> char ranges -> times
    cpos = i0
    for sen in re.split(r"(?<=[.!?])\s+", s["vo"]):
        for c in chunk_caption(sen):
            c0 = text.index(c, cpos)
            c1 = c0 + len(c)
            t0, t1 = span(c0, c1)
            caps.append({"start": round(LEAD_IN + t0, 3), "end": round(LEAD_IN + t1, 3),
                         "text": highlight(c)})
            cpos = c1
    pos = i1

speech_end = LEAD_IN + spans[-1][1]
HOLD = float(SCRIPT.get("hold_after_speech", 2.2))     # CTA stays on screen after the last word
TOTAL = max(float(SCRIPT.get("min_total", 0)), round(speech_end + HOLD, 2))
print(f"speech ends at {speech_end:.2f}s -> reel length {TOTAL}s")

# scene cuts in the middle of the pause between two scenes' speech
tl_scenes, start = [], 0.0
for i, s in enumerate(scenes):
    if i < len(scenes) - 1:
        end = LEAD_IN + (spans[i][1] + spans[i + 1][0]) / 2
    else:
        end = TOTAL
    tl_scenes.append({"id": s["id"], "start": round(start, 3), "end": round(end, 3)})
    start = end

for x, y in zip(caps, caps[1:]):           # no blinking between captions
    if 0 < y["start"] - x["end"] < 0.7:
        x["end"] = y["start"]
caps[-1]["end"] = round(min(TOTAL, caps[-1]["end"] + 0.6), 3)

tlp = os.path.join(ROOT, "anim/timeline.json")
tl = json.load(open(tlp, encoding="utf-8")) if os.path.exists(tlp) else {}
tl.update({"fps": 30, "total": TOTAL, "scenes": tl_scenes, "captions": caps})
tl["words"] = [[w, round(LEAD_IN + x, 3), round(LEAD_IN + y, 3)] for w, x, y in al.get("word_times", [])]   # pipeline/words.py
for key in ("onscreen", "labels", "ui"):
    if key in SCRIPT:
        tl[key] = SCRIPT[key]
json.dump(tl, open(os.path.join(ROOT, "anim/timeline.json"), "w", encoding="utf-8"),
          ensure_ascii=False, indent=2)
os.makedirs(os.path.join(ROOT, "voice"), exist_ok=True)
json.dump([{"id": "take", "wav": take + ".wav", "at": LEAD_IN}],
          open(os.path.join(ROOT, "voice/placements.json"), "w"), indent=2)
for sc in tl_scenes:
    print(sc)
for c in caps:
    print(f"{c['start']:6.2f}-{c['end']:6.2f}  {c['text']}")
