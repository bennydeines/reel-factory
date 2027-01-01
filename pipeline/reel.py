#!/usr/bin/env python3
"""One command per production step. WORK = work/<date>-<slug> (not in git).

  python3 pipeline/reel.py new 2026-12-21-esp            # work folder from the template + skeletons
  python3 pipeline/reel.py voice WORK [--take take2 --seed 21]   # voice from config.json (local Qwen3) + Whisper check
  python3 pipeline/reel.py timeline WORK                 # scenes/captions from the take
  python3 pipeline/reel.py stills WORK [--times 1.2,5.5] [--fast]  # PNGs + stills/sheet.png (look at it!)
  python3 pipeline/reel.py render WORK                   # out/video_noaudio.mp4
  python3 pipeline/reel.py sfx WORK                      # sfx/make_sfx.py -> sfx.wav + bed.wav
  python3 pipeline/reel.py mux WORK [--bed-gain 2.2]     # out/reel.mp4 + out/reel_ohne_musik.mp4
  python3 pipeline/reel.py cover WORK --t 2.9            # out/cover.jpg (frame without captions)
  python3 pipeline/reel.py verify WORK                   # format, loudness, Whisper on the final mix
  python3 pipeline/reel.py save WORK                     # metadata -> content/<date>-<slug>/ (for git)

Files in WORK: script/script.json (scenes, onscreen, labels, ui, keywords, caption, hashtags, facts),
script/narration_tags.txt (spoken text with a few [excited]/[curious]/... tags), anim/scenes.js,
sfx/make_sfx.py. See docs/PIPELINE.md and docs/DAILY.md.
"""
import argparse, glob, json, os, re, shutil, subprocess, sys

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PIPE = os.path.join(REPO, "pipeline")
TEMPLATE = os.path.join(REPO, "templates", "explainer-canvas")      # 2D (canvas)
TEMPLATE_3D = os.path.join(REPO, "templates", "explainer-3d")        # real 3D (three.js), dark studio look (22.-24.12.2026)
TEMPLATE_LM = os.path.join(REPO, "templates", "lehrmittel-3d")       # "photographed" models on a school desk, stop motion: the default since 2026-12-24
CONFIG = json.load(open(os.path.join(REPO, "config.json"), encoding="utf-8"))


def run(cmd, cwd=None, env=None, check=True):
    print("+", " ".join(cmd) if isinstance(cmd, list) else cmd, flush=True)
    e = dict(os.environ, **(env or {}))
    return subprocess.run(cmd, cwd=cwd, env=e, check=check)


def W(work, *p):
    return os.path.join(os.path.abspath(work), *p)


SCRIPT_SKELETON = {
    "topic": "Wie funktioniert ...?",
    "hold_after_speech": 2.3,
    "scenes": [{"id": f"S{i}", "vo": ""} for i in range(1, 7)],
    "onscreen": {f"S{i}": "" for i in range(1, 7)},
    "labels": {f"S{i}": [] for i in range(1, 7)},
    "ui": {"follow": "+  FOLGEN", "cta": "Folge für mehr *Technik*"},
    "keywords": [],
    "caption": "",
    "hashtags": [],
    "facts": [{"claim": "", "sources": [""]}],
    "trend": {"why_this_topic": "", "signals": []},
}

