#!/usr/bin/env python3
"""Check a voice take (or a finished reel) against the script with Whisper.

  python3 pipeline/check_voice.py work/<slug>/el/take.wav --ref-file work/<slug>/script/narration_tags.txt
  python3 pipeline/check_voice.py work/<slug>/out/reel.mp4 --ref-file ... [--dnsmos]

- Whisper large-v3-turbo (sherpa-onnx, int8, German). Whisper only takes 30 s at once, so the audio
  is cut into pieces of at most 28 s at the quietest moment between 18 and 28 s.
- Audio tags like [excited] are removed from the reference. Prints the word error rate and every
  differing word, so a number written as digits ("30" vs "dreißig") can be told from a real slip.
- --dnsmos adds the DNSMOS P.835 quality estimate (SIG/BAK/OVRL, 1..5; OVRL >= 3.0 is good).
Models are downloaded once to $REEL_MODELS (default ~/.cache/reel-factory, ~1 GB).
Exit code 1 if the WER is above --max-wer (default 0.05).
"""
import argparse, difflib, os, re, subprocess, sys, tarfile, urllib.request

MODELS = os.environ.get("REEL_MODELS", os.path.expanduser("~/.cache/reel-factory"))
WHISPER_URL = "https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/sherpa-onnx-whisper-turbo.tar.bz2"
DNSMOS_URL = "https://raw.githubusercontent.com/microsoft/DNS-Challenge/master/DNSMOS/DNSMOS/sig_bak_ovr.onnx"
TAG = re.compile(r"\[[^\]]+\]\s*")


def fetch_models(dnsmos=False):
    wd = os.path.join(MODELS, "sherpa-onnx-whisper-turbo")
    if not os.path.exists(os.path.join(wd, "turbo-tokens.txt")):
        os.makedirs(MODELS, exist_ok=True)
        tb = os.path.join(MODELS, "whisper-turbo.tar.bz2")
        print("downloading Whisper turbo (~560 MB) ...", file=sys.stderr)
        urllib.request.urlretrieve(WHISPER_URL, tb)
        with tarfile.open(tb) as t:
            t.extractall(MODELS, filter="data")
        os.remove(tb)
    dn = os.path.join(MODELS, "sig_bak_ovr.onnx")
    if dnsmos and not os.path.exists(dn):
        urllib.request.urlretrieve(DNSMOS_URL, dn)
    return wd, dn


def load16k(path):
    import numpy as np
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-ac", "1", "-ar", "16000", "-f", "f32le", "-"],
                         check=True, capture_output=True).stdout
    return np.frombuffer(raw, dtype=np.float32).copy()


def pieces(x, sr=16000, lo=18.0, hi=28.0):
    """cut points at the quietest 50 ms frame between lo and hi seconds after the last cut"""
    import numpy as np
    frame = int(0.05 * sr)
    rms = np.sqrt(np.convolve(x ** 2, np.ones(frame) / frame, mode="same"))
    out, start = [], 0
    while len(x) - start > hi * sr:
        a, b = start + int(lo * sr), start + int(hi * sr)
        cut = a + int(np.argmin(rms[a:b]))
        out.append(x[start:cut])
        start = cut
    out.append(x[start:])
    return out


def pieces_at(x, cuts, sr=16000, hi=28.0):
    """cut at given pause times (e.g. scene cuts), each piece at most hi seconds; quietest-point fallback"""
    out, start = [], 0
    cuts = sorted(c * sr for c in cuts)
    while len(x) - start > hi * sr:
        ok = [int(c) for c in cuts if start + 2 * sr < c <= start + hi * sr]
        if not ok:
            rest = pieces(x[start:], sr)
            return out + rest
        out.append(x[start:ok[-1]])
        start = ok[-1]
    out.append(x[start:])
    return out


_UNITS = {"null": 0, "ein": 1, "eins": 1, "eine": 1, "zwei": 2, "drei": 3, "vier": 4, "fünf": 5, "sechs": 6,
          "sieben": 7, "acht": 8, "neun": 9}
_TEENS = {"zehn": 10, "elf": 11, "zwölf": 12, "dreizehn": 13, "vierzehn": 14, "fünfzehn": 15, "sechzehn": 16,
          "siebzehn": 17, "achtzehn": 18, "neunzehn": 19}
_TENS = {"zwanzig": 20, "dreissig": 30, "vierzig": 40, "fünfzig": 50, "sechzig": 60, "siebzig": 70, "achtzig": 80,
         "neunzig": 90}


