# Drop-In Ice Master Reference (Repo Handoff)

## Historical Baseline & FinnlyConnect SSR Notes (Preserved)
- **Baseline:** 343 rinks in Supabase (27 with 694 sessions, 316 with 0 sessions). Discovery budget: `SERPER_MAX_CREDITS_PER_RUN = 0`.
- **Git baseline:** `origin/main` around `f124228`.
- **FinnlyConnect discovery:** Wildcard `*.finnlyconnect.com` misses redirect to `finnlysport.com`. 12 real hosts verified across the 316 zero-session rinks.
- **Endpoint trap:** `/api/v1/events` returns 404. `activityitemv2` (e.g. Clary Anderson `50373`) is registration/waitlist UI, not a session feed.
- **Working feed:** Server-rendered `/schedule/<id>` pages expose `_onlineScheduleList` and `_eventTypeResourceList`.
- **Confirmed SSR hosts (8 active/tracked):**
  - `52` Clary Anderson Arena (`/1059`, `/1089` overlap -> deduplicate across boards)
  - `108` Flo Fabrizio Ice Center (`/1077`)
  - `141` Watertown Municipal Arena (`/59`)
  - `175` Terry Conners Ice Rink (`/1010`)
  - `176` Wings Arena (`/208`)
  - `260` Rockland Ice Rink (`/671`)
  - `89` Galactic Ice PA (`galacticice.finnlyconnect.com/schedule/913` -> **25 live Stick & Puck sessions**)
  - `339` Bob Suter's LEGACY20 / Mullett Ice Center WI (`mulletticecenter.finnlyconnect.com/schedule/699` -> 548 HS/youth events; 0 drop-in posted yet, auto-catches post-season)
- **Remaining scanned hosts (6, re-check for unlinked boards):** `88` Pegula, `308` Clinton, `250` Boch, `239` Warrior, `338` Centene, `334` Henderson.
- **Classification tiers:**
  - Tier 1 (drop-in): `Drop-In Hockey`, `OPEN HOCKEY`, `Open Hockey`, `Over 40 Drop-In`.
  - Tier 2 (audit/review bucket): `Adult Hockey`, `Erie Adult Hockey`, `Moms Who Puck`.
- **Write guards:** Composite dedup `(rink_id, FacilityId, EventTypeId, EventStartTime, EventEndTime)`; local-timezone start-time filter; dry-run before Supabase upsert.
- **Tier 1 upserted & verified:** 142 DB rows across 4 active boards (52:10, 108:18, 175:10, 176:104/105 sent; 141:0, 260:0 Tier 1). Tier 2 (203 rows) remains in `data/finnly_ssr_dry_run.json` pending audit.

---

