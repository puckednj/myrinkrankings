import argparse
import html
import os
import re
import sys
from datetime import datetime, timedelta
from pathlib import Path

import requests

sys.path.insert(0, str(Path(__file__).resolve().parent))
from schedule_utils import (
    EASTERN,
    classify_session_type,
    is_rental_only_title,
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

# Reusable EZFacility /Sessions targets: (rink_id, state, name, base_url)
EZFACILITY_TARGETS = [
    (182, "CT", "Danbury Ice Arena", "https://danburyarena.ezfacility.com"),
    (27, "NY", "Brewster Ice Arena", "https://brewstericearena.ezfacility.com"),
]

HOCKEY_TYPE_RE = re.compile(
    r"open\s*hockey|stick\s*(?:&|and)?\s*puck|stick(?:s)?\s*practice|stick\s*(?:&|and)?\s*shoot|drop[\s-]*in|pick[\s-]*up|shinny|rat\s*hockey|noon\s*hockey|lunch\s*hockey",
    re.I,
)


def parse_ez_dt(raw: str | None) -> str | None:
    if not raw:
        return None
    s = str(raw).strip()
    m = re.match(r"^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})", s)
    if not m:
        return None
    try:
        dt = datetime.strptime(m.group(1), "%Y-%m-%dT%H:%M:%S")
        return dt.replace(tzinfo=EASTERN).isoformat()
    except Exception:
        return None


def fetch_ezfacility_sessions(rid: int, name: str, base_url: str, days: int = 90) -> list[dict]:
    base_url = base_url.rstrip("/")
    sess_url = f"{base_url}/Sessions"
    s = requests.Session()
    s.headers.update({"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/126.0 Safari/537.36"})

    resp = s.get(sess_url, timeout=20)
    resp.raise_for_status()
    page = resp.text

    # Collect all positive numeric LocationId values (hidden inputs or select options)
    loc_ids = []
    for m in re.finditer(r'name="LocationId"[^>]*value="([1-9]\d*)"|value="([1-9]\d*)"[^>]*name="LocationId"', page):
        v = m.group(1) or m.group(2)
        if v and v not in loc_ids:
            loc_ids.append(v)
    loc_sel = re.search(r'<select[^>]*name="LocationId"[^>]*>(.*?)</select>', page, re.S)
    if loc_sel:
        for v in re.findall(r'value="([1-9]\d*)"', loc_sel.group(1)):
            if v not in loc_ids:
                loc_ids.append(v)
    if not loc_ids:
        loc_ids = [""]

    # Collect all resources
    resources = re.findall(r'name="(Resources\[(\d+)\]\.Id)"[^>]*value="([^"]+)"', page)

    # Identify hockey reservation type IDs dynamically from labels
    res_pairs = re.findall(
        r'</i>\s*([^<]{2,50}?)\s*</label>.*?ReservationTypes\[\d+\]\.Id[^>]*value="(\d+)"',
        page,
        re.S,
    )
    want_ids = {
        tid
        for label, tid in res_pairs
        if HOCKEY_TYPE_RE.search(html.unescape(label).strip())
    }
    res_types = re.findall(r'name="(ReservationTypes\[(\d+)\]\.Id)"[^>]*value="([^"]+)"', page)
    if not want_ids:
        return []

    tok_m = re.search(r'name="__RequestVerificationToken"[^>]*value="([^"]+)"', page)
    now_et = datetime.now(EASTERN)
    start_str = now_et.strftime("%Y-%m-%d")
    end_str = (now_et + timedelta(days=days)).strftime("%Y-%m-%d")

    seen_keys = set()
    rows = []
    for loc_id in loc_ids:
        data = [("LocationId", loc_id)] if loc_id else []
        for field_name, idx, val in resources:
            data.append((field_name, val))
            data.append((f"Resources[{idx}].Selected", "true"))
        for field_name, idx, val in res_types:
            data.append((field_name, val))
            data.append((f"ReservationTypes[{idx}].Selected", "true" if val in want_ids else "false"))
        for d in ("Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"):
            data.append((d, "true"))
        data.extend([
            ("StartTime", "12:00 AM"),
            ("EndTime", "11:59 PM"),
            ("StartDate", start_str),
            ("EndDate", end_str),
        ])
        if tok_m:
            data.append(("__RequestVerificationToken", tok_m.group(1)))

        r = s.post(
            f"{base_url}/Sessions/FilterResults",
            data=data,
            headers={"Referer": sess_url, "X-Requested-With": "XMLHttpRequest"},
            timeout=25,
        )
        if "json" not in (r.headers.get("content-type") or "").lower():
            continue
        items = r.json()
        if not isinstance(items, list):
            continue

        for ev in items:
            if ev.get("isRentalType"):
                continue
            raw_title = html.unescape(str(ev.get("title") or ev.get("reservationType") or "")).strip()
            title = sanitize_title(raw_title)
            if not title or is_rental_only_title(title):
                continue
            stype = classify_session_type(title, name, sess_url)
            if not stype:
                continue
            start_iso = parse_ez_dt(ev.get("start"))
            end_iso = parse_ez_dt(ev.get("end"))
            if not start_iso:
                continue
            try:
                if datetime.fromisoformat(start_iso) < now_et - timedelta(minutes=15):
                    continue
            except Exception:
                continue
            dedupe = (rid, title.lower(), start_iso, end_iso or "")
            if dedupe in seen_keys:
                continue
            seen_keys.add(dedupe)
            rows.append({
                "session_type": stype,
                "title": title,
                "start_time": start_iso,
                "end_time": end_iso,
                "booking_url": sess_url,
                "source_url": sess_url,
            })

    rows.sort(key=lambda x: x["start_time"])
    return rows[:250]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()
    dry_run = args.dry_run or not SUPABASE_URL or not SUPABASE_KEY

    total_rows = 0
    active = 0
    for rid, state, name, base_url in EZFACILITY_TARGETS:
        try:
            rows = fetch_ezfacility_sessions(rid, name, base_url)
            print(f"[EZF] {state} | {rid} | {name}: {len(rows)} sessions")
            if rows:
                active += 1
                total_rows += len(rows)
                if not dry_run:
                    upsert_rink_sessions(SUPABASE_URL, HEADERS, rid, rows, name)
        except Exception as exc:
            print(f"[EZF ERR] {state} | {rid} | {name}: {exc}")

    mode = "DRY RUN" if dry_run else "LIVE"
    print(f"=== EZFACILITY SUMMARY ({mode}): {active} / {len(EZFACILITY_TARGETS)} rinks | {total_rows} sessions ===")


if __name__ == "__main__":
    main()
