#!/usr/bin/env python3
"""Goal tracker: how far is the account from the owner's goal (config.json -> goal), and which kind of opening brings views?

  python3 pipeline/ziel.py            # table, average of the last 10 reels, average per opening type, what to repeat
  python3 pipeline/ziel.py --json     # the same numbers for scripts

Views come from content/instagram/insights.json, length and opening type ("hook") from content/log.json.
Only reels that are at least 24 h old count for the average: ours get nearly all their views on the first day."""
import argparse, datetime, json, os, statistics as st

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
load = lambda p: json.load(open(os.path.join(ROOT, p), encoding="utf-8"))


def rows():
    ins, log = load("content/instagram/insights.json"), load("content/log.json")
    now = datetime.datetime.strptime(ins["time"], "%Y-%m-%dT%H:%M:%SZ")
    links = {}
    qdir = os.path.join(ROOT, "queue", "instagram")
    for f in os.listdir(qdir):
        if f.endswith(".json"):
            q = json.load(open(os.path.join(qdir, f), encoding="utf-8"))
            url = q.get("permalink") or (q.get("result") or {}).get("permalink") if isinstance(q.get("result"), dict) else q.get("permalink")
            if url:
                links[url.rstrip("/").split("/")[-1]] = q["slug"]
    by = {e["slug"]: e for e in log if "verworfen" not in str(e.get("status", ""))}
    out = []
    for m in ins["media"]:
        i = m.get("insights") or {}
        if not i.get("views"):
            continue
        slug = links.get(m["permalink"].rstrip("/").split("/")[-1], "")
        e = by.get(slug[11:]) or next((x for x in log if slug.endswith(x["slug"])), {})
        if not e:                                                     # the two reels uploaded by hand
            e = next((x for x in log if x["slug"] in (m.get("caption") or "").lower().replace(" ", "")), {})
        t = datetime.datetime.strptime(m["timestamp"][:19], "%Y-%m-%dT%H:%M:%S")
        w, n = (i.get("ig_reels_avg_watch_time") or 0) / 1000, e.get("length_s") or {"turbo": 37, "airbag": 38.6}.get(e.get("slug"))
        r = i.get("reach") or 1
        out.append(dict(slug=e.get("slug", "?"), hook=e.get("hook", "?"), voice=(e.get("voice") or "").split("/")[-1], time=m["timestamp"][:16],
                        age_h=round((now - t).total_seconds() / 3600, 1), views=i["views"], reach=r, watch_s=round(w, 1),
                        watched=round(100 * w / n) if n else None, skip=i.get("reels_skip_rate"), likes_pct=round(100 * (i.get("likes") or 0) / r, 2),
                        sends_pct=round(100 * (i.get("shares") or 0) / r, 2), comments=i.get("comments") or 0))
    return ins, sorted(out, key=lambda x: x["time"], reverse=True)


def main():
    a = argparse.ArgumentParser(); a.add_argument("--json", action="store_true"); a = a.parse_args()
    ins, R = rows(); g = load("config.json").get("goal", {"views_avg": 10000, "until": "2027-01-15"})
    old = [r for r in R if r["age_h"] >= 24]; ten = [r["views"] for r in old[:10]]
    hooks = {}
    for r in old:
        hooks.setdefault(r["hook"], []).append(r["views"])
    left = (datetime.date.fromisoformat(g["until"]) - datetime.date.fromisoformat(ins["time"][:10])).days
    res = dict(stand=ins["time"], follower=ins["account"].get("followers_count"), schnitt10=round(st.mean(ten)), median10=round(st.median(ten)), bestes=max(r["views"] for r in R),
               ziel=g["views_avg"], tage=left, faktor=round(g["views_avg"] / st.mean(ten), 1), hooks={k: dict(n=len(v), schnitt=round(st.mean(v)), median=round(st.median(v))) for k, v in sorted(hooks.items(), key=lambda x: -st.mean(x[1]))})
    if a.json:
        print(json.dumps(dict(res, reels=R), ensure_ascii=False, indent=1)); return
    print(f"Stand {res['stand']}, {res['follower']} Follower, Ziel {g['views_avg']} im Schnitt bis {g['until']} (noch {left} Tage)")
    print(f"Letzte {len(ten)} Reels (mind. 24 h alt): Schnitt {res['schnitt10']}, Median {res['median10']}, bestes {res['bestes']} -> es fehlt Faktor {res['faktor']}\n")
    print(f"{'Reel':18} {'Einstieg':13} {'Std.':>5} {'Aufrufe':>8} {'gesehen':>8} {'weg':>6} {'Likes':>7} {'Sends':>7} {'Komm.':>5}")
    for r in R:
        print(f"{r['slug'][:18]:18} {r['hook']:13} {r['age_h']:5.0f} {r['views']:8} {str(r['watched'] or '-') + ' %':>8} {(str(round(r['skip'])) + ' %') if r['skip'] is not None else '-':>6} {r['likes_pct']:6.2f}% {r['sends_pct']:6.2f}% {r['comments']:5}")
    print("\nJe Einstieg:"); [print(f"  {k:13} {v['n']} Reels, Schnitt {v['schnitt']}, Median {v['median']}") for k, v in res["hooks"].items()]
    print("\nDiagnose (ab 24 h; Gewinner: weg <= 36 %, gesehen >= 43 %):")
    for r in old[:4]:
        bad = [t for t, c in (("Einstieg hält nicht (Bild 0, erster Satz)", r["skip"] is not None and r["skip"] > 36), ("Mitte trägt nicht (Antwort zu früh, zu lang)", r["watched"] and r["watched"] < 43)) if c]
        print(f"  {r['slug']}: " + ("; ".join(bad) or "beides gut"))
    top = [r for r in old if r["views"] >= 2 * st.median(ten)]
    print("\nNachlegen (mind. doppelter Median, neue Folge innerhalb von 3 Tagen):", ", ".join(f"{r['slug']} ({r['views']})" for r in top[:4]) or "nichts")


if __name__ == "__main__":
    main()
