import json
import re
from pathlib import Path

rows = json.loads(Path("tmp/deep_dive_pa.json").read_text(encoding="utf-8"))
keep_re = re.compile(r"(stick.?time|stick.?and.?puck|open.?hockey|drop.?in|schedule|calendar|public.?skate|hockey)", re.I)
boost_re = re.compile(r"(stick.?time|stick.?and.?puck|open.?hockey|drop.?in|schedule|calendar)", re.I)
noise_re = re.compile(
    r"(gang|leaf-schedule|snow-emergency|street-sweeping|fire-hydrant|2022|2023|instagram\.com|login_input)",
    re.I,
)

out_rows = []
for r in rows:
    if r.get("status") != "ok":
        continue
    links = [
        u for u in (r.get("links") or [])
        if keep_re.search(u) and not noise_re.search(u)
    ]
    if r.get("text_match") or links:
        boost_hits = sum(1 for u in links if boost_re.search(u))
        score = int(bool(r.get("text_match"))) * 2 + len(links) + boost_hits * 2
        out_rows.append({
            "score": score,
            "id": r.get("id"),
            "name": r.get("name"),
            "url": r.get("url"),
            "text_match": bool(r.get("text_match")),
            "candidate_links": links,
        })

out_rows.sort(key=lambda item: item["score"], reverse=True)
out_path = Path("tmp/ranked_pa_leads.json")
out_path.write_text(json.dumps(out_rows, indent=2) + "\n", encoding="utf-8")
print(f"WROTE {out_path} ({len(out_rows)} leads)")
