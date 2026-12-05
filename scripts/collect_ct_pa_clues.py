import hashlib
import json
import os
import re
from collections import defaultdict
from datetime import date, datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

from schedule_utils import classify_session_type, is_rental_only_title, sanitize_title, upsert_rink_sessions

EASTERN = ZoneInfo("America/New_York")
BLACKOUT_DATES = {"2026-12-25", "2027-01-01"}

RINK_CONFIG = {
    "South Windsor Arena": {
        "rink_id": 199,
        "state": "CT",
        "source_url": "https://www.register.southwindsorarena.com/program/stick-time-pickup-hockey/35652",
    },
    "Class of 1923 Arena": {
        "rink_id": 76,
        "state": "PA",
        "source_url": "https://icerink.business-services.upenn.edu/calendar-page",
    },
    "Ice Line Quad Rinks": {
        "rink_id": 1,
        "state": "PA",
        "source_url": "https://icelinequadrinks.com/public-events/open-hockey/",
    },
    "Northwest Arena": {
        "rink_id": 172,
        "state": "NY",
        "source_url": "https://northwestarena.com/calendar/",
    },
    "City Ice Pavilion": {
        "rink_id": 119,
        "state": "NY",
        "source_url": "https://cityicepavilion.com/master-schedule/",
    },
}


def load_env() -> None:
    env_path = Path(".env")
    if env_path.exists():
        for line in env_path.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                k, v = line.split("=", 1)
                os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))


def to_24h(t_str: str) -> str:
    dt = datetime.strptime(re.sub(r"\s+", " ", t_str.strip()).upper(), "%I:%M %p")
    return dt.strftime("%H:%M:%S")


def make_fingerprint(state: str, rink_name: str, session_date: str, start_time: str, end_time: str, session_type: str, title: str) -> str:
    raw = "|".join([
        state.strip().upper(),
        sanitize_title(rink_name).lower(),
        session_date.strip(),
        start_time.strip(),
        end_time.strip(),
        session_type.strip().lower(),
        sanitize_title(title).lower(),
    ])
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()[:32]


def fetch_northwest_arena_rows(today: date, horizon_days: int = 30) -> list[dict]:
    import urllib.request

    cfg = RINK_CONFIG["Northwest Arena"]
    url = cfg["source_url"]
    end_dt = today + timedelta(days=horizon_days)
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (compatible; RinkScheduleBot/1.0)"})
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            html = resp.read().decode("utf-8", errors="ignore")
    except Exception as exc:
        print(f"[SKIP_EMPTY] Northwest Arena fetch failed: {exc}")
        return []

    blocks = re.findall(r'<script[^>]+type=["\']application/ld\+json["\'][^>]*>(.*?)</script>', html, re.S | re.I)
    rows: list[dict] = []
    for raw in blocks:
        try:
            data = json.loads(raw.strip())
        except Exception:
            continue
        for obj in (data if isinstance(data, list) else [data]):
            if not isinstance(obj, dict):
                continue
            title = sanitize_title(obj.get("name"))
            s_raw = obj.get("startDate")
            e_raw = obj.get("endDate")
            if not title or not s_raw or not e_raw or "T" not in str(s_raw) or "T" not in str(e_raw):
                continue
            if is_rental_only_title(title):
                continue
            stype = classify_session_type(title, rink_name="Northwest Arena", source_url=url)
            if stype not in ("Stick & Puck", "Open Hockey"):
                continue
            s_dt = datetime.fromisoformat(str(s_raw)).astimezone(EASTERN)
            e_dt = datetime.fromisoformat(str(e_raw)).astimezone(EASTERN)
            if s_dt.date() < today or s_dt.date() > end_dt:
                continue
            rows.append({
                "rink_name": "Northwest Arena",
                "session_date": s_dt.date().isoformat(),
                "start_time": s_dt.strftime("%H:%M:%S"),
                "end_time": e_dt.strftime("%H:%M:%S"),
                "session_type": stype,
                "title": title,
            })
    if not rows:
        print("[SKIP_EMPTY] Northwest Arena returned 0 upcoming hockey rows")
    return rows


def _parse_ics_dt_eastern(raw_val: str, tz_param: str | None = None) -> datetime | None:
    s = raw_val.strip()
    if s.endswith("Z"):
        dt = datetime.strptime(s, "%Y%m%dT%H%M%SZ").replace(tzinfo=ZoneInfo("UTC"))
        return dt.astimezone(EASTERN)
    if "T" in s:
        dt = datetime.strptime(s[:15], "%Y%m%dT%H%M%S")
        tz = ZoneInfo(tz_param) if tz_param else EASTERN
        return dt.replace(tzinfo=tz).astimezone(EASTERN)
    return None


