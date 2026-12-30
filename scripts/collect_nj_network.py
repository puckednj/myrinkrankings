import os, re, json, requests
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo
from dotenv import load_dotenv
from schedule_utils import normalize_session_type, EASTERN, classify_session_type, is_rental_only_title, sanitize_title, upsert_rink_sessions

load_dotenv(".env")
load_dotenv(".env.local")

SUPABASE_URL = os.getenv("SUPABASE_URL") or os.getenv("NEXT_PUBLIC_SUPABASE_URL")
SUPABASE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY") or os.getenv("SUPABASE_SECRET_KEY")
HEADERS = {
    "apikey": SUPABASE_KEY,
    "Authorization": f"Bearer {SUPABASE_KEY}",
    "Content-Type": "application/json",
    "Prefer": "resolution=merge-duplicates,return=minimal",
}

BOND_RINKS = [
    ("Ice Land Skating Center", "https://schedule.bondsports.co/schedule/ice-land-schedule", ""),
    ("Igloo Ice Rink", "https://www.skateigloo.com/hockey", ""),
    ("SportsCare Arena", "https://schedule.bondsports.co/schedule/sportscare-arena", ""),
]

DAYSMART_RINKS = [
    ("Flyers Training Center", "flyers", "https://www.flyerstrainingcenter.com/", "https://member.daysmartrecreation.com/#/online/flyers/event-registration"),
    ("Hollydell Ice Arena", "hollydell", "https://www.hollydellicearena.com/", "https://member.daysmartrecreation.com/#/online/hollydell/event-registration"),
]

ICAL_RINKS = [
]

BOND_API_RINKS = [
    ("Howell Ice Arena", 345, "https://bondsports.co/org/325/345/schedule", "https://bondsports.co/org/325/345/schedule"),
    ("Jersey Shore Arena", 335, "https://bondsports.co/org/325/335/schedule", "https://bondsports.co/org/325/335/schedule"),
    ("Skylands Ice World", 320, "https://www.skylandsiceworldnj.com/", "https://bondsports.co/activity/programs"),
    ("East Brunswick Ice Arena", 322, "https://icearena.eastbrunswick.org/1065/Hockey-Programs", "https://bondsports.co/activity/programs"),
    ("Pennsauken Skate Zone", 332, "https://www.pennsaukenskatezone.com/daily-weekly-schedule", "https://bondsports.co/organization/320/form/797"),
    ("Ice Vault Arena", 378, "https://www.icevault.com/stick-puck.php", "https://bondsports.co/activity/programs/CO_ED-adult-HOCKEY/4843"),
]

OHC_RINKS = [
    ("Flemington Ice Arena", "https://openhockeycalendar.com/hockey/nj/flemington", "https://www.flemingtonice.com"),
    ("Union Sports Arena", "https://openhockeycalendar.com/hockey/nj/union", "https://www.unionsportsarena.com"),
    ("Winding River Skating Center", "https://openhockeycalendar.com/hockey/nj/toms-river", "https://www.tomsrivertownship.com"),
]

BAD_SESSION_RE = re.compile(
    r"\b(freestyle|learn to play|ltp|figure skating|public skate|public skating|holiday dinner|birthday|rental|private ice|varsity|jv|high school|h\.s\.|practice|scrimmage|game|league)\b",
    re.I,
)

def _is_valid_hockey_title(title: str) -> bool:
    t = (title or "").strip()
    if not t:
        return False
    is_stick_practice = bool(re.search(r"\b(?:skater|goalie|adult|open|public)?\s*sticks?\s*practice\b", t, re.I)) and not bool(re.search(r"\b(clinic|lesson|class|camp|team|birthday|rental|private|league)\b", t, re.I))
    if BAD_SESSION_RE.search(t) and not is_stick_practice:
        return False
    return bool(re.search(r"\b(stick[\s_-]*time|sticks?|pucks?|open.?hockey|drop.?in|pickup|shinny|shoot)\b", t, re.I))

def _norm_stype(raw_stype: str | None, title: str) -> str | None:
    if not _is_valid_hockey_title(title):
        return None
    if raw_stype in ("Stick & Puck", "stick_and_puck"):
        return "Stick & Puck"
    if raw_stype in ("Open Hockey", "open_hockey"):
        return "Open Hockey"
    return normalize_session_type(raw_stype) or normalize_session_type(title) or classify_session_type(title)

def _build_session_row(fp, raw_stype, title, session_date, start_time, end_time, cost, cost_notes, reg_req, avail, book_url, src_url, now_iso):
    clean_title = sanitize_title(title)
    stype = _norm_stype(raw_stype, clean_title)
    if not stype:
        return None
    return {
        "unique_fingerprint": fp,
        "session_type": stype,
        "title": clean_title,
        "session_date": session_date,
        "start_time": start_time,
        "end_time": end_time,
        "cost": cost,
        "cost_notes": cost_notes,
        "registration_required": reg_req,
        "availability_status": avail,
        "booking_url": (f"{book_url}&date={session_date}" if "?" in book_url else f"{book_url}?date={session_date}") if ("event-registration" in book_url and session_date and "date=" not in book_url) else book_url,
        "source_url": src_url,
        "is_verified": True,
        "last_verified_at": now_iso,
    }

KEYWORDS = ("stick", "puck", "open hockey", "open-hockey", "drop in", "drop-in", "cheap skate", "pickup")

def get_rink_id(name):
    r = requests.get(f"{SUPABASE_URL}/rest/v1/rinks?state=eq.NJ&name=ilike.*{name}*&select=id", headers=HEADERS, timeout=15)
    r.raise_for_status()
    rows = r.json()
    return rows[0]["id"] if rows else None

def walk_bond(node, out):
    if isinstance(node, dict):
        if "id" in node and "startTime" in node and "endTime" in node and "title" in node:
            out.append(node)
        for v in node.values():
            walk_bond(v, out)
    elif isinstance(node, list):
        for x in node:
            walk_bond(x, out)

