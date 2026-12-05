import json
import os
import urllib.request
from pathlib import Path


def load_env_file(path: str = ".env") -> None:
    env_path = Path(path)
    if not env_path.exists():
        return
    for line in env_path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))


def main() -> None:
    load_env_file()
    url = os.environ.get("SUPABASE_URL", "").rstrip("/")
    key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY") or os.environ.get("SUPABASE_ANON_KEY") or ""
    if not url or not key:
        print("MISSING_ENV: SUPABASE_URL or key not set.")
        return

    endpoint = f"{url}/rest/v1/sessions?select=*&limit=1"
    headers = {"apikey": key, "Authorization": f"Bearer {key}"}
    try:
        with urllib.request.urlopen(urllib.request.Request(endpoint, headers=headers), timeout=15) as resp:
            rows = json.loads(resp.read().decode("utf-8"))
        if rows:
            print("SESSION_COLUMNS:", sorted(rows[0].keys()))
            print("SAMPLE_ROW:", json.dumps(rows[0], default=str)[:400])
        else:
            print("SESSION_COLUMNS: table returned 0 rows")
    except Exception as exc:
        body = ""
        if hasattr(exc, "read"):
            body = exc.read().decode("utf-8", errors="replace")[:300]
        print("REQUEST_FAILED:", exc, body)


if __name__ == "__main__":
    main()
