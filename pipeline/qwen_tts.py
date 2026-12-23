#!/usr/bin/env python3
"""qwen_tts.py --text-file narration.txt --out WORK/el/take [--seed 7] [--instruct "..."] [--max-pause 0.36] | --setup

Free local narration with Qwen3-TTS VoiceDesign (Apache-2.0) through audio.cpp (compiled C++, CPU, no key, no quota).
The voice is described in words (config.json -> voice.instruct), no real person's voice is copied.
Writes OUT.full.wav (as spoken), OUT.raw.wav (long pauses shortened by tighten.py, speech untouched), OUT.wav (48 kHz, -16 LUFS);
the time stamps come from `gem_tts.py --align-only` (reel.py voice does both).
--setup: builds the program and loads the model if they are missing (new container: ~5 min build + 2.6 GB). Both are pinned:
the source by commit, the model by SHA-256."""
import argparse, hashlib, json, os, re, subprocess, sys
PIPE = os.path.dirname(os.path.abspath(__file__)); REPO = os.path.dirname(PIPE)
LAB = os.environ.get("VOICELAB", os.path.join(REPO, "work", "voicelab"))
SRC, COMMIT = os.path.join(LAB, "src", "audio.cpp"), "d7d8dd26f5e9edd43098678ed2e7f88524ee58e5"
BIN = os.path.join(SRC, "build", "linux-cpu-release", "bin", "audiocpp_cli")
REL = "Qwen3-TTS-12Hz-1.7B-VoiceDesign-GGUF/qwen3-tts-12hz-1.7b-voicedesign-q8_0.gguf"
MODEL = os.path.join(LAB, "models", "audio-cpp_audio.cpp-gguf", REL)
URL = "https://huggingface.co/audio-cpp/audio.cpp-gguf/resolve/main/" + REL
SHA = "b86e03d1d2077bbaed157ab7a7fc646c3e309e69afa52c5e1c86b622b4715057"
TAG = re.compile(r"\[[^\]]+\]\s*")


def setup():
    if not os.path.exists(BIN):
        if not os.path.isdir(os.path.join(SRC, ".git")):
            os.makedirs(SRC, exist_ok=True)
            for c in (["init", "-q"], ["remote", "add", "origin", "https://github.com/0xShug0/audio.cpp.git"]):
                subprocess.run(["git", "-C", SRC] + c, check=True)
        subprocess.run(["git", "-C", SRC, "fetch", "-q", "--depth", "1", "origin", COMMIT], check=True)
        subprocess.run(["git", "-C", SRC, "checkout", "-q", COMMIT], check=True)
        subprocess.run(["git", "-C", SRC, "submodule", "update", "-q", "--init", "--recursive", "--depth", "1"], check=True)
        subprocess.run(["bash", "scripts/build_linux.sh", "--deployment-build", "--backend", "cpu", "--model-set", "custom", "--models", "qwen3_tts",
                        "--target", "audiocpp_cli"], cwd=SRC, check=True)
    if not os.path.exists(MODEL):
        os.makedirs(os.path.dirname(MODEL), exist_ok=True); part = MODEL + ".part"
        subprocess.run(["curl", "-fL", "--retry", "4", "-C", "-", "-sS", "-o", part, URL], check=True)
        h = hashlib.sha256()
        with open(part, "rb") as f:
            for b in iter(lambda: f.read(1 << 24), b""): h.update(b)
        if h.hexdigest() != SHA:
            os.remove(part); sys.exit("model file does not match the pinned SHA-256, deleted")
        os.rename(part, MODEL)


def main():
    v = json.load(open(os.path.join(REPO, "config.json"), encoding="utf-8"))["voice"]; q = next((x for x in (v, v.get("fallback") or {}) if x.get("provider") == "qwen3-local"), {})
    ap = argparse.ArgumentParser(); ap.add_argument("--text-file"); ap.add_argument("--out"); ap.add_argument("--setup", action="store_true")
    ap.add_argument("--seed", type=int, default=q.get("seed", 7)); ap.add_argument("--instruct", default=q.get("instruct", "")); ap.add_argument("--max-pause", type=float, default=q.get("max_pause", .36))
    ap.add_argument("--threads", type=int, default=max(1, (os.cpu_count() or 4) - 1)); a = ap.parse_args(); setup()
    if a.setup: return print("ready:", BIN)
    if not (a.text_file and a.out and a.instruct): sys.exit("--text-file, --out and a voice description (--instruct or config.json) are needed")
    text = re.sub(r"\s+", " ", TAG.sub("", open(a.text_file, encoding="utf-8").read())).strip(); full = a.out + ".full.wav"
    r = subprocess.run([BIN, "--backend", "cpu", "--threads", str(a.threads), "--task", "vdes", "--family", "qwen3_tts", "--model", MODEL, "--language", "de",
                        "--instruct", a.instruct, "--text", text, "--seed", str(a.seed), "--out", full], capture_output=True, text=True)
    if r.returncode or not os.path.exists(full): sys.exit(f"voice failed: {(r.stdout + r.stderr)[-800:]}")
    subprocess.run([sys.executable, os.path.join(PIPE, "tighten.py"), full, a.out + ".raw.wav", "--max", str(a.max_pause)], check=True)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", a.out + ".raw.wav", "-ac", "1", "-ar", "48000", "-af", "highpass=f=70,loudnorm=I=-16:TP=-1.5:LRA=11", a.out + ".wav"], check=True)


if __name__ == "__main__":
    main()
