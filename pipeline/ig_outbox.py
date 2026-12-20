#!/usr/bin/env python3
"""Hand a finished Reel to the Instagram workflow.

  python3 pipeline/ig_outbox.py out/reel.mp4 2026-12-20-airbag caption.txt [--cover cover.jpg]
          [--mode check | --mode publish --approved]

1. The video (and cover) go to the PUBLIC repo reel-factory-site, branch media-<slug>.
   Instagram (Instagram Login) only takes videos from a public URL. A workflow in
   reel-factory-site deletes media-* branches after 3 days.
2. The script checks that the raw URL answers with the right size.
3. Branch ig-outbox/<slug> (= main + ig-outbox/post.json + caption.txt) is pushed to reel-factory.
   It must be based on main: GitHub only runs push workflows that exist in the pushed commit.
   The workflow "Instagram Reel" then creates the container and (only in publish mode) posts it.

mode check (default): Instagram fetches and checks the video, nothing is published.
mode publish needs --approved: use it only after the human approved this exact video and caption.
"""
import argparse, json, os, shutil, subprocess, sys, tempfile, time, urllib.request

MAIN_REMOTE = "https://github.com/bennydeines/reel-factory"
SITE_REMOTE = "https://github.com/bennydeines/reel-factory-site"
RAW = "https://raw.githubusercontent.com/bennydeines/reel-factory-site/{branch}/{name}"
BOT = ["-c", "user.name=reel-factory", "-c", "user.email=reel-factory@users.noreply.github.com"]


def git(*a, cwd):
    subprocess.run(["git", *a], cwd=cwd, check=True)


def push_media(video, cover, slug):
    branch = f"media-{slug}"
    d = tempfile.mkdtemp(prefix="igmedia-")
    try:
        git("init", "-q", cwd=d)
        git("checkout", "-q", "--orphan", branch, cwd=d)
        shutil.copy(video, os.path.join(d, "reel.mp4"))
        if cover:
            shutil.copy(cover, os.path.join(d, "cover.jpg"))
        git("add", "-A", cwd=d)
        git(*BOT, "commit", "-q", "-m", f"Media {slug}", cwd=d)
        git("push", "-q", "-f", SITE_REMOTE, f"HEAD:refs/heads/{branch}", cwd=d)
    finally:
        shutil.rmtree(d, ignore_errors=True)
    return branch


def check_url(url, size, tries=12):
    for i in range(tries):
        try:
            req = urllib.request.Request(url, method="HEAD")
            with urllib.request.urlopen(req, timeout=30) as r:
                n = int(r.headers.get("Content-Length", -1))
                if n == size:
                    print(f"public URL ok ({n} bytes, {r.headers.get('Content-Type')}): {url}")
                    return
                print(f"size {n} != {size}, waiting")
        except Exception as e:                       # raw CDN needs a moment after the push
            print(f"not reachable yet ({e}), waiting")
        time.sleep(5)
    sys.exit(f"public URL does not deliver the file: {url}")


def push_trigger(slug, post, caption):
    branch = f"ig-outbox/{slug}"
    d = tempfile.mkdtemp(prefix="igout-")
    try:
        git("init", "-q", cwd=d)
        git("fetch", "-q", "--depth", "1", MAIN_REMOTE, "main", cwd=d)
        git("checkout", "-q", "-b", branch, "FETCH_HEAD", cwd=d)
        os.makedirs(os.path.join(d, "ig-outbox"), exist_ok=True)
        json.dump(post, open(os.path.join(d, "ig-outbox/post.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=2)
        shutil.copy(caption, os.path.join(d, "ig-outbox/caption.txt"))
        git("add", "ig-outbox", cwd=d)
        git(*BOT, "commit", "-q", "-m", f"Instagram {post['mode']}: {slug}", cwd=d)
        git("push", "-q", "-f", MAIN_REMOTE, f"HEAD:refs/heads/{branch}", cwd=d)
    finally:
        shutil.rmtree(d, ignore_errors=True)
    return branch


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("video")
    ap.add_argument("slug")
    ap.add_argument("caption")
    ap.add_argument("--cover")
    ap.add_argument("--mode", choices=["check", "publish"], default="check")
    ap.add_argument("--approved", action="store_true", help="required for --mode publish")
    a = ap.parse_args()
    if a.mode == "publish" and not a.approved:
        sys.exit("publish needs --approved (only after the human approved video + caption)")
    slug = "".join(c for c in a.slug if c.isalnum() or c in "-_.")
    if len(open(a.caption, encoding="utf-8").read()) > 2200:
        sys.exit("caption longer than 2200 characters")
    branch = push_media(a.video, a.cover, slug)
    check_url(RAW.format(branch=branch, name="reel.mp4"), os.path.getsize(a.video))
    post = {"mode": a.mode, "video_url": RAW.format(branch=branch, name="reel.mp4"), "share_to_feed": True}
    if a.cover:
        post["cover_url"] = RAW.format(branch=branch, name="cover.jpg")
    t = push_trigger(slug, post, a.caption)
    print(f"pushed {t} -> workflow 'Instagram Reel' ({a.mode}); result: content/instagram/{slug}.json on main")


if __name__ == "__main__":
    main()
