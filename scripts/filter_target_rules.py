from pathlib import Path

p = Path("scripts/preview_recurring_rules.py")
txt = p.read_text(encoding="utf-8")

guard = (
    '    allowed = {"stick_and_puck", "open_hockey"}\n'
    '    rules = [r for r in rules if r.get("session_type", "stick_and_puck") in allowed]\n'
)
target = "    start_d = date.today()"
if "allowed = {\"stick_and_puck\", \"open_hockey\"}" not in txt:
    assert target in txt
    txt = txt.replace(target, guard + target, 1)
    p.write_text(txt, encoding="utf-8")
    print("ADDED_TARGET_SESSION_TYPE_GUARD")
else:
    print("GUARD_ALREADY_PRESENT")
