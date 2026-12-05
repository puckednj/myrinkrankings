import json
import re
import urllib.request
from pathlib import Path
from urllib.parse import urljoin

rows = json.loads(Path("tmp/deep_dive_nj.json").read_text(encoding="utf-8"))
hdr = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
}

seen = []
for r in rows:
    for u in r.get("links", []):
        if re.search(r"(parastorage|PortalThemeStyle|CustomFCKWebStyle|pageId=18069769|publicmeetingscalendar)", u, re.I):
            continue
        if u not in seen:
            seen.append(u)

for u in seen[:10]:
    try:
        resp = urllib.request.urlopen(urllib.request.Request(u, headers=hdr), timeout=8)
        html = resp.read().decode("utf-8", "replace")
    except Exception as exc:
        print(f"ERR | {u} | {type(exc).__name__}")
        continue
    text = re.sub(r"<(script|style)[^>]*>.*?</\1>", " ", html, flags=re.S | re.I)
    text = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", text)).strip()
    sublinks = []
    for h in re.findall(r'href=["\']([^"\'#]+)', html, re.I):
        full = urljoin(u, h)
        if re.search(r"(stick|puck|hockey|schedule|calendar|skate|session|pdf|daysmart|bondsports|dash)", full, re.I) and full not in sublinks:
            sublinks.append(full)
    print(f"URL: {u}")
    print(f"  TEXT: {text[:140]}")
    print(f"  SUBLINKS ({len(sublinks)}): {sublinks[:3]}")
