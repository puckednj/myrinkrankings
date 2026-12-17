# MyRinkRankings — Project Resource & Operating Guide

## 1. Workflow & Collaboration Rules
- **Lead by default:** Take the lead and execute the optimal next step directly; only ask when a true blocker genuinely requires user input.
- **Proactive & non-destructive:** Anticipate edge cases (such as active high-school hockey ice limits now and post-season surges ahead) and never break working features or destructive-overwrite live data.
- **Smart & future-proof:** Favor modular configs, deterministic IDs/fingerprints, caches, and clean guardrails over one-off hacks or guessing loops.
- **Simple file sharing:** Ask to share/upload or inspect relevant files directly (such as `src/App.jsx`) instead of guessing when UI or implementation details are unclear.
- **Maintain this resource doc:** Update this file whenever new rules, workflows, endpoints, keys, or operational gotchas are introduced.

## 2. Stack & Cost Guardrails
- **Core stack:** GitHub, Supabase, Vercel, VS Code, Python, Node.js.
- **Free / near-free discipline:** Avoid paid add-ons unless clearly justified; keep builds fast and lean.
- **Serper credit protection:** Treat Serper credits as scarce currency. Default `SERPER_MAX_CREDITS_PER_RUN` to `0`, check `data/rink_probe_cache.json` and direct endpoints first, skip closed rinks (`closed-rinks.csv`), and cache discovered slugs/domains so credits aren't re-spent on 6-hour scheduled syncs.

## 3. Multi-State Collector & Scheduling
- **GitHub Actions workflow:** `.github/workflows/sync-schedules.yml` runs on a 6-hour cron (`15 */6 * * *`) via `scripts/sync_all_rinks_runner.py` -> `scripts/collect_multi_state.py`.
- **State & province specs:** `scripts/state_adapters.py` defines U.S. states (`NJ`, `NY`, `PA`, `CT`, `MA` enabled by default; expansion specs for `IL`, `MI`, `FL`, `CA`, `CO`, `MN`, `OH`, `NH`, `RI`, `WI`) and Canadian provinces (`ON`, `QC`, `BC`).
- **Probe cache:** `data/rink_probe_cache.json` stores matched rink slugs (`STATE|rink_name`) across runs.
- **Supabase local vs. CI keys:** Local `.env.local` uses read/anon credentials (`VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`), where `sessions` writes can return `HTTP 401` (`42501` RLS) locally and are caught gracefully without halting multi-state checks; CI/write runs use service/secret credentials.
- **Seasonal ice context:** Active high-school hockey season limits open/stick-and-puck ice during peak winter schedules, with higher drop-in session openings expected once high-school seasons wind down into post-season.
## 4. Latest Verified Run Snapshot
- **Commit:** `92f20db` (`src/App.jsx` seasonal Stick & Puck note + `PROJECT_RESOURCES.md`).
- **0-credit collector pass:** `SERPER_MAX_CREDITS_PER_RUN="0"` checked 317 rinks across NJ (48), NY (85), PA (51), CT (46), and MA (87), discovering 4 sessions across 2 rinks and handling local `HTTP 401` (`42501` RLS) skips cleanly.
- **Probe cache snapshot:** `data/rink_probe_cache.json` currently has 14 lines after the latest 0-credit multi-state pass.
