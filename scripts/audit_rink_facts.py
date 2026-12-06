import os
import re
import requests
from dotenv import load_dotenv

load_dotenv(".env")

url = os.environ["SUPABASE_URL"].rstrip("/")
key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY") or os.environ["SUPABASE_ANON_KEY"]
headers = {
    "apikey": key,
    "Authorization": f"Bearer {key}",
}

SELECT_FIELDS = (
    "id,name,city,state,country,latitude,longitude,"
    "sheets,has_mini_rink,sheet_temp_notes,inside_temp_rating,cold_penalty,"
    "food_options,has_bar_restaurant,nearby_fallback_notes,pro_shop_tier,pro_shop_status,has_hockey_vending,wheelchair_accessible_status,wheelchair_access_notes,wheelchair_access_verified"
)


def audit_row(row: dict) -> list[str]:
    flags = []
    name = (row.get("name") or "").strip()
    city = (row.get("city") or "").strip()
    state = (row.get("state") or "").strip()

    if not name or not city or not state:
        flags.append("missing name, city, or state")

    lat = row.get("latitude")
    lon = row.get("longitude")
    if lat is not None and lon is not None:
        if not (-90 <= float(lat) <= 90) or not (-180 <= float(lon) <= 180):
            flags.append(f"out-of-range coordinates ({lat}, {lon})")

    sheets = row.get("sheets")
    mini = bool(row.get("has_mini_rink"))
    notes = row.get("sheet_temp_notes") or ""
    low_notes = notes.lower()

    if not isinstance(sheets, int) or sheets < 1 or sheets > 12:
        flags.append(f"unexpected sheets count: {sheets}")

    mentions_mini = bool(re.search(r"\b(mini|studio|pond|gaudreau)\b", low_notes))
    if mentions_mini and not mini:
        flags.append("notes mention mini/studio/pond but has_mini_rink is False")

    if not mentions_mini:
        for match in re.finditer(r"\b(\d+)\s+(?:nhl|regulation|full|ice)?\s*sheets?\b", low_notes):
            count = int(match.group(1))
            context_window = low_notes[max(0, match.start() - 25): min(len(low_notes), match.end() + 35)]
            if any(w in context_window for w in ("down", "maintenance", "closed", "reopening", "out of service")):
                continue
            if isinstance(sheets, int) and count != sheets:
                flags.append(f"notes say '{count} sheet(s)' vs sheets={sheets}")

    temp_rating = (row.get("inside_temp_rating") or "").lower()
    cold_penalty = row.get("cold_penalty")
    if "icebox" in low_notes and "icebox" not in temp_rating:
        flags.append("notes mention icebox but inside_temp_rating does not reflect icebox")
    if cold_penalty is not None and isinstance(cold_penalty, (int, float)) and cold_penalty > 0:
        flags.append(f"unexpected positive cold_penalty: {cold_penalty}")

    food_options = (row.get("food_options") or "").strip()
    has_bar_rest = bool(row.get("has_bar_restaurant"))
    if has_bar_rest and not food_options:
        flags.append("has_bar_restaurant is True but food_options is empty")
    if re.search(r"\b(restaurant|bar|pub|grill)\b", low_notes) and not has_bar_rest:
        flags.append("notes mention restaurant/bar/pub/grill but has_bar_restaurant is False")

    pro_tier = row.get("pro_shop_tier")
    pro_status = (row.get("pro_shop_status") or "").strip().lower()
    has_vending = bool(row.get("has_hockey_vending"))

    if isinstance(pro_tier, int):
        if pro_tier == 1 and not has_vending:
            flags.append("pro_shop_tier=1 (vending) but has_hockey_vending is False")
        if pro_tier == 0 and "full pro shop" in pro_status:
            flags.append("pro_shop_tier=0 but pro_shop_status indicates full pro shop")
        if pro_tier >= 2 and "no pro shop" in pro_status:
            flags.append(f"pro_shop_tier={pro_tier} but pro_shop_status says no pro shop")
    nearby_notes = row.get("nearby_fallback_notes") or ""
    if "<" in nearby_notes or "<" in food_options:
        flags.append("raw '<' character found in nearby_fallback_notes or food_options")
    pro_status_low = (row.get("pro_shop_status") or "").lower()
    food_low = food_options.lower()
    nearby_low = nearby_notes.lower()
    gear_terms = ("tape", "laces", "wax", "gear", "hockey", "equipment")
    snack_terms = ("snack", "drink", "beverage", "soda", "coffee", "food")

    if row.get("pro_shop_tier") == 1 and not any(t in f"{pro_status_low} {nearby_low}" for t in gear_terms):
        flags.append("tier 1 vending missing explicit hockey gear wording")

    has_snack_context = any(t in f"{food_low} {nearby_low}" for t in snack_terms) or "vending machines only" in food_low
    if "vending" in food_low and not has_snack_context:
        flags.append("food_options mentions vending without snack/drink/food context")

    wc_status = (row.get("wheelchair_accessible_status") or "unverified").strip().lower()
    wc_notes = (row.get("wheelchair_access_notes") or "").strip()
    wc_verified = bool(row.get("wheelchair_access_verified"))

    if wc_status not in {"yes", "partial", "no", "unverified"}:
        flags.append(f"invalid wheelchair_accessible_status: {wc_status}")
    if wc_verified and not wc_notes:
        flags.append("wheelchair_access_verified is true without wheelchair_access_notes")

    return flags


def main():
    resp = requests.get(
        f"{url}/rest/v1/rinks?select={SELECT_FIELDS}&order=id.asc",
        headers=headers,
        timeout=20,
    )
    resp.raise_for_status()
    rows = resp.json()

    flagged_rows = 0
    total_flags = 0
    for row in rows:
        row_flags = audit_row(row)
        if row_flags:
            flagged_rows += 1
            total_flags += len(row_flags)
            print(f"[FLAG] id={row['id']} | {row.get('name')} ({row.get('city')}, {row.get('state')}) -> {'; '.join(row_flags)}")

    print(f"Audited {len(rows)} rinks. Flagged rinks: {flagged_rows} (total checks flagged: {total_flags})")


if __name__ == "__main__":
    main()
