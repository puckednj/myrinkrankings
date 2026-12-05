import argparse
import json
import os
import re
import subprocess
import sys
import urllib.request
from pathlib import Path
import sys
ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))
from scripts.state_adapters import get_state_spec
from scripts.preview_recurring_rules import load_recurring_preview
from urllib.parse import urljoin

ROOT = Path(__file__).resolve().parent.parent

STATE_CONFIG = {
    "NJ": {
        "timezone": "America/New_York",
        "collectors": [
            "scripts/collect_nj_network.py",
            "scripts/collect_bridgewater.py",
            "scripts/collect_codey.py",
            "scripts/collect_floydhall.py",
            "scripts/collect_icevault.py",
            "scripts/collect_mennen.py",
            "scripts/collect_proskate.py",
            "scripts/collect_skylands.py",
        ],
    },
    "PA": {"timezone": "America/New_York", "collectors": []},
    "NY": {"timezone": "America/New_York", "collectors": []},
    "CT": {"timezone": "America/New_York", "collectors": []},
}

ASSET_RE = re.compile(r"(?:siteassets\.parastorage\.com|PortalThemeStyle|CustomFCKWebStyle|localStartDate=|objectId\.|\.(?:css|js|mjs|png|jpg|jpeg|gif|webp|svg|ico|woff2?|ttf|eot|map|ashx))(?:\?|$)", re.I)
KW_RE = re.compile(r"(stick|puck|open.?hockey|hockey|schedule|calendar|skate|session|portal|daysmart|bondsports|dash|\.pdf)", re.I)
SP_RE = re.compile(r"stick\s*&?\s*puck|open\s+hockey|drop-?in\s+hockey", re.I)
UA_HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
}


def load_env_file() -> None:
    env = ROOT / ".env"
    if not env.exists():
        return
    for line in env.read_text(encoding="utf-8", errors="replace").splitlines():
        if "=" in line and not line.strip().startswith("#"):
            k, v = line.split("=", 1)
            os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))


def run_cmd(cmd: list[str], dry_run: bool) -> int:
    print("CMD:", " ".join(cmd))
    if dry_run:
        return 0
    return subprocess.run(cmd, cwd=ROOT).returncode


def deep_dive_state(state: str, dry_run: bool) -> None:
    spec = get_state_spec(state)
    load_env_file()
    url = (os.environ.get("VITE_SUPABASE_URL") or os.environ.get("SUPABASE_URL") or "").rstrip("/")
    key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY") or os.environ.get("SUPABASE_ANON_KEY") or ""
    if not url or not key:
        print("DEEP-DIVE SKIP: missing Supabase URL/key in environment")
        return

    hdr = {"apikey": key, "Authorization": f"Bearer {key}"}
    rinks = json.loads(urllib.request.urlopen(urllib.request.Request(f"{url}/rest/v1/rinks?state=eq.{state}&select=id,name,city,website&order=name.asc&limit=2000", headers=hdr), timeout=20).read().decode())
    sess = json.loads(urllib.request.urlopen(urllib.request.Request(f"{url}/rest/v1/sessions?select=rink_id&limit=5000", headers=hdr), timeout=20).read().decode())
    active = {str(s["rink_id"]) for s in sess}
    targets = [r for r in rinks if str(r["id"]) not in active and r.get("website")]

    findings = []
    for r in targets:
        base = r["website"].strip()
        try:
            html = urllib.request.urlopen(urllib.request.Request(base, headers=UA_HEADERS), timeout=10).read().decode("utf-8", "replace")
        except Exception as exc:
            findings.append({"id": r["id"], "name": r["name"], "status": f"err:{type(exc).__name__}", "links": []})
            continue
        text = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", html))
        links = []
        for h in re.findall(r'href=["\']([^"\'#]+)', html, re.I):
            full = urljoin(base, h)
            if ASSET_RE.search(full):
                continue
            if (KW_RE.search(h) or KW_RE.search(full)) and full not in links:
                links.append(full)
        findings.append({
            "id": r["id"],
            "name": r["name"],
            "status": "ok",
            "text_match": bool(SP_RE.search(text)),
            "links": links[:10],
        })

    for dom in spec.seed_domains:
        findings.append({
            "id": f"seed:{state}:{dom}",
            "name": dom,
            "url": f"https://www.{dom}/" if not dom.startswith("www.") else f"https://{dom}/",
            "status": "seed_target",
            "text_match": False,
            "links": [],
        })

    out_dir = ROOT / "tmp"
    out_dir.mkdir(exist_ok=True)
    out_file = out_dir / f"deep_dive_{state.lower()}.json"
    if not dry_run:
        out_file.write_text(json.dumps(findings, indent=2), encoding="utf-8")

    ok_hits = [f for f in findings if f.get("status") == "ok" and (f.get("text_match") or f.get("links"))]
    print(f"DEEP-DIVE {state}: {len(ok_hits)}/{len(targets)} zero-session rinks returned links/text -> {out_file.name}")


def main() -> int:
    parser = argparse.ArgumentParser(description="Unified Stick & Puck / Open Hockey collector & discovery runner")
    parser.add_argument("--state", default="NJ", help="Target state code (default: NJ)")
    parser.add_argument("--deep-dive", action="store_true", help="Run candidate schedule discovery pass")
    parser.add_argument("--discover-only", action="store_true", help="Run only deep-dive discovery (skip collectors and audit)")
    parser.add_argument("--dry-run", action="store_true", help="Print planned steps without executing them")
    parser.add_argument("--skip-audit", action="store_true", help="Skip post-run audit_sessions.py check")
    args = parser.parse_args()

    state = args.state.strip().upper()
    spec = get_state_spec(state)
    if state not in STATE_CONFIG:
        print(f"No collector bundle wired yet for state={state}. Configure collectors in STATE_CONFIG.")
        return 1

    if args.deep_dive or args.discover_only:
        deep_dive_state(state, args.dry_run)
        if args.discover_only:
            return 0

    if args.dry_run and state == "NJ":
        preview = load_recurring_preview(timezone=spec.timezone)
        dates = [r["session_date"] for r in preview[:5]]
        print(f"DRY-RUN NJ recurring preview: {len(preview)} rows -> {dates}")

    for rel in STATE_CONFIG[state]["collectors"]:
        script_path = ROOT / rel
        if not script_path.exists():
            print(f"SKIP missing: {rel}")
            continue
        rc = run_cmd([sys.executable, str(script_path)], args.dry_run)
        if rc != 0:
            print(f"Collector {rel} exited with code {rc}")
            return rc

    if not args.skip_audit:
        rc = run_cmd([sys.executable, str(ROOT / "scripts/audit_sessions.py")], args.dry_run)
        if rc != 0:
            return rc

    return 0


if __name__ == "__main__":
    sys.exit(main())
