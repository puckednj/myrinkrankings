from pathlib import Path

p = Path("scripts/collect_sessions.py")
txt = p.read_text(encoding="utf-8")

target = "    out_dir = ROOT / \"tmp\""
insert = (
    "    for dom in spec.seed_domains:\n"
    "        findings.append({\n"
    "            \"id\": f\"seed:{state}:{dom}\",\n"
    "            \"name\": dom,\n"
    "            \"url\": f\"https://www.{dom}/\" if not dom.startswith(\"www.\") else f\"https://{dom}/\",\n"
    "            \"status\": \"seed_target\",\n"
    "            \"text_match\": False,\n"
    "            \"links\": [],\n"
    "        })\n\n"
    "    out_dir = ROOT / \"tmp\""
)

if "seed_target" not in txt:
    assert target in txt
    txt = txt.replace(target, insert, 1)
    p.write_text(txt, encoding="utf-8")
    print("WIRED_SEED_DOMAINS")
else:
    print("SEED_DOMAINS_ALREADY_WIRED")
