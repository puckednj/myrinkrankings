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

target = '    for rel in STATE_CONFIG[state]["collectors"]:'
replacement = (
    '    if args.dry_run and state == "NJ":\n'
    '        preview = load_recurring_preview(timezone=spec.timezone)\n'
    '        dates = [r["session_date"] for r in preview[:5]]\n'
    '        print(f"DRY-RUN NJ recurring preview: {len(preview)} rows -> {dates}")\n\n'
    '    for rel in STATE_CONFIG[state]["collectors"]:'
)

if "DRY-RUN NJ recurring preview:" not in txt:
    assert target in txt, "Collector loop target not found"
    txt = txt.replace(target, replacement, 1)

p.write_text(txt, encoding="utf-8")
print("PATCHED_DRY_RUN_PREVIEW")