def fetch_daysmart(rink_name, company, source_url, book_url):
    now = datetime.now(EASTERN)
    today_str = now.strftime("%Y-%m-%d")
    end_str = (now + timedelta(days=90)).strftime("%Y-%m-%d")
    base = "https://apps.daysmartrecreation.com/dash/jsonapi/api/v1"
    hdr = {"Accept": "application/vnd.api+json", "User-Agent": "Mozilla/5.0"}
    try:
        etypes = requests.get(f"{base}/event-types?company={company}&page[size]=100", headers=hdr, timeout=15).json().get("data", [])
        et_map = {x["id"]: x.get("attributes", {}).get("name", "") for x in etypes}
        evs = requests.get(
            f"{base}/events?company={company}&page[size]=500&filter[start__gte]={today_str}&filter[start__lte]={end_str}&include=homeTeam,eventType,resource",
            headers=hdr, timeout=20
        ).json()
    except Exception:
        return []
    inc = {(x["type"], x["id"]): x.get("attributes", {}).get("name", "") for x in evs.get("included", [])}
    slug_r = re.sub(r"[^a-z0-9]+", "-", rink_name.lower()).strip("-")
    events = {}
    for e in evs.get("data", []):
        attrs = e.get("attributes", {})
        rel = e.get("relationships", {})
        et_name = et_map.get((rel.get("eventType", {}).get("data") or {}).get("id"), "")
        if "locker room" in et_name.lower():
            continue
        team_name = inc.get(("teams", (rel.get("homeTeam", {}).get("data") or {}).get("id")), "")
        res_name = inc.get(("resources", (rel.get("resource", {}).get("data") or {}).get("id")), "")
        raw_title = " - ".join(x for x in [team_name, et_name, attrs.get("desc")] if x)
        if is_rental_only_title(team_name) or is_rental_only_title(et_name) or is_rental_only_title(raw_title):
            continue
        if not any(k in raw_title.lower() for k in ("stick", "puck", "open hockey", "open shoot", "pickup", "shinny")):
            continue
        if company == "hollydell" and "shinny usa" in raw_title.lower():
            continue
        stype = "stick_and_puck" if any(k in raw_title.lower() for k in ("stick", "puck", "shoot")) else "open_hockey"
        s_iso = str(attrs.get("start", ""))
        e_iso = str(attrs.get("end", ""))
        if "T" not in s_iso or "T" not in e_iso:
            continue
        sdate, st = s_iso.split("T")[0], s_iso.split("T")[1][:8]
        etime = e_iso.split("T")[1][:8]
        clean_t = team_name or et_name or raw_title
        title = sanitize_title(clean_t) if "sanitize_title" in globals() else clean_t.strip()
        slug_e = re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")[:32]
        fp = f"ds-{slug_r}-{sdate}-{st[:5]}-{slug_e}"
        events[fp] = {
            "unique_fingerprint": fp,
            "session_type": _norm_stype(stype, raw_title),
            "title": title,
            "session_date": sdate,
            "start_time": st,
            "end_time": etime,
            "cost": None,
            "cost_notes": res_name if res_name else "Confirm rate at rink",
            "registration_required": True,
            "availability_status": "open",
            "booking_url": book_url,
            "source_url": source_url,
            "is_verified": True,
            "last_verified_at": now.isoformat(),
        }
    return sorted(events.values(), key=lambda x: (x["session_date"], x["start_time"]))[:250]
def fetch_ical(rink_name, ics_url, source_url, book_url):
    from datetime import timezone
    now = datetime.now(timezone.utc)
    today_str = now.strftime("%Y-%m-%d")
    end_str = (now + timedelta(days=90)).strftime("%Y-%m-%d")
    try:
        raw = requests.get(ics_url, headers={"User-Agent": "Mozilla/5.0"}, timeout=20).text
    except Exception:
        return []
    raw = re.sub(r"\r?\n[ \t]", "", raw)
    slug_r = re.sub(r"[^a-z0-9]+", "-", rink_name.lower()).strip("-")
    events = {}
    for block in raw.split("BEGIN:VEVENT")[1:]:
        body = block.split("END:VEVENT")[0]
        m_sum = re.search(r"^SUMMARY(?:;[^:]*)?:(.*)$", body, re.M)
        m_dt1 = re.search(r"^DTSTART(?:;[^:]*)?:(\d{8})(?:T(\d{6}))?", body, re.M)
        m_dt2 = re.search(r"^DTEND(?:;[^:]*)?:(\d{8})(?:T(\d{6}))?", body, re.M)
        if not (m_sum and m_dt1 and m_dt1.group(2)):
            continue
        raw_title = m_sum.group(1).strip().replace("\\,", ",")
        stype = classify_session_type(raw_title) if "classify_session_type" in globals() else (
            "stick_and_puck" if any(k in raw_title.lower() for k in ("stick", "puck")) else (
                "open_hockey" if any(k in raw_title.lower() for k in ("open hockey", "pickup", "shinny")) else None
            )
        )
        if not stype:
            continue
        d1, t1 = m_dt1.group(1), m_dt1.group(2)
        sdate = f"{d1[:4]}-{d1[4:6]}-{d1[6:8]}"
        if not (today_str <= sdate <= end_str):
            continue
        st = f"{t1[:2]}:{t1[2:4]}:{t1[4:6]}"
        if m_dt2 and m_dt2.group(2):
            t2 = m_dt2.group(2)
            etime = f"{t2[:2]}:{t2[2:4]}:{t2[4:6]}"
        else:
            etime = f"{(int(t1[:2])+1)%24:02d}:{t1[2:4]}:{t1[4:6]}"
        title = sanitize_title(raw_title) if "sanitize_title" in globals() else raw_title
        slug_e = re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")[:32]
        fp = f"ical-{slug_r}-{sdate}-{st[:5]}-{slug_e}"
        events[fp] = {
            "unique_fingerprint": fp,
            "session_type": _norm_stype(stype, raw_title),
            "title": title,
            "session_date": sdate,
            "start_time": st,
            "end_time": etime,
            "cost": None,
            "cost_notes": "Confirm rate at rink",
            "registration_required": False,
            "availability_status": "open",
            "booking_url": book_url,
            "source_url": source_url,
            "is_verified": True,
            "last_verified_at": now.isoformat(),
        }
    return sorted(events.values(), key=lambda x: (x["session_date"], x["start_time"]))[:250]
