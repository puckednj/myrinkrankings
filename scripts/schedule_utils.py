import os
import re
import requests
from datetime import datetime
from zoneinfo import ZoneInfo

EASTERN = ZoneInfo("America/New_York")

STICK_PUCK_KEYWORDS = (
    "stick & puck",
    "stick and puck",
    "stick-and-puck",
    "stick/puck",
    "stick time",
    "sticktime",
    "stick-time",
    "cheap stick",
    "cheap skate",
    "cheapskate",
    "puck shoot",
    "shootaround",
)

OPEN_HOCKEY_KEYWORDS = (
    "open hockey",
    "open ice hockey",
    "adult open",
    "pickup hockey",
    "pick-up hockey",
    "pick up hockey",
    "drop-in hockey",
    "drop in hockey",
    "rat hockey",
    "lunch hockey",
    "noon hockey",
    "morning skate",
    "lunchtime hockey",
    "shinny",
)

EXCLUDE_KEYWORDS = (
    "learn to skate",
    "learn to play",
    "public skate",
    "public skating",
    "figure skating",
    "freestyle",
    "birthday",
    "private rental",
    "private ice",
    "clinic",
    "camp",
    "tryout",
    "league game",
)


def is_drop_in_hockey_session(raw_title: str, extra_text: str = "") -> bool:
    haystack = re.sub(r"\s+", " ", f"{raw_title} {extra_text}").strip().lower()
    if not haystack:
        return False
    if any(bad in haystack for bad in EXCLUDE_KEYWORDS):
        # Allow if explicitly labeled stick & puck or open hockey despite clinic/camp text
        if not any(good in haystack for good in STICK_PUCK_KEYWORDS + OPEN_HOCKEY_KEYWORDS):
            return False
    return any(kw in haystack for kw in STICK_PUCK_KEYWORDS + OPEN_HOCKEY_KEYWORDS)


def classify_session_type(raw_title: str, fallback: str = "Open Hockey") -> str:
    """
    Strictly normalizes every drop-in session into 'Stick & Puck' or 'Open Hockey'.
    Never outputs 'Shinny', while preserving the rink's original name in `title`.
    """
    t = re.sub(r"\s+", " ", (raw_title or "")).strip().lower()
    if any(kw in t for kw in STICK_PUCK_KEYWORDS):
        return "Stick & Puck"
    if any(kw in t for kw in OPEN_HOCKEY_KEYWORDS):
        return "Open Hockey"
    return "Stick & Puck" if "stick" in t or "puck" in t or "cheap" in t else fallback


def sanitize_title(raw_title: str) -> str:
    """
    Preserves local rink names (e.g., 'Cheap Skate', 'Cheap Stick Time', 'Stick Time')
    while replacing any accidental 'shinny' label with 'Open Hockey'.
    """
    cleaned = re.sub(r"\s+", " ", (raw_title or "")).strip()
    cleaned = re.sub(r"\bshinny\b", "Open Hockey", cleaned, flags=re.IGNORECASE)
    return cleaned


def upsert_rink_sessions(supabase_url: str, headers: dict, rink_id: int, sessions: list, rink_label: str):
    """
    Non-destructive sync:
    1. Prunes expired sessions (session_date < today ET) for this rink.
    2. Normalizes session_type into strictly 'Stick & Puck' or 'Open Hockey'.
    3. Upserts current/future sessions on unique_fingerprint without wiping valid future rows
       if a scraper temporarily returns partial data.
    """
    today_et = datetime.now(EASTERN).strftime("%Y-%m-%d")

    # 1. Remove past sessions only
    requests.delete(
        f"{supabase_url}/rest/v1/sessions?rink_id=eq.{rink_id}&session_date=lt.{today_et}",
        headers=headers,
        timeout=15,
    )

    if not sessions:
        print(f"No new sessions returned for {rink_label}; preserved any existing verified future rows.")
        return

    now_iso = datetime.now(EASTERN).isoformat()
    normalized_rows = []
    seen_fps = set()

    for s in sessions:
        if s.get("session_date", "") < today_et:
            continue
        fp = s["unique_fingerprint"]
        if fp in seen_fps:
            continue
        seen_fps.add(fp)

        raw_title = s.get("title") or s.get("session_type") or "Open Hockey"
        norm_type = classify_session_type(f"{raw_title} {s.get('session_type', '')}")
        clean_title = sanitize_title(raw_title)

        row = dict(s)
        row["rink_id"] = rink_id
        row["session_type"] = norm_type
        row["title"] = clean_title
        row["last_verified_at"] = now_iso
        normalized_rows.append(row)

    if not normalized_rows:
        return

    upsert_resp = requests.post(
        f"{supabase_url}/rest/v1/sessions?on_conflict=unique_fingerprint",
        headers=headers,
        json=normalized_rows,
        timeout=20,
    )
    if not upsert_resp.ok:
        print("Supabase upsert error:", upsert_resp.status_code, upsert_resp.text)
        upsert_resp.raise_for_status()

    print(f"Non-destructively synced {len(normalized_rows)} normalized sessions for {rink_label}!")
