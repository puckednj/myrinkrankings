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

dd_path = Path("tmp/deep_dive_nj.json")
dd_map = {str(r["id"]): r for r in json.loads(dd_path.read_text(encoding="utf-8"))} if dd_path.exists() else {}

no_web = []
err_list = []
hit_list = []
other_ok = []

for r in rinks:
    rid = str(r["id"])
    if rid in active:
        continue
    web = (r.get("website") or "").strip()
    if not web:
        no_web.append(f"{rid} | {r['name']} ({r.get('city') or ''})")
        continue
    dd = dd_map.get(rid)
    if not dd:
        other_ok.append(f"{rid} | {r['name']} | no_dd_entry | {web}")
    elif str(dd.get("status", "")).startswith("err:"):
        err_list.append(f"{rid} | {r['name']} | {dd['status']} | {web}")
    elif dd.get("text_match") or dd.get("links"):
        hit_list.append(f"{rid} | {r['name']} | text={dd.get('text_match')} | links={len(dd.get('links') or [])} | {web}")
    else:
        other_ok.append(f"{rid} | {r['name']} | ok_no_match | {web}")

print(f"NO_WEBSITE ({len(no_web)}):")
for x in no_web[:10]:
    print(" ", x)
print(f"PROBE_ERRORS ({len(err_list)}):")
for x in err_list[:15]:
    print(" ", x)
print(f"DEEP_DIVE_HITS ({len(hit_list)}):")
for x in hit_list:
    print(" ", x)
print(f"OK_NO_MATCH ({len(other_ok)}):")
for x in other_ok[:10]:
    print(" ", x)