def fetch_bond_api(rink_name, facility_id, source_url, book_url):
    from datetime import timezone
    now = datetime.now(timezone.utc)
    today = now.date()
    end = today + timedelta(days=90)
    url = f"https://api.bondsports.co/v4/facilities/{facility_id}/programs-schedule?startDate={today}&endDate={end}"
    try:
        r = requests.get(url, headers={"User-Agent": "Mozilla/5.0"}, timeout=20)
        raw_events = r.json().get("data", []) if r.ok else []
    except Exception:
        return []
    slug_r = re.sub(r"[^a-z0-9]+", "-", rink_name.lower()).strip("-")
    events = {}
    for ev in raw_events:
        raw_title = " - ".join(
            x for x in [ev.get("programName"), ev.get("sessionName"), ev.get("eventName")] if x
        )
        stype = classify_session_type(raw_title) if "classify_session_type" in globals() else (
            "stick_and_puck" if any(k in raw_title.lower() for k in ("stick", "puck")) else (
                "open_hockey" if any(k in raw_title.lower() for k in ("open hockey", "pickup", "shinny")) else None
            )
        )
        if not stype:
            continue
        sdate = str(ev.get("eventStartDate", "")).replace("/", "-")
        st = str(ev.get("eventStartTime", ""))
        etime = str(ev.get("eventEndTime", ""))
        if not (sdate and st and etime):
            continue
        clean_t = ev.get("sessionName") or ev.get("eventName") or raw_title
        title = sanitize_title(clean_t) if "sanitize_title" in globals() else clean_t.strip()
        slug_e = re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")[:32]
        fp = f"bondapi-{slug_r}-{sdate}-{st[:5]}-{slug_e}"
        spaces = [s.get("name") for s in (ev.get("spaces") or []) if isinstance(s, dict) and s.get("name")]
        note_parts = []
        if spaces:
            note_parts.append(", ".join(spaces))
        if ev.get("maxParticipants"):
            note_parts.append(f"Cap {ev['maxParticipants']}")
        events[fp] = {
            "unique_fingerprint": fp,
            "session_type": _norm_stype(stype, raw_title),
            "title": title,
            "session_date": sdate,
            "start_time": st,
            "end_time": etime,
            "cost": None,
            "cost_notes": " | ".join(note_parts) if note_parts else "Confirm rate at rink",
            "registration_required": True,
            "availability_status": "open" if ev.get("status") == "available" else "check_rink",
            "booking_url": book_url,
            "source_url": source_url,
            "is_verified": True,
            "last_verified_at": now.isoformat(),
        }
    return sorted(events.values(), key=lambda x: (x["session_date"], x["start_time"]))[:250]
def fetch_bond(rink_name, page_url, fac_filter=""):
    raw_t = ""
    page = requests.get(page_url, headers={"User-Agent": "Mozilla/5.0"}, timeout=15)
    m = re.search(r'https://schedule\.bondsports\.co/schedule/[a-z0-9\-_/t=?&%]+', page.url + " " + page.text, re.I)
    if not m:
        return []
    sched_url = m.group(0).rstrip("'\"<>")
    html = requests.get(sched_url, headers={"User-Agent": "Mozilla/5.0"}, timeout=20).text
    et = ZoneInfo("America/New_York")
    now = datetime.now(et)
    today, max_d = now.strftime("%Y-%m-%d"), (now + timedelta(days=90)).strftime("%Y-%m-%d")
    dec, raw, events = json.JSONDecoder(), [], {}
    for chunk in re.findall(r'self\.__next_f\.push\(\[1,"(.*?)"\]\)', html, re.S):
        try:
            txt = json.loads('"' + chunk + '"')
        except Exception:
            continue
        if not any(k in txt.lower() for k in KEYWORDS):
            continue
        idx = 0
        while idx < len(txt):
            starts = [p for p in (txt.find("{", idx), txt.find("[", idx)) if p != -1]
            if not starts:
                break
            pos = min(starts)
            try:
                obj, idx = dec.raw_decode(txt, pos)
                walk_bond(obj, raw)
            except json.JSONDecodeError:
                idx = pos + 1
    slug_r = re.sub(r"[^a-z0-9]+", "-", rink_name.lower()).strip("-")
    for it in raw:
        if it.get("slotType") == "maintenance":
            continue
        title = str(it.get("title", "")).strip()
        if not any(k in title.lower() for k in KEYWORDS):
            continue
        if fac_filter:
            fac = str(it.get("facilityName") or it.get("locationName") or "").lower()
            if fac and fac_filter not in fac:
                continue
        sid = it.get("id")
        sdate = str(it.get("startDate", ""))[:10]
        st, etime = str(it.get("startTime", ""))[:8], str(it.get("endTime", ""))[:8]
        if not (sid and sdate and st and etime) or sdate < today or sdate > max_d:
            continue
        raw_t = title
        stype = classify_session_type(title)
        surf = (it.get("space") or {}).get("name") or it.get("spaceName") or ""
        fp = f"bondsports-{slug_r}-{sid}"
        events[fp] = {
            "unique_fingerprint": fp, "session_type": _norm_stype(stype, raw_t), "title": sanitize_title(title),
            "session_date": sdate, "start_time": st, "end_time": etime, "cost": None,
            "cost_notes": surf or "Confirm rate at rink", "registration_required": True,
            "availability_status": "open", "booking_url": page_url, "source_url": sched_url,
            "is_verified": True, "last_verified_at": now.isoformat(),
        }
    return sorted(events.values(), key=lambda x: (x["session_date"], x["start_time"]))[:250]
