from __future__ import annotations

from datetime import date, datetime, time, timedelta
from typing import Iterable
from zoneinfo import ZoneInfo

EASTERN = ZoneInfo("America/New_York")

WEEKDAY_MAP = {
    "mon": 0, "monday": 0,
    "tue": 1, "tuesday": 1,
    "wed": 2, "wednesday": 2,
    "thu": 3, "thursday": 3,
    "fri": 4, "friday": 4,
    "sat": 5, "saturday": 5,
    "sun": 6, "sunday": 6,
}


def parse_weekday(value: int | str) -> int:
    if isinstance(value, int) and 0 <= value <= 6:
        return value
    key = str(value).strip().lower()
    if key not in WEEKDAY_MAP:
        raise ValueError(f"Unsupported weekday: {value!r}")
    return WEEKDAY_MAP[key]


def parse_hhmm(value: str) -> time:
    parts = [int(p) for p in value.strip().split(":")]
    if len(parts) == 2:
        return time(parts[0], parts[1])
    if len(parts) == 3:
        return time(parts[0], parts[1], parts[2])
    raise ValueError(f"Expected HH:MM time, got: {value!r}")


def expand_recurring_rule(
    rule: dict,
    start_date: date,
    end_date: date,
    timezone: str = "America/New_York",
) -> list[dict]:
    """Expand a weekly schedule rule into concrete session dicts, skipping blackouts."""
    weekday = parse_weekday(rule["weekday"])
    start_t = parse_hhmm(rule["start_time"])
    end_t = parse_hhmm(rule["end_time"])

    season_start = date.fromisoformat(rule["season_start"]) if rule.get("season_start") else start_date
    season_end = date.fromisoformat(rule["season_end"]) if rule.get("season_end") else end_date

    eff_start = max(start_date, season_start)
    eff_end = min(end_date, season_end)
    if eff_start > eff_end:
        return []

    blackouts: set[date] = {
        date.fromisoformat(d) for d in (rule.get("blackout_dates") or [])
    }

    tz = ZoneInfo(timezone)
    days_ahead = (weekday - eff_start.weekday()) % 7
    cur = eff_start + timedelta(days=days_ahead)
    rows: list[dict] = []

    while cur <= eff_end:
        if cur not in blackouts:
            start_dt = datetime.combine(cur, start_t, tzinfo=tz)
            end_dt = datetime.combine(cur, end_t, tzinfo=tz)
            rows.append({
                "rink_id": rule["rink_id"],
                "session_type": normalize_session_type(rule.get("session_type", "Stick & Puck")) or "Stick & Puck",
                "title": rule.get("title", "Stick & Puck"),
                "session_date": cur.isoformat(),
                "start_time": start_t.strftime("%H:%M"),
                "end_time": end_t.strftime("%H:%M"),
                "starts_at": start_dt.isoformat(),
                "ends_at": end_dt.isoformat(),
                "source_url": rule.get("source_url", ""),
                "notes": rule.get("notes", ""),
            })
        cur += timedelta(days=7)

    return rows


def expand_rules(
    rules: Iterable[dict],
    start_date: date,
    end_date: date,
    timezone: str = "America/New_York",
) -> list[dict]:
    out: list[dict] = []
    for r in rules:
        out.extend(expand_recurring_rule(r, start_date=start_date, end_date=end_date, timezone=timezone))
    return out


import html as _html
import json as _json
import re as _re
import urllib.parse as _parse
import urllib.request as _request
from pathlib import Path



NON_DROPIN_SESSION_RE = _re.compile(
    r"\b(freestyle|freeskate|pre[\s-]*freeskate|figure\s*skat(?:e|ing)|learn\s*to\s*play|\bltp\b|public\s*skat(?:e|ing)|holiday\s*dinner|birthday|party|private\s+(?:ice|session|lesson|rental)|rink\s+rental|sheet\s+rental|contract\s+ice|charter|wedding|varsity|\bjv\b|high\s*school|practice|scrimmage|game|league|clinic|camp|try\s*out|tryout|cancel(?:led|ed)?)\b",
    _re.I,
)


