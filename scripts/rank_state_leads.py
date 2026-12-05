import json
import re
import sys
from pathlib import Path

in_path = Path(sys.argv[1] if len(sys.argv) > 1 else "tmp/deep_dive_ny.json")
out_path = Path(sys.argv[2] if len(sys.argv) > 2 else "tmp/ranked_ny_leads.json")

rows = json.loads(in_path.read_text(encoding="utf-8"))
keep_re = re.compile(
    r"(stick.?time|stick.?and.?puck|open.?hockey|skate.?shoot|skate.?n.?shoot|drop.?in|schedule|calendar|public.?skate|hockey)",
    re.I,
)
boost_re = re.compile(
    r"(stick.?time|stick.?and.?puck|open.?hockey|skate.?shoot|skate.?n.?shoot|drop.?in|schedule|calendar)",
    re.I,
)
noise_re = re.compile(
    r"(parastorage\.com|filesusr\.com|sanitation|refuse|recycling|transpo|gang|leaf-schedule|snow-emergency|street-sweeping|fire-hydrant|sporthiatus\.com|2022|2023|instagram\.com|login_input|/sports/(?!.*hockey)(baseball|basketball|cross-country|soccer|softball|lacrosse|field-hockey|volleyball|tennis|golf|track))",
    re.I,
)

ranked = []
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
        ranked.append({
            "score": score,
            "id": r.get("id"),
            "name": r.get("name"),
            "url": r.get("url"),
            "text_match": bool(r.get("text_match")),
            "candidate_links": links,
        })

ranked.sort(key=lambda item: item["score"], reverse=True)
out_path.write_text(json.dumps(ranked, indent=2) + "\n", encoding="utf-8")
print(f"WROTE {out_path} ({len(ranked)} leads)")
for item in ranked[:12]:
    print(f"  score={item['score']} | id={item['id']} | {item['name']} | {item['candidate_links'][:3]}")
