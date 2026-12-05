import asyncio
import logging
import time
from datetime import datetime, timezone
from typing import Any, Optional

import httpx

from app.config import Settings, get_settings
from app.providers.base import (
    CricketDataProvider,
    NormalizedInnings,
    NormalizedMatch,
    NormalizedScorecardEntry,
    ProviderAuthError,
    ProviderCapabilities,
    ProviderError,
    ProviderRateLimitError,
)

logger = logging.getLogger(__name__)


def _parse_iso_dt(val: Optional[str]) -> Optional[datetime]:
    if not val:
        return None
    try:
        dt = datetime.fromisoformat(val.replace("Z", "+00:00"))
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt
    except ValueError:
        return None


def _format_overs_from_balls(balls: Optional[int]) -> Optional[str]:
    if balls is None or balls < 0:
        return None
    ov = balls // 6
    rem = balls % 6
    return f"{ov}.{rem}" if rem else str(ov)


def _map_sportscore_status(raw_status: Optional[str], status_text: Optional[str]) -> str:
    s = (raw_status or "").lower().strip()
    st = (status_text or "").lower().strip()
    if any(k in st for k in ("abandon", "no result", "cancelled", "canceled")):
        return "CANCELLED" if "cancel" in st else "ABANDONED"
    if "postpon" in st:
        return "POSTPONED"
    if s in ("live", "inprogress", "in_progress"):
        return "LIVE"
    if s in ("finished", "ended", "completed", "result"):
        return "COMPLETED"
    if s in ("upcoming", "notstarted", "scheduled"):
        return "UPCOMING"
    return "UPCOMING"


def _slug_from_url(url: Optional[str], home_slug: str, away_slug: str) -> str:
    if url:
        parts = [p for p in url.strip("/").split("/") if p]
        if parts:
            return parts[-1]
    return f"{away_slug}-vs-{home_slug}".strip("-")


