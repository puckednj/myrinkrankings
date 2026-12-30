import argparse
import base64
import html
import os
import sys
import types
import re
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timedelta
import requests
from urllib.parse import parse_qs, quote, urlparse

try:
    from dotenv import load_dotenv
except ImportError:
    def load_dotenv(path=".env", *args, **kwargs):
        if not os.path.exists(path):
            return False
        for line in open(path, encoding="utf-8"):
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))
        return True
    _fake_dotenv = types.ModuleType("dotenv")
    _fake_dotenv.load_dotenv = load_dotenv
    sys.modules["dotenv"] = _fake_dotenv

load_dotenv(".env")
load_dotenv(".env.local")

from collect_nj_network import (
    _norm_stype,
    fetch_bond,
    fetch_bond_api,
    fetch_daysmart,
    fetch_finnlyconnect,
    fetch_ical,
)
from schedule_utils import EASTERN, is_rental_only_title, sanitize_title, upsert_rink_sessions

SUPABASE_URL = (
    os.getenv("SUPABASE_URL")
    or os.getenv("NEXT_PUBLIC_SUPABASE_URL")
    or os.getenv("VITE_SUPABASE_URL")
    or ""
).rstrip("/")
SUPABASE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY") or os.getenv("SUPABASE_SECRET_KEY") or ""
HEADERS = {
    "apikey": SUPABASE_KEY,
    "Authorization": f"Bearer {SUPABASE_KEY}",
    "Content-Type": "application/json",
    "Prefer": "resolution=merge-duplicates,return=minimal",
}

DAYSMART_TARGETS = [
    (174, "CT", "Stamford Twin Rinks", "stamford", "https://member.daysmartrecreation.com/#/online/stamford/calendar?location=1&event_type=8", "https://member.daysmartrecreation.com/#/online/stamford/programs"),
    (184, "CT", "The Rinks at Shelton", "bishopice", "https://apps.daysmartrecreation.com/dash/x/#/online/bishopice/calendar", "https://apps.daysmartrecreation.com/dash/x/#/online/bishopice/programs"),
    (336, "IL", "Canlan Ice Sports Romeoville", "canlan", "https://member.daysmartrecreation.com/#/online/canlan/calendar", "https://member.daysmartrecreation.com/#/online/canlan/programs"),
    (277, "MA", "Breakaway Ice Center", "breakawayice", "https://apps.daysmartrecreation.com/dash/x/#/online/breakawayice/calendar", "https://apps.daysmartrecreation.com/dash/x/#/online/breakawayice/event-registration"),
    (121, "NY", "LeFrak Center at Lakeside", "lakeside", "https://apps.daysmartrecreation.com/dash/x/#/online/lakeside/calendar", "https://apps.daysmartrecreation.com/dash/x/lakeside/programs/24/levels?facility_ids=1"),
    (32, "NY", "Northwell Health Ice Center", "islanders", "https://apps.daysmartrecreation.com/dash/x/#/online/islanders/calendar", "https://apps.daysmartrecreation.com/dash/x/#/online/islanders/programs"),
    (91, "PA", "Baierl Ice Complex", "baierl", "https://apps.daysmartrecreation.com/dash/x/#/online/baierl/calendar", "https://baierltoyotaicecomplex.com"),
    (97, "PA", "RMU Island Sports Center", "rmu", "https://apps.daysmartrecreation.com/dash/x/#/online/rmu/calendar", "https://apps.daysmartrecreation.com/dash/x/rmu/programs"),
    (110, "PA", "S&T Bank Arena", "wtrc", "https://apps.daysmartrecreation.com/dash/x/#/online/wtrc/calendar", "https://apps.daysmartrecreation.com/dash/x/#/online/wtrc/calendar"),
    (346, "CA", "Toyota Sports Performance Center", "tspc", "https://apps.daysmartrecreation.com/dash/x/#/online/tspc/calendar", "https://www.toyotasportsperformancecenter.com/"),
    (343, "CO", "Edge Ice Arena", "edgeice", "https://apps.daysmartrecreation.com/dash/x/#/online/edgeice/calendar", "https://www.ifoothills.org/edge-ice-arena/"),
    (335, "IL", "Fifth Third Arena", "blackhawks", "https://apps.daysmartrecreation.com/dash/x/#/online/blackhawks/calendar", "https://www.fifththirdarena.com/"),
]

