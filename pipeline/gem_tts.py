#!/usr/bin/env python3
"""Gemini TTS (native API; key injected by the proxy as x-goog-api-key).

  python3 pipeline/gem_tts.py --text-file narration.txt --out work/x/take --voice Charon \
      [--model gemini-3.8-flash-tts] [--style "Sprich ruhig ..."]
  -> take.wav (48 kHz mono, -16 LUFS) and take.align.json (sentence times from pauses)

Gemini returns no timestamps. Every punctuation mark is matched to the pause (ffmpeg silencedetect)
that best fits its expected time (dynamic programming), characters between two anchors are spread
by weight. Output uses the same character-alignment format as el_tts.py, so
pipeline/assemble_single.py works unchanged.

Audio tags such as [excited] or [short pause] in the text file are sent to the model but removed
for alignment and word counts. --prefix puts one short instruction before the text ("Say warmly:").
--align-only re-aligns an existing OUT.raw.wav without a new request.
--max-pause 0.26 shortens long pauses with tighten.py (speech untouched); the original stays in OUT.full.wav.
"""
import argparse, base64, json, os, re, subprocess, sys, time, urllib.error, urllib.request

API = "https://generativelanguage.googleapis.com/v1beta/models/{m}:generateContent"
DEFAULT_STYLE = ("# AUDIO PROFILE: Erzähler\n"
                 "Deutscher Off-Sprecher für kurze Erklärvideos (TikTok/Reels).\n\n"
                 "### DIRECTOR'S NOTES\n"
                 "Stil: natürlich, locker, freundlich, neugierig machend – wie ein guter Lehrer, nicht wie ein Nachrichtensprecher.\n"
                 "Tempo: normales Erzähltempo, kurze natürliche Pausen zwischen den Sätzen.\n"
                 "Sprache: Hochdeutsch.\n"
                 "WICHTIG: Lies ausschließlich den Abschnitt TRANSCRIPT vor, exakt Wort für Wort. "
                 "Keine Begrüßung, kein Einleitungswort, nichts hinzufügen, nichts weglassen, kein Wort verändern.")


TAG = re.compile(r"\[[^\]]+\]\s*")


def spoken(text):
    """Text without Gemini audio tags like [short pause] -- what is actually said."""
    return re.sub(r"\s{2,}", " ", TAG.sub("", text)).strip()


def tts(text, voice, model, style, prefix=""):
    # Without a style the bare text is sent: in tests that is the only form the model
    # never read aloud or extended. A style prompt can make it read the instructions.
    # prefix: one short natural-language line ("Say warmly: ") put directly before the text.
    if style.strip():
        prompt = f"{style}\n\n#### TRANSCRIPT\n{text}"
    else:
        prompt = f"{prefix.strip()} {text}" if prefix.strip() else text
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


def _weight(ch):
    """rough speaking-time weight of one character"""
    if ch.isdigit():
        return 3.0
    if ch.isalpha():
        return 1.0
    return 0.15


# how costly it is to NOT find a pause at a punctuation mark
BOUNDARY_COST = {".": 2.5, "!": 2.5, "?": 2.5, ":": 0.7, ";": 0.7, "–": 0.7, "—": 0.7, ",": 0.35}


