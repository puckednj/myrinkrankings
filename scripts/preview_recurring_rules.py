from datetime import date, timedelta
import json
from pathlib import Path
from scripts.schedule_utils import expand_rules


def load_recurring_preview(
    rules_path: str = "data/recurring_rules_nj.json",
    horizon_days: int = 14,
    timezone: str = "America/New_York",
) -> list[dict]:
    path = Path(rules_path)
    if not path.exists():
        return []
    rules = json.loads(path.read_text(encoding="utf-8"))
    allowed = {"stick_and_puck", "open_hockey"}
    rules = [r for r in rules if r.get("session_type", "stick_and_puck") in allowed]
    start_d = date.today()
    end_d = start_d + timedelta(days=horizon_days)
    return expand_rules(rules, start_date=start_d, end_date=end_d, timezone=timezone)


if __name__ == "__main__":
    rows = load_recurring_preview()
    print(f"PREVIEW_ROWS: {len(rows)} | DATES: {[r['session_date'] for r in rows]}")
