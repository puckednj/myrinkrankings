import json
import re
from pathlib import Path

rows = json.loads(Path("tmp/deep_dive_pa.json").read_text(encoding="utf-8"))
keep_re = re.compile(r"(stick.?time|stick.?and.?puck|open.?hockey|drop.?in|schedule|calendar|public.?skate|hockey)", re.I)
boost_re = re.compile(r"(stick.?time|stick.?and.?puck|open.?hockey|drop.?in|schedule|calendar)", re.I)
noise_re = re.compile(
    r"(gang|leaf-schedule|snow-emergency|street-sweeping|2022|2023|instagram\.com|login_input)",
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
        ranked.append((score, r, links))

ranked.sort(key=lambda item: item[0], reverse=True)
print(f"RANKED_PA_LEADS: {len(ranked)}")
for score, r, links in ranked[:15]:
    print(f"  score={score} | id={r.get('id')} | {r.get('name')} | text={r.get('text_match')} | {links[:3]}")
