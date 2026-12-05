import json
import re
import urllib.request
from pathlib import Path

leads = json.loads(Path("tmp/verified_schedule_leads.json").read_text(encoding="utf-8"))
sched_leads = [r for r in leads if r.get("schedule_url")]

clue_re = re.compile(
    r"(stick|puck|open\s*hockey|shoot|drop[\s-]*in|\b(?:mon|tue|wed|thu|fri|sat|sun)\b|\d{1,2}:\d{2}|\b\d{1,2}\s*(?:am|pm)\b)",
    re.I,
)
hdr = {"User-Agent": "Mozilla/5.0 (compatible; RinkDiscovery/1.0)"}

for item in sched_leads:
    url = item["url"]
    try:
        raw = urllib.request.urlopen(urllib.request.Request(url, headers=hdr), timeout=12).read().decode("utf-8", errors="replace")
        # Strip scripts/styles first so CSS/JS tokens do not look like schedule lines
        cleaned = re.sub(r"<(script|style)[^>]*>.*?</\1>", " ", raw, flags=re.S | re.I)
        lines = [re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", chunk)).strip() for chunk in re.split(r"</(?:p|div|li|tr|h[1-6]|td|th|br)>", cleaned, flags=re.I)]
        matches = [ln for ln in lines if len(ln) > 8 and len(ln) < 220 and clue_re.search(ln)]
        print(f"[{item['state']}] {item['rink']} | {url} | clue_lines={len(matches)}")
        for ln in matches[:5]:
            print(f"    - {ln}")
    except Exception as exc:
        print(f"[{item['state']}] {item['rink']} | {url} | ERR: {str(exc)[:80]}")
