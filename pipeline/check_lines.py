#!/usr/bin/env python3
"""Finds stray one-pixel lines across the picture (a raster fault of the browser canvas that is easy to miss in small stills).
Usage: check_lines.py VIDEO|FOLDER [--step 3] [--limit 3.0]      exit code 1 if lines were found
       check_lines.py VIDEO --fix OUT.mp4                        repairs them (row = mean of its neighbours), video track only
A line = one row that is darker or brighter than the row above AND below, which are equal, over at least 240 px."""
import argparse, glob, os, subprocess, sys
import numpy as np


def score(a, run=240):
    a = a.astype(np.float32)
    up, dn, nb = a[1:-1] - a[:-2], a[1:-1] - a[2:], np.abs(a[:-2] - a[2:])
    m = np.where((np.sign(up) == np.sign(dn)) & (nb < 6), np.sign(up) * np.minimum(abs(up), abs(dn)), 0)
    c = np.cumsum(np.pad(np.clip(m, -10, 10), ((0, 0), (1, 0))), 1)
    s = np.abs(c[:, run:] - c[:, :-run]) / run
    y, x = np.unravel_index(np.argmax(s), s.shape)
    return float(s[y, x]), int(y) + 1, int(x)


def frames(src, step):
    if os.path.isdir(src):
        from PIL import Image
        for f in sorted(glob.glob(src + "/*.png") + glob.glob(src + "/*.jpg")):
            yield os.path.basename(f), np.asarray(Image.open(f).convert("L"))
        return
    pr = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height,r_frame_rate",
                         "-of", "csv=p=0", src], capture_output=True, text=True, check=True).stdout.strip().split(",")
    w, h = int(pr[0]), int(pr[1]); n, d = map(int, pr[2].split("/"))
    p = subprocess.Popen(["ffmpeg", "-v", "error", "-i", src, "-vf", f"select=not(mod(n\\,{step}))", "-fps_mode", "passthrough",
                          "-f", "rawvideo", "-pix_fmt", "gray", "-"], stdout=subprocess.PIPE)
    i = 0
    while True:
        b = p.stdout.read(w * h)
        if len(b) < w * h:
            break
        yield f"{i * step * d / n:.2f}s", np.frombuffer(b, np.uint8).reshape(h, w)
        i += 1


def repair(a, limit, run=240):
    """a = luma plane (writable). Replaces the affected part of up to 6 rows, returns how many were changed"""
    n = 0
    for _ in range(6):
        s, y, x = score(a, run)
        if s < limit:
            break
        r, u, d = a[y].astype(np.int16), a[y - 1].astype(np.int16), a[y + 1].astype(np.int16)
        sg = np.sign(np.sum(np.sign(r[x:x + run] - u[x:x + run])))
        ok = (np.sign(r - u) == sg) & (np.sign(r - d) == sg) & (np.abs(u - d) < 14) & (np.abs(r - u) < 40)
        a[y][ok] = ((u + d + 1) // 2)[ok].astype(np.uint8)
        n += 1
    return n


def fix(src, out, limit):
    pr = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height,r_frame_rate",
                         "-of", "csv=p=0", src], capture_output=True, text=True, check=True).stdout.strip().split(",")
    w, h, fps = int(pr[0]), int(pr[1]), pr[2]
    size, hit = w * h * 3 // 2, 0
    # raw video loses the colour tags: read them and write them back, otherwise players show different colours
    tg = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=color_range,color_space,color_transfer,color_primaries",
                         "-of", "default=nw=1", src], capture_output=True, text=True, check=True).stdout
    tg = dict(x.split("=", 1) for x in tg.split() if "=" in x and not x.endswith("unknown"))
    col = [y for k, o in (("color_range", "-color_range"), ("color_space", "-colorspace"), ("color_transfer", "-color_trc"), ("color_primaries", "-color_primaries")) if k in tg for y in (o, tg[k])]
    d = subprocess.Popen(["ffmpeg", "-v", "error", "-i", src, "-f", "rawvideo", "-pix_fmt", "yuv420p", "-"], stdout=subprocess.PIPE)
    e = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "yuv420p", "-s", f"{w}x{h}", "-r", fps, *col, "-i", "-",
                          "-c:v", "libx264", "-preset", "medium", "-crf", "14", "-pix_fmt", "yuv420p", *col, "-movflags", "+faststart", out],
                         stdin=subprocess.PIPE)
    while True:
        b = d.stdout.read(size)
        if len(b) < size:
            break
        f = np.frombuffer(b, np.uint8).copy()
        hit += repair(f[:w * h].reshape(h, w), limit) > 0
        e.stdin.write(f.tobytes())
    e.stdin.close()
    if e.wait() or d.wait():
        sys.exit("ffmpeg failed")
    print(f"repaired {hit} frames -> {out}")


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("src"); ap.add_argument("--step", type=int, default=3); ap.add_argument("--limit", type=float, default=3.0)
    ap.add_argument("--fix", metavar="OUT")
    a = ap.parse_args()
    if a.fix:
        return fix(a.src, a.fix, 1.8)
    bad = [(n, *s) for n, f in frames(a.src, a.step) for s in [score(f)] if s[0] >= a.limit]
    for n, s, y, x in bad[:40]:
        print(f"line at {n}: row {y}, from x={x}, strength {s:.1f}")
    print("lines: none" if not bad else f"lines: {len(bad)} frames")
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
