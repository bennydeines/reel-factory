#!/usr/bin/env python3
"""Instagram: post a Reel from a public video URL. Works with both kinds of Meta token.

  IG...  Instagram-Login token -> graph.instagram.com, /me is the Instagram account,
         valid 60 days, renewed with `refresh`.
  EAA... Business token from "API-Einrichtung mit Unified Login" (system user of the
         business portfolio; usually never expires) or Facebook Login -> graph.facebook.com.
         /me is the system user, so the Instagram account id comes from env IG_USER_ID,
         config.json instagram.user_id, or me/assigned_instagram_accounts / me/accounts.
  The publishing calls are the same for both: {id}/media (REELS, video_url), status_code,
  {id}/media_publish, {id}/content_publishing_limit.

The token comes from env IG_TOKEN and is never printed (except by `refresh`, whose stdout
the workflow captures).

  python3 pipeline/instagram.py kind                    # ig | business | unknown
  python3 pipeline/instagram.py whoami
  python3 pipeline/instagram.py insights [--out content/instagram/insights.json]   # own numbers
  python3 pipeline/instagram.py refresh                 # IG tokens only: prints the renewed token
  python3 pipeline/instagram.py reel --post post.json --caption-file caption.txt \
          [--publish] [--status-out content/instagram/<slug>.json]

post.json: {"video_url": "...", "cover_url": "..." (optional), "share_to_feed": true}
Without --publish only the media container is created and checked (status FINISHED) and
nothing appears on Instagram; unpublished containers expire after 24 hours.
Env IG_API_VERSION (e.g. v24.0) pins a version; empty = the app's default version.
"""
import argparse, datetime, json, os, re, sys, time, urllib.error, urllib.parse, urllib.request

def clean_token(raw):
    """Tolerate copy/paste accidents: whitespace, quotes, 'Bearer ', 'access_token=...'."""
    t = re.sub(r"\s+", "", raw or "").strip("\"'`")
    m = re.search(r"access_token=([^&]+)", t)
    if m:
        t = m.group(1)
    if t.lower().startswith("bearer"):
        t = t[6:]
    return t


def token_kind(t):
    """Describe what kind of value the token is, without revealing it (logs may be public)."""
    if re.fullmatch(r"IG[A-Za-z0-9_-]{40,}", t):
        return "Instagram-Login-Token (beginnt mit IG) - richtiger Typ"
    if re.fullmatch(r"EAA[A-Za-z0-9]{40,}", t):
        return "Business-Token (beginnt mit EAA, Unified/Facebook-Login) - laeuft ueber graph.facebook.com"
    if re.fullmatch(r"[0-9a-f]{32}", t):
        return "32 Hex-Zeichen - sieht aus wie ein App-Geheimschluessel, kein Token"
    if re.fullmatch(r"[0-9]{6,20}", t):
        return f"{len(t)} Ziffern - sieht aus wie eine App- oder Konto-ID, kein Token"
    return f"unbekanntes Format ({len(t)} Zeichen)"


TOKEN = clean_token(os.environ.get("IG_TOKEN", ""))
BUSINESS = TOKEN.startswith("EAA")
HOST = "https://graph.facebook.com" if BUSINESS else "https://graph.instagram.com"
CONFIG = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "config.json")
VER = os.environ.get("IG_API_VERSION", "").strip().strip("/")


class ApiError(Exception):
    pass


def _scrub(text):
    return text.replace(TOKEN, "***") if TOKEN else text


def call(method, path, params=None, versioned=True):
    params = dict(params or {})
    params["access_token"] = TOKEN
    base = f"{HOST}/{VER}/{path}" if (VER and versioned) else f"{HOST}/{path}"
    data = urllib.parse.urlencode(params)
    if method == "GET":
        req = urllib.request.Request(base + "?" + data)
    else:
        req = urllib.request.Request(base, data=data.encode(), method="POST",
                                     headers={"Content-Type": "application/x-www-form-urlencoded"})
    for attempt in range(4):
        try:
            with urllib.request.urlopen(req, timeout=90) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            body = _scrub(e.read().decode(errors="replace"))
            if e.code >= 500 and attempt < 3:
                time.sleep(5 * (attempt + 1))
                continue
            raise ApiError(f"HTTP {e.code} {path.split('?')[0]}: {body[:800]}")
        except urllib.error.URLError as e:
            if attempt < 3:
                time.sleep(5 * (attempt + 1))
                continue
            raise ApiError(f"network error {path}: {e}")


def configured_user_id():
    uid = os.environ.get("IG_USER_ID", "").strip()
    if not uid:
        try:
            uid = str(json.load(open(CONFIG, encoding="utf-8")).get("instagram", {}).get("user_id", "")).strip()
        except (OSError, ValueError):
            uid = ""
    return uid


