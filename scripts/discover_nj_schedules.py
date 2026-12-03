import os, re, requests
from urllib.parse import urljoin
from dotenv import load_dotenv

load_dotenv(".env")
load_dotenv(".env.local")

SUPABASE_URL = os.getenv("SUPABASE_URL") or os.getenv("NEXT_PUBLIC_SUPABASE_URL")
SUPABASE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY") or os.getenv("SUPABASE_SECRET_KEY")
HEADERS = {"apikey": SUPABASE_KEY, "Authorization": f"Bearer {SUPABASE_KEY}"}

PLATFORMS = {
    "bondsports": ("bondsports.co",),
    "daysmart_dash": ("daysmartrecreation.com", "dashplatform.com"),
    "sportsengine": ("sportsengine.com", "sportngin.com"),
    "leagueapps": ("leagueapps.com",),
    "ezfacility": ("ezfacility.com",),
    "vermont_systems": ("vermontsystems.com",),
}
KEYWORDS = ("stick", "puck", "open-hockey", "openhockey", "cheap", "drop-in", "public", "schedule", "calendar")

def scan_nj_rinks():
    r = requests.get(f"{SUPABASE_URL}/rest/v1/rinks?state=eq.NJ&select=id,name,city,website&order=name.asc", headers=HEADERS, timeout=20)
    r.raise_for_status()
    rinks = r.json()
    print(f"Scanning {len(rinks)} NJ rinks at 0 Serper credits...\n")

    ohc_links = {}
    try:
        ohc = requests.get("https://openhockeycalendar.com/hockey/nj", headers={"User-Agent": "Mozilla/5.0"}, timeout=15)
        if ohc.ok:
            for href, label in re.findall(r'href=["\'](/rink/[^"\']+|/HOCKEY/nj/[^"\']+)["\'][^>]*>(.*?)</a>', ohc.text, re.S | re.I):
                clean = re.sub(r"<[^>]+>", "", label).strip()
                if clean:
                    ohc_links[clean.lower()] = urljoin("https://openhockeycalendar.com", href)
    except Exception:
        pass

    for rink in rinks:
        name = rink["name"]
        url = (rink.get("website") or "").strip()
        tokens = [w for w in name.lower().split() if len(w) > 4 and w not in ("arena", "center", "sports", "hockey", "complex")]
        ohc_match = next((u for k, u in ohc_links.items() if any(t in k for t in tokens)), None)
        if not url:
            print(f"[NO URL] {name} ({rink['city']}) | OHc={ohc_match or 'none'}")
            continue
        try:
            resp = requests.get(url, headers={"User-Agent": "Mozilla/5.0"}, timeout=10)
            body = (resp.text + " " + resp.url).lower()
            plat = next((p for p, sigs in PLATFORMS.items() if any(s in body for s in sigs)), "custom_html")
            links = re.findall(r'href=["\']([^"\'#]+)["\'][^>]*>(.*?)</a>', resp.text, re.S | re.I)
            hits = []
            for href, text in links:
                lbl = re.sub(r"<[^>]+>", " ", text).strip()
                if any(kw in f"{href} {lbl}".lower() for kw in KEYWORDS):
                    full = urljoin(resp.url, href)
                    if full not in [h[1] for h in hits]:
                        hits.append((lbl[:30] or "link", full))
            top = ", ".join(f"{h[0]} -> {h[1]}" for h in hits[:2]) or "no sub-links"
            print(f"[OK] {name} | plat={plat} | OHC={ohc_match or 'no'} | {top}")
        except Exception as e:
            print(f"[ERR] {name} ({url}) -> {type(e).__name__} | OHC={ohc_match or 'no'}")

if __name__ == "__main__":
    scan_nj_rinks()
