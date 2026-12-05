from pathlib import Path

p = Path("scripts/collect_sessions.py")
lines = p.read_text(encoding="utf-8").splitlines()
fixed = []
for line in lines:
    if "No collector bundle wired yet for state=" in line:
        fixed.append('        print(f"No collector bundle wired yet for state={state}. Configure collectors in STATE_CONFIG.")')
    else:
        fixed.append(line)
p.write_text("\n".join(fixed) + "\n", encoding="utf-8")
print("FIXED_LINE_117")