SCENES_SKELETON = r"""/* scenes.js - S1..S6 for this reel. draw(ctx, p, lt, sc): p = scene progress 0..1 (slightly outside
   during transitions), lt = seconds since scene start, sc.dur = scene length, sc.onscreen/labels from the script.
   Canvas 1080x1920. Safe zone: text between y 230 and 1440, x 60..850 (right edge is covered by app buttons).
   Reusable drawings from earlier reels: content/<date-slug>/scenes.js (car body, wheel, dummy, gauges, chips,
   badges, callouts). Copy what fits; keep every reel visually distinct. */
(function () {
  const C = L.COL, E = L.E, TAU = L.TAU, PI = L.PI;
  const lab = (sc, i) => { const v = Array.isArray(sc.labels) && sc.labels[i]; return v ? String(v).replace(/\*/g, '') : ''; };
  const ttl = (sc) => sc.onscreen || '';
  const ap = (lt, t0, d = 0.6) => L.clamp((lt - t0) / d);      // 0..1 appear ramp
  const UI = () => (window.TL && window.TL.ui) || {};

  function placeholder(ctx, lt, text) {                         // replace in every scene
    ctx.strokeStyle = L.rgba(C.accent || '#5aa9ff', 0.6); ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(540, 900, 180 + 20 * Math.sin(lt * 3), 0, TAU); ctx.stroke();
    ctx.fillStyle = '#9fb3c8'; ctx.font = `700 48px ${L.FONT}`; ctx.textAlign = 'center';
    ctx.fillText(text, 540, 915); ctx.textAlign = 'left';
  }

  const mk = (id) => ({
    draw(ctx, p, lt, sc) {
      placeholder(ctx, lt, id);
      L.title(ctx, ttl(sc), ap(lt, 0.08, 0.7));
    },
  });
  const S1 = mk('S1'), S2 = mk('S2'), S3 = mk('S3'), S4 = mk('S4'), S5 = mk('S5'), S6 = mk('S6');

  // optional camera shake / flash per time: window.SCENE_FX = { shake(t) -> [dx,dy,rot,scale], flash(t) -> [alpha,color] }
  window.SCENE_TRANS = {                                         // fade | zoom | zoomout | wipe
    'S1>S2': { type: 'fade' }, 'S2>S3': { type: 'wipe' }, 'S3>S4': { type: 'fade' },
    'S4>S5': { type: 'wipe' }, 'S5>S6': { type: 'fade' },
  };
  window.SCENES = { S1, S2, S3, S4, S5, S6 };
})();
"""

SFX_SKELETON = '''#!/usr/bin/env python3
"""Sound design for this reel. Times from anim/timeline.json: m.S["S3"] = start of scene S3,
m.E[...] = end, m.DUR[...] = length. Run: python3 pipeline/reel.py sfx WORK"""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "pipeline"))
from sfx_lib import *  # noqa: F401,F403

m = Mix(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
# effects: real recordings from assets/sfx (sample("hit-deep-1")), one per visible event, pan -1 ... +1 (full example: content/2026-12-24-gehirn-zucker/make_sfx.py)
# m.add(sample("hit-deep-2"), m.S["S1"] + 0.05, -4)                         # hit on picture 1
# m.add(sample("swosh-big-1"), m.S["S3"] - 0.10, -8, pan=-.8, pan_to=.8)    # flies past the lens
m.cut_whooshes()
m.room(); m.glue()
# music: real CC0 track (python3 pipeline/music.py list). Let it do something at the turning point: stop, silence, back in on the beat
m.music("TRACK", [
    dict(at=0.0, bar=4, until=m.S["S4"], end="stop"),
    dict(at=m.S["S4"] + 0.6, bar=12)])
m.save(peak_db=-6)
'''


def install_template(work, flat, style="lehrmittel"):
    """copies the renderer into WORK/anim (scenes.js is never touched)"""
    if not flat and style == "lehrmittel":
        for f in os.listdir(TEMPLATE_LM):
            src, dst = os.path.join(TEMPLATE_LM, f), os.path.join(work, "anim", f)
            if f in ("scenes.js", "tools"):
                continue
            shutil.copytree(src, dst, dirs_exist_ok=True) if os.path.isdir(src) else shutil.copy(src, dst)
        shutil.copy(os.path.join(TEMPLATE, "lib.js"), os.path.join(work, "anim", "lib.js"))
        return
    for f in ("index.html", "main.js", "render.mjs"):
        shutil.copy(os.path.join(TEMPLATE if flat else TEMPLATE_3D, f), os.path.join(work, "anim", f))
    shutil.copy(os.path.join(TEMPLATE, "lib.js"), os.path.join(work, "anim", "lib.js"))
    if not flat:
        shutil.copy(os.path.join(TEMPLATE_3D, "kit3d.js"), os.path.join(work, "anim", "kit3d.js"))
        for d in ("vendor", "parts"):
            shutil.copytree(os.path.join(TEMPLATE_3D, d), os.path.join(work, "anim", d), dirs_exist_ok=True)


