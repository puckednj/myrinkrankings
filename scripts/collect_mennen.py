import os
import re
import time

BAD_TITLE_RE = re.compile(
    r"\b(freestyle|learn to play|ltp|figure skating|public skate|public skating|holiday dinner|birthday|rental|private ice|varsity|jv|high school|h\.s\.|practice|scrimmage|game|league)\b",
    re.I,
)

import requests
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo
from dotenv import load_dotenv

from schedule_utils import classify_session_type, upsert_rink_sessions

load_dotenv(".env")
load_dotenv(".env.local")

SUPABASE_URL = os.getenv("SUPABASE_URL") or os.getenv("NEXT_PUBLIC_SUPABASE_URL")
SUPABASE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY") or os.getenv("SUPABASE_SECRET_KEY")

HEADERS = {
    "apikey": SUPABASE_KEY or "",
    "Authorization": f"Bearer {SUPABASE_KEY or ''}",
    "Content-Type": "application/json",
    "Prefer": "resolution=merge-duplicates,return=minimal",
}

SOURCE_URL = "https://register1.vermontsystems.com/wbwsc/njmorriscounty.wsc/search.html?module=AR&display=calendar&type=Hockey&category=MENN"
BOOKING_URL = SOURCE_URL


def get_mennen_rink_id():
    if not SUPABASE_URL or not SUPABASE_KEY:
        raise SystemExit("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY")
    r = requests.get(
        f"{SUPABASE_URL}/rest/v1/rinks?name=ilike.*Mennen*&select=id,name",
        headers=HEADERS,
        timeout=15,
    )
    r.raise_for_status()
    rows = r.json()
    if not rows:
        raise SystemExit("Could not find Mennen Sports Arena in rinks table")
    return rows[0]["id"]


def parse_time_12h(t_str):
    t_clean = re.sub(r"\s+", " ", t_str.strip()).upper()
    dt = datetime.strptime(t_clean, "%I:%M %p")
    return dt.strftime("%H:%M:%S")


def _fetch_mennen_html():
    browser_headers = {
        "User-Agent": (
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
            "AppleWebKit/537.36 (KHTML, like Gecko) "
            "Chrome/131.0.0.0 Safari/537.36"
        ),
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
        "Connection": "keep-alive",
        "Upgrade-Insecure-Requests": "1",
    }
    urls = [
        SOURCE_URL,
        "https://njmorris.myvscloud.com/webtrac/web/search.html?module=AR&display=calendar&type=Hockey&category=MENN",
    ]
    last_err = None
    with requests.Session() as sess:
        sess.headers.update(browser_headers)
        for url in urls:
            for attempt in range(1, 4):
                try:
                    resp = sess.get(url, timeout=25, allow_redirects=True)
                    if resp.status_code in (403, 429, 500, 502, 503, 504):
                        last_err = requests.HTTPError(
                            f"{resp.status_code} response from {resp.url}",
                            response=resp,
                        )
                        time.sleep(2 * attempt)
                        continue
                    resp.raise_for_status()
                    return resp.text
                except requests.RequestException as exc:
                    last_err = exc
                    time.sleep(2 * attempt)
    if last_err:
        raise last_err
    raise RuntimeError("Failed to fetch Mennen schedule HTML")


def fetch_mennen_events():
    try:
        html = _fetch_mennen_html()
    except Exception as exc:
        print(f"[WARN] Mennen fetch blocked/failed ({exc}); skipping Mennen update and preserving existing rows.")
        return None

    eastern = ZoneInfo("America/New_York")
    now_et = datetime.now(eastern)
    today_str = now_et.strftime("%Y-%m-%d")
    max_date_str = (now_et + timedelta(days=21)).strftime("%Y-%m-%d")

    events = {}
    day_blocks = re.findall(
        r"<td[^>]*class=\"[^\"]*calendar__day[^\"]*\"[^>]*>(.*?)</td>",
        html,
        re.S,
    )

    for block in day_blocks:
        date_m = re.search(r"aria-label=\"Date:\s*(\d{2}/\d{2}/\d{4})\"", block)
        if not date_m:
            continue
        session_date = datetime.strptime(date_m.group(1), "%m/%d/%Y").strftime("%Y-%m-%d")
        if session_date < today_str or session_date > max_date_str:
            continue

        items = re.findall(r"<li[^>]*>(.*?)</li>", block, re.S)
        for li in items:
            item_id_m = re.search(r"data-state-item=\"(\d+)\"", li)
            item_id = item_id_m.group(1) if item_id_m else ""

            a_m = re.search(r"<a[^>]*>(.*?)</a>", li, re.S)
            inner = a_m.group(1) if a_m else li
            parts = [
                re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", p)).strip()
                for p in re.split(r"<br\s*/?>", inner, flags=re.I)
            ]
            parts = [p for p in parts if p]
            if len(parts) < 2:
                continue

            raw_title = parts[0].replace("&amp;", "&").strip()
            if BAD_TITLE_RE.search(str(raw_title or "")):
                continue
            time_range = parts[1]
            status_text = parts[2] if len(parts) > 2 else "Available"

            t_m = re.search(r"(\d{1,2}:\d{2}\s*[ap]m)\s*-\s*(\d{1,2}:\d{2}\s*[ap]m)", time_range, re.I)
            if not t_m:
                continue

            start_time = parse_time_12h(t_m.group(1))
            end_time = parse_time_12h(t_m.group(2))

            lower_name = raw_title.lower()
            if BAD_TITLE_RE.search(str(lower_name or "")):
                continue
            classified = classify_session_type(raw_title, rink_name="Mennen Sports Arena", source_url=SOURCE_URL)
            if classified == "Stick & Puck":
                session_type = "Stick & Puck"
                cost = 20.0
                note = f"$20/skater ({status_text})"
            elif classified == "Open Hockey":
                session_type = "Open Hockey"
                cost = 15.0
                note = f"$15/player, Goalies free ({status_text})"
            else:
                continue

            status_lower = status_text.lower()
            if "unavailable" in status_lower or "full" in status_lower or status_lower.startswith("0 of"):
                avail = "full"
            else:
                avail = "open"

            slug = re.sub(r"[^a-z0-9]+", "-", lower_name).strip("-")
            fingerprint = f"mennen-webtrac-{session_date}-{start_time[:5]}-{slug}-{item_id}"

            events[fingerprint] = {
                "unique_fingerprint": fingerprint,
                "session_type": session_type,
                "title": raw_title,
                "session_date": session_date,
                "start_time": start_time,
                "end_time": end_time,
                "cost": cost,
                "cost_notes": note,
                "registration_required": False,
                "availability_status": avail,
                "booking_url": BOOKING_URL,
                "source_url": SOURCE_URL,
                "is_verified": True,
                "last_verified_at": now_et.isoformat(),
            }

    return sorted(events.values(), key=lambda x: (x["session_date"], x["start_time"]))


def sync_to_supabase():
    rink_id = get_mennen_rink_id()
    sessions = fetch_mennen_events()
    if sessions is None:
        return
    print(f"Found {len(sessions)} upcoming sessions for Mennen Sports Arena:")
    for s in sessions[:12]:
        print(f"  -> {s['session_date']} | {s['start_time']} - {s['end_time']} | {s['session_type']} | {s['title']}")
    upsert_rink_sessions(SUPABASE_URL, HEADERS, rink_id, sessions, "Mennen")


if __name__ == "__main__":
    sync_to_supabase()
