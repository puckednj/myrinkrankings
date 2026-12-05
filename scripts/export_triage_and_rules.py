import json
from pathlib import Path
from scripts.schedule_utils import expand_rules

sample_rules_path = Path("data/recurring_rules_nj.json")
if not sample_rules_path.exists():
    sample_rules_path.parent.mkdir(parents=True, exist_ok=True)
    sample_rules_path.write_text(
        json.dumps(
            [
                {
                    "rink_id": 11,
                    "state": "NJ",
                    "weekday": "Sunday",
                    "start_time": "07:30",
                    "end_time": "09:00",
                    "session_type": "stick_and_puck",
                    "title": "Family Stick & Puck",
                    "blackout_dates": [],
                    "source_url": "https://essexcountyparks.org/south-mountain/codey-arena/calendar",
                    "notes": "Verify against active Essex County Codey Arena calendar before live upsert."
                }
            ],
            indent=2,
        )
        + "\n",
        encoding="utf-8",
    )

rules = json.loads(sample_rules_path.read_text(encoding="utf-8"))
print(f"RULES_FILE: {sample_rules_path} | COUNT: {len(rules)}")
