# MyRinkRankings - Project Resource & Operating Guide

## 1. Workflow & Collaboration Rules
- **Lead by default:** Take the lead and execute the optimal next step directly; only ask when a true blocker genuinely requires user input.
- **Proactive & non-destructive:** Anticipate edge cases (such as active high-school hockey ice limits now and post-season surges ahead) and never break working features or destructive-overwrite live data.
- **Smart & future-proof:** Favor modular configs, deterministic IDs/fingerprints, caches, and clean guardrails over one-off hacks or guessing loops.
- **Simple file sharing:** Ask to share/upload or inspect relevant files directly (such as `src/App.jsx`) instead of guessing when UI or implementation details are unclear.
- **Maintain this resource doc automatically:** Proactively update this file and `docs/DROP_IN_ICE_MASTER_REFERENCE.md` at every milestone or whenever new rules, workflows, endpoints, keys, or operational gotchas appear - never wait to be asked. Write both docs so any future agent can resume as if present from day one.
- **PowerShell, DB writes & chat hygiene:** User runs Windows PowerShell (`;` not `&&`, UTF-8 without BOM, `@' ... '@ | python -`). Always use pure ASCII inside Python regex/strings pasted through Windows clipboard. Keep requested chat outputs short (~20-30 lines) so pastes do not auto-convert into attachments (which hit upload permission errors). Local `.env`/`.env.local` hold read-only anon keys - use **Supabase SQL Editor** for bulk `public.rinks` updates, and **GitHub Actions** (`SUPABASE_SERVICE_ROLE_KEY`) for session writes. Never stage secrets or scratch files (`data/finnly_ssr_dry_run.json`, `data/platform_discovery.csv`, `data/dead_links_report.csv`, `data/fix_rink_urls.sql` are gitignored).

## 2. Stack & Cost Guardrails
- **Core stack:** GitHub (`puckednj/myrinkrankings`), Supabase, Vercel (`myrinkrankings.vercel.app`), VS Code, Python, Node.js.
- **Free / near-free discipline:** $0/month ongoing automation via GitHub Actions; avoid paid add-ons or AI credits for daily scraping.
- **Serper credit protection:** Default `SERPER_MAX_CREDITS_PER_RUN` to `0`. Check direct APIs (`DaySmart`, `Bond Sports`, `FinnlyConnect`, `EZFacility`, `Google Calendar .ics`) and `data/rink_probe_cache.json` first.

## 3. Automated Collectors & Monitoring
- **6-hour Schedule Sync:** `.github/workflows/sync-schedules.yml` (`cron: '15 */6 * * *'`, `timeout-minutes: 30`) runs `scripts/sync_all_rinks.py` -> `scripts/sync_all_rinks_runner.py` with per-step timers and a 360s safety timeout per script:
  - `scripts/collect_mennen.py`
  - `scripts/collect_codey.py`
  - `scripts/collect_bridgewater.py`
  - `scripts/collect_proskate.py`
  - `scripts/collect_nj_network.py` (`DaySmart`, `Bond API`, `Bond`, `OHC`, `FinnlyConnect`, `FullCalendar`, `Twin Oaks`, `Red Bank`; `_norm_stype` delegates to `schedule_utils.normalize_session_type`)
  - `scripts/collect_multi_state.py` (parallelized 10-worker slug probe + 240s clean deadline; ~33-44s in CI)
  - `scripts/collect_discovered_network.py` (57 verified US targets across 12 states using 6 parallel workers + `fetch_daysmart_facility()` for multi-rink DaySmart accounts)
  - `scripts/collect_ezfacility.py` (reusable EZFacility `/Sessions/FilterResults` adapter: auto-discovers positive `LocationId`, `Resources`, and hockey `ReservationTypes`; currently `CT 182 Danbury`, `NY 27 Brewster`)
  - `scripts/collect_crossbar.py` (reusable Crossbar `/schedule/YYYY-MM-DD` parallel 8-worker 60-day adapter)
  - `scripts/prune_past_sessions.py`
