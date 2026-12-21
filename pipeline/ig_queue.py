#!/usr/bin/env python3
"""Instagram queue: approved reels are published at the next free time slot by GitHub Actions.

  python3 pipeline/ig_queue.py approve <date-slug> [--at "2026-12-21 18:00" | --now] [--caption-file F]
      config.json approval "manual": ONLY after the owner approved exactly this video and caption.
      approval "auto" (owner's standing approval, 2026-12-21): for reels made by this pipeline that passed
      `reel.py verify` and the check run, after the video was sent to the owner in chat. "Stopp" -> cancel.
      Needs a successful check run
      (content/instagram/<date-slug>.json, status FINISHED; made by pipeline/ig_outbox.py --mode check).
      Writes queue/instagram/<date-slug>.json; commit + push it to main -> workflow "Instagram-Warteschlange".
  python3 pipeline/ig_queue.py list
  python3 pipeline/ig_queue.py cancel <date-slug>        # take it out before it is published
  python3 pipeline/ig_queue.py due                       # (Actions) slugs whose time has come
  python3 pipeline/ig_queue.py publish <date-slug>       # (Actions, env IG_TOKEN) publish one item

Slots: config.json instagram.slots (local times, Europe/Berlin), default 12:00 and 18:00.
The video stays at its public URL in reel-factory-site for 3 days (media-* cleanup), so approve
within 2 days of the check or run the check again.
"""
import argparse, datetime, json, os, subprocess, sys, tempfile, time, urllib.request
from zoneinfo import ZoneInfo

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
QDIR = os.path.join(REPO, "queue", "instagram")
_CONFIG = json.load(open(os.path.join(REPO, "config.json"), encoding="utf-8"))
AUTO = _CONFIG.get("approval") == "auto"
CFG = _CONFIG.get("instagram", {})
TZ = ZoneInfo(CFG.get("timezone", "Europe/Berlin"))
SLOTS = CFG.get("slots", ["12:00", "18:00"])
UTC = datetime.timezone.utc


def now():
    return datetime.datetime.now(UTC)


