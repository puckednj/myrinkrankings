import argparse
import json
import os
import socket
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed

SUPABASE_URL = (
    os.getenv("SUPABASE_URL")
    or os.getenv("NEXT_PUBLIC_SUPABASE_URL")
    or os.getenv("VITE_SUPABASE_URL")
    or ""
).rstrip("/")
SUPABASE_KEY = (
    os.getenv("SUPABASE_SERVICE_ROLE_KEY")
    or os.getenv("SUPABASE_SECRET_KEY")
    or ""
)
READ_KEY = SUPABASE_KEY or os.getenv("SUPABASE_ANON_KEY") or os.getenv("VITE_SUPABASE_ANON_KEY") or ""

BROWSER_HDR = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36",
    "Accept": "text/html,application/xhtml+xml,*/*;q=0.8",
}


def load_local_env():
    for fname in (".env", ".env.local"):
        if not os.path.exists(fname):
            continue
        for line in open(fname, encoding="utf-8"):
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))


def sb_get(path, key):
    req = urllib.request.Request(
        f"{SUPABASE_URL}/rest/v1/{path}",
        headers={"apikey": key, "Authorization": f"Bearer {key}"},
    )
    with urllib.request.urlopen(req, timeout=20) as resp:
        return json.loads(resp.read().decode("utf-8"))


def sb_insert_alert(rink_id, message):
    payload = {
        "rink_id": int(rink_id),
        "category": "Operations",
        "message": message,
        "score_impact": 0,
        "status": "open",
    }
    req = urllib.request.Request(
        f"{SUPABASE_URL}/rest/v1/rink_alerts",
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "apikey": SUPABASE_KEY,
            "Authorization": f"Bearer {SUPABASE_KEY}",
            "Content-Type": "application/json",
            "Prefer": "return=minimal",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=15) as resp:
        return resp.status


def check_url(rink):
    rid = rink["id"]
    name = rink.get("name") or f"Rink {rid}"
    state = rink.get("state") or "?"
    url = (rink.get("website") or "").strip()
    if not url or not url.startswith(("http://", "https://")):
        return None
    for method in ("HEAD", "GET"):
        try:
            req = urllib.request.Request(url, headers=BROWSER_HDR, method=method)
            with urllib.request.urlopen(req, timeout=10) as resp:
                if resp.status in (404, 410):
                    return (rid, state, name, url, f"HTTP {resp.status}")
                return None
        except urllib.error.HTTPError as exc:
            if exc.code in (404, 410):
                return (rid, state, name, url, f"HTTP {exc.code}")
            if method == "HEAD" and exc.code in (400, 403, 405, 501):
                continue
            return None
        except urllib.error.URLError as exc:
            reason = exc.reason
            if isinstance(reason, socket.gaierror) or "getaddrinfo failed" in str(reason).lower() or "name or service not known" in str(reason).lower():
                return (rid, state, name, url, "DNS not found")
            return None
        except Exception:
            return None
    return None


def main():
    global SUPABASE_URL, SUPABASE_KEY, READ_KEY
    load_local_env()
    SUPABASE_URL = (
        os.getenv("SUPABASE_URL")
        or os.getenv("NEXT_PUBLIC_SUPABASE_URL")
        or os.getenv("VITE_SUPABASE_URL")
        or ""
    ).rstrip("/")
    SUPABASE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY") or os.getenv("SUPABASE_SECRET_KEY") or ""
    READ_KEY = SUPABASE_KEY or os.getenv("SUPABASE_ANON_KEY") or os.getenv("VITE_SUPABASE_ANON_KEY") or ""

    parser = argparse.ArgumentParser()
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()
    dry_run = args.dry_run or not SUPABASE_KEY

    if not SUPABASE_URL or not READ_KEY:
        print("[SKIP] Missing Supabase URL/key.")
        return

    rinks = [
        r for r in sb_get("rinks?select=id,name,state,website,is_active,status&order=state.asc,name.asc&limit=1000", READ_KEY)
        if r.get("is_active") is not False and r.get("status") not in ("closed", "non_existent") and r.get("website")
    ]
    print(f"Checking {len(rinks)} rink websites ({'DRY RUN' if dry_run else 'LIVE'})...")

    dead = []
    with ThreadPoolExecutor(max_workers=10) as pool:
        futs = [pool.submit(check_url, r) for r in rinks]
        for f in as_completed(futs):
            hit = f.result()
            if hit:
                dead.append(hit)

    dead.sort(key=lambda x: (x[1], x[2]))
    existing_keys = set()
    if not dry_run:
        try:
            alerts = sb_get("rink_alerts?select=rink_id,message,status&limit=500", READ_KEY)
            for a in alerts:
                if str(a.get("status") or "").lower() not in ("resolved", "closed", "dismissed"):
                    msg = str(a.get("message") or "")
                    if msg.startswith("Dead link check:"):
                        existing_keys.add(f"{a.get('rink_id')}|{msg[:80]}")
        except Exception as e:
            print(f"[WARN] Could not read existing alerts: {e}")

    new_alerts = 0
    for rid, state, name, url, reason in dead:
        msg = f"Dead link check: {reason} on {url}"
        print(f"  [DEAD] {state} | {rid} | {name} | {reason} | {url}")
        dedupe_key = f"{rid}|{msg[:80]}"
        if dry_run or dedupe_key in existing_keys:
            continue
        try:
            sb_insert_alert(rid, msg)
            new_alerts += 1
        except Exception as e:
            print(f"  [ALERT ERR] {rid} | {name}: {e}")

    print(f"=== LINK CHECK SUMMARY: CHECKED={len(rinks)} | DEAD={len(dead)} | NEW_ALERTS={new_alerts} ===")


if __name__ == "__main__":
    main()
