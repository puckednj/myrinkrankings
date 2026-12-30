import subprocess
import sys
import time

# Add additional states or Canadian provinces here as collectors are enabled
REGIONS_AND_COLLECTORS = {
    "NJ": [
        "scripts/collect_mennen.py",
        "scripts/collect_codey.py",
        "scripts/collect_bridgewater.py",
        "scripts/collect_proskate.py",
        "scripts/collect_nj_network.py",
        "scripts/collect_multi_state.py",
        "scripts/collect_discovered_network.py",
        "scripts/collect_ezfacility.py",
    "scripts/collect_crossbar.py",
    "scripts/prune_past_sessions.py",
    ],
}

def get_collector_scripts(regions=None):
    selected = regions or list(REGIONS_AND_COLLECTORS.keys())
    scripts = []
    for region in selected:
        for script in REGIONS_AND_COLLECTORS.get(region, []):
            if script not in scripts:
                scripts.append(script)
    return scripts

def main(regions=None):
    scripts = get_collector_scripts(regions)
    python_exe = sys.executable
    failures = []
    for script in scripts:
        print(f"\n=== Running {script} ===")
        t0 = time.monotonic()
        try:
            res = subprocess.run([python_exe, script], check=False, timeout=360)
            print(f"--- {script} finished in {time.monotonic() - t0:.1f}s (exit {res.returncode}) ---")
            if res.returncode != 0:
                msg = f"{script} exited with code {res.returncode}"
                print(f"[WARN] {msg}; continuing with remaining collectors.")
                failures.append(msg)
        except subprocess.TimeoutExpired:
            msg = f"{script} timed out after {time.monotonic() - t0:.0f}s"
            print(f"[WARN] {msg}; continuing with remaining collectors.")
            failures.append(msg)
        except Exception as exc:
            msg = f"{script} raised {type(exc).__name__}: {exc}"
            print(f"[WARN] {msg}; continuing with remaining collectors.")
            failures.append(msg)
    print(f"\nCompleted {len(scripts)} rink collector steps ({len(failures)} failures).")
    if failures:
        raise SystemExit("One or more rink collectors failed: " + "; ".join(failures))

if __name__ == "__main__":
    main()
