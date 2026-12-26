#!/usr/bin/env python3
"""Trend radar: which topic from content/topics.json is worth a reel today?

  python3 pipeline/trends.py [--out content/trends] [--today 2026-12-21]

Signals (all free, official, no scraping of TikTok/Instagram):
  1. Wikipedia (de) page views of each topic's article, last 60 days, via the Wikimedia REST API:
     interest = views/day over the last 7 days, momentum = that / the 53 days before.
  2. Google Trends daily trending searches for Germany (official RSS feed): a topic gets a bonus
     when one of its keys appears in a trending search or its news headlines.
  3. Season: bonus in the months listed in the topic.
     Variety (owner's wish 2026-12-23: everything worth knowing, not only cars): +0.8 for a field that is not among
     the last 4 reels, -1.0 for a field that already has 2 or more of them.
  4. Own results: content/instagram/insights.json (written by `instagram.py insights`) -> views per
     category of our earlier reels; categories that did well get a bonus, weak ones a small malus.
Topics made in the last 120 days (content/log.json, slug ends with the topic id) are left out.
Writes <out>/latest.json and <out>/<date>.json. Runs in GitHub Actions (.github/workflows/trends.yml).
"""
import argparse, datetime, json, math, os, re, statistics, sys, time, urllib.error, urllib.parse, urllib.request
import xml.etree.ElementTree as ET

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA = "reel-factory-trend-radar/1.0 (automated daily job; python-urllib)"
WIKI = ("https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/de.wikipedia/all-access/user/"
        "{title}/daily/{start}/{end}")
GTRENDS = "https://trends.google.com/trending/rss?geo=DE"
HT = "{https://trends.google.com/trending/rss}"
CAR_WORDS = ["auto", "kfz", "pkw", "fahr", "reifen", "motor", "tesla", "bmw", "mercedes", "audi", "volkswagen", "vw ",
             "porsche", "opel", "ford", "toyota", "hyundai", "kia", "skoda", "seat", "renault", "byd", "e-auto",
             "elektroauto", "verbrenner", "benzin", "diesel", "sprit", "tank", "adac", "tüv", "blitzer", "führerschein",
             "stau", "autobahn", "unfall", "glätte", "glatteis", "schnee", "rückruf", "batterie", "akku", "formel 1",
             "f1", "grand prix", "maut", "parken", "werkstatt", "lkw", "bahn", "flug"]


def get(url, timeout=30, tries=4):
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/json, application/xml"})
    for k in range(tries):
        try:
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code not in (429, 500, 502, 503, 504) or k == tries - 1:
                raise
            wait = float(e.headers.get("Retry-After") or 0) or 5 * 2 ** k
            time.sleep(min(wait, 60))
        except (urllib.error.URLError, TimeoutError, OSError):
            if k == tries - 1:
                raise
            time.sleep(5 * 2 ** k)          # network hiccup (e.g. TLS handshake timeout)


def has_word(text, key):
    """key as a whole word (short keys) or as a word start (longer keys): 'esp' must not hit 'ESPN'"""
    pat = r"(?<![\wäöüß])" + re.escape(key) + (r"(?![\wäöüß])" if len(key) <= 3 else "")
    return re.search(pat, text) is not None


def wiki_views(title, today):
    end = today - datetime.timedelta(days=1)
    start = end - datetime.timedelta(days=59)
    url = WIKI.format(title=urllib.parse.quote(title.replace(" ", "_"), safe=""),
                      start=start.strftime("%Y%m%d00"), end=end.strftime("%Y%m%d00"))
    items = json.loads(get(url))["items"]
    v = [i["views"] for i in items]
    last7 = v[-7:]
    before = v[:-7] or [0]
    a7 = sum(last7) / max(1, len(last7))
    ab = sum(before) / max(1, len(before))
    return {"views_per_day_7d": round(a7, 1), "views_per_day_before": round(ab, 1),
            "momentum": round(a7 / ab, 2) if ab > 0 else None}


