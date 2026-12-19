#!/usr/bin/env python3
"""TikTok helper: login link, token exchange/refresh, upload of a video to the TikTok inbox (as a draft).

Runs inside GitHub Actions (see .github/workflows/tiktok-*.yml), where the app secret lives in the
repository secrets. It is never stored in this file or in the chat.

  python3 pipeline/tiktok.py auth-url  --client-key KEY --redirect URL [--state S]
  python3 pipeline/tiktok.py exchange  --code CODE --out token.json          (env: TIKTOK_CLIENT_KEY, TIKTOK_CLIENT_SECRET, TIKTOK_REDIRECT_URI)
  python3 pipeline/tiktok.py refresh   --token token.json                     (env: TIKTOK_CLIENT_KEY, TIKTOK_CLIENT_SECRET)
  python3 pipeline/tiktok.py upload    --token token.json --video reel.mp4    -> draft in the creator's TikTok inbox

Inbox upload: TikTok sends the creator a notification; the caption, sound and the final "Post" happen in the app.
TikTok rotates the refresh token on every refresh, so the caller must save token.json after `refresh`.
"""
import argparse, json, os, secrets, sys, time, urllib.error, urllib.parse, urllib.request

AUTH = "https://www.tiktok.com/v2/auth/authorize/"
API = "https://open.tiktokapis.com"
SCOPES = "user.info.basic,video.upload"


def http(method, url, data=None, headers=None, raw=False):
    req = urllib.request.Request(url, data=data, method=method, headers=headers or {})
    try:
        with urllib.request.urlopen(req, timeout=300) as r:
            body = r.read()
            return r.status, (body if raw else json.loads(body or b"{}"))
    except urllib.error.HTTPError as e:
        body = e.read().decode(errors="replace")
        sys.exit(f"HTTP {e.code} {method} {url.split('?')[0]}: {body[:800]}")


def env(name):
    v = os.environ.get(name)
    if not v:
        sys.exit(f"missing environment variable {name}")
    return v


def token_call(params):
    data = urllib.parse.urlencode(params).encode()
    _, res = http("POST", API + "/v2/oauth/token/", data,
                  {"Content-Type": "application/x-www-form-urlencoded", "Cache-Control": "no-cache"})
    if "access_token" not in res:
        sys.exit(f"token error: {json.dumps({k: v for k, v in res.items() if 'token' not in k})}")
    res["obtained_at"] = int(time.time())
    return res


def cmd_auth_url(a):
    q = {"client_key": a.client_key, "scope": SCOPES, "response_type": "code",
         "redirect_uri": a.redirect, "state": a.state or secrets.token_urlsafe(12)}
    print(AUTH + "?" + urllib.parse.urlencode(q))


def cmd_exchange(a):
    tok = token_call({"client_key": env("TIKTOK_CLIENT_KEY"), "client_secret": env("TIKTOK_CLIENT_SECRET"),
                      "code": a.code, "grant_type": "authorization_code", "redirect_uri": env("TIKTOK_REDIRECT_URI")})
    json.dump(tok, open(a.out, "w"))
    print("connected: open_id", tok.get("open_id", "?")[:6] + "…", "scopes:", tok.get("scope"))


def cmd_refresh(a):
    old = json.load(open(a.token))
    tok = token_call({"client_key": env("TIKTOK_CLIENT_KEY"), "client_secret": env("TIKTOK_CLIENT_SECRET"),
                      "grant_type": "refresh_token", "refresh_token": old["refresh_token"]})
    json.dump(tok, open(a.token, "w"))
    days = int(tok.get("refresh_expires_in", 0)) // 86400
    print(f"refreshed; access valid {tok.get('expires_in')} s, refresh valid {days} days")


def cmd_upload(a):
    tok = json.load(open(a.token))
    auth = {"Authorization": "Bearer " + tok["access_token"], "Content-Type": "application/json; charset=UTF-8"}
    size = os.path.getsize(a.video)
    # one chunk up to 64 MB; above that 10 MB chunks, the last one takes the rest
    chunk = size if size <= 64 * 1024 * 1024 else 10 * 1024 * 1024
    count = max(1, size // chunk)
    body = {"source_info": {"source": "FILE_UPLOAD", "video_size": size, "chunk_size": chunk, "total_chunk_count": count}}
    _, res = http("POST", API + "/v2/post/publish/inbox/video/init/", json.dumps(body).encode(), auth)
    err = res.get("error", {})
    if err.get("code") not in (None, "ok"):
        sys.exit(f"init error: {err}")
    pid, url = res["data"]["publish_id"], res["data"]["upload_url"]
    with open(a.video, "rb") as f:
        for i in range(count):
            start = i * chunk
            end = size - 1 if i == count - 1 else start + chunk - 1
            f.seek(start)
            part = f.read(end - start + 1)
            st, _ = http("PUT", url, part, {"Content-Type": "video/mp4", "Content-Length": str(len(part)),
                                             "Content-Range": f"bytes {start}-{end}/{size}"}, raw=True)
            print(f"chunk {i + 1}/{count} -> HTTP {st}")
    for _ in range(40):
        _, res = http("POST", API + "/v2/post/publish/status/fetch/", json.dumps({"publish_id": pid}).encode(), auth)
        status = res.get("data", {}).get("status")
        print("status:", status)
        if status in ("SEND_TO_USER_INBOX", "PUBLISH_COMPLETE"):
            print("ok: draft is in the TikTok inbox", pid)
            return
        if status == "FAILED":
            sys.exit(f"upload failed: {res.get('data', {}).get('fail_reason')}")
        time.sleep(6)
    sys.exit("status still pending after 4 minutes; check the TikTok inbox")


def main():
    ap = argparse.ArgumentParser()
    sp = ap.add_subparsers(dest="cmd", required=True)
    s = sp.add_parser("auth-url"); s.add_argument("--client-key", required=True); s.add_argument("--redirect", required=True); s.add_argument("--state")
    s = sp.add_parser("exchange"); s.add_argument("--code", required=True); s.add_argument("--out", required=True)
    s = sp.add_parser("refresh"); s.add_argument("--token", required=True)
    s = sp.add_parser("upload"); s.add_argument("--token", required=True); s.add_argument("--video", required=True)
    a = ap.parse_args()
    {"auth-url": cmd_auth_url, "exchange": cmd_exchange, "refresh": cmd_refresh, "upload": cmd_upload}[a.cmd](a)


if __name__ == "__main__":
    main()
