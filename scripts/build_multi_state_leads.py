import json
import re
from pathlib import Path

keep_re = re.compile(
    r"(stick.?time|stick.?and.?puck|open.?hockey|skate.?shoot|skate.?n.?shoot|drop.?in|schedule|calendar|public.?skate|hockey)",
    re.I,
)
boost_re = re.compile(
    r"(stick.?time|stick.?and.?puck|open.?hockey|skate.?shoot|skate.?n.?shoot|drop.?in|schedule|calendar)",
    re.I,
)
ice_hint_re = re.compile(r"(hockey|rink|skate|ice|puck|shoot)", re.I)

def is_noise_url(url: str) -> bool:
    low = url.lower()
    if any(tok in low for tok in (
        "parastorage.com", "filesusr.com", "sanitation", "refuse", "recycling",
        "transpo", "gang", "leaf-schedule", "snow-emergency", "street-sweeping",
        "fire-hydrant", "tax-calendar", "sporthiatus.com", "2022", "2023",
        "instagram.com", "facebook.com", "linkedin.com", "twitter.com", "login_input",
    )):
        return True
    if "/sports/" in low and not ice_hint_re.search(low.split("/sports/", 1)[1]):
        return True
    return False

combined = []
for state in ("PA", "NY", "CT"):
    src = Path(f"tmp/deep_dive_{state.lower()}.json")
    if not src.exists():
        continue
    for r in json.loads(src.read_text(encoding="utf-8")):
        if r.get("status") != "ok":
            continue
        links = [u for u in (r.get("links") or []) if keep_re.search(u) and not is_noise_url(u)]
        if r.get("text_match") or links:
            boost_hits = sum(1 for u in links if boost_re.search(u))
            score = int(bool(r.get("text_match"))) * 2 + len(links) + boost_hits * 2
            combined.append({
                "state": state,
                "score": score,
                "id": r.get("id"),
                "name": r.get("name"),
                "url": r.get("url"),
                "text_match": bool(r.get("text_match")),
                "candidate_links": links,
            })

combined.sort(key=lambda item: (-item["score"], item["state"], str(item["name"])))
out = Path("tmp/ranked_multi_state_leads.json")
out.write_text(json.dumps(combined, indent=2) + "\n", encoding="utf-8")
print(f"WROTE {out} ({len(combined)} leads)")
for item in combined[:15]:
    print(f"  [{item['state']}] score={item['score']} | {item['name']} | {item['candidate_links'][:3]}")