def _log():
    p = os.path.join(REPO, "content/log.json")
    return json.load(open(p, encoding="utf-8")) if os.path.exists(p) else []


def next_voice(slug=""):
    """the owner's voices take turns: the one that was not used in the latest reel (log, then newer folders in work/)"""
    rot = CONFIG["voice"].get("rotation") or [CONFIG["voice"]["voice_id"]]
    last = [next((v for v in rot if v in e.get("voice", "")), None) for e in _log()]
    known = {f"{e['date']}-{e['slug']}" for e in _log()} | {slug}; known |= {k[11:] for k in known}
    new = []
    for d in glob.glob(os.path.join(REPO, "work", "20*", "script/script.json")):
        name = d.split(os.sep)[-3]
        if name not in known and name[11:] not in known and not re.search(r"-v\d$", name):
            new.append((os.path.getmtime(d), (json.load(open(d, encoding="utf-8")).get("voice") or {}).get("voice_id")))
    last = [v for v in last + [v for _, v in sorted(new)] if v in rot]
    return rot[(rot.index(last[-1]) + 1) % len(rot)] if last else rot[0]


def next_music():
    """track from assets/music that was used longest ago"""
    sys.path.insert(0, PIPE); import music
    used = [e.get("music") for e in _log()]
    return min(music.tracks(), key=lambda k: max([i for i, u in enumerate(used) if u == k], default=-1))


def cmd_new(a):
    work = os.path.join(REPO, "work", a.slug)
    if os.path.exists(work) and not a.force:
        sys.exit(f"{work} exists (use --force)")
    for d in ("anim", "script", "el", "sfx", "out", "stills", "voice"):
        os.makedirs(os.path.join(work, d), exist_ok=True)
    flat, style = a.flat, a.style
    if a.from_slug:                          # reuse the engine the source reel was made with
        sj = os.path.join(REPO, "content", a.from_slug, "script_de.json")
        tpl = json.load(open(sj, encoding="utf-8")).get("template") if os.path.exists(sj) else None
        flat, style = tpl not in ("3d", "lehrmittel"), "lehrmittel" if tpl == "lehrmittel" else "studio"
    install_template(work, flat, style)
    w = lambda p, s: open(os.path.join(work, p), "w", encoding="utf-8").write(s)
    if a.from_slug:
        src = os.path.join(REPO, "content", a.from_slug, "scenes.js")
        shutil.copy(src, os.path.join(work, "anim/scenes.js"))
    else:
        w("anim/scenes.js", SCENES_SKELETON if flat else open(os.path.join(TEMPLATE_LM if style == "lehrmittel" else TEMPLATE_3D, "scenes.js"), encoding="utf-8").read())
    w("anim/timeline.json", json.dumps({"fps": 30, "scenes": [{"id": f"S{i}", "start": (i - 1) * 5, "end": i * 5}
                                                             for i in range(1, 7)], "total": 30, "captions": []}, indent=2))
    sk = dict(SCRIPT_SKELETON, template="2d" if flat else "lehrmittel" if style == "lehrmittel" else "3d", voice=dict({k: CONFIG["voice"][k] for k in ("provider", "voice_id", "model")}, voice_id=next_voice(a.slug)))
    w("script/script.json", json.dumps(sk, ensure_ascii=False, indent=2) + "\n")
    w("script/narration_tags.txt", "")
    w("sfx/make_sfx.py", SFX_SKELETON.replace("TRACK", next_music()))
    print(f"voice: {sk['voice']['voice_id']} (the two voices take turns)")
    print(f"created {work}\nnext: write script/script.json + script/narration_tags.txt, then "
          f"python3 pipeline/reel.py voice {os.path.relpath(work)}")


