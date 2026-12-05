# CreaseLine — Core Data Engine Implementation Plan (Revision 2)

**Status**: `PLAN SUBMITTED FOR FINAL REVIEW`  
**Restrictions**: No application code modified, no software installed, no subscriptions purchased, no credentials requested in chat, no deployments, no Git history rewrites, and no merges or direct changes to `main`.

---

## Change Log (Revision 1 -> Revision 2)

1. **Added Shared Provider Data Contract (Section 3)**: Defined a formal provider-neutral normalized DTO contract (`NormalizedMatch`, `NormalizedInnings`, `NormalizedDelivery`, provenance/conflict metadata) with strict consumer/producer ownership boundaries.
2. **Refined Workstream Independence & Exclusive File Ownership (Section 4)**: Added explicit per-workstream execution contracts (`WS-A`, `WS-B`, `WS-C`, `WS-D`) with non-overlapping file lists and a coordination gate for shared interface changes.
3. **Decoupled Parallel Execution & Blockers (Section 5)**: Assigned independent command IDs (`CMD-WSA`..`CMD-WSD`) and lifecycles so a PostgreSQL blocker only blocks `WS-A` runtime checks and missing OpenCricket credentials only block `WS-C` live authenticated checks.
4. **Added GitHub Verification Requirements (Section 6)**: Specified exact repository, task-specific verification branches, verified starting branch (`main`) and base SHA (`90303ca7893742ce4c463bed68857f65dc807019`), candidate SHA tracking, and promotion guardrails.
5. **Expanded Provider & Data Limitations (Section 7)**: Explicitly documented unverified OpenCricket auth, Cricsheet coverage constraints, bounded/restartable ingestion, retrieval-timestamp freshness, no silent overwrites, and mandatory test labels (`[MOCK]`, `[FIXTURE]`, `[LIVE-AUTH]`).
6. **Added Measurable Acceptance Criteria (Section 8)**: Defined concrete pass/fail thresholds for every workstream including scheduler recovery and end-to-end provider-to-DB-to-frontend realtime verification.

---

## 1. Historical Match Count Discrepancy Resolution (5 vs 10 vs 25)

Queried directly from `backend/creaseline.db` (`matches` and `sync_history` tables):
- **5 matches**: Initial Cricsheet test (`recently_played_2_json.zip`, `limit=5`) prior to `alembic downgrade base && alembic upgrade head` (which wiped SQLite tables).
- **10 matches**: Manual idempotency test at `2026-12-05 05:28:56 UTC` (`recently_played_2_json.zip`, `records_fetched=10, records_upserted=10`).
- **25 matches**: Startup `SyncScheduler.sync_historical(limit=20)` at `2026-12-05 05:29:16 UTC` (`recently_played_7_json.zip`, `records_fetched=20, records_upserted=15`; `10 + 15 = 25` total `('cricsheet', 'RESULT', 25)` rows).

---

## 2. Verified OpenCricket API Contracts (`openapi.json` v1.0.0)

| Endpoint | Verified Parameters | Plan Requirement | Current Status |
|---|---|---|---|
| `GET /v1/live` | `state`, `competition` | **Developer+** | Implemented (`[MOCK]` only) |
| `GET /v1/live/{id}` | `id` (path, req) | **Developer+** | Missing |
| `GET /v1/fixtures` | `from`, `to`, `competition` | **Developer+** | Implemented (`[MOCK]` only) |
| `GET /v1/matches` | `competition`, `season`, `team`, `venue`, `format`, `gender`, `from`, `to`, `limit`, `cursor` | Starter+ (12m) / Developer+ (full) | Single page only |
| `GET /v1/matches/{id}` | `id` (path, req) | Starter+ | Missing |
| `GET /v1/matches/{id}/scorecard` | `id` (path, req), `innings` | Starter+ | Implemented (unscheduled) |
| `GET /v1/matches/{id}/deliveries` | `id` (path, req), `innings`, `over_from`, `over_to`, `cursor` | **Developer+** | Missing |
| `GET /v1/competitions/{id}/standings` | `id` (path, req), `season` | Starter+ | Implemented (unscheduled) |
| `GET /v1/teams/{id}` | `id` (path, req) | Starter+ | Missing |
| `GET /v1/players/{id}` | `id` (path, req) | Starter+ | Missing |
| `GET /v1/venues/{id}` | `id` (path, req) | **Developer+** | Missing |

---

## 3. Shared Provider Data Contract (Provider-Neutral)

All providers (`WS-B`, `WS-C`) must emit and `WS-D` must consume this canonical contract without cross-editing each other's files:

| Field Group | Required Fields | Notes & Provenance Rules |
|---|---|---|
| **Identity & Canonical Key** | `source_provider`, `external_match_id`, `canonical_key` | `canonical_key = "{YYYY-MM-DD\|undated}\|{sorted_team_slugs}\|{format}"` |
| **Teams & Competition** | `team_a_name`, `team_b_name`, `team_a_short`, `team_b_short`, `series_name`, `series_external_id`, `season`, `stage` | Teams must be non-empty; series/competition optional only if absent upstream |
| **Format & Venue** | `format`, `gender`, `overs_limit`, `venue_name`, `city` | Canonical format (`TEST`, `ODI`, `T20`, `MDM`, `ODM`) |
| **Schedule & Timezone** | `start_time` (ISO-8601 UTC), `end_time` (ISO-8601 UTC) | Always timezone-aware (`timezone.utc`) |
| **Match Status** | `status` (`LIVE` \| `UPCOMING` \| `RESULT` \| `ABANDONED` \| `POSTPONED` \| `CANCELLED`), `provider_state`, `status_text`, `result_text`, `toss_text`, `winner_team_name` | Terminal states cannot regress to `LIVE`/`UPCOMING` |
| **Innings & Scores** | `team_a_score`, `team_b_score`, `innings: list[NormalizedInnings]` | `runs`, `wickets`, `overs`, `declared`, `super_over`, `extras_json`, `fall_of_wickets_json` |
| **Deliveries & Scorecard** | `scorecard_entries: list[NormalizedScorecardEntry]`, `deliveries: list[NormalizedDelivery]` | `data_availability`: `SUMMARY` \| `SCORECARD` \| `BALL_BY_BALL` |
| **Freshness & Provenance** | `retrieved_at` (UTC), `data_freshness` (`LIVE` \| `RECENT` \| `STALE` \| `HISTORICAL`), `source_url`, `source_licence`, `conflict_metadata` (`dict`) | `retrieved_at` reflects actual provider fetch time; `conflict_metadata` records merged/superseded source IDs |

**Ownership Boundary**:
- **WS-B** owns `CricsheetProvider` implementation (`cricsheet.py`).
- **WS-C** owns `CricketDataProvider` contract (`base.py`) & `OpenCricketProvider` implementation (`opencricket.py`).
- **WS-D** owns ingestion, canonical identity, reconciliation, and scheduling (`ingestion.py`, `validation.py`, `scheduler.py`) and **must consume** the contract without editing WS-B or WS-C files. Any shared contract change in `base.py` requires explicit coordination and user approval.

---

## 4. Workstream Execution Contracts (Exclusive File Ownership)

| Workstream | Command ID | Owned Files (Exclusive — No Overlaps) |
|---|---|---|
| **WS-A — PostgreSQL** | `CMD-WSA` | `docker-compose.yml`, `backend/app/database/session.py`, `backend/tests/conftest.py`, `backend/tests/test_postgres_runtime.py` |
| **WS-B — Historical Data** | `CMD-WSB` | `backend/app/providers/cricsheet.py`, `backend/tests/test_providers_cricsheet.py`, `backend/tests/fixtures/cricsheet_*.json` |
| **WS-C — Primary Provider** | `CMD-WSC` | `backend/app/providers/base.py`, `backend/app/providers/opencricket.py`, `backend/tests/test_providers_opencricket.py`, `backend/tests/fixtures/opencricket_*.json` |
| **WS-D — Reconciliation & Scheduling** | `CMD-WSD` | `backend/app/services/ingestion.py`, `backend/app/services/validation.py`, `backend/app/workers/scheduler.py`, `backend/tests/test_ingestion_and_dedup.py`, `backend/tests/test_reconciliation_and_scheduler.py` |

---

## 5. Parallel Execution & Blocker Isolation

All 4 workstreams run with independent command IDs and lifecycles:
- **PostgreSQL Blocker (`WS-A`)**: Blocks only `CMD-WSA` live PostgreSQL 16 runtime verification. Does **not** block `CMD-WSB`, `CMD-WSC`, or `CMD-WSD` (which execute deterministically against SQLite, saved fixtures, and `httpx.MockTransport`).
- **OpenCricket Credential Blocker (`WS-C`)**: Blocks only `CMD-WSC` `[LIVE-AUTH]` integration tests and live `WS-D` OpenCricket E2E triggers. Does **not** block `CMD-WSB` (Cricsheet is unauthenticated), `CMD-WSC` `[MOCK]`/`[FIXTURE]` adapter work, or `CMD-WSD` contract-based reconciliation work.

---

## 6. GitHub Verification Requirements

- **Repository**: `surajkankanti0112-web/creaseline` (`https://github.com/surajkankanti0112-web/creaseline.git`)
- **Verified Starting Branch**: `main`
- **Verified Base SHA**: `90303ca7893742ce4c463bed68857f65dc807019`
- **Rules**: No direct changes to `main`; no cross-workstream cherry-picks or merges; no promotion to `main` without explicit user approval.