def google_trends():
    root = ET.fromstring(get(GTRENDS))
    out = []
    for it in root.iter("item"):
        news = [n.findtext(f"{HT}news_item_title") or "" for n in it.findall(f"{HT}news_item")]
        out.append({"title": it.findtext("title") or "", "traffic": it.findtext(f"{HT}approx_traffic") or "",
                    "news": [n for n in news if n][:3]})
    return out


def own_performance(topics):
    """views per category of our own reels (matched by topic id / wiki words in the caption).
    Without the insights permission Meta gives no views; then likes are used instead."""
    p = os.path.join(REPO, "content/instagram/insights.json")
    if not os.path.exists(p):
        return {}, []
    ins = json.load(open(p, encoding="utf-8"))
    rows = []
    metric = "views" if any((m.get("insights") or {}).get("views") is not None for m in ins.get("media", [])) else "likes"
    for m in ins.get("media", []):
        views = (m.get("insights") or {}).get("views") if metric == "views" else m.get("like_count")
        if views is None:
            continue
        cap = (m.get("caption") or "").lower()
        hit = next((t for t in topics if t["id"].split("-")[0] in cap or t["wiki"].lower() in cap), None)
        rows.append({"id": m.get("id"), metric: views, "views": views, "topic": hit and hit["id"], "cat": hit and hit["cat"],
                     "first_line": (m.get("caption") or "").split("\n")[0][:80], "timestamp": m.get("timestamp")})
    allv = [r["views"] for r in rows]
    if len(allv) < 3:                         # too little data for a verdict
        return {}, rows
    med = statistics.median(allv) or 1
    cats = {}
    for r in rows:
        if r["cat"]:
            cats.setdefault(r["cat"], []).append(r["views"])
    return {c: round(statistics.median(v) / med, 2) for c, v in cats.items()}, rows


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default=os.path.join(REPO, "content/trends"))
    ap.add_argument("--today")
    ap.add_argument("--budget", type=float, default=480, help="seconds for Wikipedia; topics beyond that keep their number of the last 3 days")
    a = ap.parse_args()
    today = datetime.date.fromisoformat(a.today) if a.today else datetime.date.today()
    topics = json.load(open(os.path.join(REPO, "content/topics.json"), encoding="utf-8"))["topics"]
    log = json.load(open(os.path.join(REPO, "content/log.json"), encoding="utf-8"))
    done = {}
    for e in log:
        try:
            d = datetime.date.fromisoformat(e.get("date", ""))
        except ValueError:
            continue
        done[e.get("slug", "")] = d
    errors = []

    try:
        gt = google_trends()
    except Exception as e:
        gt, errors = [], errors + [f"Google Trends: {e}"]
    gt_text = [(g["title"] + " " + " ".join(g["news"])).lower() for g in gt]
    car_trends = [g for g, txt in zip(gt, gt_text) if any(has_word(txt, w.strip()) for w in CAR_WORDS)]

    cat_perf, own_rows = own_performance(topics)
    field_of = {t["id"]: t.get("field", t["cat"]) for t in topics}
    last = [e.get("field") or field_of.get(e.get("slug", ""), "auto")
            for e in sorted(log, key=lambda e: e.get("date", "")) if "zurückgezogen" not in e.get("status", "")][-4:]
    # Wikipedia numbers are kept for 3 days: stalest first, and when the time is up the rest use the stored ones
    cpath = os.path.join(a.out, "wiki_cache.json")
    try:
        cache = json.load(open(cpath, encoding="utf-8"))
    except (OSError, ValueError):
        cache = {}
    t0 = time.time()

    def views(title):
        c = cache.get(title)
        fresh = c and (today - datetime.date.fromisoformat(c["day"])).days <= 3
        if fresh and (c["day"] == today.isoformat() or time.time() - t0 > a.budget):
            return c["w"]
        try:
            time.sleep(1.0)                   # Wikimedia asks for gentle request rates
            w = wiki_views(title, today)
        except Exception:
            if fresh:
                return c["w"]
            raise
        cache[title] = {"day": today.isoformat(), "w": w}
        return w

    res = []
    for t in sorted(topics, key=lambda t: cache.get(t["wiki"], {}).get("day", "")):
        recent = [s for s, d in done.items() if (s == t["id"] or s.endswith("-" + t["id"]) or s.startswith(t["id"]))
                  and (today - d).days < 120]
        if recent:
            continue
        r = {"id": t["id"], "title": t["title"], "cat": t["cat"], "score": 0.0, "reasons": []}
        try:
            w = views(t["wiki"])
            r["wiki"] = w
            interest = min(3.5, math.log10(w["views_per_day_7d"] + 1))
            r["score"] += interest
            r["reasons"].append(f"Wikipedia {w['views_per_day_7d']:.0f} Aufrufe/Tag")
            if w["momentum"] and w["momentum"] >= 1.3:
                r["score"] += min(2.0, (w["momentum"] - 1) * 2)
                r["reasons"].append(f"Interesse steigt (x{w['momentum']})")
        except Exception as e:
            errors.append(f"Wikipedia '{t['wiki']}': {e}")
        f = r["field"] = field_of[t["id"]]
        if f not in last:
            r["score"] += 0.8
            r["reasons"].append(f"Abwechslung ({f} zuletzt nicht dabei)")
        elif last.count(f) >= 2:
            r["score"] -= 1.0
            r["reasons"].append(f"{f} zuletzt {last.count(f)} von 4")
        if today.month in t.get("season", []):
            r["score"] += 1.0
            r["reasons"].append("Saison")
        hits = [g["title"] for g, txt in zip(gt, gt_text) if any(has_word(txt, k) for k in t.get("keys", []))]
        if hits:
            r["score"] += 2.0
            r["reasons"].append("Google-Trend: " + ", ".join(hits[:3]))
        if t["cat"] in cat_perf:
            bonus = max(-0.5, min(1.0, cat_perf[t["cat"]] - 1))
            r["score"] += bonus
            r["reasons"].append(f"eigene Reels in '{t['cat']}': x{cat_perf[t['cat']]} vom Median")
        r["score"] = round(r["score"], 2)
        res.append(r)
    res.sort(key=lambda r: -r["score"])
    top, n = [], {}
    for x in res:                             # at most 4 suggestions per field
        n[x["field"]] = n.get(x["field"], 0) + 1
        if n[x["field"]] <= 4:
            top.append(x)
    report = {
        "date": today.isoformat(),
        "how_to_read": "suggestions = Themen aus content/topics.json, nach Punkten sortiert (Wikipedia-Interesse "
                       "0-3.5, steigendes Interesse bis +2, Abwechslung +0.8/-1, Saison +1, Google-Trend-Treffer +2, "
                       "eigene Kategorie -0.5..+1). google_trends_car = heutige Suchtrends in DE mit Auto-/Technikbezug (Anlass für "
                       "ein aktuelles Thema außerhalb der Liste).",
        "suggestions": top[:24],
        "google_trends_car": car_trends[:10],
        "google_trends_top": [{"title": g["title"], "traffic": g["traffic"]} for g in gt[:20]],
        "own_reels": {"category_vs_median": cat_perf, "reels": own_rows[:20]},
        "errors": errors,
    }
    os.makedirs(a.out, exist_ok=True)
    for name in ("latest.json", f"{today.isoformat()}.json"):
        json.dump(report, open(os.path.join(a.out, name), "w", encoding="utf-8"), ensure_ascii=False, indent=2)
    json.dump(cache, open(cpath, "w", encoding="utf-8"), ensure_ascii=False, indent=0, sort_keys=True)
    print(f"{len(res)} topics scored, {len(car_trends)} car/tech trends today, {len(errors)} errors")
    for r in top[:12]:
        print(f"  {r['score']:5.2f}  {r['title']}  ({'; '.join(r['reasons'])})")
    for e in errors:
        print("  ERROR", e)


if __name__ == "__main__":
    main()
