# Drop-In Ice Master Reference (Repo Handoff)

## Historical Baseline & FinnlyConnect SSR Notes (Preserved)
- **Baseline:** 343 rinks in Supabase (27 with 694 sessions, 316 with 0 sessions). Discovery budget: `SERPER_MAX_CREDITS_PER_RUN = 0`.
- **Git baseline:** `origin/main` around `f124228`.
- **FinnlyConnect discovery:** Wildcard `*.finnlyconnect.com` misses redirect to `finnlysport.com`. 12 real hosts verified across the 316 zero-session rinks.
- **Endpoint trap:** `/api/v1/events` returns 404. `activityitemv2` (e.g. Clary Anderson `50373`) is registration/waitlist UI, not a session feed.
- **Working feed:** Server-rendered `/schedule/<id>` pages expose `_onlineScheduleList` and `_eventTypeResourceList`.
- **Confirmed SSR hosts (6):**
  - `52` Clary Anderson Arena (`/1059`, `/1089` overlap -> deduplicate across boards)
  - `108` Flo Fabrizio Ice Center (`/1077`)
  - `141` Watertown Municipal Arena (`/59`)
  - `175` Terry Conners Ice Rink (`/1010`)
  - `176` Wings Arena (`/208`)
  - `260` Rockland Ice Rink (`/671`)
- **Remaining scanned hosts (6, re-check for unlinked boards):** `88` Pegula, `308` Clinton, `250` Boch, `239` Warrior, `338` Centene, `334` Henderson.
- **Classification tiers:**
  - Tier 1 (drop-in): `Drop-In Hockey`, `OPEN HOCKEY`, `Open Hockey`, `Over 40 Drop-In`.
  - Tier 2 (audit/review bucket): `Adult Hockey`, `Erie Adult Hockey`, `Moms Who Puck`.
- **Write guards:** Composite dedup `(rink_id, FacilityId, EventTypeId, EventStartTime, EventEndTime)`; local-timezone start-time filter; dry-run before Supabase upsert.
- **Drive sync:** Mirror this file into Google Drive V240 after DB write verification.
- **Dry-run verified (2026-12-18T22:49:09Z):** Tier 1 = 143 sessions across 6 rinks (52:10, 108:18, 141:0, 175:10, 176:105, 260:0); Tier 2 audit = 203 sessions (108:24, 141:25, 175:6, 260:148). Artifact: `data/finnly_ssr_dry_run.json` (gitignored).
- **Tier 1 upserted & verified:** 142 DB rows across 4 active boards (52:10, 108:18, 175:10, 176:104/105 sent; 141:0, 260:0 Tier 1). Tier 2 (203 rows) remains in `data/finnly_ssr_dry_run.json` pending audit.
- **Tier 2 audit decision:** Held all 203 rows (0 with ScheduleNotes) out of live `sessions`; awaiting schedule/cadence verification before any promotion.

---

## 2026-12-29 Production State & Handoff
- **Live DB scoreboard:** **2,376 upcoming sessions (pre-Galactic Ice fix)** across **66 / 341 active rinks** in **10 active states**.
- **By state:** `NJ: 22/47`, `PA: 18/51`, `CT: 9/46`, `NY: 6/84`, `MA: 5/87`, `IL: 2/5`, `CA: 1/2`, `CO: 1/2`, `NH: 1/1`, `TN: 1/1`.
- **Latest pushed commit before this doc update:** `868e897` (prev `ec5e007`) (prev `d645126`) (`origin/main`).
- **Locked Drop-In Ice UI/UX Rules:**
  - 90-day backend horizon & `Pick date` range; 30-day rolling oval strip; `"Confirm 30+ day dates"` hint when >30 days out.
  - Wide 2-line cards (Row 1: Rink name + optional GPS distance + `...` menu; Row 2: exact title + optional age/status + single `Book` or `Schedule` pill; hide pill if URL missing/generic/broken).
  - `...` menu: `Add to calendar` (`.ics`), `Share session`, `Report issue` (logs zero-impact `Operations` alert to `rink_alerts`).
  - `Today` pill on month row beside `< Month Year >`; `Last updated X ago` on its own line; `Near me` / `Nearest` GPS sort pill top-right.
  - 100-pt rubric (`100pt-v2-45-25-30-work`): Facility (45) + Pro Shop & Food (25) + Viewing/Comfort/Work (30).