def iso(dt):
    return dt.astimezone(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")


def parse(s):
    return datetime.datetime.strptime(s, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=UTC)


def items():
    out = []
    if os.path.isdir(QDIR):
        for f in sorted(os.listdir(QDIR)):
            if f.endswith(".json"):
                out.append(json.load(open(os.path.join(QDIR, f), encoding="utf-8")))
    return out


def next_slot(taken):
    t0 = now() + datetime.timedelta(minutes=20)
    day = t0.astimezone(TZ).date()
    for _ in range(30):
        for s in SLOTS:
            h, m = map(int, s.split(":"))
            dt = datetime.datetime(day.year, day.month, day.day, h, m, tzinfo=TZ)
            if dt >= t0 and iso(dt) not in taken:
                return dt
        day += datetime.timedelta(days=1)
    raise SystemExit("no free slot in 30 days")


def cmd_approve(a):
    slug = a.slug
    check = os.path.join(REPO, "content", "instagram", f"{slug}.json")
    if not os.path.exists(check):
        sys.exit(f"no check result {check}: run pipeline/ig_outbox.py ... --mode check first")
    st = json.load(open(check, encoding="utf-8"))
    if st.get("status_code") != "FINISHED" or st.get("mode") != "check":
        sys.exit(f"check result is not a finished check: {st.get('mode')} {st.get('status_code')} {st.get('result')}")
    cap_file = a.caption_file or os.path.join(REPO, "content", slug, "caption_de.txt")
    caption = open(cap_file, encoding="utf-8").read().strip()
    if "KI" not in caption:
        sys.exit("caption has no AI notice (e.g. 'Animation und Stimme KI-generiert.')")
    taken = {i["publish_at"] for i in items() if i.get("status") == "approved" and i["slug"] != slug}
    if a.now:
        when = now()
    elif a.at:
        when = datetime.datetime.strptime(a.at, "%Y-%m-%d %H:%M").replace(tzinfo=TZ)
    else:
        when = next_slot(taken)
    item = {"slug": slug, "status": "approved", "publish_at": iso(when),
            "publish_at_local": when.astimezone(TZ).strftime("%Y-%m-%d %H:%M"),
            "video_url": st["video_url"], "share_to_feed": True, "caption": caption,
            "approved": {"at": iso(now()), "by": "owner" if a.note or not AUTO else "owner (standing approval)",
                         "note": a.note or ("Dauerfreigabe des Besitzers vom 21.12.2026" if AUTO else "Freigabe durch den Besitzer")}}
    cover = st["video_url"].rsplit("/", 1)[0] + "/cover.jpg"
    if head(cover):
        item["cover_url"] = cover
    os.makedirs(QDIR, exist_ok=True)
    json.dump(item, open(os.path.join(QDIR, f"{slug}.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=2)
    print(f"queued {slug} for {item['publish_at_local']} ({TZ.key}); commit + push queue/instagram/{slug}.json")


def cmd_list(_):
    for i in items():
        print(f"{i.get('publish_at_local', i['publish_at']):17s} {i['status']:10s} {i['slug']}  {i.get('permalink', '')}")


def cmd_cancel(a):
    p = os.path.join(QDIR, f"{a.slug}.json")
    i = json.load(open(p, encoding="utf-8"))
    if i["status"] != "approved":
        sys.exit(f"status is {i['status']}, nothing to cancel")
    i["status"] = "cancelled"
    json.dump(i, open(p, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
    print("cancelled", a.slug)


def cmd_due(a):
    """approved items due now, or within --within minutes (sorted by time)"""
    lim = now() + datetime.timedelta(minutes=a.within)
    for i in sorted(items(), key=lambda i: i["publish_at"]):
        if i.get("status") == "approved" and parse(i["publish_at"]) <= lim:
            print(i["slug"])


def cmd_wait(a):
    """sleep until the item's publish time (GitHub's hourly schedule often runs hours late)"""
    i = json.load(open(os.path.join(QDIR, f"{a.slug}.json"), encoding="utf-8"))
    sec = (parse(i["publish_at"]) - now()).total_seconds()
    if sec > 0:
        print(f"{a.slug}: waiting {sec / 60:.0f} min until {i.get('publish_at_local', i['publish_at'])}", flush=True)
        time.sleep(sec)


def cmd_relay(a):
    """seconds the workflow should sleep before it starts its own next run (workflow_dispatch), or 'none'.
    The next run should start --lead minutes before the earliest future approved item, so that its
    'due --within' window catches it; never sleep longer than --budget seconds (job time limit)."""
    fut = [parse(i["publish_at"]) for i in items() if i.get("status") == "approved" and parse(i["publish_at"]) > now()]
    if not fut:
        print("none")
        return
    sec = (min(fut) - datetime.timedelta(minutes=a.lead) - now()).total_seconds()
    print(int(max(0, min(sec, a.budget))))


def cmd_state(a):
    p = os.path.join(QDIR, f"{a.slug}.json")
    print(json.load(open(p, encoding="utf-8")).get("status", "missing") if os.path.exists(p) else "missing")


def head(url):
    try:
        with urllib.request.urlopen(urllib.request.Request(url, method="HEAD"), timeout=30) as r:
            return r.status == 200
    except Exception:
        return False


def cmd_publish(a):
    p = os.path.join(QDIR, f"{a.slug}.json")
    i = json.load(open(p, encoding="utf-8"))
    res_path = os.path.join(REPO, "content", "instagram", f"{a.slug}.json")
    if i.get("status") != "approved":
        sys.exit(f"{a.slug}: status {i.get('status')}, not publishing")
    if os.path.exists(res_path) and json.load(open(res_path, encoding="utf-8")).get("result") == "published":
        i["status"] = "published"
        json.dump(i, open(p, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
        sys.exit(f"{a.slug}: already published, queue item corrected")
    if not head(i["video_url"]):
        i.update(status="error", error="video URL no longer reachable: run ig_outbox.py --mode check again")
    else:
        with tempfile.TemporaryDirectory() as d:
            post = {k: i[k] for k in ("video_url", "cover_url", "share_to_feed") if k in i}
            json.dump(post, open(os.path.join(d, "post.json"), "w"))
            open(os.path.join(d, "caption.txt"), "w", encoding="utf-8").write(i["caption"])
            r = subprocess.run(["python3", os.path.join(REPO, "pipeline", "instagram.py"), "reel", "--post",
                                os.path.join(d, "post.json"), "--caption-file", os.path.join(d, "caption.txt"),
                                "--publish", "--status-out", res_path])
        res = json.load(open(res_path, encoding="utf-8")) if os.path.exists(res_path) else {}
        if r.returncode == 0 and res.get("result") == "published":
            i.update(status="published", published_at=iso(now()), permalink=res.get("permalink"),
                     media_id=res.get("media_id"))
            log_posted(a.slug, res.get("permalink") or res.get("media_id"))
        else:
            i.update(status="error", error=res.get("error", f"instagram.py exit {r.returncode}"))
    json.dump(i, open(p, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
    print(a.slug, i["status"], i.get("permalink") or i.get("error", ""))
    if i["status"] != "published":
        sys.exit(1)


def log_posted(slug, link):
    p = os.path.join(REPO, "content", "log.json")
    log = json.load(open(p, encoding="utf-8"))
    for e in log:
        if f"{e.get('date')}-{e.get('slug')}" == slug:
            e["status"] = "auf Instagram veröffentlicht (API, nach Freigabe)"
            e["posted"] = dict(e.get("posted") or {}, instagram=link)
    json.dump(log, open(p, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
    open(p, "a", encoding="utf-8").write("\n")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    p = sub.add_parser("approve"); p.add_argument("slug"); p.add_argument("--at"); p.add_argument("--now", action="store_true")
    p.add_argument("--caption-file"); p.add_argument("--note"); p.set_defaults(f=cmd_approve)
    sub.add_parser("list").set_defaults(f=cmd_list)
    p = sub.add_parser("cancel"); p.add_argument("slug"); p.set_defaults(f=cmd_cancel)
    p = sub.add_parser("due"); p.add_argument("--within", type=float, default=0, help="Minuten Vorlauf")
    p.set_defaults(f=cmd_due)
    p = sub.add_parser("wait"); p.add_argument("slug"); p.set_defaults(f=cmd_wait)
    p = sub.add_parser("state"); p.add_argument("slug"); p.set_defaults(f=cmd_state)
    p = sub.add_parser("relay"); p.add_argument("--lead", type=float, default=290, help="Minuten vor dem Termin")
    p.add_argument("--budget", type=float, default=20000, help="höchstens so viele Sekunden warten"); p.set_defaults(f=cmd_relay)
    p = sub.add_parser("publish"); p.add_argument("slug"); p.set_defaults(f=cmd_publish)
    a = ap.parse_args()
    a.f(a)


if __name__ == "__main__":
    main()
