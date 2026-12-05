# CreaseLine — Core Data Architecture Gap Report

**Status**: `NOT PRODUCTION-READY` (Research & Audit Phase — awaiting review before implementation)  
**Preserved Research Evidence**: `C:\Users\Rishikumar\.gemini\antigravity\scratch\cricinfo_scraper_prototype\` and [SCRAPER_FEASIBILITY_REPORT.md](file:///C:/Users/Rishikumar/.gemini/antigravity/scratch/cricinfo_scraper_prototype/SCRAPER_FEASIBILITY_REPORT.md) (`NOT SUITABLE` — not integrated into CreaseLine).

---

## 1. Existing Provider Adapter & Pipeline Audit

### 1.1 `CricketDataProvider` ([base.py](file:///C:/Users/Rishikumar/.gemini/antigravity/scratch/creaseline/backend/app/providers/base.py))
- **Implemented**: Abstract interface for `capabilities`, `health_check`, `fetch_live_matches`, `fetch_upcoming_fixtures`, `fetch_historical_matches`, `fetch_match_scorecard`, `fetch_competitions`, `fetch_standings`.
- **Missing**: Interface methods for ball-by-ball deliveries (`fetch_match_deliveries`), live match centre detail (`fetch_live_match_detail`), team profiles (`fetch_team_profile`), and player profiles (`fetch_player_profile`).

### 1.2 `OpenCricketProvider` ([opencricket.py](file:///C:/Users/Rishikumar/.gemini/antigravity/scratch/creaseline/backend/app/providers/opencricket.py))
- **Implemented**: Bearer auth (`Authorization: Bearer oc_live_...`), per-minute rate-limit pacing, exponential backoff retries, and adapters for `/v1/live`, `/v1/fixtures`, `/v1/matches`, `/v1/matches/{id}/scorecard`, `/v1/competitions`, and `/v1/competitions/{id}/standings`.
- **Incomplete**:
  1. No adapter methods for `/v1/live/{id}` (current batters/bowlers/last 18 balls), `/v1/matches/{id}/deliveries`, `/v1/teams/{id}`, `/v1/players/{id}`, or `/v1/venues/{id}`.
  2. `fetch_historical_matches` supports `cursor`, but `SyncScheduler.sync_historical` only fetches a single page (`limit=20`) without iterating `next_cursor`.
  3. Monthly quota tracking (`X-RateLimit-*` / 429 monthly vs per-minute distinction) is not persisted in `DataSourceMetadata`.

### 1.3 `CricsheetProvider` ([cricsheet.py](file:///C:/Users/Rishikumar/.gemini/antigravity/scratch/creaseline/backend/app/providers/cricsheet.py))
- **Implemented**: Downloads Cricsheet JSON zip archives, parses match metadata, computes batting/bowling scorecards and deliveries accurately, and attaches Cricsheet attribution metadata.
- **Incomplete**:
  1. Only processes a single `archive_name` slice (`[:limit]`) in memory — not suitable as-is for full `all_json.zip` (23,541+ matches) without streaming/chunked batching and a processed-match-ID manifest.
  2. Does not ingest Cricsheet's `people.csv` register to populate `Player.registry_id` or link players across matches.
  3. Does not compute/ingest historical competition standings (Cricsheet does not publish standings tables).

### 1.4 Ingestion, Validation & Scheduler ([ingestion.py](file:///C:/Users/Rishikumar/.gemini/antigravity/scratch/creaseline/backend/app/services/ingestion.py), [scheduler.py](file:///C:/Users/Rishikumar/.gemini/antigravity/scratch/creaseline/backend/app/workers/scheduler.py))
- **Incomplete**:
  1. **Cross-Provider Conflict Resolution**: `build_canonical_key` is stored on `Match.canonical_key`, but `upsert_match` only deduplicates on `(source_provider, external_match_id)`. If the same match arrives from both `opencricket` and `cricsheet`, two rows are created instead of merging according to source priority.
  2. **Fixture Cancellation/Postponement Detection**: `SyncScheduler.sync_fixtures` upserts returned fixtures, but does not reconcile previously stored `UPCOMING` matches that disappear from `/v1/fixtures` (beyond `start_time` or cancelled).
  3. **Scheduled Standings & Scorecard Backfill**: `SyncScheduler.sync_standings_for_competition` exists but is not wired into a periodic scheduler loop, and completed matches from `/v1/matches` do not automatically trigger `fetch_match_scorecard` backfill.

---

## 2. Verification Matrix (Verified vs. Mocked vs. Unverified)

| Area | Status | Evidence / Exact Scope |
|---|---|---|
| **OpenCricket Unauthenticated Auth Probe** | **VERIFIED (Live)** | `GET https://opencricketapi.com/v1/matches?limit=1` & `/v1/live` -> `HTTP 401 api_key_required`. OpenAPI spec (`19` endpoints) verified. |
| **Cricsheet Historical Ingestion** | **VERIFIED (Live)** | Downloaded `recently_played_2_json.zip` from `cricsheet.org`; upserted 10 real matches into SQLite; idempotent re-ingestion kept count at 10. |
| **Backend REST API, SSE, WebSocket & Browser UI** | **VERIFIED (Local SQLite)** | `15/15` `pytest` pass; live `uvicorn` (`200` on all `/api/*`, SSE, WS); headless browser verified 25 Cricsheet cards, filters, search, and 4-table scorecard modal with `0` console errors. |
| **OpenCricket Live, Fixtures, Standings, Retries** | **MOCKED ONLY** | Tested via `httpx.MockTransport` in `test_providers_opencricket.py` (429 retry, ReadTimeout -> 503 -> 200, mocked `/v1/live` & `/v1/fixtures`). |
| **PostgreSQL 16 Runtime & Migrations** | **UNVERIFIED (Blocked)** | Offline `alembic upgrade head --sql` (`PostgresqlImpl`) generated valid DDL; live execution blocked (no `postgres`/`docker` locally). |
| **Docker Image & Compose Stack** | **UNVERIFIED (Blocked)** | `Dockerfile`, `docker-compose.yml`, `render.yaml` authored; build/run blocked (no `docker` locally). |
| **Authenticated OpenCricket Live/Fixtures/Standings** | **UNVERIFIED (Blocked)** | Blocked on `OPENCRICKET_API_KEY` (Developer+ plan required for `/v1/live` and `/v1/fixtures`). |
| **Legacy CricketData Key Revocation & Git History Cleanup** | **UNVERIFIED / PENDING** | Current working tree is clean (`0` keys); legacy key remains in commits `1c9b5aa` and `5ce96d8` (requires human revocation + `git filter-repo` approval). |