def normalize_session_type(raw: str | None) -> str | None:
    if raw is None:
        return None
    cleaned = sanitize_title(str(raw)).strip()
    if not cleaned:
        return None
    low = cleaned.lower().replace("_", " ")
    low = _re.sub(r"\s+", " ", low)
    if cleaned == "Stick & Puck" or low in ("stick & puck", "stick and puck", "stick n puck", "stick time", "stickandpuck", "sticks & pucks", "sticks and pucks", "stick and shoot", "stick & shoot", "sticks and shoots", "sticks & shoots", "skate and shoot", "skate & shoot"):
        return "Stick & Puck"
    if (_re.search(r"\bsticks?[\s'-]*(?:&|and|n)?[\s'-]*pucks?\b", low) or _re.search(r"\bstick\s*practice\b", low) or _re.search(r"\bsticks?[\s'-]*(?:&|and|n)?[\s'-]*shoots?\b", low) or _re.search(r"\bskate[\s'-]*(?:&|and)[\s'-]*shoot\b", low)) and not _re.search(r"\b(clinic|lesson|class|camp|team|birthday|rental|private|league)\b", low):
        return "Stick & Puck"
    if cleaned == "Open Hockey" or low in ("open hockey", "drop in hockey", "drop-in hockey", "adult drop-in", "adult drop in", "adult drop-in hockey", "adult drop in hockey", "pick up hockey", "pickup hockey", "rat hockey", "shinny"):
        return "Open Hockey"
    if any(_re.search(pat, low) for pat in STICK_AND_PUCK_PATTERNS):
        if not NON_DROPIN_SESSION_RE.search(low) and "rental" not in low:
            return "Stick & Puck"
    if any(_re.search(pat, low) for pat in OPEN_HOCKEY_PATTERNS):
        if not NON_DROPIN_SESSION_RE.search(low) and "rental" not in low:
            return "Open Hockey"
    return None


def sanitize_title(raw: str | None) -> str:
    if not raw:
        return ""
    cleaned = _html.unescape(str(raw))
    cleaned = _re.sub(r"<[^>]+>", " ", cleaned)
    cleaned = _re.sub(r"\s+", " ", cleaned).strip()
    return cleaned


def is_rental_only_title(raw: str | None) -> bool:
    low = sanitize_title(raw).lower()
    if not low:
        return False
    if "rental" in low or "charter" in low or "contract ice" in low or "private" in low or "birthday" in low or "party" in low or "wedding" in low:
        return True
    return False


import json


STICK_AND_PUCK_PATTERNS = (
    r"\bstick\s*(?:&|and|n['?]*)?\s*(?:puck|pck|pcuk|pick|time)\b",
    r"\bstick[\s_-]*time\b",
    r"\bpuck\s*(?:&|and|n)?\s*(?:stick|time)\b",
    r"\bskate\s*(?:&|and|n)?\s*shoot\b",
    r"\bshoot\s*(?:&|and|n)?\s*(?:score|puck|around)\b",
    r"\bskills?\s*(?:&|and|n)?\s*puck\b",
    r"\bsticks?\s*(?:&|and|n+'*|'+)\s*[']*\s*pucks?\b",
)

OPEN_HOCKEY_PATTERNS = (
    r"\bopen\s*hockey\b",
    r"\bdrop[\s-]*in\s*hockey\b",
    r"\bpick[\s-]*up\s*hockey\b",
    r"\brat\s*hockey\b",
    r"\bshinny\b",
    r"\bpond\s*hockey\b",
    r"\bopen\s*ice\b",
    r"\b(?:noon|lunch|lunchtime|midnight|late[\s-]*night)\s*(?:open\s*)?hockey\b",
    r"\badult\s*pick[\s-]*up\b",
    r"\bopen\s*training\b",
    r"\bopen\s*skills\b",
    r"\bdrop[\s-]*in\s*(?:skills|training)\b",
)


def log_unseen_session_title(title: str | None, rink_name: str = "", source_url: str = "", out_path: str = "tmp/unseen_session_titles.json") -> None:
    clean = sanitize_title(title)
    if not clean or is_rental_only_title(clean) or NON_DROPIN_SESSION_RE.search(clean):
        return
    low = clean.lower()
    if "public skate" in low or "public skating" in low or "cheap skate" in low or "bumper car" in low:
        return
    target = Path(out_path)
    target.parent.mkdir(parents=True, exist_ok=True)
    existing = []
    if target.exists():
        try:
            existing = json.loads(target.read_text(encoding="utf-8"))
        except Exception:
            existing = []
    key = (clean.lower(), rink_name.strip().lower(), source_url.strip())
    seen = {(x.get("title", "").lower(), x.get("rink_name", "").lower(), x.get("source_url", "")) for x in existing}
    if key not in seen:
        existing.append({
            "title": clean,
            "rink_name": rink_name,
            "source_url": source_url,
        })
        target.write_text(json.dumps(existing, indent=2), encoding="utf-8")