def fetch_ohc(rink_name, ohc_url, book_url):
    html = requests.get(ohc_url, headers={"User-Agent": "Mozilla/5.0"}, timeout=20).text
    m = re.search(r'<script[^>]*type=["\']application/ld\+json["\'][^>]*data-seo-events[^>]*>(.*?)</script>', html, re.S)
    if not m:
        return []
    et = ZoneInfo("America/New_York")
    now = datetime.now(et)
    today, max_d = now.strftime("%Y-%m-%d"), (now + timedelta(days=90)).strftime("%Y-%m-%d")
    slug_r = re.sub(r"[^a-z0-9]+", "-", rink_name.lower()).strip("-")
    events = {}
    for ev in json.loads(m.group(1)):
        raw_n = str(ev.get("name", "")).strip()
        s_iso, e_iso = str(ev.get("startDate", "")).strip(), str(ev.get("endDate", "")).strip()
        if not raw_n or len(s_iso) < 16 or len(e_iso) < 16:
            continue
        sdate = s_iso[:10]
        if sdate < today or sdate > max_d:
            continue
        st = s_iso[11:19] if len(s_iso) >= 19 else s_iso[11:16] + ":00"
        etime = e_iso[11:19] if len(e_iso) >= 19 else e_iso[11:16] + ":00"
        clean_t = re.sub(r"\s+", " ", raw_n).strip()
        raw_t = clean_t
        stype = classify_session_type(clean_t)
        offers = ev.get("offers") or {}
        pval = offers.get("price") if isinstance(offers, dict) else None
        cost = float(pval) if pval not in (None, "") else None
        slug_e = re.sub(r"[^a-z0-9]+", "-", clean_t.lower()).strip("-")
        fp = f"ohc-{slug_r}-{sdate}-{st[:5]}-{slug_e}"
        events[fp] = {
            "unique_fingerprint": fp, "session_type": _norm_stype(stype, raw_t), "title": sanitize_title(clean_t),
            "session_date": sdate, "start_time": st, "end_time": etime, "cost": cost,
            "cost_notes": f"${cost:.0f} walk-in / online" if cost is not None else "Confirm rate at rink",
            "registration_required": False, "availability_status": "open",
            "booking_url": book_url, "source_url": ohc_url,
            "is_verified": True, "last_verified_at": now.isoformat(),
        }
    return sorted(events.values(), key=lambda x: (x["session_date"], x["start_time"]))[:250]
FINNLY_RINKS = [
    ("Montclair State Ice Arena", "https://msu.finnlyconnect.com/schedule/260", "https://montclairstatearena.com/public-program/", "https://msu.finnlyconnect.com/schedule/260", 22.0),
]

FULLCALENDAR_RINKS = [
    ("Essex County Richard J. Codey Arena", "https://essexcountyparks.org/calendar.json/location/65", "https://essexcountyparks.org/south-mountain/codey-arena/calendar", "https://reservations.essexcountyparks.org/", 20.0),
]

def fetch_finnlyconnect(rink_name, sched_url, src_url, book_url, default_cost=None):
    now = datetime.now(timezone.utc)
    today = now.strftime("%Y-%m-%d")
    max_d = (now + timedelta(days=90)).strftime("%Y-%m-%d")
    html = requests.get(sched_url, headers={"User-Agent": "Mozilla/5.0"}, timeout=25).text
    m_sched = re.search(r'_onlineScheduleList\s*=\s*(\[\{.*?\}\]);', html, re.S)
    if not m_sched:
        return []
    slug_r = re.sub(r"[^a-z0-9]+", "-", rink_name.lower()).strip("-")
    events = {}
    for ev in json.loads(m_sched.group(1)):
        if ev.get("Closed"):
            continue
        raw_t = str(ev.get("EventTypeName") or ev.get("Description") or "").strip()
        _lt = raw_t.lower()
        if not any(k in _lt for k in ("stick", "puck", "open hockey", "drop-in", "drop in", "pickup", "pick-up", "pick up", "shinny", "rat hockey")):
            continue
        if any(b in _lt for b in ("freestyle", "figure", "public skate", "learn to skate")):
            continue
        s_iso = str(ev.get("EventStartTime") or ev.get("start") or "").strip()
        e_iso = str(ev.get("EventEndTime") or ev.get("end") or "").strip()
        if len(s_iso) < 16 or len(e_iso) < 16:
            continue
        sdate = s_iso[:10]
        if sdate < today or sdate > max_d:
            continue
        st = s_iso[11:19] if len(s_iso) >= 19 else s_iso[11:16] + ":00"
        etime = e_iso[11:19] if len(e_iso) >= 19 else e_iso[11:16] + ":00"
        fac = str(ev.get("FacilityName") or "").strip()
        clean_t = f"{raw_t} ({fac})" if fac else raw_t
        stype = classify_session_type(raw_t)
        slug_e = re.sub(r"[^a-z0-9]+", "-", clean_t.lower()).strip("-")
        fp = f"fc-{slug_r}-{sdate}-{st[:5]}-{slug_e}"
        events[fp] = {
            "unique_fingerprint": fp, "session_type": _norm_stype(stype, raw_t), "title": sanitize_title(clean_t),
            "session_date": sdate, "start_time": st, "end_time": etime, "cost": default_cost,
            "cost_notes": f"${default_cost:.0f} walk-in (goalies free)" if default_cost is not None else "Confirm rate at rink",
            "registration_required": False, "availability_status": "open",
            "booking_url": book_url, "source_url": src_url,
            "is_verified": True, "last_verified_at": now.isoformat(),
        }
    return sorted(events.values(), key=lambda x: (x["session_date"], x["start_time"]))[:250]
