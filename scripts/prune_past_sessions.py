import argparse
import json
import os
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path
from zoneinfo import ZoneInfo


def load_env_file(path: str = ".env") -> None:
    env_path = Path(path)
    if not env_path.exists():
        return
    for line in env_path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))


def parse_session_end_utc(row: dict, tz_name: str = "America/New_York") -> datetime | None:
    d_str = row.get("session_date")
    if not d_str:
        return None
    t_str = row.get("end_time") or row.get("start_time") or "23:59:59"
    try:
        dt_naive = datetime.fromisoformat(f"{d_str}T{t_str}")
    except ValueError:
        return None
    tz = ZoneInfo(tz_name)
    return dt_naive.replace(tzinfo=tz).astimezone(timezone.utc)


def main() -> None:
    parser = argparse.ArgumentParser(description="Safely prune expired past sessions.")
    parser.add_argument("--grace-hours", type=int, default=24, help="Keep sessions ended within N hours.")
    parser.add_argument("--tz", default="America/New_York", help="Local timezone for session_date/end_time.")
    parser.add_argument("--dry-run", action="store_true", help="Preview matching expired sessions without deleting.")
    args = parser.parse_args()

    load_env_file()
    url = os.environ.get("SUPABASE_URL", "").rstrip("/")
    key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY") or os.environ.get("SUPABASE_ANON_KEY") or ""
    if not url or not key:
        print("SKIP_PRUNE: SUPABASE_URL or key not set in environment.")
        return

    now_utc = datetime.now(timezone.utc)
    cutoff_utc = now_utc - timedelta(hours=args.grace_hours)
    max_date = (now_utc + timedelta(days=1)).date().isoformat()

    query = urllib.parse.urlencode({
        "select": "id,rink_id,session_date,start_time,end_time,session_type",
        "session_date": f"lte.{max_date}",
    })
    endpoint = f"{url}/rest/v1/sessions?{query}"
    headers = {"apikey": key, "Authorization": f"Bearer {key}"}

    with urllib.request.urlopen(urllib.request.Request(endpoint, headers=headers), timeout=15) as resp:
        rows = json.loads(resp.read().decode("utf-8"))

    expired_ids = []
    for r in rows:
        end_utc = parse_session_end_utc(r, args.tz)
        if end_utc is not None and end_utc < cutoff_utc and r.get("id") is not None:
            expired_ids.append(r["id"])

    print(
        f"CUTOFF_UTC: {cutoff_utc.isoformat()} | CHECKED: {len(rows)} | "
        f"EXPIRED_CANDIDATES: {len(expired_ids)} | DRY_RUN: {args.dry_run}"
    )
    if args.dry_run or not expired_ids:
        return

    deleted = 0
    batch_size = 100
    for i in range(0, len(expired_ids), batch_size):
        chunk = ",".join(str(x) for x in expired_ids[i : i + batch_size])
        del_url = f"{url}/rest/v1/sessions?id=in.({urllib.parse.quote(chunk)})"
        del_req = urllib.request.Request(del_url, headers=headers, method="DELETE")
        with urllib.request.urlopen(del_req, timeout=15) as del_resp:
            if del_resp.status in (200, 204):
                deleted += len(expired_ids[i : i + batch_size])
    print(f"PRUNED_COUNT: {deleted}")


if __name__ == "__main__":
    main()
