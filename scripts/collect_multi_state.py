import csv
import os
import re
from datetime import datetime, timedelta, timezone
from pathlib import Path
import requests
def _load_env_file(path_str: str) -> None:
    ep = Path(path_str)
    if not ep.exists():
        return
    for raw in ep.read_text(encoding="utf-8", errors="replace").splitlines():
        s = raw.strip()
        if not s or s.startswith("#") or "=" not in s:
            continue
        k, v = s.split("=", 1)
        key = k.strip()
        val = v.strip().strip('"').strip("'")
        if key and key not in os.environ:
            os.environ[key] = val


_load_env_file(".env")
_load_env_file(".env.local")
from state_adapters import enabled_states, get_state_spec
SUPABASE_URL = (os.getenv("SUPABASE_URL") or os.getenv("VITE_SUPABASE_URL") or os.getenv("NEXT_PUBLIC_SUPABASE_URL") or "").strip()
SUPABASE_KEY = (os.getenv("SUPABASE_SERVICE_ROLE_KEY") or os.getenv("SUPABASE_SECRET_KEY") or os.getenv("VITE_SUPABASE_ANON_KEY") or "").strip()

HEADERS = {
    "apikey": SUPABASE_KEY,
    "Authorization": f"Bearer {SUPABASE_KEY}",
    "Content-Type": "application/json",
    "Prefer": "resolution=merge-duplicates,return=minimal",
}

BROWSER_HDRS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    "Accept": "application/json,text/html,*/*;q=0.8",
}

DAYSMART_BASE = "https://apps.daysmartrecreation.com/dash/jsonapi/api/v1"


def _slug_variants(name: str, state: str = "") -> list[str]:
    clean = re.sub(r"\b(ice|rink|arena|center|complex|sports|community|county|skating|club|pavilion|civic|municipal|the)\b", " ", (name or "").lower())
    clean = re.sub(r"[^a-z0-9]+", " ", clean).strip()
    hyphen = re.sub(r"\s+", "-", clean)
    compact = re.sub(r"\s+", "", clean)
    st = (state or "").strip().lower()
    out = []
    for candidate in (compact, hyphen, f"{compact}{st}", f"{hyphen}-{st}".strip("-")):
        if candidate and len(candidate) >= 3 and candidate not in out:
            out.append(candidate)
    return out[:6]


def _load_closed_rinks(root: Path) -> set[str]:
    closed_path = root / "closed-rinks.csv"
    closed = set()
    if not closed_path.exists():
        return closed
    with closed_path.open("r", encoding="utf-8", errors="replace", newline="") as f:
        for row in csv.DictReader(f):
            n = (row.get("name") or "").strip().lower()
            s = (row.get("state") or "").strip().upper()
            if n:
                closed.add(f"{n}|{s}")
    return closed


def _fetch_supabase_rinks_by_state(states: list[str], closed: set[str]) -> dict[tuple[str, str], dict]:
    rinks: dict[tuple[str, str], dict] = {}
    if not SUPABASE_URL or not SUPABASE_KEY or not states:
        return rinks
    in_list = ",".join(s.upper() for s in states)
    try:
        resp = requests.get(
            f"{SUPABASE_URL.rstrip('/')}/rest/v1/rinks",
            params={"select": "id,name,city,state", "state": f"in.({in_list})", "limit": "2000"},
            headers=HEADERS,
            timeout=20,
        )
        if resp.ok:
            for r in resp.json() or []:
                name = (r.get("name") or "").strip()
                st = (r.get("state") or "").strip().upper()
                if not name or not st or f"{name.lower()}|{st}" in closed:
                    continue
                rinks[(name.lower(), st)] = {
                    "id": r.get("id"),
                    "name": name,
                    "city": (r.get("city") or "").strip(),
                    "state": st,
                }
    except Exception as exc:
        print(f"[WARN] Could not load Supabase rinks: {type(exc).__name__}: {exc}")
    return rinks