def fetch_fullcalendar(rink_name, feed_url, src_url, book_url, default_cost=None):
    now = datetime.now(timezone.utc)
    today = now.strftime("%Y-%m-%d")
    max_d = (now + timedelta(days=90)).strftime("%Y-%m-%d")
    r = requests.get(f"{feed_url}?start={today}&end={max_d}", headers={"User-Agent": "Mozilla/5.0"}, timeout=15)
    if not r.ok:
        return []
    slug_r = re.sub(r"[^a-z0-9]+", "-", rink_name.lower()).strip("-")
    events = {}
    for ev in r.json():
        raw_t = str(ev.get("title") or "").strip()
        _lt = raw_t.lower()
        if not any(k in _lt for k in ("stick", "puck", "open hockey", "drop-in", "drop in", "pickup", "pick-up", "pick up", "shinny", "rat hockey")):
            continue
        if any(b in _lt for b in ("freestyle", "figure", "public skate", "learn to skate")):
            continue
        s_iso = str(ev.get("start") or "").strip()
        e_iso = str(ev.get("end") or "").strip()
        if len(s_iso) < 16 or len(e_iso) < 16:
            continue
        sdate = s_iso[:10]
        if sdate < today or sdate > max_d:
            continue
        st = s_iso[11:19] if len(s_iso) >= 19 else s_iso[11:16] + ":00"
        etime = e_iso[11:19] if len(e_iso) >= 19 else e_iso[11:16] + ":00"
        stype = classify_session_type(raw_t)
        slug_e = re.sub(r"[^a-z0-9]+", "-", raw_t.lower()).strip("-")
        fp = f"fullcal-{slug_r}-{sdate}-{st[:5]}-{slug_e}"
        events[fp] = {
            "unique_fingerprint": fp, "session_type": _norm_stype(stype, raw_t), "title": sanitize_title(raw_t),
            "session_date": sdate, "start_time": st, "end_time": etime, "cost": default_cost,
            "cost_notes": f"${default_cost:.0f} / skater (goalies free)" if default_cost is not None else "Confirm rate at rink",
            "registration_required": True, "availability_status": "open",
            "booking_url": book_url, "source_url": src_url,
            "is_verified": True, "last_verified_at": now.isoformat(),
        }
    return sorted(events.values(), key=lambda x: (x["session_date"], x["start_time"]))[:250]
MONTH_MAP = {
    "jan": 1, "january": 1, "feb": 2, "february": 2, "mar": 3, "march": 3,
    "apr": 4, "april": 4, "may": 5, "jun": 6, "june": 6,
    "jul": 7, "july": 7, "aug": 8, "august": 8, "sep": 9, "sept": 9, "september": 9,
    "oct": 10, "october": 10, "nov": 11, "november": 11, "dec": 12, "december": 12,
}

BROWSER_HDRS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "en-US,en;q=0.9",
}

def fetch_twinoaks():
    now = datetime.now(timezone.utc)
    today = now.strftime("%Y-%m-%d")
    max_d = (now + timedelta(days=90)).strftime("%Y-%m-%d")
    events = {}

    # 1. Recurring Adult Open Hockey (Thursdays 12-2pm)
    oh_url = "https://twinoaksicerink.com/adulthockey_openhockey.html"
    r_oh = requests.get(oh_url, headers=BROWSER_HDRS, timeout=15)
    if r_oh.ok:
        active_oh = re.sub(r"<!--.*?-->", " ", r_oh.text, flags=re.S)
        clean_oh = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", active_oh)).strip()
        if "thursdays from 12-2pm" in clean_oh.lower():
            for d_off in range(31):
                dt = now + timedelta(days=d_off)
                if dt.weekday() == 3:  # Thursday
                    sdate = dt.strftime("%Y-%m-%d")
                    fp = f"twinoaks-adult-oh-{sdate}-12:00"
                    events[fp] = {
                        "unique_fingerprint": fp, "session_type": "Open Hockey",
                        "title": "Adult Open Hockey", "session_date": sdate,
                        "start_time": "12:00:00", "end_time": "14:00:00", "cost": 15.0,
                        "cost_notes": "$15 / player (max 4 goalies free, no pre-registration)",
                        "registration_required": False, "availability_status": "open",
                        "booking_url": oh_url, "source_url": oh_url,
                        "is_verified": True, "last_verified_at": now.isoformat(),
                    }

    # 2. Dated Stick & Puck / Youth Open Hockey sessions
    for page_u, stype, label, default_cost in [
        ("https://twinoaksicerink.com/youth_stickandpuck.html", "stick_and_puck", "Stick and Puck", 25.0),
        ("https://twinoaksicerink.com/youth_openhockey.html", "open_hockey", "Youth Open Hockey", 25.0),
    ]:
        rp = requests.get(page_u, headers=BROWSER_HDRS, timeout=15)
        if not rp.ok:
            continue
        active_p = re.sub(r"<!--.*?-->", " ", rp.text, flags=re.S)
        clean_p = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", active_p)).strip()
        for m in re.finditer(r"\b(Jan|Feb|Mar|Apr|April|May|Jun|June|Jul|July|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s+(\d{1,2})\s+(\d{1,2}:\d{2})\s*(am|pm)\s*-\s*(\d{1,2}:\d{2})\s*(am|pm)", clean_p, re.I):
            mon = MONTH_MAP[m.group(1).lower()]
            day = int(m.group(2))
            yr = now.year if mon >= now.month else now.year + 1
            sdate = f"{yr:04d}-{mon:02d}-{day:02d}"
            if sdate < today or sdate > max_d:
                continue
            def _to24(tstr, ap):
                hh, mm = map(int, tstr.split(":"))
                if ap.lower() == "pm" and hh != 12:
                    hh += 12
                elif ap.lower() == "am" and hh == 12:
                    hh = 0
                return f"{hh:02d}:{mm:02d}:00"
            st, et = _to24(m.group(3), m.group(4)), _to24(m.group(5), m.group(6))
            fp = f"twinoaks-{stype}-{sdate}-{st[:5]}"
            events[fp] = {
                "unique_fingerprint": fp, "session_type": _norm_stype(stype, label), "title": label,
                "session_date": sdate, "start_time": st, "end_time": et, "cost": default_cost,
                "cost_notes": f"${default_cost:.0f} / session", "registration_required": True,
                "availability_status": "open", "booking_url": page_u, "source_url": page_u,
                "is_verified": True, "last_verified_at": now.isoformat(),
            }
    return sorted(events.values(), key=lambda x: (x["session_date"], x["start_time"]))[:250]
