#!/usr/bin/env python3
"""Gemini TTS (native API; key injected by the proxy as x-goog-api-key).

  python3 pipeline/gem_tts.py --text-file narration.txt --out work/x/take --voice Charon \
      [--model gemini-3.8-flash-tts] [--style "Sprich ruhig ..."]
  -> take.wav (48 kHz mono, -16 LUFS) and take.align.json (sentence times from pauses)

Gemini returns no timestamps. Sentence times are found from the pauses between sentences
(ffmpeg silencedetect) and written in the same character-alignment format as el_tts.py,
so pipeline/assemble_single.py works unchanged (characters inside a sentence are spread
linearly over the sentence's time span).
"""
import argparse, base64, json, re, subprocess, sys, time, urllib.error, urllib.request

API = "https://generativelanguage.googleapis.com/v1beta/models/{m}:generateContent"
DEFAULT_STYLE = ("# AUDIO PROFILE: Erzähler\n"
                 "Deutscher Off-Sprecher für kurze Erklärvideos (TikTok/Reels).\n\n"
                 "### DIRECTOR'S NOTES\n"
                 "Stil: natürlich, locker, freundlich, neugierig machend – wie ein guter Lehrer, nicht wie ein Nachrichtensprecher.\n"
                 "Tempo: normales Erzähltempo, kurze natürliche Pausen zwischen den Sätzen.\n"
                 "Sprache: Hochdeutsch.\n"
                 "WICHTIG: Lies ausschließlich den Abschnitt TRANSCRIPT vor, exakt Wort für Wort. "
                 "Keine Begrüßung, kein Einleitungswort, nichts hinzufügen, nichts weglassen, kein Wort verändern.")


def tts(text, voice, model, style):
    # Without a style the bare text is sent: in tests that is the only form the model
    # never read aloud or extended. A style prompt can make it read the instructions.
    prompt = f"{style}\n\n#### TRANSCRIPT\n{text}" if style.strip() else text
    body = {"contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {"responseModalities": ["AUDIO"],
                                 "speechConfig": {"voiceConfig": {"prebuiltVoiceConfig": {"voiceName": voice}}}}}
    req = urllib.request.Request(API.format(m=model), data=json.dumps(body).encode(),
                                 headers={"Content-Type": "application/json"})
    for attempt in range(4):
        try:
            with urllib.request.urlopen(req, timeout=300) as r:
                res = json.load(r)
            break
        except urllib.error.HTTPError as e:
            msg = e.read().decode()
            m = re.search(r'"retryDelay":\s*"(\d+)', msg)
            if e.code == 429 and attempt < 3 and "per day" not in msg.lower() and "PerDay" not in msg:
                wait = int(m.group(1)) + 2 if m else 30
                print(f"429, warte {wait}s", file=sys.stderr)
                time.sleep(wait)
                continue
            sys.exit(f"HTTP {e.code}: {msg[:600]}")
    part = res["candidates"][0]["content"]["parts"][0]["inlineData"]
    rate = int(re.search(r"rate=(\d+)", part["mimeType"]).group(1)) if "rate=" in part["mimeType"] else 24000
    return base64.b64decode(part["data"]), rate, res.get("usageMetadata")


def silences(wav, noise="-38dB", d=0.18):
    out = subprocess.run(["ffmpeg", "-i", wav, "-af", f"silencedetect=noise={noise}:d={d}", "-f", "null", "-"],
                         capture_output=True, text=True).stderr
    starts = [float(x) for x in re.findall(r"silence_start: ([\d.]+)", out)]
    ends = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", out)]
    return list(zip(starts, ends))


def duration(wav):
    return float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", wav],
                                capture_output=True, text=True).stdout)


def align(text, wav):
    sents = [m for m in re.finditer(r"[^.!?]+[.!?]+", text)]
    total = duration(wav)
    sil = silences(wav)
    lead = sil[0][1] if sil and sil[0][0] < 0.05 else 0.0
    tail = sil[-1][0] if sil and sil[-1][1] >= total - 0.05 else total
    inner = [s for s in sil if s[0] > lead + 0.1 and s[1] < tail - 0.1]
    need = len(sents) - 1
    # take the `need` longest inner pauses as sentence boundaries, in time order
    cuts = sorted(sorted(inner, key=lambda s: s[1] - s[0], reverse=True)[:need])
    if len(cuts) < need:
        print(f"warning: found {len(cuts)} pauses for {need} sentence breaks; timing is approximate")
    bounds = [lead] + [x for c in cuts for x in c] + [tail]
    spans = [(bounds[2 * i], bounds[2 * i + 1]) for i in range(len(cuts) + 1)]
    while len(spans) < len(sents):          # fallback: split the last span evenly
        a, b = spans.pop()
        spans += [(a, (a + b) / 2), ((a + b) / 2, b)]
    st = [0.0] * len(text)
    en = [0.0] * len(text)
    prev_end, prev_idx = 0.0, 0
    for m, (a, b) in zip(sents, spans):
        i0, i1 = m.start(), m.end()
        n = max(1, i1 - i0)
        for k in range(prev_idx, i0):          # spaces between sentences
            st[k] = en[k] = prev_end
        for k in range(i0, i1):
            st[k] = a + (b - a) * (k - i0) / n
            en[k] = a + (b - a) * (k - i0 + 1) / n
        prev_end, prev_idx = b, i1
    for k in range(sents[-1].end(), len(text)):
        st[k] = en[k] = prev_end
    return {"characters": list(text), "character_start_times_seconds": st,
            "character_end_times_seconds": en}, spans


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--text-file", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--voice", default="Charon")
    ap.add_argument("--model", default="gemini-3.8-flash-tts")
    ap.add_argument("--style", default="", help="leer = nur Text senden (empfohlen); \"default\" = DEFAULT_STYLE")
    a = ap.parse_args()
    text = open(a.text_file, encoding="utf-8").read().strip()
    pcm, rate, usage = tts(text, a.voice, a.model, DEFAULT_STYLE if a.style == "default" else a.style)
    raw = a.out + ".raw.wav"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "s16le", "-ar", str(rate), "-ac", "1", "-i", "-", raw],
                   input=pcm, check=True)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", raw, "-ac", "1", "-ar", "48000",
                    "-af", "highpass=f=70,loudnorm=I=-16:TP=-1.5:LRA=11", a.out + ".wav"], check=True)
    al, spans = align(text, raw)
    json.dump({"text": text, "voice": a.voice, "model": a.model, "alignment": al, "sentence_spans": spans},
              open(a.out + ".align.json", "w", encoding="utf-8"), ensure_ascii=False)
    words = len(text.split())
    speech = spans[-1][1] - spans[0][0]
    print(f"{a.out}.wav  dur={duration(raw):.2f}s speech={speech:.2f}s words={words} wps={words / speech:.2f} usage={usage}")
