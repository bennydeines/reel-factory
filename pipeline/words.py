#!/usr/bin/env python3
"""words.py WORK [--take take] [--dry]: exact time of every spoken word, measured with a small German speech model (NVIDIA fast-conformer CTC, int8, 130 MB, CC BY 4.0, used as a tool only).
Before 26.12.2026 word times were estimated from pauses and letter counts, sentences sometimes slipped into the wrong scene. This rewrites the times in el/take.align.json (characters, sentence spans),
so timeline, captions and scene cuts sit on the real words. `reel.py voice` calls it on its own. Words the model hears differently get their time from their neighbours."""
import difflib, json, os, re, sys, urllib.request
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
DIR = os.path.expanduser("~/.cache/nemo-de"); URL = "https://huggingface.co/csukuangfj/sherpa-onnx-nemo-stt_de_fastconformer_hybrid_large_pc-int8/resolve/main/"
norm = lambda w: re.sub(r"[^\wäöüß]", "", w.lower())


def fetch():
    os.makedirs(DIR, exist_ok=True)
    for f in ("model.int8.onnx", "tokens.txt"):
        p = os.path.join(DIR, f)
        if not os.path.exists(p):
            urllib.request.urlretrieve(URL + f, p + ".part"); os.replace(p + ".part", p)


def heard(wav):
    import sherpa_onnx
    from check_voice import load16k
    fetch(); x = load16k(wav)
    rec = sherpa_onnx.OfflineRecognizer.from_nemo_ctc(model=os.path.join(DIR, "model.int8.onnx"), tokens=os.path.join(DIR, "tokens.txt"), num_threads=4)
    st = rec.create_stream(); st.accept_waveform(16000, np.concatenate([x, np.zeros(8000, np.float32)])); rec.decode_stream(st); r = st.result; W = []
    for tok, t in zip(r.tokens, r.timestamps):
        if tok[:1] in ("▁", " ") or not W: W.append([tok.strip("▁ "), t, t])
        elif norm(tok): W[-1][0] += tok; W[-1][2] = t
        else: W[-1][0] += tok
    return [w for w in W if norm(w[0])], len(x) / 16000


def pauses(wav, floor=.11):
    """(start, end) of quiet stretches, 10 ms steps"""
    from check_voice import load16k
    x = load16k(wav); n = len(x) // 160; e = np.sqrt((x[:n * 160].reshape(n, 160) ** 2).mean(1) + 1e-12); q = 20 * np.log10(e) < 20 * np.log10(np.percentile(e, 95)) - 32; o = []; i = 0
    while i < n:
        if q[i]:
            j = i
            while j < n and q[j]: j += 1
            if (j - i) * .01 >= floor: o.append((i * .01, j * .01))
            i = j
        else: i += 1
    return o


def align(text, wav):
    """[(word, start, end)] for the words of text"""
    ref = [(m.group(0), m.start(), m.end()) for m in re.finditer(r"\S+", text)]; W, dur = heard(wav); P = pauses(wav); r, h = [norm(x[0]) for x in ref], [norm(x[0]) for x in W]; T = [None] * len(ref); same = 0
    for op, a, b, c, d in difflib.SequenceMatcher(a=r, b=h, autojunk=False).get_opcodes():
        if op == "equal":
            for k in range(b - a): T[a + k] = W[c + k][1]; same += 1
        elif op == "replace":                                   # other spelling (60 / sechzig): share the time by letters
            t0, t1 = W[c][1], W[d][1] if d < len(W) else dur; L = [len(x) + 1 for x in r[a:b]]; s = 0
            for k in range(b - a): T[a + k] = t0 + (t1 - t0) * s / sum(L); s += L[k]
    for i, t in enumerate(T):                                   # words the model skipped
        if t is None:
            a = next((T[k] for k in range(i - 1, -1, -1) if T[k] is not None), 0); b = next(((T[k], k) for k in range(i + 1, len(T)) if T[k] is not None), (dur, len(T))); T[i] = a + (b[0] - a) / (b[1] - i + 1)
    T = [max(0, t - .06) for t in T]                            # CTC fires a little after the onset
    for i in range(1, len(T)): T[i] = max(T[i], T[i - 1] + .04)
    O = []
    for i, (w, a, b) in enumerate(ref):
        s, nx = T[i], T[i + 1] if i + 1 < len(T) else dur
        for p, q in P:                                          # a word starts after its pause and ends before the next one
            if p - .02 <= s < q and q - s < .5: s = q
        e = min([p for p, q in P if s + .05 < p < nx + .05] or [nx]); O.append([w, s, max(s + .05, min(e, dur))])
    for i in range(len(O) - 1): O[i][2] = min(O[i][2], max(O[i + 1][1], O[i][1] + .05))
    return O, same / max(1, len(ref)), ref


def main():
    a = sys.argv[1:]; work = a[0]; take = a[a.index("--take") + 1] if "--take" in a else "take"; f = os.path.join(work, "el", take + ".align.json"); wav = f[:-11] + ".wav"; D = json.load(open(f, encoding="utf-8")); A = D["alignment"]; text = "".join(A["characters"])
    O, share, ref = align(text, wav); print(f"words: {len(O)}, heard exactly: {share:.0%}")
    if share < .8: sys.exit("words.py: too few words recognised, old estimate kept")
    S = [0.] * len(text); X = [0.] * len(text)
    for i, ((w, s, e), (_, p, q)) in enumerate(zip(O, ref)):
        for k in range(p, q): S[k] = s + (e - s) * (k - p) / (q - p); X[k] = s + (e - s) * (k + 1 - p) / (q - p)
        for k in range(q, ref[i + 1][1] if i + 1 < len(ref) else len(text)): S[k], X[k] = e, O[i + 1][1] if i + 1 < len(O) else e
    A["character_start_times_seconds"], A["character_end_times_seconds"] = S, X; sp = []; s0 = 0
    for i, (w, s, e) in enumerate(O):
        if re.search(r"[.!?]$", w) or i == len(O) - 1: sp.append([O[s0][1], e]); s0 = i + 1
    if "sentence_spans" in D: D["sentence_spans"] = sp
    D["word_times"] = [[w, round(s, 3), round(e, 3)] for w, s, e in O]; print("  ".join(f"{w} {s:.2f}" for w, s, e in O))
    if "--dry" not in a: json.dump(D, open(f, "w", encoding="utf-8"), ensure_ascii=False)


if __name__ == "__main__":
    main()
