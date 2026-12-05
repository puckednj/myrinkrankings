import json
from pathlib import Path

path = Path("data/recurring_rules_nj.json")
if not path.exists():
    print("MISSING data/recurring_rules_nj.json")
    raise SystemExit(1)

data = json.loads(path.read_text(encoding="utf-8"))
rules = data["rules"] if isinstance(data, dict) and isinstance(data.get("rules"), list) else data
holidays = ["2026-12-25", "2027-01-01"]

updated = 0
for rule in rules:
    if isinstance(rule, dict) and rule.get("session_type") in ("stick_and_puck", "open_hockey", None):
        existing = list(rule.get("blackout_dates") or [])
        for d in holidays:
            if d not in existing:
                existing.append(d)
        existing.sort()
        rule["blackout_dates"] = existing
        updated += 1

path.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
print(f"UPDATED {updated} RULES IN {path} WITH BLACKOUTS: {holidays}")
