import json
import os
import urllib.request
from pathlib import Path

env = Path(".env")
if env.exists():
    for line in env.read_text(encoding="utf-8", errors="replace").splitlines():
        if "=" in line and not line.strip().startswith("#"):
            k, v = line.split("=", 1)
            os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))

url = (os.environ.get("VITE_SUPABASE_URL") or os.environ.get("SUPABASE_URL") or "").rstrip("/")
key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY") or os.environ.get("SUPABASE_ANON_KEY") or ""
hdr = {"apikey": key, "Authorization": f"Bearer {key}"}

rinks = json.loads(urllib.request.urlopen(urllib.request.Request(f"{url}/rest/v1/rinks?state=eq.NJ&select=id,name,city,website&order=name.asc&limit=2000", headers=hdr), timeout=20).read().decode())
sess = json.loads(urllib.request.urlopen(urllib.request.Request(f"{url}/rest/v1/sessions?select=rink_id&limit=5000", headers=hdr), timeout=20).read().decode())
active = {str(s["rink_id"]) for s in sess}

private_kw = ("club", "hunt", "mcgraw", "tsai", "simon", "baker")
buckets = {"private_or_campus": [], "stale_or_missing_url": [], "blocked_or_err": [], "public_or_other": []}

for r in rinks:
    rid = str(r["id"])
    if rid in active:
        continue
    name_l = (r.get("name") or "").lower()
    web = (r.get("website") or "").strip()
    entry = {"id": r["id"], "name": r["name"], "city": r.get("city") or "", "website": web}
    if any(k in name_l for k in private_kw):
        buckets["private_or_campus"].append(entry)
    elif not web or "middletowniceworld" in web or "princetonday.org" in web:
        buckets["stale_or_missing_url"].append(entry)
    elif any(h in web for h in ("njwcc.com", "montclairnjusa", "mercercounty.org", "oceanicepalace", "rockice.com", "prucenter.com", "secaucusnj.gov", "newarknj.gov", "cityofenglewood.org")):
        buckets["blocked_or_err"].append(entry)
    else:
        buckets["public_or_other"].append(entry)

out = Path("tmp/zero_nj_triage.json")
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text(json.dumps(buckets, indent=2) + "\n", encoding="utf-8")
print("WROTE:", out, {k: len(v) for k, v in buckets.items()})