def fetch_redbank():
    now = datetime.now(timezone.utc)
    rba_url = "https://redbankarmory.com/open-hockey/"
    r = requests.get(rba_url, headers=BROWSER_HDRS, timeout=15)
    if not r.ok:
        return []
    clean = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", re.sub(r"<(script|style)[^>]*>.*?</\1>", " ", r.text, flags=re.S | re.I))).strip()
    if "wednesday" not in clean.lower() or "12:00pm" not in clean.lower():
        return []
    blackouts = set()
    m_bo = re.search(r"No open hockey on the following dates:(.*?)(?:learn and grow|FOR GENERAL INQUIRIES|$)", clean, re.I)
    if m_bo:
        for bm in re.finditer(r"\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2})\b", m_bo.group(1), re.I):
            bmon = MONTH_MAP[bm.group(1).lower()]
            bday = int(bm.group(2))
            byr = now.year if bmon >= now.month else now.year + 1
            blackouts.add(f"{byr:04d}-{bmon:02d}-{bday:02d}")
    events = []
    for d_off in range(31):
        dt = now + timedelta(days=d_off)
        if dt.weekday() == 2:  # Wednesday
            sdate = dt.strftime("%Y-%m-%d")
            if sdate in blackouts:
                continue
            fp = f"redbank-open-hockey-{sdate}-12:00"
            events.append({
                "unique_fingerprint": fp, "session_type": "Open Hockey",
                "title": "Adult Open Hockey (Rink 1)", "session_date": sdate,
                "start_time": "12:00:00", "end_time": "14:00:00", "cost": None,
                "cost_notes": "Confirm drop-in fee at rink", "registration_required": False,
                "availability_status": "open", "booking_url": rba_url, "source_url": rba_url,
                "is_verified": True, "last_verified_at": now.isoformat(),
            })
    return events

def _slugify_rink(name: str) -> list[str]:
    base = re.sub(r"[^a-z0-9]+", "", name.lower())
    hyphen = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")
    stripped = re.sub(r"(ice|rink|arena|center|complex|sports|community|county|town|of|the|nj|newjersey)", "", base)
    out = []
    for s in (base, hyphen, stripped):
        if s and s not in out:
            out.append(s)
    return out


FALLBACK_UNMAPPED_NJ_RINKS = [
    {"id": None, "name": "Woodbridge Community Center", "state": "NJ"},
    {"id": None, "name": "Middletown Sports Complex", "state": "NJ"},
    {"id": None, "name": "Rock Ice Center", "state": "NJ"},
    {"id": None, "name": "Secaucus Town Rink", "state": "NJ"},
    {"id": None, "name": "Bridgewater Sports Arena", "state": "NJ"},
    {"id": None, "name": "Mennen Sports Arena", "state": "NJ"},
    {"id": None, "name": "ProSkate Ice Arena", "state": "NJ"},
    {"id": None, "name": "Warinanco Sports Center", "state": "NJ"},
    {"id": None, "name": "Mercer County Skating Center", "state": "NJ"},
    {"id": None, "name": "Ocean Ice Palace", "state": "NJ"},
]

def _fetch_supabase_rinks() -> list[dict]:
    if not SUPABASE_URL:
        return []
    try:
        r = requests.get(
            f"{SUPABASE_URL}/rest/v1/rinks",
            params={"select": "id,name,state", "state": "eq.NJ"},
            headers=HEADERS,
            timeout=15,
        )
        if r.ok:
            return r.json() or []
    except Exception:
        pass
    return []

