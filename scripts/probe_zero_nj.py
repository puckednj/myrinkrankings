import json
import os
import re
import urllib.request
from pathlib import Path
from urllib.parse import urljoin

env = Path(".env")
if env.exists():
    for line in env.read_text().splitlines():
        if "=" in line and not line.strip().startswith("#"):
            k, v = line.split("=", 1)
            os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))

url = (os.environ.get("VITE_SUPABASE_URL") or os.environ.get("SUPABASE_URL") or "").rstrip("/")
key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY") or os.environ.get("SUPABASE_ANON_KEY") or ""
hdr = {"apikey": key, "Authorization": f"Bearer {key}"}

rinks = json.loads(urllib.request.urlopen(urllib.request.Request(f"{url}/rest/v1/rinks?state=eq.NJ&select=id,name,website&order=name.asc&limit=2000", headers=hdr), timeout=20).read().decode())
sess = json.loads(urllib.request.urlopen(urllib.request.Request(f"{url}/rest/v1/sessions?select=rink_id&limit=5000", headers=hdr), timeout=20).read().decode())
active = {str(s["rink_id"]) for s in sess}
zero = [r for r in rinks if str(r["id"]) not in active and r.get("website")]

asset_re = re.compile(r"\.(?:css|js|mjs|png|jpg|jpeg|gif|webp|svg|ico|woff2?|ttf|eot|map)(?:\?|$)", re.I)
kw_re = re.compile(r"(stick|puck|open.?hockey|hockey|schedule|calendar|skate|session|portal|daysmart|bondsports|dash|\.pdf)", re.I)
ua_headers = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
}

hits = 0
for r in zero:
    base = r["website"].strip()
    try:
        html = urllib.request.urlopen(urllib.request.Request(base, headers=ua_headers), timeout=10).read().decode("utf-8", "replace")
    except Exception as exc:
        print(f"{r['id']} | {r['name']} | ERR: {type(exc).__name__}")
        continue
    text = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", html))
    has_kw_text = bool(re.search(r"stick\s*&?\s*puck|open\s+hockey|drop-?in\s+hockey", text, re.I))
    links = []
    for h in re.findall(r'href=["\']([^"\'#]+)', html, re.I):
        full = urljoin(base, h)
        if asset_re.search(full):
            continue
        if (kw_re.search(h) or kw_re.search(full)) and full not in links:
            links.append(full)
    if links or has_kw_text:
        hits += 1
        print(f"{r['id']} | {r['name']} | text_match={has_kw_text} | links={len(links)} -> {links[:3]}")

print("CLEAN_HITS:", hits)
