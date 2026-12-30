# MyRinkRankings ? Project Resource & Operating Guide

## 1. Workflow & Collaboration Rules
- **Lead by default:** Take the lead and execute the optimal next step directly; only ask when a true blocker genuinely requires user input.
- **Proactive & non-destructive:** Anticipate edge cases (such as active high-school hockey ice limits now and post-season surges ahead) and never break working features or destructive-overwrite live data.
- **Smart & future-proof:** Favor modular configs, deterministic IDs/fingerprints, caches, and clean guardrails over one-off hacks or guessing loops.
- **Simple file sharing:** Ask to share/upload or inspect relevant files directly (such as `src/App.jsx`) instead of guessing when UI or implementation details are unclear.
- **Maintain this resource doc:** Update this file and `docs/DROP_IN_ICE_MASTER_REFERENCE.md` whenever new rules, workflows, endpoints, keys, or operational gotchas are introduced.
- **PowerShell & git hygiene:** User runs Windows PowerShell (`;` not `&&`, UTF-8 without BOM, `@' ... '@ | python -`). Never stage secrets or scratch files (`data/finnly_ssr_dry_run.json` and `data/platform_discovery.csv` are gitignored).

## 2. Stack & Cost Guardrails
- **Core stack:** GitHub, Supabase, Vercel (`myrinkrankings.vercel.app`), VS Code, Python, Node.js.
- **Free / near-free discipline:** $0/month ongoing automation via GitHub Actions; avoid paid add-ons or AI credits for daily scraping.
- **Serper credit protection:** Default `SERPER_MAX_CREDITS_PER_RUN` to `0`. Check direct APIs (`DaySmart`, `Bond Sports`, `FinnlyConnect`, `Google Calendar .ics`) and `data/rink_probe_cache.json` first.

## 3. Automated Collectors & Monitoring
- **6-hour Schedule Sync:** `.github/workflows/sync-schedules.yml` (`cron: '15 */6 * * *'`, `timeout-minutes: 30`) runs `scripts/sync_all_rinks.py` -> `scripts/sync_all_rinks_runner.py` with per-step timers and a 360s safety timeout per script:
  - `scripts/collect_mennen.py`
  - `scripts/collect_codey.py`
  - `scripts/collect_bridgewater.py`
  - `scripts/collect_proskate.py`
  - `scripts/collect_nj_network.py` (`DaySmart`, `Bond API`, `Bond`, `OHC`, `FinnlyConnect`, `FullCalendar`, `Twin Oaks`, `Red Bank`)
  - `scripts/collect_multi_state.py` (parallelized 10-worker slug probe + 240s clean deadline; ~33-44s in CI)
  - `scripts/collect_discovered_network.py` (48 verified US targets across 10 states using 6 parallel workers + `fetch_daysmart_facility()` for multi-rink DaySmart accounts)
  - `scripts/collect_ezfacility.py` (reusable EZFacility `/Sessions/FilterResults` adapter: `CT 182 Danbury`, `NY 27 Brewster`)
  - `scripts/prune_past_sessions.py`
- **Reusable Discovery Tool:** `scripts/discover_all_platforms.py` (local scan saved to gitignored `data/platform_discovery.csv`).
- **Nightly Dead-Link Checker:** `.github/workflows/check-links.yml` (`cron: '30 8 * * *'`, `timeout-minutes: 10`) runs `scripts/check_rink_links.py` (1 request/rink, flags only 404/410/DNS failures, deduplicates into zero-impact `rink_alerts`).
- **Supabase local vs. CI keys:** Local `.env` / `.env.local` use Vite anon credentials (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`) ? read-only for protected tables; CI uses `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`.
- **Seasonal ice context:** Active high-school hockey season limits open/stick-and-puck ice during peak winter schedules, with higher drop-in volume expected post-season.

## 4. Latest Verified Run Snapshot (2026-12-29)
- **Link health:** **332 / 332 active rink websites live** (`DEAD=0` after 63 Supabase URL fixes; nightly alerts enabled).
- **Live DB totals:** **2,266 upcoming sessions** across **64 / 341 active rinks** in **10 active states** (up from 493 sessions / 30 rinks earlier the same day).
- **By state:** `NJ: 22/47`, `PA: 17/51`, `CT: 8/46`, `NY: 6/84`, `MA: 5/87`, `IL: 2/5`, `CA: 1/2`, `CO: 1/2`, `NH: 1/1`, `TN: 1/1` (0 yet in `AZ, FL, IN, MI, MN, MO, OH, RI, TX, WI`).
- **Key commits:** `23b55a1` (redesign v2), `4cecd69` (90-day horizon + zero-dead-link pills + `.ics`), `125cd48` (2-line cards + Near me GPS sort), `01d70c1` (raised 13 collector caps from 20-50 to 250), `f9e1b98` (pure-ASCII `Sticks & Pucks` / `Stick Practice` matcher + parallelized `collect_multi_state.py`), `0928fed` (Wave 2: 15 Bond API rinks + parallel fetches), `2bd4d16` (Wave 3: `TSPC` CA, `Edge` CO, `Fifth Third` IL, `John A. Ryan` MA), `e630a89` (`fetch_daysmart_facility` + `Ford Ice Bellevue` TN: 30 sessions), `d645126` (`.gitignore` + `discover_all_platforms.py`).
