#!/usr/bin/env python3
"""Hand a finished video to the TikTok upload workflow.

  python3 pipeline/outbox.py out/reel.mp4 2026-12-19-turbo [caption.txt]

Pushes a new branch outbox/<slug> = main + the MP4 (and caption.txt) in the root. The push starts the
GitHub workflow "TikTok hochladen", which puts the video into the TikTok inbox as a draft and then
deletes the branch again. The branch must be based on main: GitHub only runs push workflows that
exist in the pushed commit (an orphan branch with just the video started nothing).
(Releases and workflow dispatch are not reachable from the cloud session; a plain git push is.)
"""
import os, shutil, subprocess, sys, tempfile

REMOTE = "https://github.com/bennydeines/reel-factory"


def run(*a, cwd):
    subprocess.run(a, cwd=cwd, check=True)


def main():
    if len(sys.argv) < 3:
        sys.exit(__doc__)
    video, slug = sys.argv[1], sys.argv[2]
    caption = sys.argv[3] if len(sys.argv) > 3 else None
    branch = "outbox/" + slug
    d = tempfile.mkdtemp(prefix="outbox-")
    try:
        run("git", "init", "-q", cwd=d)
        run("git", "fetch", "-q", "--depth", "1", REMOTE, "main", cwd=d)
        run("git", "checkout", "-q", "-b", branch, "FETCH_HEAD", cwd=d)
        name = os.path.basename(video)
        shutil.copy(video, os.path.join(d, name))
        files = [name]
        if caption:
            shutil.copy(caption, os.path.join(d, "caption.txt"))
            files.append("caption.txt")
        run("git", "add", "-f", *files, cwd=d)
        run("git", "-c", "user.name=reel-factory", "-c", "user.email=reel-factory@users.noreply.github.com",
            "commit", "-q", "-m", f"Outbox {slug}", cwd=d)
        run("git", "push", "-q", "-f", REMOTE, f"HEAD:refs/heads/{branch}", cwd=d)
        print(f"pushed {branch} -> GitHub workflow 'TikTok hochladen' starts")
    finally:
        shutil.rmtree(d, ignore_errors=True)


if __name__ == "__main__":
    main()