def narration(work):
    """narration_tags.txt (with tags) or the scenes' vo joined; checks it matches the script"""
    sc = json.load(open(W(work, "script/script.json"), encoding="utf-8"))
    vo = " ".join(s["vo"].strip() for s in sc["scenes"])
    p = W(work, "script/narration_tags.txt")
    txt = open(p, encoding="utf-8").read().strip() if os.path.exists(p) else ""
    if not txt:
        txt = vo
        open(p, "w", encoding="utf-8").write(txt + "\n")
    plain = re.sub(r"\s{2,}", " ", re.sub(r"\[[^\]]+\]\s*", "", txt)).strip()
    if plain != vo:
        sys.exit("narration_tags.txt without tags must equal the scenes' vo joined by spaces:\n"
                 f"  tags-free: {plain}\n  scenes:    {vo}")
    open(W(work, "script/narration.txt"), "w", encoding="utf-8").write(vo + "\n")
    return p, vo


def script_voice(work):
    """voice that reel.py new wrote into the script (only names from the rotation count)"""
    v = (json.load(open(W(work, "script/script.json"), encoding="utf-8")).get("voice") or {}).get("voice_id")
    return v if v in (CONFIG["voice"].get("rotation") or []) else None


def cmd_voice(a):
    p, vo = narration(a.work)
    words = len(vo.split())
    print(f"{words} words, expected about {words / 2.4:.1f} s of speech")
    v = CONFIG["voice"]
    if a.local:                              # free local voice instead of the owner's choice (only when Gemini is down for hours)
        v = next(x for x in (v, v.get("fallback") or {}) if x.get("provider") == "qwen3-local")
    out = W(a.work, "el", a.take)
    cmd = ["python3", os.path.join(PIPE, "gem_tts.py"), "--text-file", p, "--out", out,
           "--voice", a.voice or script_voice(a.work) or v["voice_id"], "--model", a.model or v["model"]]
    pin_file = out + ".pins.json"            # pins belong to one recording
    pins = json.load(open(pin_file, encoding="utf-8")) if a.align_only and os.path.exists(pin_file) else []
    for pin in a.pin or []:
        snip = pin.rpartition("=")[0]
        pins = [x for x in pins if x.rpartition("=")[0] != snip] + [pin]
    if pins:
        json.dump(pins, open(pin_file, "w", encoding="utf-8"), ensure_ascii=False)
    elif os.path.exists(pin_file):
        os.remove(pin_file)
    for pin in pins:
        cmd += ["--pin", pin]
    if a.align_only:
        cmd.append("--align-only")
    elif v.get("provider") == "gemini" and v.get("max_pause"):
        cmd += ["--max-pause", str(v["max_pause"])]
    if v.get("provider") == "qwen3-local" and not a.voice and not a.model:      # free local voice: record first, then only align
        if not a.align_only:
            run(["python3", os.path.join(PIPE, "qwen_tts.py"), "--text-file", p, "--out", out] + (["--seed", str(a.seed)] if a.seed is not None else []))
            cmd.append("--align-only")
        cmd[cmd.index("--model") + 1] = v["model"]; run(cmd)
        run(["python3", os.path.join(PIPE, "check_voice.py"), out + ".wav", "--ref-file", p, "--dnsmos"], check=False)
        return
    r = run(cmd, check=False)
    if r.returncode != 0 and not a.model and v.get("model_fallback") and not a.align_only:
        print("main model failed, trying", v["model_fallback"])
        cmd[cmd.index("--model") + 1] = v["model_fallback"]
        run(cmd)
    elif r.returncode != 0:
        sys.exit(r.returncode)
    run(["python3", os.path.join(PIPE, "words.py"), a.work, "--take", a.take], check=False)      # exact word times instead of the estimate
    run(["python3", os.path.join(PIPE, "check_voice.py"), out + ".wav", "--ref-file", p, "--dnsmos"], check=False)


def cmd_timeline(a):
    run(["python3", os.path.join(PIPE, "assemble_single.py"), f"el/{a.take}", "script/script.json"],
        cwd=os.path.abspath(a.work))