def classify_session_type(raw: str | None, rink_name: str = "", source_url: str = "") -> str | None:
    clean = sanitize_title(raw)
    low = clean.lower()
    if not low:
        return None
    if is_rental_only_title(clean) or NON_DROPIN_SESSION_RE.search(low):
        return None
    if any(_re.search(pat, low) for pat in STICK_AND_PUCK_PATTERNS):
        return "Stick & Puck"
    if any(_re.search(pat, low) for pat in OPEN_HOCKEY_PATTERNS):
        return "Open Hockey"
    if "public skate" in low or "public skating" in low:
        return "Public Skate"
    log_unseen_session_title(clean, rink_name=rink_name, source_url=source_url)
    return None


def upsert_rink_sessions(supabase_url: str, headers: dict, rink_id: int | None, rows: list[dict], label: str = "") -> int:
    if not rows:
        print(f"[SKIP_EMPTY] {label or rink_id}: 0 rows returned; preserving existing sessions.")
        return 0
    if not supabase_url or not rink_id:
        print(f"[SKIP_CONFIG] {label or rink_id}: missing SUPABASE_URL or rink_id ({len(rows)} rows staged).")
        return 0

    allowed_types = {"Stick & Puck", "Open Hockey"}
    payload = []
    for r in rows:
        item = dict(r)
        stype = normalize_session_type(item.get("session_type")) or item.get("session_type")
        if stype not in allowed_types:
            continue
        item["rink_id"] = rink_id
        if "title" in item:
            item["title"] = sanitize_title(item.get("title"))
        if not item.get("unique_fingerprint"):
            continue
        payload.append(item)

    if not payload:
        print(f"[SKIP_FILTERED] {label or rink_id}: no rows with unique_fingerprint.")
        return 0

    base = supabase_url.rstrip("/")
    endpoint = f"{base}/rest/v1/sessions?on_conflict=unique_fingerprint"
    req_headers = dict(headers)
    req_headers.setdefault("Content-Type", "application/json")
    req_headers["Prefer"] = "resolution=merge-duplicates,return=minimal"

    upserted = 0
    batch_size = 100
    for i in range(0, len(payload), batch_size):
        chunk = payload[i : i + batch_size]
        req = _request.Request(
            endpoint,
            data=_json.dumps(chunk).encode("utf-8"),
            headers=req_headers,
            method="POST",
        )
        try:
            with _request.urlopen(req, timeout=20) as resp:
                if resp.status in (200, 201, 204):
                    upserted += len(chunk)
        except _request.HTTPError as exc:
            err_body = ""
            try:
                err_body = exc.read().decode("utf-8", errors="replace")
            except Exception:
                pass
            print(f"[UPSERT_ERR] {label or rink_id}: HTTP {exc.code} {exc.reason} — {err_body}")
            raise

    print(f"[UPSERTED] {label or rink_id}: {upserted} sessions")
    return upserted

import re as _re

_OUTDOOR_CUE_RE = _re.compile(
    r"\boutdoor\b|\bopen[- ]air\b|\bsemi[- ]open\b|\bpartially\s+open\b|"
    r"\bno roof\b|\broofless\b|\bopen[- ]sided?\b|"
    r"\bmissing\s+(?:a\s+|one\s+)?wall\b|\bopen wall\b|\bwall missing\b|\bexposed to wind|outdoor sheet|1 outdoor|one outdoor\b",
    _re.IGNORECASE,
)

KNOWN_OUTDOOR_RINK_KEYS = {
    'beacon hill club|summit|nj',
    'englewood field club|englewood|nj',
    'town of secaucus ice rink|secaucus|nj',
    'brewster ice arena|brewster|ny',
}

EXCLUDED_OUTDOOR_RINK_KEYS = {
    'joseph a. scanlon ice rink|philadelphia|pa',
}

PARTIAL_OUTDOOR_RINK_KEYS = {"brewster ice arena|brewster|ny", "centene community ice center|maryland heights|mo", "northwell health ice center|east meadow|ny", "winding river skating center|toms river|nj"}

def get_outdoor_scope_label(rink: dict) -> str:
    if not rink or not is_outdoor_rink(rink):
        return ""
    _k = "|".join(str(rink.get(k) or "").strip().lower() for k in ("name", "city", "state"))
    _txt = str(rink.get("sheet_temp_notes") or "")
    if _k in PARTIAL_OUTDOOR_RINK_KEYS:
        return "Partial Outdoor (1 sheet)"
    return "Outdoor"

def is_outdoor_rink(rink: dict) -> bool:
    """True for outdoor rinks, open-air/no-roof rinks, or rinks missing at least one wall."""
    ft = str((rink or {}).get("facility_type") or "").strip()
    if _re.fullmatch(r"outdoor", ft, _re.IGNORECASE):
        return True
    blob = " ".join(
        str((rink or {}).get(k) or "")
        for k in ("facility_type", "inside_temp_rating", "sheet_temp_notes", "viewing_comfort")
    )
    return bool(_OUTDOOR_CUE_RE.search(blob))