class SportScoreProvider(CricketDataProvider):
    """Adapter for SportScore API (live cricket matches, upcoming fixtures, and live scorecards)."""

    name = "sportscore"

    def __init__(self, settings: Optional[Settings] = None, client: Optional[httpx.AsyncClient] = None):
        self.settings = settings or get_settings()
        self._client = client
        self._request_timestamps: list[float] = []
        self._list_cache: Optional[tuple[float, dict[str, Any]]] = None
        self._detail_cache: dict[str, tuple[float, str, dict[str, Any]]] = {}

    def capabilities(self) -> ProviderCapabilities:
        return ProviderCapabilities(
            supports_live=self.settings.sportscore_enabled,
            supports_fixtures=self.settings.sportscore_enabled,
            supports_historical=False,
            supports_scorecards=self.settings.sportscore_enabled,
            supports_deliveries=False,
            supports_standings=False,
            requires_api_key=False,
            licence_notice="SportScore Cricket Widget API (https://sportscore.com)",
        )

    async def _respect_rate_limit(self) -> None:
        limit = max(1, self.settings.sportscore_requests_per_minute)
        now = time.monotonic()
        self._request_timestamps = [t for t in self._request_timestamps if now - t < 60.0]
        if len(self._request_timestamps) >= limit:
            wait_for = 60.0 - (now - self._request_timestamps[0]) + 0.05
            if wait_for > 0:
                await asyncio.sleep(min(wait_for, 5.0))
        self._request_timestamps.append(time.monotonic())

    def _headers(self) -> dict[str, str]:
        headers = {
            "Accept": "application/json",
            "User-Agent": "CreaseLine-Backend/1.0",
        }
        if self.settings.sportscore_api_key:
            headers["X-RapidAPI-Key"] = self.settings.sportscore_api_key
        if self.settings.sportscore_rapidapi_host:
            headers["X-RapidAPI-Host"] = self.settings.sportscore_rapidapi_host
        return headers

    async def _get(self, path: str, params: Optional[dict[str, Any]] = None) -> dict[str, Any]:
        if not self.settings.sportscore_enabled:
            raise ProviderError("SportScore provider is disabled.", retryable=False)

        url = f"{self.settings.sportscore_base_url.rstrip('/')}{path}"
        last_exc: Optional[Exception] = None
        for attempt in range(self.settings.sportscore_max_retries):
            await self._respect_rate_limit()
            try:
                if self._client is not None:
                    resp = await self._client.get(
                        url,
                        params=params,
                        headers=self._headers(),
                        timeout=self.settings.sportscore_timeout_seconds,
                    )
                else:
                    async with httpx.AsyncClient(timeout=self.settings.sportscore_timeout_seconds) as client:
                        resp = await client.get(url, params=params, headers=self._headers())

                if resp.status_code in (401, 403):
                    raise ProviderAuthError(
                        f"SportScore auth/access error ({resp.status_code}): {resp.text[:200]}",
                        status_code=resp.status_code,
                        retryable=False,
                    )
                if resp.status_code == 429:
                    if attempt < self.settings.sportscore_max_retries - 1:
                        await asyncio.sleep(2 ** attempt)
                        continue
                    raise ProviderRateLimitError("SportScore rate limit exceeded.", status_code=429, retryable=True)
                if resp.status_code >= 500:
                    if attempt < self.settings.sportscore_max_retries - 1:
                        await asyncio.sleep(2 ** attempt)
                        continue
                    raise ProviderError(
                        f"SportScore server error {resp.status_code}",
                        status_code=resp.status_code,
                        retryable=True,
                    )
                if resp.status_code >= 400:
                    raise ProviderError(
                        f"SportScore HTTP {resp.status_code}: {resp.text[:200]}",
                        status_code=resp.status_code,
                        retryable=False,
                    )
                return resp.json()
            except (httpx.TimeoutException, httpx.NetworkError) as exc:
                last_exc = exc
                if attempt < self.settings.sportscore_max_retries - 1:
                    await asyncio.sleep(2 ** attempt)
                    continue
                raise ProviderError(f"SportScore network/timeout error: {exc}", retryable=True) from exc

        raise ProviderError(f"SportScore request failed: {last_exc}", retryable=True)

    async def health_check(self) -> dict[str, Any]:
        if not self.settings.sportscore_enabled:
            return {"configured": False, "reachable": False, "reason": "SPORTSCORE_ENABLED=false"}
        try:
            data = await self._get("/api/widget/matches/", params={"sport": "cricket", "limit": 1})
            return {
                "configured": True,
                "reachable": True,
                "updated": data.get("updated"),
                "sample_count": len(data.get("matches") or []),
            }
        except ProviderError as exc:
            return {"configured": True, "reachable": False, "reason": str(exc), "status_code": exc.status_code}

    def _parse_scorecard_innings(
        self, raw_innings: list[dict[str, Any]], home_name: str, away_name: str
    ) -> list[NormalizedInnings]:
        result: list[NormalizedInnings] = []
        for idx, inn in enumerate(raw_innings, start=1):
            batting_list = inn.get("batting") or []
            bowling_list = inn.get("bowling") or []
            wickets = sum(1 for b in batting_list if b.get("out"))
            runs = int(inn.get("batting_runs") or 0)
            balls = inn.get("batting_balls")
            overs = _format_overs_from_balls(int(balls)) if balls is not None else None
            team_name = home_name if idx % 2 == 1 else away_name

            entries: list[NormalizedScorecardEntry] = []
            for b_idx, b in enumerate(batting_list):
                sr_raw = b.get("sr")
                try:
                    sr_val = float(sr_raw) if sr_raw is not None else None
                except (TypeError, ValueError):
                    sr_val = None
                entries.append(
                    NormalizedScorecardEntry(
                        role="BATTING",
                        order_index=b_idx,
                        player_name=b.get("name") or "Batter",
                        runs=b.get("runs"),
                        balls=b.get("balls"),
                        fours=b.get("fours"),
                        sixes=b.get("sixes"),
                        strike_rate=sr_val,
                        dismissal_text=b.get("dismissal") or ("out" if b.get("out") else "not out"),
                    )
                )
            for bw_idx, bw in enumerate(bowling_list):
                econ_raw = bw.get("econ")
                try:
                    econ_val = float(econ_raw) if econ_raw is not None else None
                except (TypeError, ValueError):
                    econ_val = None
                entries.append(
                    NormalizedScorecardEntry(
                        role="BOWLING",
                        order_index=bw_idx,
                        player_name=bw.get("name") or "Bowler",
                        overs_bowled=str(bw.get("overs")) if bw.get("overs") is not None else None,
                        maidens=bw.get("maidens"),
                        runs_conceded=bw.get("runs"),
                        wickets_taken=bw.get("wickets"),
                        economy=econ_val,
                    )
                )

            result.append(
                NormalizedInnings(
                    innings_number=int(inn.get("inning") or idx),
                    batting_team_name=team_name,
                    runs=runs,
                    wickets=wickets,
                    overs=overs,
                    extras_json={"extras": inn.get("extras")} if inn.get("extras") is not None else None,
                    scorecard_entries=entries,
                )
            )
        return result

    def _normalize_item(self, item: dict[str, Any], retrieved_at: datetime, detail: Optional[dict[str, Any]] = None) -> NormalizedMatch:
        src = detail or item
        home = (src.get("home") or "Home Team").strip()
        away = (src.get("away") or "Away Team").strip()
        home_slug = src.get("home_slug") or ""
        away_slug = src.get("away_slug") or ""
        slug = _slug_from_url(src.get("url"), home_slug, away_slug)
        ext_id = str(src.get("id") or slug)

        status_text = src.get("status_text") or src.get("status") or "Scheduled"
        status = _map_sportscore_status(src.get("status"), status_text)

        raw_home_score = src.get("home_score")
        raw_away_score = src.get("away_score")
        team_a_score = str(raw_home_score) if raw_home_score not in (None, "", "-") else "Yet to bat"
        team_b_score = str(raw_away_score) if raw_away_score not in (None, "", "-") else "Yet to bat"

        innings_list: list[NormalizedInnings] = []
        sc = src.get("scorecard") or {}
        if isinstance(sc, dict) and sc.get("innings"):
            innings_list = self._parse_scorecard_innings(sc["innings"], home, away)
            if len(innings_list) >= 1:
                inn1 = innings_list[0]
                team_a_score = f"{inn1.runs}/{inn1.wickets}" + (f" ({inn1.overs})" if inn1.overs else "")
            if len(innings_list) >= 2:
                inn2 = innings_list[1]
                team_b_score = f"{inn2.runs}/{inn2.wickets}" + (f" ({inn2.overs})" if inn2.overs else "")

        comp = src.get("competition") or "International Cricket"
        start_dt = _parse_iso_dt(src.get("time"))
        rel_url = src.get("url")
        source_url = f"{self.settings.sportscore_base_url.rstrip('/')}{rel_url}" if rel_url else None

        return NormalizedMatch(
            source_provider=self.name,
            external_match_id=ext_id,
            title=f"{home} vs {away}",
            series_name=comp,
            series_external_id=src.get("competition_slug"),
            format="CRICKET",
            team_a_name=home,
            team_b_name=away,
            team_a_score=team_a_score,
            team_b_score=team_b_score,
            status=status,
            provider_state=src.get("status"),
            status_text=status_text,
            result_text=status_text if status == "COMPLETED" else None,
            start_time=start_dt,
            source_url=source_url,
            source_licence="SportScore Widget API",
            data_freshness="LIVE" if status == "LIVE" else "RECENT",
            data_availability="SCORECARD" if innings_list else "SUMMARY",
            retrieved_at=retrieved_at,
            innings=innings_list,
            raw_metadata={"slug": slug, "sportscore_id": src.get("id")},
        )

    async def fetch_match_detail_by_slug(
        self, slug: str, ttl_seconds: float = 60.0, signature: str = ""
    ) -> Optional[dict[str, Any]]:
        now = time.monotonic()
        cached = self._detail_cache.get(slug)
        if cached and cached[1] == signature and (now - cached[0]) < ttl_seconds:
            return cached[2]
        try:
            payload = await self._get("/api/widget/match/", params={"sport": "cricket", "slug": slug})
            match_obj = payload.get("match")
            if match_obj:
                self._detail_cache[slug] = (now, signature, match_obj)
            return match_obj
        except ProviderError as exc:
            logger.debug("Could not fetch SportScore detail for %s: %s", slug, exc)
            return None

    async def fetch_all_matches(
        self,
        limit: int = 50,
        enrich_live: bool = True,
        skip_detail_slugs: Optional[set[str]] = None,
    ) -> list[NormalizedMatch]:
        now = time.monotonic()
        if self._list_cache and (now - self._list_cache[0]) < 25.0:
            payload = self._list_cache[1]
        else:
            payload = await self._get("/api/widget/matches/", params={"sport": "cricket", "limit": limit})
            self._list_cache = (now, payload)

        retrieved_at = _parse_iso_dt(payload.get("updated")) or datetime.now(timezone.utc)
        raw_matches = payload.get("matches") or []
        skip_slugs = skip_detail_slugs or set()

        results: list[NormalizedMatch] = []
        for item in raw_matches:
            detail = None
            status_mapped = _map_sportscore_status(item.get("status"), item.get("status_text"))
            if enrich_live and status_mapped in ("LIVE", "COMPLETED"):
                slug = _slug_from_url(item.get("url"), item.get("home_slug", ""), item.get("away_slug", ""))
                if slug and slug not in skip_slugs:
                    sig = f"{item.get('status')}|{item.get('status_text')}|{item.get('home_score')}|{item.get('away_score')}"
                    ttl = 3600.0 if status_mapped == "COMPLETED" else 60.0
                    detail = await self.fetch_match_detail_by_slug(slug, ttl_seconds=ttl, signature=sig)
            results.append(self._normalize_item(item, retrieved_at=retrieved_at, detail=detail))
        return results

    async def fetch_live_matches(self) -> list[NormalizedMatch]:
        all_m = await self.fetch_all_matches(limit=50, enrich_live=True)
        return [m for m in all_m if m.status == "LIVE"]

    async def fetch_upcoming_fixtures(self, days: int = 14) -> list[NormalizedMatch]:
        all_m = await self.fetch_all_matches(limit=50, enrich_live=False)
        return [m for m in all_m if m.status == "UPCOMING"]

    async def fetch_match_scorecard(self, external_match_id: str) -> list[NormalizedInnings]:
        detail = await self.fetch_match_detail_by_slug(external_match_id)
        if not detail:
            return []
        sc = detail.get("scorecard") or {}
        if not isinstance(sc, dict) or not sc.get("innings"):
            return []
        return self._parse_scorecard_innings(
            sc["innings"],
            detail.get("home") or "Home Team",
            detail.get("away") or "Away Team",
        )