def cmd_scenecheck(a):
    """Whisper every scene's slice of the take: does each scene hold exactly its own sentences?"""
    sys.path.insert(0, PIPE)
    import difflib
    import sherpa_onnx
    from check_voice import fetch_models, load16k, words, TAG
    tl = json.load(open(W(a.work, "anim/timeline.json"), encoding="utf-8"))
    sc = json.load(open(W(a.work, "script/script.json"), encoding="utf-8"))["scenes"]
    lead = 0.25
    af = W(a.work, "anim/audio.json")
    if os.path.exists(af):
        lead = float(json.load(open(af, encoding="utf-8"))[0].get("at", lead))
    wd, _ = fetch_models()
    rec = sherpa_onnx.OfflineRecognizer.from_whisper(
        encoder=os.path.join(wd, "turbo-encoder.int8.onnx"), decoder=os.path.join(wd, "turbo-decoder.int8.onnx"),
        tokens=os.path.join(wd, "turbo-tokens.txt"), language="de", task="transcribe", num_threads=4)
    x = load16k(W(a.work, "el", a.take + ".wav"))
    bad = 0
    for s_, ref in zip(tl["scenes"], sc):
        i0 = max(0, int((s_["start"] - lead) * 16000))
        i1 = min(len(x), int((s_["end"] - lead) * 16000))
        st = rec.create_stream()
        st.accept_waveform(16000, x[i0:i1])
        rec.decode_stream(st)
        hyp = st.result.text.strip()
        r, h = words(TAG.sub("", ref["vo"])), words(hyp)
        sm = difflib.SequenceMatcher(a=r, b=h, autojunk=False)
        errs = sum(max(i2 - i1_, j2 - j1) for op, i1_, i2, j1, j2 in sm.get_opcodes() if op != "equal")
        wer = errs / max(1, len(r))
        ok = wer <= 0.25
        bad += not ok
        print(f"{s_['id']} {s_['start']:6.2f}-{s_['end']:6.2f}  WER {wer:.2f}  {'ok' if ok else 'CHECK'}")
        print(f"     script: {TAG.sub('', ref['vo'])}\n     heard:  {hyp}")
    if bad:
        print(f"\n{bad} scene(s) do not hold their own sentences. Pauses in the take (s):")
        from gem_tts import silences
        print("  " + "  ".join(f"{p0:.2f}-{p1:.2f}" for p0, p1 in silences(W(a.work, "el", a.take + ".raw.wav"), d=0.12)))
        print('Fix: reel.py voice WORK --align-only --pin "<last words of the sentence>.=<time inside the right pause>"')
        print("     then reel.py timeline WORK and scenecheck again.")
        sys.exit(1)
    print("scenecheck OK")


def cmd_stills(a):
    st = W(a.work, "stills")
    for f in os.listdir(st):
        if f.endswith(".png"):
            os.remove(os.path.join(st, f))
    tl = json.load(open(W(a.work, "anim/timeline.json"), encoding="utf-8"))
    if a.times:
        times = [float(x) for x in a.times.split(",")]
    else:                                     # 2 per scene + every transition
        times = []
        for s in tl["scenes"]:
            d = s["end"] - s["start"]
            times += [s["start"] + 0.3 * d, s["start"] + 0.75 * d]
        times += [s["start"] + 0.12 for s in tl["scenes"][1:]]
        times = sorted(round(t, 2) for t in times)
    # two browsers in parallel (own folders), then everything back into stills/
    half = (len(times) + 1) // 2
    jobs = []
    for i, part in enumerate(p for p in (times[:half], times[half:]) if p):
        sub = os.path.join(st, f"_{i}")
        os.makedirs(sub, exist_ok=True)
        cmd = ["node", "render.mjs", "--timeline", "timeline.json", "--stills", sub, "--times", ",".join(map(str, part))]
        jobs.append((sub, subprocess.Popen(cmd + (["--preview"] if a.fast else []), cwd=W(a.work, "anim"))))
    codes = [j.wait() for _, j in jobs]
    for sub, _ in jobs:
        for f in os.listdir(sub):
            os.replace(os.path.join(sub, f), os.path.join(st, f))
        os.rmdir(sub)
    if any(codes):
        sys.exit(f"stills: render.mjs failed {codes}")
    contact_sheet(st, sorted((f for f in os.listdir(st) if f.startswith("t_") and f.endswith(".png")),
                             key=lambda f: float(f[2:-4])), cols=a.cols, w=a.width)