def discover_and_sync_unmapped_rinks(already_synced_names: set[str]) -> int:
    now = datetime.now(timezone.utc)
    today = now.strftime("%Y-%m-%d")
    max_d = (now + timedelta(days=90)).strftime("%Y-%m-%d")
    rinks = _fetch_supabase_rinks() or FALLBACK_UNMAPPED_NJ_RINKS
    added_total = 0

    for rink in rinks:
        rname = (rink.get("name") or "").strip()
        rid = rink.get("id")
        if not rname or not rid or rname in already_synced_names:
            continue

        found_rows = {}
        for slug in _slugify_rink(rname):
            # Probe public FinnlyConnect & FullCalendar schedule endpoints
            for alt_url, plat_tag, book_base in (
                (f"https://{slug}.finnlyconnect.com/schedule/1", "finnly", f"https://{slug}.finnlyconnect.com/schedule/1"),
                (f"https://{slug}nj.finnlyconnect.com/schedule/1", "finnly", f"https://{slug}nj.finnlyconnect.com/schedule/1"),
                (f"https://{slug}.com/wp-json/fullcalendar/v1/events", "fcal", f"https://{slug}.com/"),
            ):
                try:
                    ar = requests.get(alt_url, headers=BROWSER_HDRS, timeout=8)
                    if not ar.ok:
                        continue
                    raw = ar.text
                    if raw.lstrip().startswith(("{", "[")):
                        data = ar.json()
                        ev_list = data.get("events") if isinstance(data, dict) and isinstance(data.get("events"), list) else (data if isinstance(data, list) else [])
                        for ev in ev_list:
                            if not isinstance(ev, dict):
                                continue
                            title = str(ev.get("title") or ev.get("name") or "").strip()
                            low = title.lower()
                            if "stick" in low and "puck" in low:
                                stype = "stick_and_puck"
                            elif "open hockey" in low or "pickup" in low or "drop-in" in low:
                                stype = "open_hockey"
                            else:
                                continue
                            sdate = str(ev.get("start") or ev.get("start_date") or "")[:10]
                            if not (today <= sdate <= max_d):
                                continue
                            fp = f"auto-{plat_tag}-{slug}-{sdate}-{title[:16]}"
                            found_rows[fp] = {
                                "unique_fingerprint": fp,
                                "session_type": _norm_stype(stype, title),
                                "title": title,
                                "session_date": sdate,
                                "start_time": None,
                                "end_time": None,
                                "cost": None,
                                "cost_notes": f"Auto-discovered {plat_tag} feed; confirm fee",
                                "registration_required": True,
                                "availability_status": "open",
                                "booking_url": book_base,
                                "source_url": alt_url,
                                "is_verified": True,
                                "last_verified_at": now.isoformat(),
                            }
                    else:
                        plain = re.sub(r"<[^>]+>", " ", raw)
                        for m in re.finditer(r"(stick\s*&\s*puck|stick\s+and\s+puck|open\s+hockey)", plain, re.I):
                            win = plain[max(0, m.start() - 60):min(len(plain), m.end() + 140)]
                            dm = re.search(r"\b(202[6-9]-\d{2}-\d{2})\b", win)
                            if not dm:
                                continue
                            sdate = dm.group(1)
                            if not (today <= sdate <= max_d):
                                continue
                            title = re.sub(r"\s+", " ", m.group(0)).strip().title()
                            stype = "stick_and_puck" if "stick" in title.lower() else "open_hockey"
                            fp = f"auto-{plat_tag}-{slug}-{sdate}-{title[:16]}"
                            found_rows[fp] = {
                                "unique_fingerprint": fp,
                                "session_type": _norm_stype(stype, title),
                                "title": title,
                                "session_date": sdate,
                                "start_time": None,
                                "end_time": None,
                                "cost": None,
                                "cost_notes": f"Auto-discovered {plat_tag} schedule; confirm fee",
                                "registration_required": True,
                                "availability_status": "open",
                                "booking_url": book_base,
                                "source_url": alt_url,
                                "is_verified": True,
                                "last_verified_at": now.isoformat(),
                            }
                except Exception:
                    pass
                if found_rows:
                    break

            # Probe public Bond Sports API
            bond_url = f"https://bondsports.co/api/v1/organizations/{slug}/events"
            try:
                br = requests.get(bond_url, params={"start": today, "end": max_d}, headers=BROWSER_HDRS, timeout=8)
                if br.ok and br.text.lstrip().startswith(("{", "[")):
                    payload = br.json()
                    items = payload.get("data") if isinstance(payload, dict) else payload
                    if isinstance(items, list):
                        for ev in items:
                            title = str(ev.get("name") or ev.get("title") or "").strip()
                            low = title.lower()
                            if "stick" in low and "puck" in low:
                                stype = "stick_and_puck"
                            elif "open hockey" in low or "pickup" in low or "drop-in" in low:
                                stype = "open_hockey"
                            else:
                                continue
                            sdate = str(ev.get("start_date") or ev.get("start") or "")[:10]
                            if not (today <= sdate <= max_d):
                                continue
                            fp = f"auto-bond-{slug}-{sdate}-{title[:16]}"
                            found_rows[fp] = {
                                "unique_fingerprint": fp,
                                "session_type": _norm_stype(stype, title),
                                "title": title,
                                "session_date": sdate,
                                "start_time": None,
                                "end_time": None,
                                "cost": None,
                                "cost_notes": "Auto-discovered Bond Sports feed; confirm fee",
                                "registration_required": True,
                                "availability_status": "open",
                                "booking_url": f"https://bondsports.co/{slug}",
                                "source_url": bond_url,
                                "is_verified": True,
                                "last_verified_at": now.isoformat(),
                            }
            except Exception:
                pass

            # Probe public DaySmart Dash schedule/events endpoints
            for dash_url in (
                f"https://apps.daysmartrecreation.com/dash/json/api/v1/events",
                f"https://dash.daysmartrecreation.com/api/v1/events",
            ):
                try:
                    dr = requests.get(
                        dash_url,
                        params={"company": slug, "start": today, "end": max_d},
                        headers=BROWSER_HDRS,
                        timeout=8,
                    )
                    if dr.ok and dr.text.lstrip().startswith(("{", "[")):
                        dpayload = dr.json()
                        ditems = dpayload.get("data") if isinstance(dpayload, dict) else dpayload
                        if isinstance(ditems, list):
                            for ev in ditems:
                                attrs = ev.get("attributes") if isinstance(ev, dict) and isinstance(ev.get("attributes"), dict) else ev
                                if not isinstance(attrs, dict):
                                    continue
                                title = str(attrs.get("name") or attrs.get("title") or attrs.get("summary") or "").strip()
                                low = title.lower()
                                if "stick" in low and "puck" in low:
                                    stype = "stick_and_puck"
                                elif "open hockey" in low or "pickup" in low or "drop-in" in low:
                                    stype = "open_hockey"
                                else:
                                    continue
                                sdate = str(attrs.get("start_date") or attrs.get("start") or attrs.get("date") or "")[:10]
                                if not (today <= sdate <= max_d):
                                    continue
                                fp = f"auto-dash-{slug}-{sdate}-{title[:16]}"
                                found_rows[fp] = {
                                    "unique_fingerprint": fp,
                                    "session_type": _norm_stype(stype, title),
                                    "title": title,
                                    "session_date": sdate,
                                    "start_time": None,
                                    "end_time": None,
                                    "cost": None,
                                    "cost_notes": "Auto-discovered DaySmart Dash feed; confirm fee",
                                    "registration_required": True,
                                    "availability_status": "open",
                                    "booking_url": f"https://apps.daysmartrecreation.com/dash/?company={slug}",
                                    "source_url": dash_url,
                                    "is_verified": True,
                                    "last_verified_at": now.isoformat(),
                                }
                except Exception:
                    pass
                if found_rows:
                    break

            if found_rows:
                break

        if found_rows:
            rows = sorted(found_rows.values(), key=lambda x: (x["session_date"], x["start_time"]))[:250]
            print(f"[AUTO-DISCOVER] {rname}: {len(rows)} sessions")
            if rid:
                upsert_rink_sessions(SUPABASE_URL, HEADERS, rid, rows, rname)
            added_total += len(rows)
            already_synced_names.add(rname)

    return added_total