def business_account():
    """Instagram account behind a business token: configured id first, else ask Meta."""
    uid = configured_user_id()
    if uid:
        me = call("GET", uid, {"fields": "id,username"})
        return str(me.get("id", uid)), me
    found = []
    try:                                   # Unified Login: system user with assigned accounts
        for a in call("GET", "me/assigned_instagram_accounts").get("data", []):
            found.append(str(a["id"]))
    except ApiError as e:
        print("assigned_instagram_accounts:", e, file=sys.stderr)
    if not found:                          # Facebook Login: accounts linked to the user's Pages
        try:
            for pg in call("GET", "me/accounts", {"fields": "instagram_business_account{id}"}).get("data", []):
                if pg.get("instagram_business_account"):
                    found.append(str(pg["instagram_business_account"]["id"]))
        except ApiError as e:
            print("me/accounts:", e, file=sys.stderr)
    found = sorted(set(found))
    if len(found) != 1:
        raise ApiError(f"Instagram-Konto nicht eindeutig gefunden ({len(found)} Treffer). "
                       "Konto-ID in config.json unter instagram.user_id eintragen.")
    me = call("GET", found[0], {"fields": "id,username"})
    return found[0], me


def whoami():
    if BUSINESS:
        uid, me = business_account()
        me.setdefault("account_type", "BUSINESS (via graph.facebook.com)")
        return uid, me
    me = call("GET", "me", {"fields": "user_id,username,account_type"})
    uid = me.get("user_id") or me.get("id")
    if not uid:
        raise ApiError(f"no user_id in /me: {me}")
    return str(uid), me


def token_info():
    """Expiry and permissions of a business token (no secret in the answer)."""
    try:
        d = call("GET", "debug_token", {"input_token": TOKEN}).get("data", {})
    except ApiError:
        # a system-user token may not inspect itself (needs an app token); not an error
        return {"expires": "unbekannt (System-User-Token aus Unified Login laufen normalerweise nie ab)"}
    exp = int(d.get("expires_at") or 0)
    return {"type": d.get("type"), "valid": d.get("is_valid"),
            "expires": "nie" if exp == 0 else datetime.datetime.fromtimestamp(exp, datetime.timezone.utc).strftime("%Y-%m-%d"),
            "scopes": d.get("scopes")}


def cmd_kind(_):
    print("business" if BUSINESS else ("ig" if TOKEN.startswith("IG") else "unknown"))


def cmd_whoami(_):
    kind = token_kind(TOKEN)
    print("Zugang:", kind, file=sys.stderr)
    if not (kind.startswith("Instagram-Login") or kind.startswith("Business")):
        print("::error::Das Secret IG_ACCESS_TOKEN enthaelt keinen Zugangs-Token. Im Meta-Dashboard "
              "beim Instagram-Konto auf 'Token generieren' klicken und den Token (beginnt mit IG oder EAA) "
              "als Secret speichern.", file=sys.stderr)
    out = {}
    if BUSINESS:
        out["token"] = token_info()
    uid, me = whoami()
    out.update({"user_id": uid, "username": me.get("username"), "account_type": me.get("account_type")})
    print(json.dumps(out, ensure_ascii=False))


def cmd_refresh(_):
    if BUSINESS:
        sys.exit("Business-Token: keine Erneuerung noetig")
    r = call("GET", "refresh_access_token", {"grant_type": "ig_refresh_token"}, versioned=False)
    tok = r.get("access_token")
    if not tok:
        sys.exit("refresh: no access_token in answer")
    days = int(r.get("expires_in", 0)) // 86400
    print(f"refresh ok, valid for {days} days", file=sys.stderr)
    sys.stdout.write(tok)


REEL_METRICS = ["views", "reach", "likes", "comments", "shares", "saved", "total_interactions",
                "ig_reels_avg_watch_time", "ig_reels_video_view_total_time"]


# newer numbers, not offered for every token or API version: each is asked once and dropped after the first refusal
EXTRA_METRICS = ["reels_skip_rate", "reposts", "facebook_views", "crossposted_views"]
ACCOUNT_METRICS = ["profile_views", "follows_and_unfollows", "accounts_engaged", "views"]


def _metric_value(d):
    return (d.get("values") or [{}])[0].get("value", d.get("total_value", {}).get("value"))


def _short(err):
    """Meta's user-facing message if there is one (e.g. 'posted before the switch to a business account')"""
    m = re.search(r'"error_user_msg":"([^"]*)', err)
    return (m.group(1) if m else err)[:300]


