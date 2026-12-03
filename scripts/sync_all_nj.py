import subprocess
import sys

SCRIPTS = [
    "scripts/collect_floydhall.py",
    "scripts/collect_mennen.py",
    "scripts/collect_codey.py",
    "scripts/collect_icehouse.py",
    "scripts/collect_skylands.py",
    "scripts/collect_icevault.py",
    "scripts/collect_bridgewater.py",
    "scripts/collect_proskate.py",
    "scripts/collect_nj_network.py",
]


def main():
    python_exe = sys.executable
    failures = []

    for script in SCRIPTS:
        print(f"\n=== Running {script} ===")
        try:
            res = subprocess.run([python_exe, script], check=False)
            if res.returncode != 0:
                msg = f"{script} exited with code {res.returncode}"
                print(f"[WARN] {msg}; continuing with remaining collectors.")
                failures.append(msg)
        except Exception as exc:
            msg = f"{script} raised {type(exc).__name__}: {exc}"
            print(f"[WARN] {msg}; continuing with remaining collectors.")
            failures.append(msg)

    print(f"\nCompleted {len(SCRIPTS)} New Jersey rink collector steps ({len(failures)} warnings).")
    if failures and len(failures) == len(SCRIPTS):
        raise SystemExit("All New Jersey rink collector steps failed.")


if __name__ == "__main__":
    main()
