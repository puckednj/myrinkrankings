import argparse
import html
import os
import re
import sys
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timedelta, timezone
from pathlib import Path

import requests

sys.path.insert(0, str(Path(__file__).resolve().parent))
from schedule_utils import (
    EASTERN,
    classify_session_type,
    is_rental_only_title,
    normalize_session_type,
    sanitize_title,
    upsert_rink_sessions,
)

for _fname in (".env", ".env.local"):
    if os.path.exists(_fname):
        for _line in open(_fname, encoding="utf-8"):
            _line = _line.strip()
            if _line and not _line.startswith("#") and "=" in _line:
                _k, _v = _line.split("=", 1)
                os.environ.setdefault(_k.strip(), _v.strip().strip('"').strip("'"))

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
HEADERS = {
    "apikey": SUPABASE_KEY,
    "Authorization": f"Bearer {SUPABASE_KEY}",
    "Content-Type": "application/json",
    "Prefer": "resolution=merge-duplicates,return=minimal",
}

# Reusable Crossbar /schedule/YYYY-MM-DD targets: (rink_id, state, name, base_url)
CROSSBAR_TARGETS = [
    (179, "CT", "Greenwich Skating Club", "https://www.greenwichskatingclub.org"),
    (107, "PA", "ErieBank Sports Park", "https://www.eriesportspark.org"),
    (331, "MI", "Patterson Ice Center", "https://www.pattersonicecenter.com"),
    (199, "CT", "South Windsor Arena", "https://www.southwindsorarena.com"),
]

TIME_RE = re.compile(r"^\s*(\d{1,2}):(\d{2})\s*([AP]M)\s*$", re.I)
TR_RE = re.compile(r"<tr[^>]*>(.*?)</tr>", re.S | re.I)
TD_RE = re.compile(r"<td[^>]*>(.*?)</td>", re.S | re.I)
TAG_RE = re.compile(r"<[^>]+>")


def slugify(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", (text or "").lower()).strip("-")[:36]


def parse_ampm(raw: str) -> str | None:
    m = TIME_RE.match(raw or "")
    if not m:
        return None
    hh, mm, ap = int(m.group(1)), int(m.group(2)), m.group(3).upper()
    if ap == "PM" and hh != 12:
        hh += 12
    if ap == "AM" and hh == 12:
        hh = 0
    if not (0 <= hh <= 23 and 0 <= mm <= 59):
        return None
    return f"{hh:02d}:{mm:02d}:00"


def clean_cell(raw: str) -> str:
    return re.sub(r"\s+", " ", html.unescape(TAG_RE.sub(" ", raw or ""))).strip()


def fetch_day(session: requests.Session, base_url: str, date_str: str) -> tuple[str, str]:
    url = f"{base_url}/schedule/{date_str}"
    try:
        r = session.get(url, timeout=15)
        if r.status_code == 200:
            return date_str, r.text
    except Exception:
        pass
    return date_str, ""


def fetch_crossbar_sessions(rid: int, name: str, base_url: str, days: int = 60) -> list[dict]:
    base_url = base_url.rstrip("/")
    now_et = datetime.now(EASTERN)
    verified_at = datetime.now(timezone.utc).isoformat()
    dates = [(now_et + timedelta(days=i)).strftime("%Y-%m-%d") for i in range(days)]

    s = requests.Session()
    s.headers.update({"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/126.0 Safari/537.36"})

    pages = {}
    with ThreadPoolExecutor(max_workers=8) as pool:
        futs = [pool.submit(fetch_day, s, base_url, d) for d in dates]
        for f in as_completed(futs):
            d, body = f.result()
            if body:
                pages[d] = body

    seen_fp = set()
    rows = []
    for date_str in dates:
        body = pages.get(date_str)
        if not body:
            continue
        day_url = f"{base_url}/schedule/{date_str}"
        # Strip header/nav to avoid duplicate menu links
        body = re.sub(r"<nav.*?</nav>|<header.*?</header>", " ", body, flags=re.S | re.I)

        for tr_html in TR_RE.findall(body):
            cells = [clean_cell(c) for c in TD_RE.findall(tr_html)]
            if len(cells) < 3:
                continue
            raw_title = cells[0]
            s_time = parse_ampm(cells[1])
            e_time = parse_ampm(cells[2])
            if not raw_title or not s_time:
                continue
            sheet = cells[3] if len(cells) >= 4 else ""
            title = sanitize_title(raw_title)
            if not title or is_rental_only_title(title):
                continue
            stype = normalize_session_type(title) or normalize_session_type(classify_session_type(title, name, day_url))
            if stype not in ("Stick & Puck", "Open Hockey"):
                continue
            try:
                s_dt = datetime.strptime(f"{date_str}T{s_time}", "%Y-%m-%dT%H:%M:%S").replace(tzinfo=EASTERN)
                if s_dt < now_et - timedelta(minutes=15):
                    continue
            except Exception:
                continue
            display_title = f"{title} ({sheet})" if sheet else title
            fp = f"cb-{slugify(name)}-{date_str}-{s_time[:5]}-{slugify(sheet or 'main')}-{slugify(title)}"
            if fp in seen_fp:
                continue
            seen_fp.add(fp)
            rows.append({
                "unique_fingerprint": fp,
                "session_type": stype,
                "title": display_title,
                "session_date": date_str,
                "start_time": s_time,
                "end_time": e_time,
                "cost": None,
                "cost_notes": "Confirm rate at rink",
                "registration_required": False,
                "availability_status": "open",
                "booking_url": day_url,
                "source_url": day_url,
                "is_verified": True,
                "last_verified_at": verified_at,
            })

    rows.sort(key=lambda x: (x["session_date"], x["start_time"]))
    return rows[:250]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()
    dry_run = args.dry_run or not SUPABASE_URL or not SUPABASE_KEY

    total_rows = 0
    active = 0
    for rid, state, name, base_url in CROSSBAR_TARGETS:
        try:
            rows = fetch_crossbar_sessions(rid, name, base_url)
            types = sorted(set(r["session_type"] for r in rows))
            print(f"[CROSSBAR] {state} | {rid} | {name}: {len(rows)} sessions {types}")
            if rows:
                active += 1
                total_rows += len(rows)
                if not dry_run:
                    upsert_rink_sessions(SUPABASE_URL, HEADERS, rid, rows, name)
        except Exception as exc:
            print(f"[CROSSBAR ERR] {state} | {rid} | {name}: {exc}")

    mode = "DRY RUN" if dry_run else "LIVE"
    print(f"=== CROSSBAR SUMMARY ({mode}): {active} / {len(CROSSBAR_TARGETS)} rinks | {total_rows} sessions ===")


if __name__ == "__main__":
    main()