def _num(w):
    """German number word (0-9999, written as one word) -> int, else None"""
    if w in ("ein", "eine"):          # articles stay words
        return None
    def below100(x):
        if x in _UNITS: return _UNITS[x]
        if x in _TEENS: return _TEENS[x]
        if x in _TENS: return _TENS[x]
        if "und" in x:
            a, _, b = x.partition("und")
            if (a in _UNITS or a == "ein") and b in _TENS:
                return _UNITS.get(a, 1) + _TENS[b]
        return None
    def below1000(x):
        if "hundert" in x:
            a, _, b = x.partition("hundert")
            h = 1 if a in ("", "ein") else _UNITS.get(a)
            r = 0 if b == "" else below100(b)
            return None if h is None or r is None else h * 100 + r
        return below100(x)
    if "tausend" in w:
        a, _, b = w.partition("tausend")
        t = 1 if a in ("", "ein") else below1000(a)
        r = 0 if b == "" else below1000(b)
        return None if t is None or r is None else t * 1000 + r
    return below1000(w)


def words(t):
    """lower-case word list; number words become digits and 'komma' between numbers is dropped,
    so 'zwölf komma vier' == '12,4' and 'fünfundvierzig prozent' == '45 %'"""
    t = t.lower().replace("ß", "ss").replace("%", " prozent ")
    t = re.sub(r"(?<=\d)\.(?=\d{3}(?!\d))", "", t)                    # 10.000 is one number: "zehntausend" == "10.000"
    ws = re.sub(r"[^a-zäöü0-9 ]+", " ", t).split()
    ws = [str(_num(w)) if _num(w) is not None else w for w in ws]
    out = []
    for i, w in enumerate(ws):
        if w == "komma" and 0 < i < len(ws) - 1 and ws[i - 1].isdigit() and ws[i + 1].isdigit():
            continue
        out.append("folge" if w == "folg" else w)
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("audio")
    ap.add_argument("--ref-file", required=True)
    ap.add_argument("--dnsmos", action="store_true")
    ap.add_argument("--max-wer", type=float, default=0.05)
    ap.add_argument("--cuts", default="", help="Schnittzeiten in Pausen (s, Komma-getrennt), z. B. Szenengrenzen; "
                    "nötig beim fertigen Mix, wo die Musik die leisesten Stellen verdeckt")
    a = ap.parse_args()
    import numpy as np
    import sherpa_onnx
    ref = re.sub(r"\s{2,}", " ", TAG.sub("", open(a.ref_file, encoding="utf-8").read())).strip()
    wd, dn = fetch_models(a.dnsmos)
    rec = sherpa_onnx.OfflineRecognizer.from_whisper(
        encoder=os.path.join(wd, "turbo-encoder.int8.onnx"), decoder=os.path.join(wd, "turbo-decoder.int8.onnx"),
        tokens=os.path.join(wd, "turbo-tokens.txt"), language="de", task="transcribe", num_threads=4)
    x = load16k(a.audio)
    hyp = []
    cuts = [float(c) for c in a.cuts.split(",") if c.strip()]
    for p in (pieces_at(x, cuts) if cuts else pieces(x)):
        st = rec.create_stream()
        st.accept_waveform(16000, p)
        rec.decode_stream(st)
        hyp.append(st.result.text.strip())
    hyp = " ".join(hyp)
    r, h = words(ref), words(hyp)
    sm = difflib.SequenceMatcher(a=r, b=h, autojunk=False)
    errs = sum(max(i2 - i1, j2 - j1) for op, i1, i2, j1, j2 in sm.get_opcodes() if op != "equal")
    wer = errs / max(1, len(r))
    print(f"duration {len(x) / 16000:.2f}s  words {len(r)}  WER {wer:.3f}")
    print("transcript:", hyp)
    for op, i1, i2, j1, j2 in sm.get_opcodes():
        if op != "equal":
            print(f"  {op:8s} script: {' '.join(r[i1:i2]) or '-':30s} heard: {' '.join(h[j1:j2]) or '-'}")
    if a.dnsmos:
        import onnxruntime as ort
        sess = ort.InferenceSession(dn, providers=["CPUExecutionProvider"])
        p_ovr = np.poly1d([-0.06766283, 1.11546468, 0.04602535])
        p_sig = np.poly1d([-0.08397278, 1.22083953, 0.0052439])
        p_bak = np.poly1d([-0.13166888, 1.60915514, -0.39604546])
        n = int(9.01 * 16000)
        y = x if len(x) >= n else np.tile(x, n // max(1, len(x)) + 1)
        res = []
        for i in range(int(len(y) / 16000 - 9.01) + 1):
            seg = y[i * 16000:i * 16000 + n]
            if len(seg) == n:
                s, b, o = sess.run(None, {"input_1": seg[None, :].astype(np.float32)})[0][0]
                res.append((p_sig(s), p_bak(b), p_ovr(o)))
        s, b, o = np.mean(res, axis=0)
        print(f"DNSMOS SIG {s:.2f}  BAK {b:.2f}  OVRL {o:.2f}")
    sys.exit(0 if wer <= a.max_wer else 1)


if __name__ == "__main__":
    main()