def main():
    total = 0
    for name, comp, src_u, book_u in DAYSMART_RINKS:
        rid = get_rink_id(name)
        if not rid:
            continue
        rows = fetch_daysmart(name, comp, src_u, book_u)
        print(f"[DASH] {name}: {len(rows)} sessions")
        if rows:
            upsert_rink_sessions(SUPABASE_URL, HEADERS, rid, rows, name)
            total += len(rows)
    for name, ics_u, src_u, book_u in ICAL_RINKS:
        rid = get_rink_id(name)
        if not rid:
            continue
        rows = fetch_ical(name, ics_u, src_u, book_u)
        print(f"[ICAL] {name}: {len(rows)} sessions")
        if rows:
            upsert_rink_sessions(SUPABASE_URL, HEADERS, rid, rows, name)
            total += len(rows)
    for name, fid, src_u, book_u in BOND_API_RINKS:
        rid = get_rink_id(name)
        if not rid:
            continue
        rows = fetch_bond_api(name, fid, src_u, book_u)
        print(f"[BOND-API] {name}: {len(rows)} sessions")
        if rows:
            upsert_rink_sessions(SUPABASE_URL, HEADERS, rid, rows, name)
            total += len(rows)
    for name, url, fac in BOND_RINKS:
        rid = get_rink_id(name)
        if not rid:
            continue
        rows = fetch_bond(name, url, fac)
        print(f"[BOND] {name}: {len(rows)} sessions")
        if rows:
            upsert_rink_sessions(SUPABASE_URL, HEADERS, rid, rows, name)
            total += len(rows)
    for name, ohc_u, book_u in OHC_RINKS:
        rid = get_rink_id(name)
        if not rid:
            continue
        rows = fetch_ohc(name, ohc_u, book_u)
        print(f"[OHC]  {name}: {len(rows)} sessions")
        if rows:
            upsert_rink_sessions(SUPABASE_URL, HEADERS, rid, rows, name)
            total += len(rows)
    for name, sched_u, src_u, book_u, cost in FINNLY_RINKS:
        rid = get_rink_id(name)
        if not rid:
            continue
        rows = fetch_finnlyconnect(name, sched_u, src_u, book_u, cost)
        print(f"[FINNLY] {name}: {len(rows)} sessions")
        if rows:
            upsert_rink_sessions(SUPABASE_URL, HEADERS, rid, rows, name)
            total += len(rows)
    for name, feed_u, src_u, book_u, cost in FULLCALENDAR_RINKS:
        rid = get_rink_id(name)
        if not rid:
            continue
        rows = fetch_fullcalendar(name, feed_u, src_u, book_u, cost)
        print(f"[FCAL] {name}: {len(rows)} sessions")
        if rows:
            upsert_rink_sessions(SUPABASE_URL, HEADERS, rid, rows, name)
            total += len(rows)
    rid_to = get_rink_id("Twin Oaks Ice Rink")
    if rid_to:
        rows = fetch_twinoaks()
        print(f"[HTML] Twin Oaks Ice Rink: {len(rows)} sessions")
        if rows:
            upsert_rink_sessions(SUPABASE_URL, HEADERS, rid_to, rows, "Twin Oaks Ice Rink")
            total += len(rows)
    rid_rb = get_rink_id("Red Bank Armory Ice Complex")
    if rid_rb:
        rows = fetch_redbank()
        print(f"[HTML] Red Bank Armory Ice Complex: {len(rows)} sessions")
        if rows:
            upsert_rink_sessions(SUPABASE_URL, HEADERS, rid_rb, rows, "Red Bank Armory Ice Complex")
            total += len(rows)
    synced_names = {
        "Flyers Training Center", "Hollydell Ice Arena", "Howell Ice Arena",
        "Jersey Shore Arena", "Skylands Ice World", "East Brunswick Ice Arena",
        "Pennsauken Skate Zone", "Ice Vault Arena", "Ice Land Skating Center",
        "Igloo Ice Rink", "SportsCare Arena", "Flemington Ice Arena",
        "Union Sports Arena", "Winding River Skating Center", "Montclair State Ice Arena",
        "Essex County Richard J. Codey Arena", "Twin Oaks Ice Rink", "Red Bank Armory Ice Complex",
    }
    total += discover_and_sync_unmapped_rinks(synced_names)
    print(f"\nSynced {total} total sessions across newly discovered NJ rinks!")


def _print_run_summary(total_sessions: int, discovered_rinks: int):
    ts = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")
    print(f"\n[SUMMARY] {ts} | active_sessions_synced={total_sessions} | auto_discovered_rinks={discovered_rinks} | serper_credits_used=0")

if __name__ == "__main__":
    main()
