import json
import re
import urllib.request
from pathlib import Path

leads = json.loads(Path("tmp/ranked_multi_state_leads.json").read_text(encoding="utf-8"))
target_re = re.compile(
    r"(stick\s*(?:&|and)?\s*(?:puck|time)|open\s*hockey|skate\s*(?:&|and|n)?\s*shoot|drop[\s-]*in\s*hockey)",
    re.I,
)
tag_re = re.compile(r"<[^>]+>")
hdr = {"User-Agent": "Mozilla/5.0 (compatible; RinkDiscovery/1.0)"}

results = []
for lead in leads[:20]:
    for url in (lead.get("candidate_links") or [])[:3]:
        clean_url = url.replace("&amp;", "&")
        try:
            req = urllib.request.Request(clean_url, headers=hdr)
            raw = urllib.request.urlopen(req, timeout=12).read().decode("utf-8", errors="replace")
            text = re.sub(r"\s+", " ", tag_re.sub(" ", raw))
            matched = bool(target_re.search(text))
            results.append({
                "state": lead["state"],
                "rink": lead["name"],
                "url": clean_url,
                "matched": matched,
                "chars": len(text),
            })
            if matched:
                print(f"HIT [{lead['state']}] {lead['name']} -> {clean_url}")
        except Exception as exc:
            results.append({
                "state": lead["state"],
                "rink": lead["name"],
                "url": clean_url,
                "matched": False,
                "error": str(exc)[:80],
            })

out = Path("tmp/probed_multi_state_leads.json")
out.write_text(json.dumps(results, indent=2) + "\n", encoding="utf-8")
hits = [r for r in results if r.get("matched")]
print(f"PROBED {len(results)} URLs -> {len(hits)} DIRECT SESSION HITS -> {out}")