def media_insights(mid):
    """all metrics in one call; if Meta refuses, ask one by one. Returns (values, {metric: error})"""
    try:
        data = call("GET", f"{mid}/insights", {"metric": ",".join(REEL_METRICS)}).get("data", [])
        return {d["name"]: _metric_value(d) for d in data}, {}
    except ApiError:
        pass
    out, errs = {}, {}
    for m in REEL_METRICS:
        try:
            d = call("GET", f"{mid}/insights", {"metric": m}).get("data", [])
            if d:
                out[m] = _metric_value(d[0])
        except ApiError as e:
            errs[m] = _short(str(e))
    return out, errs


def extra_insights(mid, refused):
    """newer metrics one by one; `refused` collects what this account does not get"""
    out = {}
    for m in EXTRA_METRICS:
        if m in refused:
            continue
        try:
            d = call("GET", f"{mid}/insights", {"metric": m}).get("data", [])
            if d and _metric_value(d[0]) is not None:
                out[m] = _metric_value(d[0])
        except ApiError as e:
            refused[m] = _short(str(e))
    return out


def account_insights(uid, notes):
    """yesterday's and today's account numbers (profile visits, new followers), as far as Meta gives them"""
    out = {}
    for m in ACCOUNT_METRICS:
        try:
            d = call("GET", f"{uid}/insights", {"metric": m, "period": "day", "metric_type": "total_value"}).get("data", [])
            if d:
                out[m] = (d[0].get("total_value") or {}).get("value", _metric_value(d[0]))
        except ApiError as e:
            notes["account_" + m] = _short(str(e))
    return out