def _merge_csv_rinks(root: Path, states: list[str], closed: set[str], rinks: dict[tuple[str, str], dict]) -> None:
    allowed = {s.upper() for s in states}
    for csv_path in sorted(root.glob("*.csv")):
        if csv_path.name.lower() == "closed-rinks.csv":
            continue
        try:
            with csv_path.open("r", encoding="utf-8", errors="replace", newline="") as f:
                for row in csv.DictReader(f):
                    name = (row.get("name") or "").strip()
                    st = (row.get("state") or "").strip().upper()
                    if not name or not st or st not in allowed:
                        continue
                    if f"{name.lower()}|{st}" in closed:
                        continue
                    key = (name.lower(), st)
                    if key not in rinks:
                        rinks[key] = {
                            "id": None,
                            "name": name,
                            "city": (row.get("city") or "").strip(),
                            "state": st,
                        }
        except Exception:
            continue


try:
    from schedule_utils import classify_session_type, sanitize_title, upsert_rink_sessions
except ImportError:
    def classify_session_type(title: str, rink_name: str = "", source_url: str = "") -> str | None:
        t = (title or "").lower()
        if any(k in t for k in ("stick & puck", "stick and puck", "stick/puck", "s&p")):
            return "Stick & Puck"
        if any(k in t for k in ("open hockey", "drop-in hockey", "drop in hockey", "rat hockey", "shinny", "adult hockey")):
            return "Open Hockey"
        return None

    def sanitize_title(title: str) -> str:
        cleaned = " ".join((title or "").split()).strip(" -|")
        return cleaned[:80] if cleaned else "Ice Session"

    def upsert_rink_sessions(supabase_url: str, headers: dict, rink_id, rows: list[dict], label: str = "") -> int:
        if not supabase_url or not headers.get("apikey") or not rink_id or not rows:
            return 0
        payload = [{**r, "rink_id": rink_id} for r in rows]
        resp = requests.post(
            f"{supabase_url.rstrip('/')}/rest/v1/sessions",
            params={"on_conflict": "unique_fingerprint"},
            headers=headers,
            json=payload,
            timeout=20,
        )
        if not resp.ok:
            print(f"[WARN] Upsert failed for {label}: {resp.status_code} {resp.text[:160]}")
            return 0
        return len(payload)


def _probe_daysmart_slug(slug: str, rink_name: str, now: datetime) -> list[dict]:
    today_str = now.strftime("%Y-%m-%d")
    end_str = (now + timedelta(days=90)).strftime("%Y-%m-%d")
    try:
        r = requests.get(
            f"{DAYSMART_BASE}/events",
            params={
                "company": slug,
                "page[size]": "100",
                "filter[start__gte]": today_str,
                "filter[start__lte]": end_str,
            },
            headers={"Accept": "application/vnd.api+json", "User-Agent": BROWSER_HDRS["User-Agent"]},
            timeout=10,
        )
        if not r.ok:
            return []
        payload = r.json()
        data = payload.get("data") or []
        if not data:
            return []
    except Exception:
        return []

    slug_r = re.sub(r"[^a-z0-9]+", "-", rink_name.lower()).strip("-")
    book_url = f"https://apps.daysmartrecreation.com/dash/?company={slug}"
    rows_by_fp: dict[str, dict] = {}
    for ev in data:
        attrs = ev.get("attributes") or {}
        raw_title = " - ".join(
            str(x).strip()
            for x in (attrs.get("name"), attrs.get("desc"))
            if x and str(x).strip()
        )
        stype = classify_session_type(raw_title, rink_name=rink_name, source_url=book_url)
        if stype not in ("Stick & Puck", "Open Hockey"):
            continue
        s_iso = str(attrs.get("start") or "")
        e_iso = str(attrs.get("end") or "")
        if "T" not in s_iso or "T" not in e_iso:
            continue
        sdate = s_iso.split("T")[0]
        st = s_iso.split("T")[1][:8]
        etime = e_iso.split("T")[1][:8]
        clean_title = sanitize_title(raw_title)
        slug_e = re.sub(r"[^a-z0-9]+", "-", clean_title.lower()).strip("-")[:28]
        fp = f"ms-ds-{slug_r}-{sdate}-{st[:5]}-{slug_e}"
        rows_by_fp[fp] = {
            "unique_fingerprint": fp,
            "session_type": stype,
            "title": clean_title,
            "session_date": sdate,
            "start_time": st,
            "end_time": etime,
            "cost": None,
            "cost_notes": "Confirm rate at rink",
            "registration_required": True,
            "availability_status": "open",
            "booking_url": book_url,
            "source_url": book_url,
            "is_verified": True,
            "last_verified_at": now.isoformat(),
        }
    return sorted(rows_by_fp.values(), key=lambda x: (x["session_date"], x["start_time"]))[:250]
