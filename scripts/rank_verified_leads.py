import json
import re
from pathlib import Path

rows = json.loads(Path("tmp/probed_multi_state_leads.json").read_text(encoding="utf-8"))
sched_re = re.compile(
    r"(master-schedule|rink-activities|rink-schedule|calendar|open-hockey|stick-time|stick-timepick-up|register\.)",
    re.I,
)

hits = [r for r in rows if r.get("matched")]
for h in hits:
    url = h.get("url", "")
    h["schedule_url"] = bool(sched_re.search(url))

hits.sort(key=lambda r: (int(r["schedule_url"]), r["state"], r["rink"]))
out = Path("tmp/verified_schedule_leads.json")
out.write_text(json.dumps(hits, indent=2) + "\n", encoding="utf-8")

sched_hits = [h for h in hits if h["schedule_url"]]
print(f"TOTAL HITS: {len(hits)} | SCHEDULE/REG URLS: {len(sched_hits)} -> {out}")
for h in sched_hits:
    print(f"  [{h['state']}] {h['rink']} -> {h['url']}")
