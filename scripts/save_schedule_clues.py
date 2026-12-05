import json
import re
import urllib.request
from pathlib import Path

leads = json.loads(Path("tmp/verified_schedule_leads.json").read_text(encoding="utf-8"))
sched_leads = [r for r in leads if r.get("schedule_url")]

clue_re = re.compile(
    r"(stick|puck|open\s*hockey|shoot|drop[\s-]*in|cancel|holiday|closed|\b(?:mon|tue|wed|thu|fri|sat|sun)\b|\d{1,2}:\d{2}|\b\d{1,2}\s*(?:am|pm)\b)",
    re.I,
)
hdr = {"User-Agent": "Mozilla/5.0 (compatible; RinkDiscovery/1.0)"}

out_rows = []
for item in sched_leads:
    url = item["url"]
    entry = {
        "state": item["state"],
        "rink": item["rink"],
        "url": url,
        "clue_lines": [],
    }
    try:
        raw = urllib.request.urlopen(urllib.request.Request(url, headers=hdr), timeout=12).read().decode("utf-8", errors="replace")
        cleaned = re.sub(r"<(script|style)[^>]*>.*?</\1>", " ", raw, flags=re.S | re.I)
        lines = [
            re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", chunk)).strip()
            for chunk in re.split(r"</(?:p|div|li|tr|h[1-6]|td|th|br)>", cleaned, flags=re.I)
        ]
        seen = []
        for ln in lines:
            if 8 < len(ln) < 220 and clue_re.search(ln) and ln not in seen:
                seen.append(ln)
        entry["clue_lines"] = seen[:25]
    except Exception as exc:
        entry["error"] = str(exc)[:120]
    out_rows.append(entry)

out_path = Path("tmp/schedule_page_clues.json")
out_path.write_text(json.dumps(out_rows, indent=2) + "\n", encoding="utf-8")
print(f"WROTE {out_path} ({len(out_rows)} pages)")