FINNLY_TARGETS = [
    (357, "TX", "Children's Health StarCenter Euless", ["https://starcenter.finnlyconnect.com/schedule/868"], "https://www.nhl.com/stars/starcenters/euless"),
    (358, "TX", "Comerica Center / StarCenter Frisco", ["https://starcenter.finnlyconnect.com/schedule/962"], "https://www.nhl.com/stars/starcenters/frisco"),
    (359, "TX", "Children's Health StarCenter Mansfield", ["https://starcenter.finnlyconnect.com/schedule/963"], "https://www.nhl.com/stars/starcenters/mansfield"),
    (360, "TX", "Children's Health StarCenter McKinney", ["https://starcenter.finnlyconnect.com/schedule/964"], "https://www.nhl.com/stars/starcenters/mckinney"),
    (361, "TX", "Children's Health StarCenter Northlake", ["https://starcenter.finnlyconnect.com/schedule/965"], "https://www.nhl.com/stars/starcenters/northlake"),
    (362, "TX", "Children's Health StarCenter Plano", ["https://starcenter.finnlyconnect.com/schedule/966"], "https://www.nhl.com/stars/starcenters/plano"),
    (363, "TX", "Children's Health StarCenter Richardson", ["https://starcenter.finnlyconnect.com/schedule/967"], "https://www.nhl.com/stars/starcenters/richardson"),
    (338, "MO", "Centene Community Ice Center", ["https://centene.finnlyconnect.com/schedule/391"], "https://www.centenecommunityicecenter.com/"),
    (341, "TX", "Children's Health StarCenter Farmers Branch", ["https://starcenter.finnlyconnect.com/schedule/961"], "https://www.nhl.com/stars/starcenters/farmers-branch"),
    (347, "FL", "Palm Beach Ice Works", ["https://palmbeach.finnlyconnect.com/schedule/388"], "https://www.palmbeachiceworks.com/"),
    (339, "WI", "Legacy20 / Mullett Ice Center", ["https://mulletticecenter.finnlyconnect.com/schedule/699"], "https://mulletticecenter.finnlyconnect.com/schedule/699"),
    (89, "PA", "Galactic Ice", ["https://galacticice.finnlyconnect.com/schedule/913"], "https://galacticice.finnlyconnect.com/schedule/913"),
    (250, "MA", "Boch Ice Center", ["https://boch.finnlyconnect.com/schedule/181"], "https://bochice.com/"),
    (251, "MA", "Canton Ice House", ["https://cih.finnlyconnect.com/schedule/594"], "https://www.cantonicehouse.com/"),
    (224, "MA", "Foxboro Sports Center", ["https://foxborosportscenter.finnlyconnect.com/schedule/169"], "https://foxborosportscenter.net/"),
    (233, "MA", "Mullins Center Community Ice Rink", ["https://mullinscenter.finnlyconnect.com/schedule/409"], "https://www.mullinscenter.com/mullins-community-ice-center"),
    (239, "MA", "Warrior Ice Arena", ["https://warrior.finnlyconnect.com/schedule/72"], "https://www.warrioricearena.com"),
    (31, "PA", "Oaks Center Ice", [
        "https://oci.finnlyconnect.com/schedule/510",
        "https://oci.finnlyconnect.com/schedule/550",
        "https://oci.finnlyconnect.com/schedule/857",
    ], "https://www.oakscenterice.com/"),
]

