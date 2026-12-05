import json
import os
import re
import sys
import urllib.request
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
    req = urllib.request.Request(
        full_url,
        headers={"apikey": key, "Authorization": f"Bearer {key}"},
    )
    with urllib.request.urlopen(req, timeout=20) as resp:
        return json.loads(resp.read().decode("utf-8"))


def main():
    load_env()
    base_url = (os.environ.get("VITE_SUPABASE_URL") or os.environ.get("SUPABASE_URL") or "").rstrip("/")
    key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY") or os.environ.get("SUPABASE_ANON_KEY") or ""
    if not base_url or not key:
        print("Missing Supabase URL or API key in environment/.env", file=sys.stderr)
        sys.exit(2)

    sessions = fetch_json(
        f"{base_url}/rest/v1/sessions?select=id,rink_id,session_type,title,session_date,start_time,end_time,booking_url,source_url,last_verified_at&limit=2000",
        key,
    )
    rinks = {
        str(r["id"]): r
        for r in fetch_json(f"{base_url}/rest/v1/rinks?select=id,name,city,state&limit=2000", key)
    }

    now_et = datetime.now(EASTERN)
    today_et = now_et.strftime("%Y-%m-%d")
    now_t = now_et.strftime("%H:%M:%S")

    flags = []
    for s in sessions:
        sid = s.get("id")
        rid = str(s.get("rink_id"))
        rink_name = rinks.get(rid, {}).get("name", f"rink:{rid}")
        title = (s.get("title") or "").strip()
        stype = (s.get("session_type") or "").strip()
        sdate = (s.get("session_date") or "").strip()
        stime = (s.get("start_time") or "").strip()
        etime = (s.get("end_time") or "").strip()
        b_url = (s.get("booking_url") or "").strip()
        src_url = (s.get("source_url") or "").strip()

        if rid not in rinks:
            flags.append((sid, rink_name, "ORPHAN_RINK", f"rink_id={rid} missing from rinks"))
        if re.search(r"\b(rental|private ice|birthday)\b", title.lower()):
            flags.append((sid, rink_name, "RENTAL_OR_PRIVATE_TITLE", title))
        if stype not in ("Stick & Puck", "Open Hockey"):
            flags.append((sid, rink_name, "NON_STANDARD_TYPE", stype))
        if sdate < today_et or (sdate == today_et and (etime or stime) and (etime or stime) < now_t):
            flags.append((sid, rink_name, "PAST_SESSION", f"{sdate} {stime}-{etime}"))
        if not ((b_url or src_url).startswith(("http://", "https://"))):
            flags.append((sid, rink_name, "MISSING_URL", f"booking={b_url} source={src_url}"))

    print(f"Audited {len(sessions)} sessions across {len({str(s.get('rink_id')) for s in sessions})} rinks. Flags: {len(flags)}")
    for f in flags[:40]:
        print("FLAG:", f)
    sys.exit(1 if flags else 0)


if __name__ == "__main__":
    main()