def fetch_city_ice_pavilion_rows(today: date, horizon_days: int = 45) -> list[dict]:
    import base64
    import urllib.parse
    import urllib.request

    cfg = RINK_CONFIG["City Ice Pavilion"]
    url = cfg["source_url"]
    end_dt = today + timedelta(days=horizon_days)
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (compatible; RinkScheduleBot/1.0)"})
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            html = resp.read().decode("utf-8", errors="ignore")
    except Exception as exc:
        print(f"[SKIP_EMPTY] City Ice Pavilion page fetch failed: {exc}")
        return []

    embeds = re.findall(r'https?://calendar\.google\.com/calendar/embed\?[^\"\'<>]+', html, re.I)
    if not embeds:
        print("[SKIP_EMPTY] City Ice Pavilion had no Google Calendar embed")
        return []

    qs = urllib.parse.parse_qs(urllib.parse.urlparse(embeds[0].replace("&amp;", "&")).query)
    cal_ids: list[str] = []
    for s in qs.get("src", []):
        padded = s + "=" * ((4 - len(s) % 4) % 4)
        try:
            decoded = base64.b64decode(padded).decode("utf-8", errors="ignore")
            cal_ids.append(decoded if "@" in decoded else s)
        except Exception:
            cal_ids.append(s)

    rows: list[dict] = []
    for cal_id in cal_ids:
        if "holiday@group.v.calendar.google.com" in cal_id:
            continue
        ics_url = f"https://calendar.google.com/calendar/ical/{urllib.parse.quote(cal_id)}/public/basic.ics"
        try:
            with urllib.request.urlopen(urllib.request.Request(ics_url, headers={"User-Agent": "Mozilla/5.0"}), timeout=8) as resp:
                ics = resp.read().decode("utf-8", errors="ignore")
        except Exception:
            continue
        if "BEGIN:VCALENDAR" not in ics:
            continue

        unfolded = re.sub(r"\r?\n[ \t]", "", ics)
        for block in unfolded.split("BEGIN:VEVENT")[1:]:
            sum_m = re.search(r"SUMMARY[^:]*:([^\r\n]+)", block)
            dt_s = re.search(r"DTSTART(?:;TZID=([^:;\r\n]+))?[^:]*:([0-9TZ]+)", block)
            dt_e = re.search(r"DTEND(?:;TZID=([^:;\r\n]+))?[^:]*:([0-9TZ]+)", block)
            if not sum_m or not dt_s or not dt_e:
                continue
            raw_title = re.sub(r"\\([,;nN])", lambda m: "\n" if m.group(1).lower() == "n" else m.group(1), sum_m.group(1).strip())
            title = sanitize_title(raw_title)
            if not title or is_rental_only_title(title):
                continue
            stype = classify_session_type(title, rink_name="City Ice Pavilion", source_url=url)
            if stype not in ("Stick & Puck", "Open Hockey"):
                continue
            s_dt = _parse_ics_dt_eastern(dt_s.group(2), dt_s.group(1))
            e_dt = _parse_ics_dt_eastern(dt_e.group(2), dt_e.group(1))
            if not s_dt or not e_dt:
                continue
            if s_dt.date() < today or s_dt.date() > end_dt:
                continue
            rows.append({
                "rink_name": "City Ice Pavilion",
                "session_date": s_dt.date().isoformat(),
                "start_time": s_dt.strftime("%H:%M:%S"),
                "end_time": e_dt.strftime("%H:%M:%S"),
                "session_type": stype,
                "title": title,
            })

    if not rows:
        print("[SKIP_EMPTY] City Ice Pavilion returned 0 upcoming hockey rows")
    return rows


def build_candidates(today: date, horizon_days: int = 21) -> list[dict]:
    rows: list[dict] = []
    end_dt = today + timedelta(days=horizon_days)

    penn_rules = [
        (2, "08:15:00", "09:45:00", "Open Hockey", "Open Hockey - All Skill Levels"),
        (4, "07:30:00", "09:00:00", "Open Hockey", "Open Hockey - All Skill Levels"),
        (4, "10:45:00", "12:15:00", "Open Hockey", "Novice Open Hockey"),
        (4, "14:00:00", "15:00:00", "Stick & Puck", "Stick and Puck - All Skill Levels"),
    ]

    cur = today
    while cur <= end_dt:
        if cur.weekday() == 4:
            rows.append({
                "rink_name": "South Windsor Arena",
                "session_date": cur.isoformat(),
                "start_time": "08:00:00",
                "end_time": "09:30:00",
                "session_type": classify_session_type("Stick Time - Pickup Hockey"),
                "title": sanitize_title("South Windsor Arena Stick Time"),
            })
        for wd, st, et, stype, title in penn_rules:
            if cur.weekday() == wd:
                rows.append({
                    "rink_name": "Class of 1923 Arena",
                    "session_date": cur.isoformat(),
                    "start_time": st,
                    "end_time": et,
                    "session_type": stype,
                    "title": sanitize_title(title),
                })
        cur += timedelta(days=1)

    iceline_raw = [
        ("December 4", "12:30 pm - 2:00 pm", "Adult Open Hockey 18+"),
        ("December 8", "10:45 am - 12:15 pm", "Adult Open Hockey 18+"),
        ("December 9", "12:15 pm - 1:45 pm", "Adult Open Hockey 18+"),
        ("December 10", "11:15 am - 12:45 pm", "Adult Open Hockey 18+"),
        ("December 11", "12:30 pm - 2:00 pm", "Adult Open Hockey 18+"),
        ("December 15", "10:45 am - 12:15 pm", "Adult Open Hockey 18+"),
        ("December 16", "12:15 pm - 1:45 pm", "Adult Open Hockey 18+"),
        ("December 17", "11:15 am - 12:45 pm", "Adult Open Hockey 18+"),
        ("December 18", "12:30 pm - 2:00 pm", "Adult Open Hockey 18+"),
    ]
    for d_str, span, raw_title in iceline_raw:
        if is_rental_only_title(raw_title):
            continue
        stype = classify_session_type(raw_title)
        if stype not in ("Stick & Puck", "Open Hockey"):
            continue
        dt = datetime.strptime(f"{d_str} {today.year}", "%B %d %Y").date()
        if dt < today or dt > end_dt:
            continue
        s_part, e_part = [p.strip() for p in span.split("-", 1)]
        rows.append({
            "rink_name": "Ice Line Quad Rinks",
            "session_date": dt.isoformat(),
            "start_time": to_24h(s_part),
            "end_time": to_24h(e_part),
            "session_type": stype,
            "title": sanitize_title(raw_title),
        })

    rows.extend(fetch_northwest_arena_rows(today, horizon_days=max(horizon_days, 30)))
    rows.extend(fetch_city_ice_pavilion_rows(today, horizon_days=max(horizon_days, 45)))
    return rows


