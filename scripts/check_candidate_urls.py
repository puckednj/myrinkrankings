import json
import re
import urllib.request
from pathlib import Path

rows = json.loads(Path("tmp/deep_dive_nj.json").read_text(encoding="utf-8"))
hdr = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
}
pat = re.compile(r"(stick\s*&?\s*puck|open\s+hockey|drop-?in|rat\s+hockey|shinny|puck\s+shoot)", re.I)

checked = 0
matched = 0
for r in rows:
    for u in r.get("links", [])[:5]:
        if re.search(r"(parastorage|PortalThemeStyle|CustomFCKWebStyle)", u, re.I):
            continue
        checked += 1
        try:
            html = urllib.request.urlopen(urllib.request.Request(u, headers=hdr), timeout=8).read().decode("utf-8", "replace")
        except Exception as exc:
            print(f"{r['id']} | {u} -> ERR:{type(exc).__name__}")
            continue
        txt = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", html))
        hits = pat.findall(txt)
        if hits:
            matched += 1
            print(f"{r['id']} | {u} -> {len(hits)} hits ({hits[:2]})")

print(f"CHECKED: {checked} | MATCHED: {matched}")
