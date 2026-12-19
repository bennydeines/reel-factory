#!/usr/bin/env python3
"""ElevenLabs helper: voice-library search and one-take TTS with character timestamps.

The API key is injected by the network proxy (header xi-api-key); no key in this file.

  python3 el_tts.py voices [--lang de] [--use-case informative_educational] [--n 15]
  python3 el_tts.py speak --voice VOICE_ID --text-file narration.txt --out take \
        [--model eleven_multilingual_v2] [--speed 0.95] [--stability 0.45] [--style 0.25]
      -> take.mp3, take.wav (48 kHz mono, -16 LUFS), take.align.json
"""
import argparse, base64, json, subprocess, sys, urllib.parse, urllib.request

API = "https://api.elevenlabs.io"


def call(path, payload=None, params=None):
    url = API + path + ("?" + urllib.parse.urlencode(params) if params else "")
    data = json.dumps(payload).encode() if payload is not None else None
    req = urllib.request.Request(url, data=data, method="POST" if data else "GET",
                                 headers={"Content-Type": "application/json"})  # key added by proxy
    try:
        with urllib.request.urlopen(req, timeout=180) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        sys.exit(f"HTTP {e.code}: {e.read().decode()[:500]}")


def cmd_voices(a):
    params = {"page_size": 100, "language": a.lang, "sort": "usage_character_count_1y"}
    if a.use_case:
        params["use_cases"] = a.use_case
    res = call("/v1/shared-voices", params=params)
    voices = res.get("voices", [])[: a.n]
    for v in voices:
        print(f"{v.get('voice_id')}  {v.get('name','')[:28]:28} {v.get('gender','')[:6]:6} "
              f"{v.get('age','')[:11]:11} {v.get('accent','')[:10]:10} {v.get('use_case','')[:22]:22} "
              f"used_1y={v.get('usage_character_count_1y')} cloned={v.get('cloned_by_count')} "
              f"| {(v.get('description') or '')[:70]}")
    json.dump(res, open("voices_search.json", "w"), indent=1)


def cmd_speak(a):
    text = open(a.text_file, encoding="utf-8").read().strip()
    payload = {
        "text": text,
        "model_id": a.model,
        "language_code": a.lang,
        "voice_settings": {"stability": a.stability, "similarity_boost": 0.8,
                           "style": a.style, "use_speaker_boost": True, "speed": a.speed},
    }
    res = call(f"/v1/text-to-speech/{a.voice}/with-timestamps", payload,
               params={"output_format": "mp3_44100_128"})
    open(a.out + ".mp3", "wb").write(base64.b64decode(res["audio_base64"]))
    al = res.get("normalized_alignment") or res["alignment"]
    al_raw = res["alignment"]
    json.dump({"text": text, "voice": a.voice, "model": a.model, "speed": a.speed,
               "alignment": al_raw, "normalized_alignment": res.get("normalized_alignment")},
              open(a.out + ".align.json", "w", encoding="utf-8"), ensure_ascii=False)
    # 48 kHz mono, gentle high-pass, loudness -16 LUFS; keep timing untouched (no trimming)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", a.out + ".mp3", "-ac", "1", "-ar", "48000",
                    "-af", "highpass=f=70,loudnorm=I=-16:TP=-1.5:LRA=11", a.out + ".wav"], check=True)
    ends = al_raw["character_end_times_seconds"]
    words = len(text.split())
    print(f"{a.out}.wav  speech_end={ends[-1]:.2f}s  words={words}  wps={words / ends[-1]:.2f}")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="cmd", required=True)
    v = sub.add_parser("voices")
    v.add_argument("--lang", default="de")
    v.add_argument("--use-case", default=None)
    v.add_argument("--n", type=int, default=15)
    s = sub.add_parser("speak")
    s.add_argument("--voice", required=True)
    s.add_argument("--text-file", required=True)
    s.add_argument("--out", required=True)
    s.add_argument("--model", default="eleven_multilingual_v2")
    s.add_argument("--speed", type=float, default=0.95)
    s.add_argument("--stability", type=float, default=0.45)
    s.add_argument("--style", type=float, default=0.25)
    s.add_argument("--lang", default="de")
    a = ap.parse_args()
    {"voices": cmd_voices, "speak": cmd_speak}[a.cmd](a)