def probe_finnly_activityitemv2(url: str, rink_name: str, now: datetime) -> list[dict]:
    try:
        resp = requests.get(url, headers=BROWSER_HDRS, timeout=15)
        if not resp.ok:
            return []
        inline = re.findall(r"<script(?![^>]*\bsrc=)[^>]*>(.*?)</script>", resp.text, re.S | re.I)
        raw = ""
        for blk in inline:
            pos = blk.find("window.activityV2Boot")
            if pos == -1:
                continue
            b_start = blk.find("{", pos)
            if b_start == -1:
                continue
            d = 0; s_in = False; esc = False; b_end = b_start
            for j in range(b_start, len(blk)):
                c = blk[j]
                if s_in:
                    if esc: esc = False
                    elif c == "\\": esc = True
                    elif c == '"': s_in = False
                else:
                    if c == '"': s_in = True
                    elif c == "{": d += 1
                    elif c == "}":
                        d -= 1
                        if d == 0:
                            b_end = j + 1; break
            raw = blk[b_start:b_end]
            break
        if not raw:
            return []
        slug_r = re.sub(r"[^a-z0-9]+", "-", rink_name.lower()).strip("-")
        rows_by_fp: dict[str, dict] = {}
        for m in re.finditer(r'"SessionId"\s*:\s*\d+', raw):
            p = m.start(); l = raw.rfind("{", 0, p)
            while l != -1 and (raw[l:p+1].count("{") - raw[l:p+1].count("}")) != 1:
                l = raw.rfind("{", 0, l)
            d = 0; s_in = False; esc = False; r = None
            for j in range(l, len(raw)):
                c = raw[j]
                if s_in:
                    if esc: esc = False
                    elif c == "\\": esc = True
                    elif c == '"': s_in = False
                else:
                    if c == '"': s_in = True
                    elif c == "{": d += 1
                    elif c == "}":
                        d -= 1
                        if d == 0: r = j + 1; break
            if not r:
                continue
            try:
                ev = json.loads(raw[l:r])
            except Exception:
                continue
            s_iso = str(ev.get("Start") or "")
            e_iso = str(ev.get("End") or "")
            if "T" not in s_iso or "T" not in e_iso:
                continue
            sdate = s_iso.split("T")[0]
            st_time = s_iso.split("T")[1][:8]
            et_time = e_iso.split("T")[1][:8]
            facility = str(ev.get("DisplayFacility") or "").strip()
            sid = ev.get("SessionId")
            raw_title = f"Drop-In Ice - {facility}" if facility else "Drop-In Ice"
            stype = classify_session_type(raw_title, rink_name=rink_name, source_url=url)
            if stype not in ("Stick & Puck", "Open Hockey"):
                stype = "Open Hockey"
            clean_title = sanitize_title(raw_title)
            rem = ev.get("RemainingSpots")
            status = "waitlist" if (rem is not None and int(rem) <= 0) else "open"
            fp = f"ms-fc2-{slug_r}-{sid}-{sdate}-{st_time[:5]}"
            rows_by_fp[fp] = {
                "unique_fingerprint": fp,
                "session_type": stype,
                "title": clean_title,
                "session_date": sdate,
                "start_time": st_time,
                "end_time": et_time,
                "cost": None,
                "cost_notes": f"Remaining spots: {rem}" if rem is not None else "Confirm rate at rink",
                "registration_required": True,
                "availability_status": status,
                "booking_url": url,
                "source_url": url,
                "is_verified": True,
                "last_verified_at": now.isoformat(),
            }
        return list(rows_by_fp.values())
    except Exception:
        return []