| Workstream | Dedicated Verification Branch | Base SHA | Candidate SHA | Required Test & Evidence Gate |
|---|---|---|---|---|
| **WS-A** | `verify/ws-a-postgres` | `90303ca7893742ce4c463bed68857f65dc807019` | *TBD upon execution* | `alembic upgrade/downgrade` + `pytest` against live PostgreSQL 16 |
| **WS-B** | `verify/ws-b-cricsheet` | `90303ca7893742ce4c463bed68857f65dc807019` | *TBD upon execution* | `[FIXTURE]` unit tests + `[LIVE-UNAUTH]` Cricsheet batch ingest & `people.csv` |
| **WS-C** | `verify/ws-c-opencricket` | `90303ca7893742ce4c463bed68857f65dc807019` | *TBD upon execution* | `[MOCK]`/`[FIXTURE]` adapter tests; `[LIVE-AUTH]` gated on key |
| **WS-D** | `verify/ws-d-reconciliation` | `90303ca7893742ce4c463bed68857f65dc807019` | *TBD upon execution* | `[FIXTURE]`/`[MOCK]` reconciliation, recovery & E2E tests; Postgres+live E2E gated on WS-A & WS-C |

---

## 7. Provider & Data Limitations

1. **OpenCricket Authenticated Integration Unverified**: No `OPENCRICKET_API_KEY` is configured; live endpoints (`/v1/live`, `/v1/fixtures`, `/v1/matches`, `/v1/competitions/{id}/standings`) are currently unverified beyond `401 api_key_required`. API key absence is a hard blocker for live/fixture verification.
2. **Cricsheet Dataset Limits**: Open-data historical archive only (no live scores, no upcoming fixtures, no standings; Afghanistan matches withheld per Cricsheet policy).
3. **Bounded & Restartable Ingestion**: Cricsheet `all_json.zip` (23,541+ matches) must be processed in bounded batches (`batch_size` configurable) with persistent skip-lists so restarts resume without re-parsing `BALL_BY_BALL` matches.
4. **Freshness & Anti-Overwrite Guarantees**: `data_freshness` must be computed strictly from actual `retrieved_at` / `last_updated_at` timestamps. No lower-authority or summary-only source may silently overwrite newer `LIVE` scores or richer `BALL_BY_BALL` records.
5. **Mandatory Test Labeling**: Every test report must separate `[MOCK]` (simulated transport), `[FIXTURE]` (saved JSON/HTML), `[LIVE-UNAUTH]` (real Cricsheet downloads), and `[LIVE-AUTH]` (real authenticated OpenCricket calls).

---

## 8. Measurable Acceptance Criteria

| Workstream | Measurable Acceptance Criteria |
|---|---|
| **WS-A (PostgreSQL)** | `alembic upgrade head`, `downgrade base`, `upgrade head` exit `0` on PostgreSQL 16; all 12 tables, unique constraints, and FKs verified; `pytest -v` passes 100% against PostgreSQL 16 with CRUD round-trip assertions. |
| **WS-B (Cricsheet)** | Streams >= 50 real Cricsheet matches in bounded batches (`batch_size=25`), persists `people.csv` `registry_id` links, and achieves `0` duplicate rows on restart/re-ingestion (`[LIVE-UNAUTH]` + `[FIXTURE]`). |
| **WS-C (OpenCricket)** | `[MOCK]`/`[FIXTURE]` tests pass 100% for all 11 endpoints including `401`, `429`, `503`, and `ReadTimeout` recovery; `[LIVE-AUTH]` passes `health_check()` and real schema validation when credentials are supplied. |
| **WS-D (Reconciliation & Sync)** | Cross-provider `canonical_key` merge preserves `BALL_BY_BALL` over `SUMMARY` and records `conflict_metadata`; fixture reconciliation detects `start_time` changes and marks expired `UPCOMING` rows `STALE`; scheduler recovers cleanly after simulated provider failure (`503`/timeout) on next cycle; E2E `provider -> DB -> broadcaster -> SSE/WS -> frontend` verified with timestamps. |

---

## 9. Progress Tracking Structure

| Workstream | Command ID | Branch | Base SHA | Status | Blocking Dependency |
|---|---|---|---|---|---|
| WS-A | `CMD-WSA` | `verify/ws-a-postgres` | `90303ca7893742ce4c463bed68857f65dc807019` | `BLOCKED` | Local Docker / PostgreSQL 16 |
| WS-B | `CMD-WSB` | `verify/ws-b-cricsheet` | `90303ca7893742ce4c463bed68857f65dc807019` | `READY FOR APPROVAL` | Plan approval |
| WS-C | `CMD-WSC` | `verify/ws-c-opencricket` | `90303ca7893742ce4c463bed68857f65dc807019` | `PARTIAL BLOCK` | `OPENCRICKET_API_KEY` for `[LIVE-AUTH]` only |
| WS-D | `CMD-WSD` | `verify/ws-d-reconciliation` | `90303ca7893742ce4c463bed68857f65dc807019` | `READY FOR APPROVAL` | Plan approval (live E2E gated on WS-A & WS-C) |

**Awaiting final approval before creating verification branches or implementing code.**
