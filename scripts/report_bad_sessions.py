import json
import os
import re
import sys
import urllib.request
from collections import Counter
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

EASTERN = ZoneInfo("America/New_York")

def load_env():
    env_path = Path(".env")
    if env_path.exists():
        for line in env_path.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))

def fetch_json(full_url: str, key: str):
    req = urllib.request.Request(full_url, headers={"apikey": key, "Authorization": f"Bearer {key}"})
    with urllib.request.urlopen(req, timeout=20) as resp:
        return json.loads(resp.read().decode("utf-8"))

def main():
    load_env()
    base_url = (os.environ.get("VITE_SUPABASE_URL") or os.environ.get("SUPABASE_URL") or "").rstrip("/")
    key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY") or os.environ.get("SUPABASE_ANON_KEY") or ""
    if not base_url or not key:
        print("Missing Supabase URL or key in .env", file=sys.stderr)
        sys.exit(2)

    sessions = fetch_json(
        f"{base_url}/rest/v1/sessions?select=id,rink_id,session_type,title,session_date,start_time,end_time,booking_url,source_url&limit=2000",
        key,
    )
    rinks = {
        str(r["id"]): r
        for r in fetch_json(f"{base_url}/rest/v1/rinks?select=id,name,city,state&limit=2000", key)
    }

    now_et = datetime.now(EASTERN)
    today_et = now_et.strftime("%Y-%m-%d")
    now_t = now_et.strftime("%H:%M:%S")

    bad_patterns = {
        "NON_HOCKEY_OR_PROGRAM": re.compile(r"\b(freestyle|learn to play|ltp|figure skating|public skate|public skating|holiday dinner|birthday|rental|private ice)\b", re.I),
        "TEAM_PRACTICE_OR_GAME": re.compile(r"\b(varsity|jv|high school|h\.s\.|practice|scrimmage|game|league)\b", re.I),
    }

    all_rink_names = [
        (rid, (r.get("name") or "").strip())
        for rid, r in rinks.items()
        if len((r.get("name") or "").strip()) >= 5
    ]

    issues = []
    for s in sessions:
        sid = s.get("id")
        rid = str(s.get("rink_id"))
        rink = rinks.get(rid, {})
        rink_name = rink.get("name", f"rink:{rid}")
        title = (s.get("title") or "").strip()
        stype = (s.get("session_type") or "").strip()
        sdate = (s.get("session_date") or "").strip()
        stime = (s.get("start_time") or "").strip()
        etime = (s.get("end_time") or "").strip()
        b_url = (s.get("booking_url") or "").strip()
        src_url = (s.get("source_url") or "").strip()
        url = b_url or src_url

        if rid not in rinks:
            issues.append(("ORPHAN_RINK", sid, rink_name, title, url))
        if sdate < today_et or (sdate == today_et and (etime or stime) and (etime or stime) < now_t):
            issues.append(("PAST_SESSION", sid, rink_name, f"{sdate} {stime}-{etime} | {title}", url))
        if stype not in ("Stick & Puck", "Open Hockey"):
            issues.append(("WRONG_SESSION_TYPE", sid, rink_name, f"[{stype}] {title}", url))
        for code, pat in bad_patterns.items():
            if pat.search(title):
                issues.append((code, sid, rink_name, title, url))
        for other_rid, other_name in all_rink_names:
            if other_rid != rid and other_name.lower() in title.lower():
                issues.append(("CROSS_RINK_MENTION", sid, rink_name, f"mentions '{other_name}' in '{title}'", url))
        if not url.startswith(("http://", "https://")):
            issues.append(("BAD_OR_MISSING_URL", sid, rink_name, title, url))

    summary = Counter(item[0] for item in issues)
    print(f"Total sessions: {len(sessions)} across {len({str(s.get('rink_id')) for s in sessions})} rinks")
    print("Issue counts:", dict(summary))
    print("\n--- Sample non-past issues (up to 35) ---")
    shown = 0
    for item in issues:
        if item[0] == "PAST_SESSION":
            continue
        print(f"[{item[0]}] id={item[1]} | rink={item[2]} | {item[3]} | url={item[4]}")
        shown += 1
        if shown >= 35:
            break

if __name__ == "__main__":
    main()
