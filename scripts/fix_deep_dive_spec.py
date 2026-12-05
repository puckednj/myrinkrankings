from pathlib import Path

p = Path("scripts/collect_sessions.py")
txt = p.read_text(encoding="utf-8")

old_def = "def deep_dive_state(state: str, dry_run: bool) -> None:\n    load_env_file()"
new_def = "def deep_dive_state(state: str, dry_run: bool) -> None:\n    spec = get_state_spec(state)\n    load_env_file()"

if "spec = get_state_spec(state)\n    load_env_file()" not in txt:
    assert old_def in txt
    txt = txt.replace(old_def, new_def, 1)
    p.write_text(txt, encoding="utf-8")
    print("FIXED_DEEP_DIVE_SPEC")
else:
    print("SPEC_ALREADY_DEFINED")