def _probe_bondsports_or_finnly(slug: str, rink_name: str, now: datetime) -> list[dict]:
    today_str = now.strftime("%Y-%m-%d")
    end_str = (now + timedelta(days=90)).strftime("%Y-%m-%d")
    slug_r = re.sub(r"[^a-z0-9]+", "-", rink_name.lower()).strip("-")
    candidates = [
        ("bs", f"https://{slug}.bondsports.co/api/v1/events", f"https://{slug}.bondsports.co"),
        ("fc", f"https://{slug}.finnlyconnect.com/api/v1/events", f"https://{slug}.finnlyconnect.com"),
    ]
    rows_by_fp: dict[str, dict] = {}
    for prefix, endpoint, book_url in candidates:
        try:
            resp = requests.get(
                endpoint,
                params={"start": today_str, "end": end_str},
                headers=BROWSER_HDRS,
                timeout=8,
            )
            if not resp.ok:
                continue
            payload = resp.json()
            items = payload if isinstance(payload, list) else (payload.get("data") or payload.get("events") or [])
            if not isinstance(items, list) or not items:
                continue
            for ev in items:
                attrs = ev.get("attributes") if isinstance(ev, dict) and isinstance(ev.get("attributes"), dict) else ev
                if not isinstance(attrs, dict):
                    continue
                raw_title = " - ".join(
                    str(x).strip()
                    for x in (attrs.get("name") or attrs.get("title"), attrs.get("desc") or attrs.get("description"))
                    if x and str(x).strip()
                )
                stype = classify_session_type(raw_title, rink_name=rink_name, source_url=book_url)
                if stype not in ("Stick & Puck", "Open Hockey"):
                    continue
                s_iso = str(attrs.get("start") or attrs.get("start_time") or "")
                e_iso = str(attrs.get("end") or attrs.get("end_time") or "")
                if "T" not in s_iso or "T" not in e_iso:
                    continue
                sdate = s_iso.split("T")[0]
                st_time = s_iso.split("T")[1][:8]
                et_time = e_iso.split("T")[1][:8]
                clean_title = sanitize_title(raw_title)
                slug_e = re.sub(r"[^a-z0-9]+", "-", clean_title.lower()).strip("-")[:28]
                fp = f"ms-{prefix}-{slug_r}-{sdate}-{st_time[:5]}-{slug_e}"
                rows_by_fp[fp] = {
                    "unique_fingerprint": fp,
                    "session_type": stype,
                    "title": clean_title,
                    "session_date": sdate,
                    "start_time": st_time,
                    "end_time": et_time,
                    "cost": None,
                    "cost_notes": "Confirm rate at rink",
                    "registration_required": True,
                    "availability_status": "open",
                    "booking_url": book_url,
                    "source_url": book_url,
                    "is_verified": True,
                    "last_verified_at": now.isoformat(),
                }
            if rows_by_fp:
                break
        except Exception:
            continue
    return sorted(rows_by_fp.values(), key=lambda x: (x["session_date"], x["start_time"]))[:250]
import json

CACHE_FILE_REL = "data/rink_probe_cache.json"


def _load_probe_cache(root: Path) -> dict[str, dict]:
    cp = root / CACHE_FILE_REL
    if not cp.exists():
        return {}
    try:
        data = json.loads(cp.read_text(encoding="utf-8"))
        return data if isinstance(data, dict) else {}
    except Exception:
        return {}


def _save_probe_cache(root: Path, cache: dict[str, dict]) -> None:
    try:
        cp = root / CACHE_FILE_REL
        cp.parent.mkdir(parents=True, exist_ok=True)
        cp.write_text(json.dumps(cache, indent=2, sort_keys=True), encoding="utf-8")
    except Exception as exc:
        print(f"[WARN] Could not save probe cache: {type(exc).__name__}: {exc}")