def contact_sheet(st, files, cols=6, w=270):
    from PIL import Image, ImageDraw
    h = int(w * 1920 / 1080)
    rows = -(-len(files) // cols)
    sheet = Image.new("RGB", (cols * w, rows * (h + 26)), (20, 20, 20))
    d = ImageDraw.Draw(sheet)
    for i, f in enumerate(files):
        im = Image.open(os.path.join(st, f)).convert("RGB").resize((w, h))
        x, y = (i % cols) * w, (i // cols) * (h + 26)
        sheet.paste(im, (x, y + 26))
        d.text((x + 6, y + 6), f[2:-4] + " s", fill=(255, 220, 120))
    out = os.path.join(st, "sheet.png")
    sheet.save(out)
    print("contact sheet:", out)


def cmd_render(a):
    run(["node", "render.mjs", "--timeline", "timeline.json", "--out", W(a.work, "out/video_noaudio.mp4")],
        cwd=W(a.work, "anim"))


def cmd_sfx(a):
    run(["python3", W(a.work, "sfx/make_sfx.py")], cwd=os.path.abspath(a.work))


def cmd_mux(a):
    env = {"REEL_WORK": os.path.abspath(a.work)}
    have_bed = os.path.exists(W(a.work, "sfx/bed.wav"))
    if have_bed:
        run(["python3", os.path.join(PIPE, "assemble.py"), "mux"],
            env=dict(env, BED="sfx/bed.wav", BED_GAIN=str(a.bed_gain), REEL_OUT="out/reel.mp4"))
    run(["python3", os.path.join(PIPE, "assemble.py"), "mux"],
        env=dict(env, BED="", REEL_OUT="out/reel_ohne_musik.mp4" if have_bed else "out/reel.mp4"))


def cmd_cover(a):
    tl = json.load(open(W(a.work, "anim/timeline.json"), encoding="utf-8"))
    tl["captions"] = []
    tl["cover"] = True        # title 70 px lower: the 3:4 grid crop starts at y = 240
    json.dump(tl, open(W(a.work, "anim/timeline_cover.json"), "w", encoding="utf-8"), ensure_ascii=False)
    png = W(a.work, "out/cover.png")
    run(["node", "render.mjs", "--timeline", "timeline_cover.json", "--still", str(a.t), "--out", png],
        cwd=W(a.work, "anim"))
    run(["ffmpeg", "-v", "error", "-y", "-i", png, "-q:v", "2", W(a.work, "out/cover.jpg")])
    print("cover:", W(a.work, "out/cover.jpg"))


def cmd_verify(a):
    reel = W(a.work, "out/reel.mp4")
    pr = json.loads(subprocess.run(["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", reel],
                                   capture_output=True, text=True, check=True).stdout)
    v = next(s for s in pr["streams"] if s["codec_type"] == "video")
    au = next(s for s in pr["streams"] if s["codec_type"] == "audio")
    dur = float(pr["format"]["duration"])
    mb = int(pr["format"]["size"]) / 1e6
    print(f"video {v['width']}x{v['height']} {v['codec_name']} {v['r_frame_rate']} fps, audio {au['codec_name']} "
          f"{au['sample_rate']} Hz, {dur:.2f} s, {mb:.1f} MB")
    problems = []
    if (v["width"], v["height"]) != (1080, 1920):
        problems.append("not 1080x1920")
    if not 3 <= dur <= 90:
        problems.append("length outside 3..90 s")
    lo = subprocess.run(["ffmpeg", "-hide_banner", "-i", reel, "-af", "ebur128=peak=true", "-f", "null", "-"],
                        capture_output=True, text=True).stderr
    m = re.findall(r"I:\s+(-?[\d.]+) LUFS", lo)
    if m:
        print(f"integrated loudness {m[-1]} LUFS (target about -14 to -16)")
        if not -17.5 <= float(m[-1]) <= -12.5:
            problems.append("loudness off")
    tp = re.findall(r"Peak:\s+(-?[\d.]+) dBFS", lo)
    if tp:
        print(f"true peak {tp[-1]} dBFS (must stay below 0)")
        if float(tp[-1]) > -0.1:
            problems.append("true peak above 0 dBFS: a click or distortion")
    cuts = ",".join(str(round(s_["end"], 2)) for s_ in json.load(open(W(a.work, "anim/timeline.json"), encoding="utf-8"))["scenes"][:-1])
    r = run(["python3", os.path.join(PIPE, "check_voice.py"), reel, "--ref-file", W(a.work, "script/narration_tags.txt"),
             "--cuts", cuts],
            check=False)
    if r.returncode:
        problems.append("Whisper: transcript differs (check the listed words)")
    r = run(["python3", os.path.join(PIPE, "check_lines.py"), reel, "--step", "6", "--limit", "4"], check=False)
    if r.returncode:
        problems.append("stray 1-px lines (pipeline/check_lines.py --fix, then mux again)")
    print("OK" if not problems else "PROBLEMS: " + "; ".join(problems))


def cmd_save(a):
    work = os.path.abspath(a.work)
    slug = os.path.basename(work.rstrip("/"))
    dst = os.path.join(REPO, "content", slug)
    os.makedirs(dst, exist_ok=True)
    pairs = [("script/script.json", "script_de.json"), ("script/narration.txt", "narration.txt"),
             ("script/narration_tags.txt", "narration_tags.txt"), ("anim/scenes.js", "scenes.js"),
             ("anim/timeline.json", "timeline_de.json"), ("sfx/make_sfx.py", "make_sfx.py"),
             ("out/caption.txt", "caption_de.txt")]
    for s, d in pairs:
        if os.path.exists(os.path.join(work, s)):
            shutil.copy(os.path.join(work, s), os.path.join(dst, d))
    print("saved to", dst)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    p = sub.add_parser("new"); p.add_argument("slug"); p.add_argument("--from", dest="from_slug",
                                                                   help="start from content/<slug>/scenes.js")
    p.add_argument("--flat", action="store_true", help="old 2D canvas template instead of 3D")
    p.add_argument("--style", choices=["lehrmittel", "studio"], default="lehrmittel", help="lehrmittel = painted models on a school desk, stop motion (default); studio = dark 3D studio (car parts)")
    p.add_argument("--force", action="store_true"); p.set_defaults(f=cmd_new)
    p = sub.add_parser("voice"); p.add_argument("work"); p.add_argument("--voice"); p.add_argument("--model")
    p.add_argument("--take", default="take"); p.add_argument("--align-only", action="store_true")
    p.add_argument("--seed", type=int, help="qwen3-local: another seed = another reading of the same voice")
    p.add_argument("--local", action="store_true", help="use the free local fallback voice (Qwen3-TTS) from config.json")
    p.add_argument("--pin", action="append", help='"Textstück.=Sekunde" (nur mit --align-only sinnvoll)'); p.set_defaults(f=cmd_voice)
    p = sub.add_parser("scenecheck"); p.add_argument("work"); p.add_argument("--take", default="take")
    p.set_defaults(f=cmd_scenecheck)
    p = sub.add_parser("timeline"); p.add_argument("work"); p.add_argument("--take", default="take"); p.set_defaults(f=cmd_timeline)
    p = sub.add_parser("stills"); p.add_argument("work"); p.add_argument("--times"); p.add_argument("--fast", action="store_true", help="half size")
    p.add_argument("--cols", type=int, default=5); p.add_argument("--width", type=int, default=400); p.set_defaults(f=cmd_stills)
    for name, fn in (("render", cmd_render), ("sfx", cmd_sfx), ("verify", cmd_verify), ("save", cmd_save)):
        p = sub.add_parser(name); p.add_argument("work"); p.set_defaults(f=fn)
    p = sub.add_parser("mux"); p.add_argument("work"); p.add_argument("--bed-gain", type=float, default=2.2); p.set_defaults(f=cmd_mux)
    p = sub.add_parser("cover"); p.add_argument("work"); p.add_argument("--t", type=float, default=2.5); p.set_defaults(f=cmd_cover)
    a = ap.parse_args()
    a.f(a)


if __name__ == "__main__":
    main()