## 2026-12-29 Production State & Handoff
- **Live DB scoreboard (Sync #120 on `2b89d25`):** **2,893 upcoming sessions** across **78 / 350 rinks** in **14 active states** (`TX`: 423 sessions across 8 StarCenters).
- **By state:** `NJ: 21`, `PA: 18`, `CT: 10`, `TX: 8`, `NY: 6`, `MA: 5`, `FL: 2`, `IL: 2`, `CA: 1`, `CO: 1`, `MI: 1`, `MO: 1`, `NH: 1`, `TN: 1` (0 yet in `AZ, IN, MN, OH, RI, WI`).
- **Latest pushed commit before this doc update:** `0d2df39` (`origin/main`, Sync #116 succeeded).
- **Link health:** `CHECKED=332 | DEAD=0 | NEW_ALERTS=0` (63 Supabase URL fixes applied; nightly alerts live at `08:30 UTC`).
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
  - `upsert_rink_sessions()` expects exact schema: `unique_fingerprint`, `session_type` (must be `"Stick & Puck"` or `"Open Hockey"`), `title`, `session_date` (`YYYY-MM-DD`), `start_time` (`HH:MM:SS`), `end_time` (`HH:MM:SS`), `cost`, `cost_notes`, `registration_required`, `availability_status`, `booking_url`, `source_url`, `is_verified`, `last_verified_at`.
  - `EZFacility /Sessions/FilterResults` returns `LocationError` unless ALL form fields are posted (`LocationId` > 0, `Resources[i].Id/.Selected`, `ReservationTypes[i].Id/.Selected`, `Monday..Sunday`, `StartTime="12:00 AM"`, `EndTime="11:59 PM"`, `StartDate`/`EndDate`, `__RequestVerificationToken`, session cookie `EZSSID`, `X-Requested-With: XMLHttpRequest`).
  - `DAYSMART_FACILITY_TARGETS` in `collect_discovered_network.py` expects a **7-tuple**: `(id, state, name, company, facility_id_str, calendar_url, website_url)`.
  - `normalize_session_type` in `scripts/schedule_utils.py` is pure-ASCII and matches `Stick & Shoot` / `Skate & Shoot`. `_norm_stype()` in `scripts/collect_nj_network.py` delegates to it (`687d98f`).
  - **Ocean Ice Palace (`NJ 293`) is OPEN & ACTIVE** (reopened as *The Ice Palace*; DB website fixed to `https://www.theicepalace.net/`).
  - **Fifth Third Arena (`IL 335`) rebranded to Blackhawks Ice Center** (DB website fixed to `https://www.blackhawksicecenter.com/`).
  - **Cicero Twin Rinks (`NY 145`) operates as The MACC** (DB website fixed to `https://www.midstateny.org/`).
  - DaySmart `predators` is shared across Antioch (`fac=1`), Bellevue (`fac=2`), Clarksville (`fac=3`), Centennial (`fac=4`) - ALWAYS use `fetch_daysmart_facility()`. All 4 returned 50/50 sample events; only Bellevue (`340`) is currently in DB.
  - DaySmart `chelsea` is shared across `Sky Rink - Chelsea` (`fac=2`, DB `25 NY`, already active on Bond API: 76 sessions) and `CPM Events/CPCT Schedule` (`fac=4`, DB `24 CT`).
  - DaySmart `palmbeach` slug is a field sports complex, NOT Palm Beach Ice Works (`FL 347`). Real PBIW is FinnlyConnect `palmbeach.finnlyconnect.com/schedule/388` (10 live sessions). DaySmart `panthers` covers `IceDen` (`fac=1`, `FL 348`, 4 live), `Performance Center` (`fac=2`), and `Baptist Health IcePlex` (`fac=3`, `FL 349`, travel-team practices only).
  - `Hollydell North (NJ 356)` shares `hollydell` with Hollydell Ice Arena - skipped until facility-filtered.
  - `Milford Ice Pavilion (CT 189, fac=341)` returns 69 `Freestyle Drop In` figure-skating items - properly excluded.
  - `scripts/collect_floydhall.py` is currently broken (`re.compile` before `import re` + corrupted `\x08` regex) - kept OUT of `sync_all_rinks_runner.py`.
  - `upsert_rink_sessions` log message updated from `[SKIP_NO_FP]` to `[SKIP_FILTERED]`.
  - Chat constraint: keep PowerShell outputs pasted to AI Studio short (~20-30 lines) to avoid attachment-upload permission errors.

## Prioritized Master Backlog (Check Off as Completed)
- [x] Redesign v2 live (`23b55a1`), 90-day horizon & zero-dead-link pills (`4cecd69`), 2-line cards + GPS `Near me` (`125cd48`).
- [x] Wave 1: 28 discovered rinks + raised 13 collector caps to `[:250]` + fixed `Sticks & Pucks` / `Stick Practice` + parallelized `collect_multi_state.py` (`01d70c1`, `f9e1b98`).
- [x] Wave 2: 15 Bond API rinks (incl. fixed Grundy `322`, Champions CT, Klick Lewis PA, NYC Sky Rink, Exeter NH) + Oaks Center Ice PA + parallelized `collect_discovered_network.py` (`0928fed`).
- [x] Wave 3: `TSPC` CA, `Edge` CO, `Fifth Third` IL, `John A. Ryan` MA, `Ford Ice Bellevue` TN (`2bd4d16`, `e630a89`).
- [x] Nightly dead-link checker live (`aa98914` -> `ec5e007` -> `5e0afc2`) + fixed all 63 dead/stale rink URLs (`CHECKED=332 | DEAD=0`).
- [x] Wave 4A + 4C live: `PA 83 Twin Ponds (73)`, `PA 89 Galactic Ice (25)`, `CT 182 Danbury (6)`, reusable `scripts/collect_ezfacility.py` wired into CI, `Stick & Shoot` / `_norm_stype` fix (`868e897`..`687d98f`).
- [x] Audited `scripts/collect_floydhall.py` (broken syntax/regex, excluded from CI until rewritten).
- [x] Wave 4D (Florida + RI wired, `230a7c6`): `FL 347 Palm Beach Ice Works (10)`, `FL 348 Panthers IceDen (4)`, `FL 349 IcePlex` (travel-only), `RI 327 Adelard Arena` (Bond `org=429`).
- [x] Wave 4E (`0d2df39`): Reusable `Crossbar` collector live (`MI 331 Patterson: 59`, `CT 199 South Windsor: 9` - State #12 Michigan!).
- [ ] Wave 4F - Remaining public NJ rinks & remaining 0-session US states (`OH 337`, `TX 341`, `AZ 344`, `MI 329/330/332`). + Predators `fac=1/3` (Antioch, Clarksville) if desired in DB.
- [ ] Wave 4E - Remaining public NJ rinks: `The Ice Palace (293)`, `Rock Ice Center (14)`, `Middletown Ice World (15)` (Bond Sports), `Warinanco (61)`, `Ice House NJ (4)`, `RWJBarnabas Hockey House (51)`, `Mercer County (63)`, `Mackay (53)`, `Rich Korpi (54)`, `American Dream (55)`, `Cutting Edge (56)`, `John Piccolo (58)`, `Secaucus (62)`, `Ironbound (64)`, `Charlie Heger (71)` (RecDesk), `Woodbridge (10/350)` duplicate check.
- [ ] Skip-confirmed private/school NJ rinks (6): `65 Hobey Baker`, `66 Lisa McGraw`, `67 Tsai Field House`, `68 Beacon Hill`, `69 Englewood Field Club`, `70 Essex Hunt Club`; CT: `179 Greenwich Skating Club` (members-only private club).
- [ ] Reusable `Crossbar` adapter (`CT 199 South Windsor`) + additional EZFacility rinks (`NY 170 Classic`, `MA 213 NorthStar`).
- [ ] Audit `data/finnly_ssr_dry_run.json` Tier 2 (203 rows) before any promotion.
- [ ] Schedule Registry in Supabase (`schedule_platform`, `schedule_source_url`, `booking_url_override`, `schedule_health`) so Admin-approved rinks auto-sync with zero code edits.
- [ ] Security hardening: migrate `ADMIN_PIN` from client env (`VITE_ADMIN_PIN`) to Supabase Auth/RLS.

## 2026-12-30 Wave 4F Milestone (Sync #119)
- **Wave 4F (`c5e45c7`, `cf1b2e2`):** **State #13 Missouri (`MO 338 Centene: 22`)** + **State #14 Texas (`TX 341 StarCenter Farmers Branch: 44`)** + nationwide FinnlyConnect/FullCalendar `drop-in`/`pick-up`/`rat hockey` filter fix.
- **Texas StarCenter bonus:** `starcenter.finnlyconnect.com` also hosts 7 other DFW boards (`868` Euless, `962` Frisco, `963` Mansfield, `964` McKinney, `965` Northlake, `966` Plano, `967` Richardson) ready for future expansion.
- **OH 337 Ice Haus:** `POST https://www.thechiller.com/schedule_json.cfm?LocationID=7` returns daily DataTables JSON (`aaData`).
- **NJ leads:** `NJ 71 Charlie Heger` uses RecDesk (HTML JS challenge); `NJ 10` & `NJ 350` (Woodbridge) share 404 URL `https://www.njwcc.com/ice-rink/` (duplicate pair).

## 2026-12-30 Wave 4G Milestone (Sync #120)
- **DFW StarCenters onboarded (`TX 357-363`, `2b89d25`):** All 8 public Dallas Stars StarCenters are now live via `starcenter.finnlyconnect.com` (`423` live TX sessions: `341: 44`, `357: 54`, `358: 13`, `359: 53`, `360: 28`, `361: 105`, `362: 51`, `363: 75`).
- **Verified DB note:** `FC /965` is **Northlake** (`13850 Chadwick Parkway, Northlake, TX 76262`), NOT Valley Ranch. All 7 new rows use neutral scores (`50/50`, `Pending Verification`, no invented coords/ratings) and `public.rinks` sequence synced to `363`.
- **Next high-leverage check:** `TN` Nashville Predators (`predators` DaySmart `fac=1` Antioch, `fac=3` Clarksville, `fac=4` Centennial), plus `NJ 10`/`350` Woodbridge duplicate 404 cleanup.

## 2026-12-30 UI Polish (8 Fixes) & 350-Rink Data Honesty Audit
- **Shipped UI fixes (`8f0874d` + Admin photo icons):**
  1. Footer rendered on mobile/preview across all 5 tabs (added to `SESSIONS`, `REPORTS`, `SAVED`).
  2. Hidden `aliases` search wired in `FiltersSheet.jsx` (e.g. searching `Floyd Hall Arena` matches `Montclair State Ice Arena`).
  3. Home page `Top 5 rinks` expanded to `Top 10 rinks`.
  4. `Lowest Rated` (`SCORE_ASC`) added to `SORT_CHOICES`; `availableStates` sorted strictly A-Z.
  5. Compact A-Z State filter pill added to Home, Explore (synced with `filters.states`), and Drop-In (`SessionsCalendarView`).
  6. Sheet count removed from `Explore all X rinks` pill (kept under search bar).
  7. Admin Add Photo dropdown shows leading `\u25cb` (missing) / `\u2713` (has photo).
  8. Removed standalone `Flag rink as permanently closed` link from `RinkDetailView.jsx`.
- **350-rink data honesty audit findings (NEXT PRIORITY):**
  - Bulk-defaulted fields (86-99% identical): `water_bottle_fillers=True` (349/350), `corner_scoreboard` (312), `glass_clarity` (311), `inside_temp_rating` (308), `cleanliness_smell` (308), `viewing_comfort` (307), `skate_friendly_floors` (305), `locker_room_monitors` (305), `corner_padded_mats=True` (301), `parking_bag_drop` (299).
  - **45 contradictory streaming rows:** `streaming_provider='None'` with `streaming_status='Verified ? Active'`.
  - **343/350** marked `Verified by Hockey Parents` even with `0 parent ratings`.
  - **0/350** populated for `has_wifi`, `has_power_outlets`, `has_work_tables`.
  - **7 missing lat/lng** (TX `357-363` StarCenters); **27 missing exterior photos**.
  - **Policy rule:** Never scrape private FB groups; separate (A) objective site-verified facts, (B) hybrid hints, and (C) purely parent/founder-verified amenities (show `Unverified` instead of guessed defaults).

## 2026-12-30 Queue Items #1-#3 Completed
- **Back-gesture & deep links (`a3c908b`):** Native History API `pushState`/`popstate` for rink detail & modals + shareable `?rink=<id>` links.
- **DB data-honesty SQL applied:** `bad_stream=0` (35 `None` + `Verified Active` -> `No Streaming`); `no_gps=0` (all 347 active rinks incl. TX `357-363` + `NJ 54 Rich Korpi` pinned at `40.6724, -74.1227`); rebrands updated w/ old names in `aliases` (`IL 335 Blackhawks Ice Center`, `NJ 293 The Ice Palace`, `NY 145 Twin Rinks @ The MACC`); Woodbridge merged (kept `NJ 10` w/ `https://njwcc.com/`, retired `NJ 350` `is_active=false`).
- **Rink card restored & made honest (`929f971` + follow-up):** Restored `Water bottle fillers`, `Bag drop`, `Locker room monitors`, `Glass clarity`, `Cleanliness / air`, `Corner padded mats`, `Corner scoreboard`; unconfirmed `water_bottle_fillers` displays `Likely ? needs check` and doesn't inflate `verified_pct`; `Data verified` shows `Baseline profile ? Needs parent check` until parent-rated.
- **Active DB state:** `347` active rinks (`350` total), `24` missing exterior photos, `0` missing GPS, `0` streaming contradictions.
- **Home, Explore & Drop-In Pass (2027-01-01):** Open-canvas Welcome Hero + live GPS auto-detect card beneath; equal-size centered State & Filters pills below Search; `Drop-in ice` link + daily-rotating Featured Arenas (future blend: recently parent-verified, trending live reports, optional partner featured flag); sheet count removed from Home `Explore all` pill; slightly larger bottom nav across all 5 tabs; `Explore Rinks` page header; Drop-In Ice `Near me` kept beside title with full-width subtitle and `All states` moved directly left of `Pick date`.
- **Latest UI push:** `800e608` + follow-up wiring active `sessions` (string-normalized `rink_id`) into daily-rotating `featuredRinks`.
- **Geofence, Pill Sizing & Search UX Fix (2027-01-01):** Removed default Ice Vault `detectedRinkId` fallback on load; Auto-Detect now uses high-accuracy fresh GPS (`enableHighAccuracy: true, maximumAge: 0`) with strict `0.25 mi` parking-lot geofence (`Not at a rink right now` note outside radius; `Near me` handles sorting from anywhere); removed `ranked` so rink/sheet count fits on 1 line; State pills shrink snugly for single 2-letter states with zero `All sta` clipping; passed `phonePreview` to `SessionsCalendarView` so desktop 390px frame uses short month with zero arrow overlap; typing in Home search jumps directly to Explore while preserving focus.
- **Persistent Silent Auto-Detect & Featured Rank Order (2027-01-01):** Auto-Detect choice persists in `localStorage` (`mrr_v2_autodetect`); once enabled, both the pill and off-site distance notes disappear permanently, GPS checks silently on load, and the Home card appears only within `0.25 mi` (at a rink or parking lot). Featured Arenas sorts the 2 closest GPS rinks by highest `live_score` first (so higher-ranked rink stacks on top).
- **GPS Distance Placement Polish (2027-01-01):** On Drop-In Ice, moved `X.X mi` off the rink name onto a slim `11px leading-none` line between Row 1 and Row 2 (zero clipping, same card height via `space-y-0.5`, hidden when `Nearest` is off). On Explore & Home `Closest rinks`, `CompactRinkRow` swaps `formatSheets(rink)` for accent-blue `X.X mi` while `sortByNearest` is active and restores sheet count when disengaged.
- **Independent `Near me` GPS Fix (2027-01-01):** Fixed Home/Explore `Near me` button (and `Filters -> Nearest` backdoor) so tapping `Near me` without Auto-Detect enabled requests real high-accuracy GPS via `handleNearMe()` instead of sorting against the hardcoded Ice Vault default `refCoords`. Distance labels also require `hasGpsLock` on both `CompactRinkRow` and `SessionsCalendarView`.
- **Home Dashboard vs. Explore Workspace (2027-01-01):** Removed `Near me` pill from Home (full-width Search bar; `Near me` stays on Explore & Drop-In). Home now acts strictly as a discovery dashboard (Welcome Hero, Featured arenas, Top 10 rinks). Initiating any search, state selection, category tile, or Filters/Sort change from Home automatically navigates to Explore with full `X of Y` results, chips, and `Matching rinks` / `Closest rinks` headings. Added `whitespace-nowrap` on the rink/sheet count line so `Filters 1` never wraps `sheets`.