SERPER_API_KEY = (os.getenv("SERPER_API_KEY") or "").strip()
try:
    SERPER_MAX_CREDITS_PER_RUN = max(0, int((os.getenv("SERPER_MAX_CREDITS_PER_RUN") or "0").strip()))
except ValueError:
    SERPER_MAX_CREDITS_PER_RUN = 0


def _discover_slug_via_serper(rink_name: str, state: str, city: str, state_budget: dict[str, int]) -> str:
    if not SERPER_API_KEY or state_budget.get("used", 0) >= SERPER_MAX_CREDITS_PER_RUN:
        return ""
    q = f'"{rink_name}" {city} {state} ("daysmartrecreation.com" OR "bondsports.co" OR "finnlyconnect.com" OR "stick and puck" OR "open hockey")'.strip()
    try:
        resp = requests.post(
            "https://google.serper.dev/search",
            headers={"X-API-KEY": SERPER_API_KEY, "Content-Type": "application/json"},
            json={"q": q, "num": 5},
            timeout=10,
        )
        state_budget["used"] = state_budget.get("used", 0) + 1
        if not resp.ok:
            return ""
        body = resp.json() or {}
        for item in (body.get("organic") or []):
            link = str(item.get("link") or "").lower()
            m = re.search(r"company=([a-z0-9_-]+)", link)
            if m:
                return m.group(1)
            m2 = re.search(r"https?://([a-z0-9-]+)\.(?:bondsports\.co|finnlyconnect\.com)", link)
            if m2 and m2.group(1) not in ("www", "app", "apps"):
                return m2.group(1)
    except Exception:
        return ""
    return ""


def main(states: list[str] | None = None) -> int:
    active_states = states or enabled_states()
    if not active_states:
        print("[MULTI-STATE] No enabled states configured.")
        return 0
    root = Path(__file__).resolve().parent.parent
    closed = _load_closed_rinks(root)
    rinks_map = _fetch_supabase_rinks_by_state(active_states, closed)
    _merge_csv_rinks(root, active_states, closed, rinks_map)

    now = datetime.now(timezone.utc)
    probe_cache = _load_probe_cache(root)
    serper_budget = {"used": 0}
    total_sessions = 0
    matched_rinks = 0

    import time as _time
    from concurrent.futures import ThreadPoolExecutor, as_completed

    deadline = _time.monotonic() + 240

    def _probe_rink(r, st, slugs):
        if _time.monotonic() > deadline:
            return r, st, slugs, [], ""
        for slug in slugs:
            if _time.monotonic() > deadline:
                break
            hit = _probe_daysmart_slug(slug, r["name"], now) or _probe_bondsports_or_finnly(slug, r["name"], now)
            if hit:
                return r, st, slugs, hit, slug
        return r, st, slugs, [], ""

    work = []
    for st in active_states:
        spec = get_state_spec(st)
        state_rinks = [r for r in rinks_map.values() if r["state"] == st and r.get("id")]
        print(f"[MULTI-STATE] {st} ({spec.timezone}): {len(state_rinks)} DB rinks | {spec.notes}")
        for r in state_rinks:
            cache_key = f"{st}|{r['name'].lower()}"
            cached_entry = probe_cache.get(cache_key) or {}
            slugs = _slug_variants(r["name"], st)
            if cached_entry.get("slug") and cached_entry["slug"] not in slugs:
                slugs = [cached_entry["slug"], *slugs]
            work.append((r, st, slugs))

    with ThreadPoolExecutor(max_workers=10) as pool:
        futures = [pool.submit(_probe_rink, r, st, slugs) for r, st, slugs in work]
        for fut in as_completed(futures):
            if _time.monotonic() > deadline:
                print("[MULTI-STATE] Soft 240s deadline reached; saving progress cleanly.")
                for pending in futures:
                    pending.cancel()
                break
            try:
                r, st, slugs, found, matched_slug = fut.result()
            except Exception as exc:
                print(f"[MULTI-STATE WARN] probe error: {exc}")
                continue
            cache_key = f"{st}|{r['name'].lower()}"
            if not found and SERPER_MAX_CREDITS_PER_RUN > 0 and _time.monotonic() <= deadline:
                discovered = _discover_slug_via_serper(r["name"], st, r.get("city", ""), serper_budget)
                if discovered and discovered not in slugs:
                    found = _probe_daysmart_slug(discovered, r["name"], now) or _probe_bondsports_or_finnly(discovered, r["name"], now)
                    if found:
                        matched_slug = discovered
            if found:
                matched_rinks += 1
                probe_cache[cache_key] = {
                    "rink": r["name"],
                    "state": st,
                    "slug": matched_slug,
                    "last_hit_utc": now.isoformat(),
                }
                try:
                    upsert_rink_sessions(SUPABASE_URL, HEADERS, r["id"], found, f"{r['name']} ({st})")
                except Exception as upsert_exc:
                    print(f"[INFO] Skipped DB write for {r['name']} ({st}): {upsert_exc}")
                total_sessions += len(found)

    _save_probe_cache(root, probe_cache)

    print(f"[MULTI-STATE] Done: {total_sessions} sessions across {matched_rinks} rinks in {', '.join(active_states)}.")
    return total_sessions