def align(text, wav, pins=()):
    """Character times from pauses: every punctuation mark is matched (in order) to the pause
    that fits its expected time best (dynamic programming), so pauses after a colon or a
    comma are not mistaken for sentence ends. Characters between two anchors are spread by
    weight. pins: ["Batterie.=10.2", ...] forces the punctuation mark that ends the snippet
    onto the pause at that time (when the speaker was much slower or faster than average and
    `reel.py scenecheck` shows words in the wrong scene). Returns (alignment, sentence_spans)."""
    total = duration(wav)
    sil = silences(wav, d=0.12)
    lead = sil[0][1] if sil and sil[0][0] < 0.05 else 0.0
    tail = sil[-1][0] if sil and sil[-1][1] >= total - 0.05 else total
    pauses = [s for s in sil if s[0] > lead + 0.1 and s[1] < tail - 0.1]
    # boundaries: char index right after a punctuation mark (not at the very end)
    bnds = [(m.end(), BOUNDARY_COST[m.group()[0]]) for m in re.finditer(r"[.!?:;,–—]+", text)
            if m.end() < len(text.rstrip())]
    w = [_weight(c) for c in text]
    cum = [0.0]
    for x in w:
        cum.append(cum[-1] + x)
    W = cum[-1]
    exp = [lead + (tail - lead) * cum[b] / W for b, _ in bnds]
    n, m = len(bnds), len(pauses)
    forced = {}                                   # boundary index -> pause index
    for pin in pins:
        snip, _, t = pin.rpartition("=")
        t = float(t)
        if text.count(snip) != 1:
            sys.exit(f"pin {pin!r}: snippet must occur exactly once in the text")
        c = text.index(snip) + len(snip)
        k = next((k for k, (b, _) in enumerate(bnds) if b == c), None)
        if k is None:
            sys.exit(f"pin {pin!r}: snippet must end with a punctuation mark inside the text")
        if not pauses:
            sys.exit("pin: no pauses found")
        forced[k] = min(range(m), key=lambda j: 0 if pauses[j][0] - 0.08 <= t <= pauses[j][1] + 0.08
                        else min(abs(t - pauses[j][0]), abs(t - pauses[j][1])))
    pinned = set(forced.values())
    INF = float("inf")
    dp = [[INF] * (m + 1) for _ in range(n + 1)]
    bk = [[None] * (m + 1) for _ in range(n + 1)]
    dp[0][0] = 0.0
    for i in range(n + 1):
        for j in range(m + 1):
            c = dp[i][j]
            if c == INF:
                continue
            if i < n and j < m and forced.get(i, j) == j:   # boundary i gets pause j
                a, b = pauses[j]
                cost = c + 0.9 * abs((a + b) / 2 - exp[i]) - 0.8 * (b - a)
                if cost < dp[i + 1][j + 1]:
                    dp[i + 1][j + 1], bk[i + 1][j + 1] = cost, (i, j, "m")
            if i < n and i not in forced:         # boundary without pause
                cost = c + bnds[i][1]
                if cost < dp[i + 1][j]:
                    dp[i + 1][j], bk[i + 1][j] = cost, (i, j, "b")
            if j < m and j not in pinned:         # pause inside a phrase (breath, emphasis)
                a, b = pauses[j]
                cost = c + 3.0 * (b - a)
                if cost < dp[i][j + 1]:
                    dp[i][j + 1], bk[i][j + 1] = cost, (i, j, "p")
    i, j, match = n, m, {}
    while (i, j) != (0, 0):
        pi, pj, kind = bk[i][j]
        if kind == "m":
            match[pi] = pauses[pj]
        i, j = pi, pj
    # anchors: (char index, time end of speech before, time start of speech after)
    anchors = [(0, lead, lead)] + [(bnds[k][0], match[k][0], match[k][1]) for k in sorted(match)] + \
              [(len(text), tail, tail)]
    st = [0.0] * len(text)
    en = [0.0] * len(text)
    for (c0, _, t0), (c1, t1, _) in zip(anchors, anchors[1:]):
        span_w = (cum[c1] - cum[c0]) or 1.0
        for k in range(c0, c1):
            st[k] = t0 + (t1 - t0) * (cum[k] - cum[c0]) / span_w
            en[k] = t0 + (t1 - t0) * (cum[k + 1] - cum[c0]) / span_w
    spans = []
    for s_ in re.finditer(r"[^.!?]+[.!?]+", text):
        i0, i1 = s_.start(), s_.end()
        while text[i0].isspace():
            i0 += 1
        spans.append((st[i0], en[i1 - 1]))
    hit = sum(1 for k in match if bnds[k][1] >= 2.5)
    strong = sum(1 for b in bnds if b[1] >= 2.5)
    print(f"align: {len(match)}/{n} punctuation marks matched to {m} pauses; sentence ends {hit}/{strong}"
          + (f"; pinned {len(forced)}" if forced else ""))
    return {"characters": list(text), "character_start_times_seconds": st,
            "character_end_times_seconds": en}, spans


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--text-file", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--voice", default="Charon")
    ap.add_argument("--model", default="gemini-3.8-flash-tts")
    ap.add_argument("--style", default="", help="leer = nur Text senden (empfohlen); \"default\" = DEFAULT_STYLE")
    ap.add_argument("--prefix", default="", help='kurze Regieanweisung direkt vor dem Text, z. B. "Say warmly:"')
    ap.add_argument("--align-only", action="store_true", help="keine Anfrage: vorhandenes OUT.raw.wav neu ausrichten")
    ap.add_argument("--pin", action="append", default=[], help='"Textstück.=Sekunde": Satzzeichen auf die Pause dort festlegen')
    ap.add_argument("--max-pause", type=float, default=0, help="längste erlaubte Pause in Sekunden (0 = nichts kürzen)")
    a = ap.parse_args()
    tagged = open(a.text_file, encoding="utf-8").read().strip()
    text = spoken(tagged)          # audio tags are sent, but not aligned or counted
    raw = a.out + ".raw.wav"
    usage = None
    if not a.align_only:
        pcm, rate, usage = tts(tagged, a.voice, a.model, DEFAULT_STYLE if a.style == "default" else a.style, a.prefix)
        full = a.out + ".full.wav" if a.max_pause else raw
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "s16le", "-ar", str(rate), "-ac", "1", "-i", "-", full],
                       input=pcm, check=True)
        if a.max_pause:
            subprocess.run([sys.executable, os.path.join(os.path.dirname(os.path.abspath(__file__)), "tighten.py"), full, raw,
                            "--max", str(a.max_pause)], check=True)
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", raw, "-ac", "1", "-ar", "48000",
                        "-af", "highpass=f=70,loudnorm=I=-16:TP=-1.5:LRA=11", a.out + ".wav"], check=True)
    al, spans = align(text, raw, a.pin)
    json.dump({"text": text, "sent": tagged, "prefix": a.prefix, "voice": a.voice, "model": a.model, "pins": a.pin,
               "alignment": al, "sentence_spans": spans},
              open(a.out + ".align.json", "w", encoding="utf-8"), ensure_ascii=False)
    words = len(text.split())
    speech = spans[-1][1] - spans[0][0]
    print(f"{a.out}.wav  dur={duration(raw):.2f}s speech={speech:.2f}s words={words} wps={words / speech:.2f} usage={usage}")
