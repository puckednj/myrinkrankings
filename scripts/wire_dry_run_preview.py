from pathlib import Path

p = Path("scripts/collect_sessions.py")
txt = p.read_text(encoding="utf-8")

imp = "from scripts.preview_recurring_rules import load_recurring_preview\n"
if imp not in txt:
    txt = txt.replace(
        "from scripts.state_adapters import get_state_spec\n",
        "from scripts.state_adapters import get_state_spec\n" + imp,
        1,
    )

marker = '        print(f"[dry-run] state={state} collectors={collectors}")'
block = (
    '        print(f"[dry-run] state={state} collectors={collectors}")\n'
    '        if state == "NJ":\n'
    '            preview = load_recurring_preview()\n'
    '            print(f"[dry-run] recurring NJ preview rows={len(preview)} dates={[r[\'session_date\'] for r in preview[:5]]}")'
)
if block not in txt:
    assert marker in txt, "Expected dry-run print line not found in scripts/collect_sessions.py"
    txt = txt.replace(marker, block, 1)

p.write_text(txt, encoding="utf-8")
print("WIRED_DRY_RUN_PREVIEW")