GCAL_TARGETS = [
    (262, "MA", "Bridgewater Ice Arena", "https://calendar.google.com/calendar/embed?height=600&wkst=1&ctz=America%2FNew_York&showPrint=0&showTz=0&title=Bridgewater%20Ice%20Arena&showTitle=0&src=ZWRnZXNwb3J0c2dsb2JhbGFuYWx5dGljc0BnbWFpbC5jb20&color=%23039be5", "https://bridgewaterice.com/"),
    (266, "MA", "Charles Moore Arena", "https://calendar.google.com/calendar/embed?showTitle=0&mode=WEEK&height=600&wkst=1&bgcolor=%23FFFFFF&src=bqehlrlf4d56t5h8q758r6d1ls%40group.calendar.google.com&color=%23182C57&src=56rosjm6gf7q6jcip5cio5bfig%40group.calendar.google.com&color=%235229A3&src=tli6eprpk65ec53i4pc9ipc8u0%40group.calendar.google.com&color=%23691426&src=q52jejojk04ou6ghu5jchqndso%40group.calendar.google.com&color=%2328754E&src=jr1dblnjdsk4ug564tb8u94qug%40group.calendar.google.com&color=%238D6F47&src=dvlf06rj41fqlo89fgaro139c4%40group.calendar.google.com&color=%238C500B&src=charlesmoorearena%40gmail.com&color=%232952A3&ctz=America%2FNew_York", "https://www.charlesmoorearena.com"),
    (263, "MA", "Gallo Ice Arena", "https://calendar.google.com/calendar/embed?height=600&#038;wkst=1&#038;bgcolor=%23ffffff&#038;ctz=America%2FNew_York&#038;src=bWJwYjAyNTUzQGdtYWlsLmNvbQ&#038;src=MWd1YXVmZzlydW5mMTFycW5hODdtOXI2bHNAZ3JvdXAuY2FsZW5kYXIuZ29vZ2xlLmNvbQ&#038;src=ZHJjdTAybHFyNjNmbTFsZGphb2lubmRxMDRAZ3JvdXAuY2FsZW5kYXIuZ29vZ2xlLmNvbQ&#038;src=bmpqZWVvMW5xNmVtbTZsMTZkcTZrMHVsbzhAZ3JvdXAuY2FsZW5kYXIuZ29vZ2xlLmNvbQ&#038;src=Y2Nza2JpOG92NW9sZDRvN3FydHFuZnNlaTBAZ3JvdXAuY2FsZW5kYXIuZ29vZ2xlLmNvbQ&#038;src=bDg2NzN0Y2M1ZGR2ZzFydmw5ZWEzaGx1NjBAZ3JvdXAuY2FsZW5kYXIuZ29vZ2xlLmNvbQ&#038;src=ZWdqdGdnZzF1MWM0M2drYmU3NzNsY3RsY2dAZ3JvdXAuY2FsZW5kYXIuZ29vZ2xlLmNvbQ&#038;src=MWZvdjJtc2hqMTQzcWprN2E1YTAzdGZxM3NAZ3JvdXAuY2FsZW5kYXIuZ29vZ2xlLmNvbQ&#038;src=azdpY3JqczIyYzI1ODZoOHUycmZuNnRzbThAZ3JvdXAuY2FsZW5kYXIuZ29vZ2xlLmNvbQ", "https://galloarena.com/"),
    (60, "NJ", "Atlantic City Skate Zone", "https://calendar.google.com/calendar/embed?src=atlanticcityicerink@gmail.com&ctz=America%2FNew_York", "https://www.acnj.gov/pages/skate-zone"),
    (148, "NY", "Shove Park Ice Rink", "https://calendar.google.com/calendar/embed?src=camillusparksrec%40gmail.com&ctz=America%2FNew_York", "https://www.camillusrecreation.com/"),
    (246, "MA", "John A. Ryan Arena", "https://calendar.google.com/calendar/embed?src=Y183dHM5YWdjcnJxY3ZsYmxkZHZkaTh0MHBrOEBncm91cC5jYWxlbmRhci5nb29nbGUuY29t&ctz=America%2FNew_York", "https://belmontyouthhockey.sportngin.com/events-page"),
]

BOND_PAGE_TARGETS = [
    (200, "CT", "Bolton Ice Palace", "https://schedule.bondsports.co/schedule/Bolton-Ice-Palace-Schedule", ""),
    (196, "CT", "Newington Arena", "https://schedule.bondsports.co/schedule/Newington-Arena-Schedule", ""),
    (202, "CT", "RoseGarden Ice Arena", "https://schedule.bondsports.co/schedule/rosegarden-schedule", ""),
    (105, "PA", "1st Summit Arena at Cambria County War Memorial", "https://schedule.bondsports.co/schedule/1st-Summit-Arena", ""),
    (16, "PA", "Hatfield Ice Arena", "https://schedule.bondsports.co/schedule/hatfield-ice-schedule", ""),
    (106, "PA", "North Central Recreation Center", "https://schedule.bondsports.co/schedule/North-Central-Recreation-Center-Schedule", ""),
    (85, "PA", "Revolution Ice Centre", "https://schedule.bondsports.co/schedule/revolution-ice-centre-schedule", ""),
]

