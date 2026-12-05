import json
import re
import urllib.request
from pathlib import Path

rows = json.loads(Path("tmp/deep_dive_nj.json").read_text(encoding="utf-8"))
hdr = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
}

seen = []
for r in rows:
    for u in r.get("links", []):
        if re.search(r"(parastorage|PortalThemeStyle|CustomFCKWebStyle)", u, re.I):
            continue
        if u not in seen:
            seen.append(u)

for u in seen[:15]:
    try:
        resp = urllib.request.urlopen(urllib.request.Request(u, headers=hdr), timeout=8)
        code = getattr(resp, "status", 200)
        html = resp.read().decode("utf-8", "replace")
        m = re.search(r"<title[^>]*>(.*?)</title>", html, re.S | re.I)
        title = re.sub(r"\s+", " ", m.group(1)).strip()[:60] if m else "NO_TITLE"
        print(f"{code} | {u} | {title}")
    except Exception as exc:
        print(f"ERR | {u} | {type(exc).__name__}")
