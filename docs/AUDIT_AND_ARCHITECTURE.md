# CreaseLine — Audit, Architecture & Operations Guide

## 1. Repository & Security Audit (Existing Codebase)

### Findings in Original `surajkankanti0112-web/creaseline`
1. **CRITICAL — Hardcoded Public API Key**: `script.js` line 1 contained `const CRICKET_API_KEY = "5ebd5062-faaa-4357-a040-a991550ff58b";` calling `api.cricapi.com` (CricketData.org) directly from the browser.
2. **Client-Side Multi-Endpoint Fan-Out & Quota Exhaustion**: Each visitor triggered 3–4 direct API calls (`currentMatches` offsets 0 and 25, `cricScore`, `series_points`) every 3 minutes against a 100 hits/day free quota.
3. **Keyword-Based Filtering & Categorization**: `isMajorMatch()` relied on substring matching (`MAJOR_CRICKET_KEYWORDS`), dropping legitimate matches and risking false positives.
4. **No Persistence / Historical / Fixture Depth**: Zero database storage; historical matches disappeared once dropped from `currentMatches`; upcoming fixtures were incomplete.
5. **Indefinite Loading / No Timeouts or Retries**: `fetch()` had no `AbortController` timeout, no exponential backoff, and no stale-data indicator.
6. **CSS/HTML Class Mismatch**: `index.html` had inline styles instead of the classes defined in `style.css` (`.site-header`, `.nav-links`, `.filter-btn`, `.table-wrap`, `.standings-table`, `.modal-backdrop`).

### Immediate Credential Revocation & Rotation Procedure
1. Log into **CricketData.org** (`cricapi.com`) for the account owning key `5ebd5062-faaa-4357-a040-a991550ff58b`.
2. **Revoke/Delete** that API key immediately (it is permanently compromised in git history).
3. Register for **OpenCricket API** (`https://opencricketapi.com/sign-in`) and generate a new `oc_live_...` key.
4. Store `OPENCRICKET_API_KEY` **only** in backend environment variables (`.env` locally, secret manager on Render/Railway/Fly.io). Never commit `.env` or place secrets in `index.html`, `script.js`, `style.css`, or `config.js`.

---

## 2. Primary Data Provider Verification (`opencricketapi.com`)

Verified against `https://opencricketapi.com/openapi.json` and `https://opencricketapi.com/terms`:
- **Authentication**: `Authorization: Bearer oc_live_...` (or `X-API-Key`). Confirmed via live HTTP probe returning `401 api_key_required`.
- **Endpoints**: 19 REST endpoints under `/v1/*` including `/v1/matches`, `/v1/matches/{id}`, `/v1/matches/{id}/scorecard`, `/v1/matches/{id}/deliveries`, `/v1/live`, `/v1/live/{id}`, `/v1/fixtures`, `/v1/competitions`, `/v1/competitions/{id}/standings`, `/v1/teams/{id}`, `/v1/players/{id}`, `/v1/search`.
- **Plan Restrictions**:
  - **Starter ($0/mo)**: 1,000 req/mo, 10 req/min. Last 12 months matches/standings/players/teams/competitions. **Does NOT include `/v1/live` or `/v1/fixtures`.**
  - **Developer ($14/mo, recommended)**: 250,000 req/mo, 100 req/min. Adds `/v1/live` (~20s refresh), `/v1/fixtures` (14 days ahead), full archive (since 2001), ball-by-ball deliveries.
  - **Pro ($39/mo)**: 2,000,000 req/mo, 250 req/min, commercial use.
- **Supplementary Historical Source**: **Cricsheet** (`https://cricsheet.org/downloads/`), open-data ball-by-ball JSON archives (no API key required; Afghanistan matches withheld per Cricsheet policy).

---

## 3. Database Schema (`backend/app/models/`)

Normalized relational schema managed via Alembic (`backend/app/database/migrations/`):
- `competitions`, `series`
- `teams`, `venues`, `players`
- `matches` (unique `(source_provider, external_match_id)`, `canonical_key`, `status`, `last_fetched_at`, `last_updated_at`, `data_freshness`, `data_availability`)
- `innings`, `scorecard_entries`
- `deliveries`, `match_events`
- `standings`
- `data_source_metadata`, `sync_history`

---

## 4. Backend REST & Real-Time API

- `GET /api/health` — Service & DB health + active SSE/WS subscriber count
- `GET /api/data-status` — Provider configuration, plan, last sync timestamps, match counts
- `GET /api/sync-status` — Recent background sync job history
- `GET /api/matches` — Paginated, filterable (`status`, `format`, `q`, `limit`, `offset`)
- `GET /api/matches/live`, `/upcoming`, `/results`, `/api/history`, `/api/fixtures`
- `GET /api/matches/{id}`, `GET /api/matches/{id}/scorecard`
- `GET /api/series`, `GET /api/series/{id}/standings`
- `GET /api/players`, `GET /api/teams`
- `GET /api/stream` (SSE) & `WS /ws/matches` (WebSocket)

---

## 5. Deployment & Operations

### Hosting Trade-Offs (Important)
- **GitHub Pages** hosts the static frontend (`index.html`, `style.css`, `script.js`, `config.js`) and **cannot** run Python/FastAPI/PostgreSQL.
- **Free-tier backend hosting** (e.g., Render Free) **sleeps after 15 minutes of inactivity**, which stops background polling workers and drops SSE/WebSocket connections. For uninterrupted live updates, use an **always-on** instance (e.g., Render Starter, Railway, Fly.io, or a VPS with `docker-compose.yml`) plus managed PostgreSQL.

### Running Locally
```powershell
cd backend
.\.venv\Scripts\alembic.exe upgrade head
.\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
```
Then serve the root folder (e.g., `python -m http.server 5500`) and open `http://127.0.0.1:5500`.

### Recovery Instructions
- If external provider fails: Backend continues serving last-known-good PostgreSQL records and marks live matches `STALE` once `STALE_AFTER_SECONDS` is exceeded.
- If DB schema needs reset/migration: `alembic upgrade head`.