def cmd_insights(a):
    """account numbers + per-post numbers of the latest posts -> JSON (no token in it)"""
    uid, me = whoami()
    notes = {}
    try:
        acc = call("GET", uid, {"fields": "username,followers_count,media_count"})
    except ApiError as e:
        acc, notes["account"] = {"username": me.get("username")}, str(e)[:200]
    media = call("GET", f"{uid}/media", {"fields": "id,caption,media_type,media_product_type,permalink,timestamp,"
                                                   "like_count,comments_count", "limit": str(a.limit)}).get("data", [])
    refused = {}
    for m in media:
        try:                                       # official AI label set? (separate call: old API versions may not know the field)
            m["is_ai_generated"] = call("GET", m["id"], {"fields": "is_ai_generated"}).get("is_ai_generated")
        except ApiError as e:
            notes.setdefault("is_ai_generated", str(e)[:200])
        if m.get("media_type") == "VIDEO" or m.get("media_product_type") == "REELS":
            vals, errs = media_insights(m["id"])
            if vals:
                vals.update(extra_insights(m["id"], refused))
            m["insights"] = vals
            if not vals and errs:                  # e.g. posted before the account became professional
                m["insights_error"] = next(iter(errs.values()))
            for k, v in errs.items():
                if vals:                           # metric missing although others work: worth a note
                    notes.setdefault(k, v)
    notes.update(refused)
    acc_day = account_insights(uid, notes)
    out = {"time": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
           "account": {k: acc.get(k) for k in ("username", "followers_count", "media_count")},
           "account_day": acc_day,
           "media": media, "notes": notes}
    os.makedirs(os.path.dirname(a.out) or ".", exist_ok=True)
    json.dump(out, open(a.out, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
    print(f"@{acc.get('username')}: {acc.get('followers_count')} followers, {len(media)} posts read"
          + (f", metrics missing: {sorted(notes)}" if notes else ""))
    for m in media[:10]:
        i = m.get("insights") or {}
        print(f"  {m.get('timestamp', '')[:10]}  views {i.get('views', '-'):>6}  likes {m.get('like_count', '-'):>4}  "
              f"saved {i.get('saved', '-'):>4}  shares {i.get('shares', '-'):>4}  {(m.get('caption') or '').split(chr(10))[0][:50]}"
              + ("  [keine Statistik: " + m["insights_error"][:60] + "]" if m.get("insights_error") else ""))


def cmd_reel(a):
    post = json.load(open(a.post, encoding="utf-8"))
    caption = open(a.caption_file, encoding="utf-8").read().strip() if a.caption_file else post.get("caption", "")
    if len(caption) > 2200:
        sys.exit(f"caption too long ({len(caption)} > 2200 characters)")
    status = {"time": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
              "mode": "publish" if a.publish else "check", "video_url": post["video_url"]}

    def save():
        if a.status_out:
            os.makedirs(os.path.dirname(a.status_out) or ".", exist_ok=True)
            json.dump(status, open(a.status_out, "w", encoding="utf-8"), ensure_ascii=False, indent=2)

    try:
        uid, me = whoami()
        status["username"] = me.get("username")
        print(f"account: @{me.get('username')} ({me.get('account_type')})")
        try:
            lim = call("GET", f"{uid}/content_publishing_limit", {"fields": "quota_usage,config"})
            status["quota"] = lim.get("data", [{}])[0]
            print("publishing quota (24 h):", json.dumps(status["quota"]))
        except ApiError as e:
            print("quota not readable:", e)
        params = {"media_type": "REELS", "video_url": post["video_url"], "caption": caption,
                  "share_to_feed": "true" if post.get("share_to_feed", True) else "false"}
        # Official "AI info" label. Our narration is a realistic AI voice: since 2 Dec 2026 Instagram does not recommend such
        # posts without the label, a line in the caption is not enough. It can only be set here, not after publishing via the API.
        if post.get("is_ai_generated", True):
            params["is_ai_generated"] = "true"
        status["is_ai_generated_sent"] = params.get("is_ai_generated") == "true"
        if post.get("cover_url"):
            params["cover_url"] = post["cover_url"]
        elif post.get("thumb_offset_ms") is not None:
            params["thumb_offset"] = str(int(post["thumb_offset_ms"]))
        # Instagram sometimes fails to process a good file (container ERROR, e.g. 2207085 on 2026-12-24). Nothing is published at this
        # point, so a new container is safe and can never post twice. media_publish below runs exactly once.
        for attempt in range(1, a.tries + 1):
            cid = call("POST", f"{uid}/media", params)["id"]
            status["container_id"], status["attempts"] = cid, attempt
            print("container", cid, f"(attempt {attempt} of {a.tries})")
            t0 = time.time()
            code = "IN_PROGRESS"
            while time.time() - t0 < a.timeout:
                s = call("GET", cid, {"fields": "status_code,status"})
                code = s.get("status_code", "?")
                status["status_code"], status["status"] = code, s.get("status")
                print(f"{int(time.time() - t0):4d}s  {code}  {s.get('status', '')}")
                if code in ("FINISHED", "ERROR", "EXPIRED", "PUBLISHED"):
                    break
                time.sleep(10)
            if code != "ERROR":
                break
            status.setdefault("failed_attempts", []).append(status.get("status"))
            if attempt < a.tries:
                time.sleep(a.pause)
        if code != "FINISHED":
            raise ApiError(f"container not ready: {code} {status.get('status')}")
        if not a.publish:
            status["result"] = "checked: video accepted by Instagram, NOT published"
            print(status["result"])
            return
        p = call("POST", f"{uid}/media_publish", {"creation_id": cid})
        mid = p["id"]
        status["media_id"] = mid
        try:
            info = call("GET", mid, {"fields": "permalink,timestamp"})
            status["permalink"] = info.get("permalink")
        except ApiError as e:
            print("permalink not readable:", e)
        try:
            status["is_ai_generated"] = call("GET", mid, {"fields": "is_ai_generated"}).get("is_ai_generated")
        except ApiError as e:
            print("AI label not readable:", e)
        status["result"] = "published"
        print("published", status.get("permalink") or mid)
    except (ApiError, KeyError) as e:
        status["result"] = "error"
        status["error"] = _scrub(str(e))
        status["token_kind"] = token_kind(TOKEN)
        print("ERROR:", status["error"], file=sys.stderr)
        save()
        sys.exit(1)
    finally:
        if status.get("result") != "error":
            save()


def main():
    if not TOKEN:
        sys.exit("IG_TOKEN is not set")
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="cmd", required=True)
    sub.add_parser("kind").set_defaults(f=cmd_kind)
    sub.add_parser("whoami").set_defaults(f=cmd_whoami)
    sub.add_parser("refresh").set_defaults(f=cmd_refresh)
    i = sub.add_parser("insights")
    i.add_argument("--out", default="content/instagram/insights.json")
    i.add_argument("--limit", type=int, default=25)
    i.set_defaults(f=cmd_insights)
    r = sub.add_parser("reel")
    r.add_argument("--post", required=True)
    r.add_argument("--caption-file")
    r.add_argument("--publish", action="store_true")
    r.add_argument("--status-out")
    r.add_argument("--timeout", type=int, default=900)
    r.add_argument("--tries", type=int, default=3, help="new container if Instagram fails to process the file")
    r.add_argument("--pause", type=int, default=60, help="seconds between two tries")
    r.set_defaults(f=cmd_reel)
    a = ap.parse_args()
    try:
        a.f(a)
    except ApiError as e:
        sys.exit(f"ERROR: {e}")


if __name__ == "__main__":
    main()