---

## 3. Evidence-Based Implementation Plan (Ordered by Dependency)

### Step 1 — PostgreSQL 16 Runtime Verification *(Blocker: local PostgreSQL/Docker)*
- **Dependencies**: Docker Desktop or PostgreSQL 16 instance.
- **Tasks**: Run `docker compose up -d postgres`, execute `alembic upgrade head` -> `alembic downgrade base` -> `alembic upgrade head`, run `pytest -v` against `DATABASE_URL=postgresql+psycopg://...`, and verify Cricsheet idempotency on Postgres.

### Step 2 — Historical Data Coverage Using Cricsheet *(No API key required)*
- **Dependencies**: Step 1 (PostgreSQL).
- **Tasks**: Add streaming/batched zip ingestion (`recently_added_30_json.zip`, `recently_played_30_json.zip`, and `all_json.zip` with a processed-ID skip set) plus Cricsheet `people.csv` registry sync for `Player.registry_id`.

### Step 3 — Authenticated Primary-Provider Integration *(Blocker: `OPENCRICKET_API_KEY`)*
- **Dependencies**: User-provided `OPENCRICKET_API_KEY` (Developer plan $14/mo for `/v1/live` & `/v1/fixtures`, or Starter $0/mo for 12-month `/v1/matches` & standings).
- **Tasks**: Verify live `health_check()`, implement `/v1/live/{id}`, `/v1/matches/{id}/deliveries`, `/v1/teams/{id}`, `/v1/players/{id}` adapters, and validate real response schemas against `OpenCricketProvider`.

### Step 4 — Upcoming Fixtures Ingestion & Schedule Reconciliation
- **Dependencies**: Step 3 (Developer+ key).
- **Tasks**: Wire `SyncScheduler.sync_fixtures` to mark stale `UPCOMING` matches whose `start_time` has passed without transitioning to `LIVE`/`RESULT`, and detect rescheduled `start_time` or cancelled states.

### Step 5 — Scheduled Synchronization, Backfill & Recovery
- **Dependencies**: Steps 1–4.
- **Tasks**: Add cursor-paginated historical backfill, automatic scorecard fetch for newly completed `RESULT` matches lacking `SCORECARD`, scheduled standings sync for active competitions, and persisted quota/backoff state in `DataSourceMetadata`.

### Step 6 — Data Freshness & Cross-Provider Source-Priority Rules
- **Dependencies**: Steps 2 & 3.
- **Tasks**: Enforce explicit source priority on `canonical_key` collisions:
  - **Live & Upcoming**: `opencricket` (authoritative) > `cricsheet` (N/A).
  - **Completed Ball-by-Ball / Historical**: `cricsheet` (`BALL_BY_BALL`) and `opencricket` merged without overwriting richer `BALL_BY_BALL` deliveries/scorecards; always preserve `source_provider` attribution and block `STALE` data from being labelled `LIVE`.

---

**Waiting for your review and approval before implementing any of Steps 1–6.**
