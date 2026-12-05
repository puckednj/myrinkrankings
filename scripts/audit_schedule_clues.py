import json
import re
from pathlib import Path

rows = json.loads(Path("tmp/schedule_page_clues.json").read_text(encoding="utf-8"))
time_or_day_re = re.compile(
    r"(\b(?:mon|tue|wed|thu|fri|sat|sun)\b|\d{1,2}:\d{2}|\b\d{1,2}\s*(?:am|pm)\b|cancel|closed|holiday)",
    re.I,
)

for r in rows:
    clues = r.get("clue_lines") or []
    rich = [c for c in clues if time_or_day_re.search(c)]
    print(f"[{r['state']}] {r['rink']} | clues={len(clues)} | time/day/status_lines={len(rich)}")
    for line in rich[:4]:
        print(f"    * {line}")
