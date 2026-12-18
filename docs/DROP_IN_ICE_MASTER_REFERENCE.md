# Drop-In Ice Master Reference (Repo Handoff)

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

- **Dry-run verified (2026-12-18T22:49:09Z):** Tier 1 = 143 sessions across 6 rinks (52:10, 108:18, 141:0, 175:10, 176:105, 260:0); Tier 2 audit = 203 sessions (108:24, 141:25, 175:6, 260:148). Artifact: `data/finnly_ssr_dry_run.json`.
- **Tier 1 upserted & verified:** 142 DB rows across 4 active boards (52:10, 108:18, 175:10, 176:104/105 sent; 141:0, 260:0 Tier 1). Tier 2 (203 rows) remains in `data/finnly_ssr_dry_run.json` pending audit.
- **Tier 2 audit decision:** Held all 203 rows (0 with ScheduleNotes) out of live `sessions`; awaiting schedule/cadence verification before any promotion.