- **Reusable Discovery Tool:** `scripts/discover_all_platforms.py` (local scan saved to gitignored `data/platform_discovery.csv`).
- **Nightly Dead-Link Checker:** `.github/workflows/check-links.yml` (`cron: '30 8 * * *'`, `timeout-minutes: 10`, `CREATE_LINK_ALERTS: '1'`) runs `scripts/check_rink_links.py` (`www.`/apex + `https` retry, treats 403/405 bot blocks as reachable, flags only 404/410/DNS failures, deduplicates into zero-impact `rink_alerts`, writes gitignored `data/dead_links_report.csv`).
- **Disabled / broken script:** `scripts/collect_floydhall.py` (170 lines, currently broken: `re.compile` before `import re` and corrupted `\x08` regex) - intentionally NOT in `sync_all_rinks_runner.py`.
- **Supabase local vs. CI keys:** Local `.env` / `.env.local` use Vite anon credentials (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`) - read-only for protected tables; CI uses `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`.
- **Seasonal ice context:** Active high-school hockey season limits open/stick-and-puck ice during peak winter schedules, with higher drop-in volume expected post-season.

## 4. Latest Verified Run Snapshot (2026-12-30)
- **Live DB totals (Sync #120 on `2b89d25`):** **2,893 upcoming sessions** across **78 / 350 rinks** in **14 active states** (`TX`: 423 sessions across 8 StarCenters).
- **Link health:** **332 / 332 active rink websites live** (`DEAD=0`, `NEW_ALERTS=0` after 63 Supabase URL fixes; nightly alerts enabled).
- **By state:** `NJ: 21`, `PA: 18`, `CT: 10`, `TX: 8`, `NY: 6`, `MA: 5`, `FL: 2`, `IL: 2`, `CA: 1`, `CO: 1`, `MI: 1`, `MO: 1`, `NH: 1`, `TN: 1` (0 yet in `AZ, IN, MN, OH, RI, WI`).
- **Key commits:** `23b55a1` (redesign v2), `4cecd69` (90-day horizon + zero-dead-link pills + `.ics`), `125cd48` (2-line cards + Near me GPS sort), `01d70c1` (raised 13 collector caps to 250), `f9e1b98` (pure-ASCII matcher + parallelized `collect_multi_state.py`), `0928fed` (Wave 2: 15 Bond API rinks), `2bd4d16` (Wave 3), `e630a89` (`Ford Ice Bellevue` TN: 30 sessions), `d645126` (`.gitignore` + `discover_all_platforms.py`), `aa98914` (docs + dead-link checker), `ec5e007` (safer checker), `5e0afc2` (enable nightly link alerts after 332/332 clean), `868e897` (Wave 4A: `PA 89`, `PA 83`, `NY 161`, `CT 24`), `fbc5f39` (`CT 24` tuple + `TN 340` URL + `WI 339`), `50ed51b` (`collect_ezfacility.py` + CI runner), `9b2159c` (`Stick & Shoot` + EZFacility Supabase schema), `687d98f` (`_norm_stype`), `f5bb903` (docs), `230a7c6` (Wave 4D: `FL 347/348/349` + `RI 327`, Florida live!), `5465ce4` (FL docs), `0d2df39` (Wave 4E: `collect_crossbar.py`, `MI 331: 59`, `CT 199: 9`, Michigan live!), `ac02e88` (removed members-only `CT 179`), `c5e45c7` (Wave 4F: `MO 338 Centene` + `TX 341 StarCenter Farmers Branch` + `Adult Drop-In`), `cf1b2e2` (Finnly/FullCalendar `drop-in`/`pick-up`/`rat hockey` filter fix ? **14 states live!**), `fa5124d` (Sync #119 docs), `2b89d25` (Wave 4G: 7 DFW StarCenters `TX 357-363`, +378 live sessions), `8f0874d` (8 UI fixes: footers on all tabs, aliases search, Top 10, Lowest Rated, A-Z & State pills, drop Explore sheet count, remove Flag closed link), Admin photo ?/? indicator, `a3c908b` (native back-gesture History API + `?rink=<id>` deep links), `929f971` (honest `water_bottle_fillers` scoring), restored 7 missing rink-card facility rows + DB cleanup (`bad_stream=0`, `no_gps=0` across 347 active rinks, 3 rebrands + aliases, Woodbridge merged).
- **Home, Explore & Drop-In Pass (2027-01-01):** Open-canvas Welcome Hero (`Enable Auto-Detect` pill shown only while no rink detected); equal-sized dead-center State & Filters pills (`h-9 min-w-[106px]`) below Search; Featured Arenas link renamed `Open ice times` -> `Drop-in ice` with deterministic daily rotation (GPS boost + active drop-in sessions + multi-sheet hubs + state diversity); Home `Explore all` pill omits sheet count; slightly enlarged floating bottom nav across all 5 tabs (`min-h-12`, `w-12`, `22px` icons, `pb-32`); matching `Explore Rinks` header on Explore tab; Drop-In Ice keeps `Near me` beside `Drop-In Ice` with full-width subtitle below and moves centered `All states` pill directly left of `Pick date`.
- **Featured Arenas Growth Plan (backlog):** Once live traffic grows, evolve Featured Arenas to blend in recently parent-verified rinks, trending live-report rinks, and an optional seasonal/featured flag for rink partners.
