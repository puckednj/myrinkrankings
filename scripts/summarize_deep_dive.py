import json
import sys
from pathlib import Path

path = Path(sys.argv[1] if len(sys.argv) > 1 else "tmp/deep_dive_pa.json")
rows = json.loads(path.read_text(encoding="utf-8"))
hits = [r for r in rows if r.get("status") == "ok" and (r.get("text_match") or r.get("links"))]

print(f"FILE: {path} | TOTAL: {len(rows)} | HITS: {len(hits)}")
for r in hits[:20]:
    links = r.get("links") or []
    sample = ", ".join(links[:3]) if links else "(no links)"
    print(f"  {r.get('id')} | {r.get('name')} | text={r.get('text_match')} | links={len(links)} | {sample}")