def _fetch_rink_timezones(base_url: str, headers: dict[str, str]) -> dict[int, str]:
    tz_map = {cfg["rink_id"]: "America/New_York" for cfg in RINK_CONFIG.values()}
    if not base_url:
        return tz_map
    try:
        url = f"{base_url}/rest/v1/rinks?select=id,timezone&limit=2000"
        req = urllib.request.Request(url, headers=headers)
        with urllib.request.urlopen(req, timeout=15) as resp:
            rows = json.loads(resp.read().decode("utf-8"))
        for r in rows:
            if r.get("id") is not None and r.get("timezone"):
                tz_map[int(r["id"])] = str(r["timezone"])
    except Exception:
        pass
    return tz_map


def _parse_hms_time(raw_val: str):
    from datetime import time as _time
    parts = [int(part) for part in str(raw_val).strip().split(":")]
    while len(parts) < 3:
        parts.append(0)
    return _time(parts[0], parts[1], parts[2])


def _attach_utc_bounds(row: dict, tz_name: str) -> dict:
    tz = ZoneInfo(tz_name or "America/New_York")
    d = datetime.strptime(str(row["session_date"])[:10], "%Y-%m-%d").date()
    st = _parse_hms_time(row["start_time"])
    et = _parse_hms_time(row["end_time"])
    start_local = datetime.combine(d, st, tzinfo=tz)
    end_date = d + timedelta(days=1) if et <= st else d
    end_local = datetime.combine(end_date, et, tzinfo=tz)
    enriched = dict(row)
    enriched["start_at"] = start_local.isoformat()
    enriched["end_at"] = end_local.isoformat()
    return enriched


def main() -> None:
    load_env()
    now_et = datetime.now(EASTERN).replace(tzinfo=None)
    today_et = now_et.date()

    raw_rows = build_candidates(today_et, horizon_days=21)
    grouped: dict[str, list[dict]] = defaultdict(list)

    for r in raw_rows:
        rname = r["rink_name"]
        cfg = RINK_CONFIG[rname]
        start_dt = datetime.fromisoformat(f"{r['session_date']}T{r['start_time']}")
        if r["session_date"] in BLACKOUT_DATES or start_dt < now_et:
            continue
        title = sanitize_title(r["title"])
        fp = make_fingerprint(
            cfg["state"],
            rname,
            r["session_date"],
            r["start_time"],
            r["end_time"],
            r["session_type"],
            title,
        )
        grouped[rname].append({
            "session_date": r["session_date"],
            "start_time": r["start_time"],
            "end_time": r["end_time"],
            "session_type": r["session_type"],
            "title": title,
            "source_url": cfg["source_url"],
            "unique_fingerprint": fp,
        })

    supabase_url = (os.environ.get("VITE_SUPABASE_URL") or os.environ.get("SUPABASE_URL") or "").rstrip("/")
    key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY") or os.environ.get("SUPABASE_ANON_KEY") or ""
    headers = {
        "apikey": key,
        "Authorization": f"Bearer {key}",
        "Content-Type": "application/json",
    }

    rink_tz_map = _fetch_rink_timezones(supabase_url, headers)
    total = 0
    for rname, cfg in RINK_CONFIG.items():
        rink_tz = rink_tz_map.get(cfg["rink_id"], "America/New_York")
        rows = [_attach_utc_bounds(item, rink_tz) for item in grouped.get(rname, [])]
        total += upsert_rink_sessions(supabase_url, headers, cfg["rink_id"], rows, label=rname)
    print(f"DONE: {total} sessions processed")


if __name__ == "__main__":
    main()