- **Critical Schema & Collector Gotchas (DO NOT REPEAT):**
  - `public.rinks` has NO `is_outdoor_partial` column.
  - `public.rink_alerts` has NO `ttl_hours` or `confirmations` columns (insert only `rink_id`, `category`, `message`, `score_impact`, `status`).
  - `src/utils/rinkScoring.js` does not return `facility_pts`, `shop_food_pts`, or `viewing_work_pts`.
  - **Ocean Ice Palace (`NJ 293`) is OPEN & ACTIVE** (reopened under new owners as *The Ice Palace*, new URL: `https://www.theicepalace.net/` ? NOT closed; DB website is just stale `oceanicepalace.com`).
  - DaySmart `palmbeach` slug is a field sports complex, NOT Palm Beach Ice Works (`FL 347`).
  - DaySmart `predators` is shared across Antioch (`fac=1`), Bellevue (`fac=2`), Clarksville (`fac=3`), Centennial (`fac=4`) ? ALWAYS use `fetch_daysmart_facility()` for multi-location accounts.
  - `Hollydell North (NJ 356)` shares `hollydell` with Hollydell Ice Arena ? skipped until facility-filtered.
  - `Milford Ice Pavilion (CT 189, fac=341)` returns 69 `Freestyle Drop In` figure-skating items ? properly excluded.
  - `normalize_session_type` in `scripts/schedule_utils.py` uses pure-ASCII regex (Windows clipboard corrupts curly apostrophes inside PowerShell blocks).
  - Never use `[:25]` caps ? all 13 collector caps were raised to `[:250]`.
  - `collect_multi_state.py` uses `ThreadPoolExecutor(max_workers=10)` + 240s soft deadline (~33-44s); `collect_discovered_network.py` uses `max_workers=6`.
  - `scripts/collect_floydhall.py` is NOT yet registered inside `scripts/sync_all_rinks_runner.py`.
  - `upsert_rink_sessions` prints `[SKIP_NO_FP]` even when rows were actually dropped by `allowed_types` filter.

## Prioritized Master Backlog (Check Off as Completed)
- [x] Redesign v2 live (`23b55a1`), 90-day horizon & zero-dead-link pills (`4cecd69`), 2-line cards + GPS `Near me` (`125cd48`).
- [x] Wave 1: 28 discovered rinks + raised 13 collector caps to `[:250]` + fixed `Sticks & Pucks` / `Stick Practice` + parallelized `collect_multi_state.py` (`01d70c1`, `f9e1b98`).
- [x] Wave 2: 15 Bond API rinks (incl. fixed Grundy `322`, Champions CT, Klick Lewis PA, NYC Sky Rink, Exeter NH) + Oaks Center Ice PA + parallelized `collect_discovered_network.py` (`0928fed`).
- [x] Wave 3: `TSPC` CA, `Edge` CO, `Fifth Third` IL, `John A. Ryan` MA, `Ford Ice Bellevue` TN (`2bd4d16`, `e630a89`).
- [x] Nightly dead-link checker (`scripts/check_rink_links.py` + `.github/workflows/check-links.yml`).
- [x] Fixed all 63 dead/stale rink URLs in Supabase (`CHECKED=332 | DEAD=0`, incl. `NJ 293 -> https://www.theicepalace.net/`, `Fifth Third -> blackhawksicecenter.com`, `Cicero -> midstateny.org`, `Galactic Ice PA 89 -> galacticice.finnlyconnect.com`).
- [ ] Wave 4 ? Remaining public NJ rinks: `The Ice Palace (293)`, `Rock Ice Center (14)`, `Middletown Ice World (15)` (Bond Sports), `Warinanco (61)`, `Ice House NJ (4)`, `RWJBarnabas Hockey House (51)`, `Mercer County (63)`, `Mackay (53)`, `Rich Korpi (54)`, `American Dream (55)`, `Cutting Edge (56)`, `John Piccolo (58)`, `Secaucus (62)`, `Ironbound (64)`, `Charlie Heger (71)` (RecDesk), `Woodbridge (10/350)` duplicate check.
- [ ] Skip-confirmed private/school NJ rinks (6): `65 Hobey Baker`, `66 Lisa McGraw`, `67 Tsai Field House`, `68 Beacon Hill`, `69 Englewood Field Club`, `70 Essex Hunt Club`.
- [ ] Wave 4 ? Remaining Bond Sports rinks: `Chelsea Piers CT (24)`, `McCann NY (40)`, `LECOM Harborcenter NY (161)`, `Twin Ponds PA (83)`.
- [ ] Wave 4 ? Reusable `EZFacility` (`/Sessions/FilterResults`) & `Crossbar` adapters: `Danbury CT (182)`, `Brewster NY (27)`, `Classic Rink NY (170)`, `NorthStar MA (213)`, `South Windsor CT (199)`.
- [ ] Wave 4 ? Remaining US states & NHL practice rinks: `AZ 344 Ice Den Scottsdale`, `CA 345 Great Park Ice`, `FL 348/349 IceDen & IcePlex`, `MI 329 USA Hockey Arena`, `OH 337 Ice Haus`, `MO 338 Centene`, `TN` Antioch/Clarksville (`predators` `fac=1/3`), `WI 339 Legacy20`, `TX 341 StarCenter`, `RI`.
- [x] Audited `scripts/collect_floydhall.py` (currently broken: `re.compile` before `import re` + corrupted `\x08` regex) - kept OUT of runner until rewritten/fixed.
- [ ] Audit `data/finnly_ssr_dry_run.json` Tier 2 (203 rows) before any promotion.
- [ ] Schedule Registry in Supabase (`schedule_platform`, `schedule_source_url`, `booking_url_override`, `schedule_health`) so Admin-approved rinks auto-sync with zero code edits.
- [ ] Security hardening: migrate `ADMIN_PIN` from client env (`VITE_ADMIN_PIN`) to Supabase Auth/RLS.
- [ ] Optional polish: fix `upsert_rink_sessions` misleading `[SKIP_NO_FP]` log message when filtered by `allowed_types`.