if __name__ == "__main__":
    main()


FINNLY_TIER1_RE = re.compile(r"drop.?in|open\s*hockey|stick.?and.?puck|shinny|rat\s*hockey", re.I)
FINNLY_TIER2_RE = re.compile(r"adult\s*hockey|women.?s\s*hockey|moms\s*who\s*puck", re.I)

def probe_finnly_schedule_ssr(rink_id: int, rink_name: str, base_url: str, schedule_ids: list[str], cutoff_iso: str, tz_name: str = "America/New_York"):
    import json
    from zoneinfo import ZoneInfo
    tz = ZoneInfo(tz_name)
    cutoff_dt = datetime.fromisoformat(cutoff_iso)
    if cutoff_dt.tzinfo is None:
        cutoff_dt = cutoff_dt.replace(tzinfo=tz)
    seen = set()
    tier1, tier2 = [], []
    for sid in schedule_ids:
        try:
            html = requests.get(f"{base_url.rstrip('/')}/schedule/{sid}", timeout=10).text
        except Exception:
            continue
        m_list = re.search(r"_onlineScheduleList\s*=\s*(\[.*?\]);", html, flags=re.S)
        m_res = re.search(r"_eventTypeResourceList\s*=\s*(\[.*?\]);", html, flags=re.S)
        if not m_list or not m_res:
            continue
        tmap = {}
        for grp in json.loads(m_res.group(1)):
            for it in grp.get("dataSource", []):
                tmap[it.get("value")] = (it.get("text") or "").strip()
        for ev in json.loads(m_list.group(1)):
            lbl = tmap.get(ev.get("EventTypeId"), "")
            tier = "tier1" if FINNLY_TIER1_RE.search(lbl) else ("tier2" if FINNLY_TIER2_RE.search(lbl) else None)
            if not tier:
                continue
            start_s, end_s = ev.get("EventStartTime") or "", ev.get("EventEndTime") or ""
            try:
                start_dt = datetime.fromisoformat(start_s)
                if start_dt.tzinfo is None:
                    start_dt = start_dt.replace(tzinfo=tz)
            except Exception:
                continue
            if start_dt < cutoff_dt:
                continue
            key = (rink_id, ev.get("FacilityId"), ev.get("EventTypeId"), start_s, end_s)
            if key in seen:
                continue
            seen.add(key)
            row = {
                "rink_id": rink_id,
                "rink_name": rink_name,
                "source_schedule": str(sid),
                "event_id": ev.get("EventId"),
                "facility_id": ev.get("FacilityId"),
                "session_date": start_s[:10],
                "start_time": start_s[11:16],
                "end_time": end_s[11:16],
                "session_type": lbl,
                "classification_tier": tier,
                "notes": (ev.get("ScheduleNotes") or "").strip(),
            }
            (tier1 if tier == "tier1" else tier2).append(row)
    return tier1, tier2