BOND_API_TARGETS = [
    (327, "RI", "Adelard Arena", 429, "https://www.adelardarena.com/"),
    (83, "PA", "Twin Ponds Ice Arena", 315, "https://www.twinponds.com/"),
    (161, "NY", "LECOM Harborcenter", 532, "https://www.rinksatharborcenter.com/"),
    (50, "PA", "Grundy Arena", 322, "https://bondsports.co/org/322/330/schedule"),
    (72, "PA", "Northeast Skate Zone", 329, "https://bondsports.co/org/323/329/schedule"),
    (195, "CT", "Champions Skating Center", 339, "https://www.championsskatingcenter.com/"),
    (201, "CT", "Enfield Twin Rinks", 343, "https://www.etrinks.com/"),
    (189, "CT", "Milford Ice Pavilion", 341, "https://www.milfordice.com/"),
    (328, "NH", "The Rinks at Exeter", 444, "https://www.therinksatexeter.com/"),
    (25, "NY", "Chelsea Piers Sky Rink", 607, "https://www.chelseapiers.com/skyrink-chelsea"),
    (13, "NY", "Sport-O-Rama Ice Rink", 514, "https://www.sportorama.com/"),
    (123, "NY", "Staten Island Skating Pavilion", 714, "https://www.thepavilion.org/"),
    (82, "PA", "Klick Lewis Arena", 318, "https://www.klicklewisarena.com/"),
    (100, "PA", "Palmer Imaging Arena", 275, "https://www.palmerimagingarena.com/"),
    (99, "PA", "Pittsburgh Ice Arena", 276, "https://pittsburghicearena.com/"),
    (93, "PA", "Printscape Arena at Southpointe", 248, "https://www.printscapearena.com/"),
    (26, "PA", "Revolution Ice Gardens", 315, "https://revolutionicegardens.com/"),
    (81, "PA", "York Ice Arena", 317, "https://www.yorkskate.com/"),
    (102, "PA", "cfsbank Event Center", 267, "https://www.cfsbankeventcenter.com/"),
]



DAYSMART_FACILITY_TARGETS = [
    (349, "FL", "Baptist Health IcePlex", "panthers", "3", "https://apps.daysmartrecreation.com/dash/x/#/online/panthers/calendar?facility_ids=3", "https://www.ftlwarriorsiceplex.com/"),
    (348, "FL", "Florida Panthers IceDen", "panthers", "1", "https://apps.daysmartrecreation.com/dash/x/#/online/panthers/calendar?facility_ids=1", "https://www.panthersiceden.com/"),
    (24, "CT", "Chelsea Piers Connecticut", "chelsea", "4", "https://apps.daysmartrecreation.com/dash/x/#/online/chelsea/login", "https://www.chelseapiers.com/athleticclub-stamford/"),
    (340, "TN", "Ford Ice Center Bellevue", "predators", "2", "https://apps.daysmartrecreation.com/dash/x/#/online/predators/calendar?facility_ids=2", "https://www.nhl.com/predators/fordicecenter/"),
]


def fetch_daysmart_facility(rink_name, company, facility_id, source_url, book_url):
    now = datetime.now(EASTERN)
    today_str = now.strftime("%Y-%m-%d")
    end_str = (now + timedelta(days=90)).strftime("%Y-%m-%d")
    base = "https://apps.daysmartrecreation.com/dash/jsonapi/api/v1"
    hdr = {"Accept": "application/vnd.api+json", "User-Agent": "Mozilla/5.0"}
    try:
        etypes = requests.get(f"{base}/event-types?company={company}&page[size]=100", headers=hdr, timeout=15).json().get("data", [])
        et_map = {x["id"]: x.get("attributes", {}).get("name", "") for x in etypes}
    except Exception:
        return []
    next_url = (
        f"{base}/events?company={company}&page[size]=500"
        f"&filter[start__gte]={today_str}&filter[start__lte]={end_str}"
        f"&filter[resource.facility_id]={facility_id}&include=homeTeam,eventType,resource"
    )
    slug_r = re.sub(r"[^a-z0-9]+", "-", rink_name.lower()).strip("-")
    events = {}
    for _ in range(4):
        if not next_url:
            break
        try:
            evs = requests.get(next_url, headers=hdr, timeout=20).json()
        except Exception:
            break
        inc = {(x["type"], x["id"]): x.get("attributes", {}).get("name", "") for x in evs.get("included", [])}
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
            stype = "stick_and_puck" if any(k in raw_title.lower() for k in ("stick", "puck", "shoot")) else "open_hockey"
            s_iso = str(attrs.get("start", ""))
            e_iso = str(attrs.get("end", ""))
            if "T" not in s_iso or "T" not in e_iso:
                continue
            sdate, st = s_iso.split("T")[0], s_iso.split("T")[1][:8]
            etime = e_iso.split("T")[1][:8]
            title = sanitize_title(team_name or et_name or raw_title)
            slug_e = re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")[:32]
            fp = f"ds-{slug_r}-{sdate}-{st[:5]}-{slug_e}"
            norm = _norm_stype(stype, raw_title)
            if not norm:
                continue
            events[fp] = {
                "unique_fingerprint": fp,
                "session_type": norm,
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
        next_url = (evs.get("links") or {}).get("next")
    return sorted(events.values(), key=lambda x: (x["session_date"], x["start_time"]))[:250]


def embed_to_ics_urls(embed_url: str) -> list[str]:
    clean = html.unescape(embed_url)
    srcs = parse_qs(urlparse(clean).query).get("src", [])
    urls = []
    for raw in srcs:
        cal_id = raw.strip()
        if not cal_id:
            continue
        if "@" not in cal_id:
            try:
                padded = cal_id + "=" * (-len(cal_id) % 4)
                decoded = base64.urlsafe_b64decode(padded).decode("utf-8")
                if "@" in decoded:
                    cal_id = decoded
            except Exception:
                pass
        urls.append(f"https://calendar.google.com/calendar/ical/{quote(cal_id, safe='')}/public/basic.ics")
    return urls


def dedupe_rows(rows: list[dict]) -> list[dict]:
    seen = set()
    out = []
    for r in rows or []:
        key = r.get("unique_fingerprint") or (
            r.get("session_date"),
            r.get("start_time"),
            r.get("end_time"),
            r.get("title") or r.get("raw_title"),
        )
        if key in seen:
            continue
        seen.add(key)
        out.append(r)
    return out


def handle_result(label: str, rid: int, state: str, name: str, rows: list[dict], dry_run: bool) -> int:
    rows = dedupe_rows(rows)
    count = len(rows)
    print(f"[{label}] {state} | {rid} | {name}: {count} sessions")
    if dry_run or not SUPABASE_URL or not SUPABASE_KEY or not rows:
        return count
    upsert_rink_sessions(SUPABASE_URL, HEADERS, rid, rows, name)
    return count


def run_task(task):
    kind = task[0]
    if kind == "DAYSMART_FAC":
        _, rid, state, name, company, fac_id, src_url, book_url = task
        return kind, rid, state, name, fetch_daysmart_facility(name, company, fac_id, src_url, book_url)
    if kind == "DAYSMART":
        _, rid, state, name, company, src_url, book_url = task
        return kind, rid, state, name, fetch_daysmart(name, company, src_url, book_url)
    if kind == "FINNLY":
        _, rid, state, name, sched_urls, website = task
        combined = []
        for s_url in sched_urls:
            try:
                combined.extend(fetch_finnlyconnect(name, s_url, s_url, website) or [])
            except Exception as inner_e:
                print(f"[FINNLY SUB ERR] {name} ({s_url}): {inner_e}")
        return kind, rid, state, name, combined
    if kind == "GCAL":
        _, rid, state, name, embed_url, website = task
        combined = []
        for ics_url in embed_to_ics_urls(embed_url):
            try:
                combined.extend(fetch_ical(name, ics_url, website, website) or [])
            except Exception as inner_e:
                print(f"[GCAL SUB ERR] {name}: {inner_e}")
        return kind, rid, state, name, combined
    if kind == "BOND":
        _, rid, state, name, page_url, fac_filter = task
        return kind, rid, state, name, fetch_bond(name, page_url, fac_filter)
    _, rid, state, name, fac_id, src_url = task
    return kind, rid, state, name, fetch_bond_api(name, fac_id, src_url, src_url)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()
    dry_run = args.dry_run or not (SUPABASE_URL and SUPABASE_KEY)
    if dry_run:
        print("DRY RUN MODE (no writes to Supabase)")

    tasks = (
        [("DAYSMART", *t) for t in DAYSMART_TARGETS]
        + [("DAYSMART_FAC", *t) for t in DAYSMART_FACILITY_TARGETS]
        + [("FINNLY", *t) for t in FINNLY_TARGETS]
        + [("GCAL", *t) for t in GCAL_TARGETS]
        + [("BOND", *t) for t in BOND_PAGE_TARGETS]
        + [("BOND_API", *t) for t in BOND_API_TARGETS]
    )

    total = 0
    with_sessions = 0
    with ThreadPoolExecutor(max_workers=6) as pool:
        future_map = {pool.submit(run_task, t): t for t in tasks}
        for fut in as_completed(future_map):
            t = future_map[fut]
            try:
                label, rid, state, name, rows = fut.result()
                n = handle_result(label, rid, state, name, rows, dry_run)
                total += n
                if n > 0:
                    with_sessions += 1
            except Exception as e:
                print(f"[{t[0]} ERR] {t[2]} | {t[1]} | {t[3]}: {e}")

    print(f"=== SUMMARY: {with_sessions} / {len(tasks)} rinks returned sessions | {total} total sessions ===")


if __name__ == "__main__":
    main()