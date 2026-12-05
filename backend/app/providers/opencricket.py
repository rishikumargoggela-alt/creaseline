import asyncio
import logging
import time
from datetime import datetime, timedelta, timezone
from typing import Any, Optional

import httpx

from app.config import Settings, get_settings
from app.providers.base import (
    CricketDataProvider,
    NormalizedCompetition,
    NormalizedDelivery,
    NormalizedInnings,
    NormalizedMatch,
    NormalizedScorecardEntry,
    NormalizedStandingRow,
    ProviderAuthError,
    ProviderCapabilities,
    ProviderError,
    ProviderRateLimitError,
)

logger = logging.getLogger(__name__)


def _parse_dt(val: Optional[str]) -> Optional[datetime]:
    if not val:
        return None
    try:
        cleaned = val.replace("Z", "+00:00")
        dt = datetime.fromisoformat(cleaned)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt
    except ValueError:
        try:
            return datetime.strptime(val[:10], "%Y-%m-%d").replace(tzinfo=timezone.utc)
        except ValueError:
            return None


def _map_live_status(state: Optional[str], status_text: Optional[str]) -> str:
    s = (state or "").lower()
    st = (status_text or "").lower()
    if any(k in s or k in st for k in ("abandon", "no result")):
        return "ABANDONED"
    if "postpon" in s or "postpon" in st:
        return "POSTPONED"
    if "cancel" in s or "cancel" in st:
        return "CANCELLED"
    if s in ("in_progress", "live", "innings_break", "stumps", "tea", "lunch", "rain", "delay"):
        return "LIVE"
    if s in ("complete", "completed", "result", "finished", "final"):
        return "RESULT"
    if s in ("pre", "scheduled", "upcoming", "fixture"):
        return "UPCOMING"
    return "LIVE" if "live" in st else "UPCOMING"


class OpenCricketProvider(CricketDataProvider):
    """Adapter for OpenCricket API v1 (https://opencricketapi.com/openapi.json)."""

    name = "opencricket"

    def __init__(self, settings: Optional[Settings] = None, client: Optional[httpx.AsyncClient] = None):
        self.settings = settings or get_settings()
        self._client = client
        self._request_timestamps: list[float] = []

    def capabilities(self) -> ProviderCapabilities:
        plan = self.settings.opencricket_plan.lower()
        paid = plan in {"developer", "pro", "enterprise"}
        return ProviderCapabilities(
            supports_live=self.settings.has_opencricket_key and paid,
            supports_fixtures=self.settings.has_opencricket_key and paid,
            supports_historical=self.settings.has_opencricket_key,
            supports_scorecards=self.settings.has_opencricket_key,
            supports_deliveries=self.settings.has_opencricket_key and paid,
            supports_standings=self.settings.has_opencricket_key,
            requires_api_key=True,
            licence_notice="OpenCricket API (Cricsheet historical + ESPN live/fixtures where licensed)",
        )

    async def _respect_rate_limit(self) -> None:
        limit = max(1, self.settings.opencricket_requests_per_minute)
        now = time.monotonic()
        self._request_timestamps = [t for t in self._request_timestamps if now - t < 60.0]
        if len(self._request_timestamps) >= limit:
            wait_for = 60.0 - (now - self._request_timestamps[0]) + 0.05
            if wait_for > 0:
                await asyncio.sleep(min(wait_for, 5.0))
        self._request_timestamps.append(time.monotonic())

    async def _get(self, path: str, params: Optional[dict[str, Any]] = None) -> dict[str, Any]:
        if not self.settings.has_opencricket_key:
            raise ProviderAuthError(
                "OPENCRICKET_API_KEY is not configured in environment.",
                status_code=401,
                retryable=False,
            )

        url = f"{self.settings.opencricket_base_url.rstrip('/')}{path}"
        headers = {
            "Authorization": f"Bearer {self.settings.opencricket_api_key}",
            "Accept": "application/json",
            "User-Agent": "CreaseLine-Backend/1.0",
        }

        last_exc: Optional[Exception] = None
        for attempt in range(self.settings.opencricket_max_retries):
            await self._respect_rate_limit()
            try:
                if self._client is not None:
                    resp = await self._client.get(url, params=params, headers=headers, timeout=self.settings.opencricket_timeout_seconds)
                else:
                    async with httpx.AsyncClient(timeout=self.settings.opencricket_timeout_seconds) as client:
                        resp = await client.get(url, params=params, headers=headers)

                if resp.status_code in (401, 403):
                    msg = resp.text[:300]
                    raise ProviderAuthError(f"OpenCricket auth/plan error ({resp.status_code}): {msg}", status_code=resp.status_code, retryable=False)
                if resp.status_code == 429:
                    if attempt < self.settings.opencricket_max_retries - 1:
                        await asyncio.sleep(2 ** attempt)
                        continue
                    raise ProviderRateLimitError("OpenCricket rate limit or monthly quota exceeded.", status_code=429, retryable=True)
                if resp.status_code >= 500:
                    if attempt < self.settings.opencricket_max_retries - 1:
                        await asyncio.sleep(2 ** attempt)
                        continue
                    raise ProviderError(f"OpenCricket server error {resp.status_code}", status_code=resp.status_code, retryable=True)
                if resp.status_code >= 400:
                    raise ProviderError(f"OpenCricket HTTP {resp.status_code}: {resp.text[:300]}", status_code=resp.status_code, retryable=False)

                return resp.json()
            except (httpx.TimeoutException, httpx.NetworkError) as exc:
                last_exc = exc
                if attempt < self.settings.opencricket_max_retries - 1:
                    await asyncio.sleep(2 ** attempt)
                    continue
                raise ProviderError(f"OpenCricket network/timeout error: {exc}", retryable=True) from exc

        raise ProviderError(f"OpenCricket request failed: {last_exc}", retryable=True)

    async def health_check(self) -> dict[str, Any]:
        if not self.settings.has_opencricket_key:
            return {"configured": False, "reachable": False, "reason": "OPENCRICKET_API_KEY not set"}
        try:
            data = await self._get("/v1/competitions", params={"group": "icc"})
            return {"configured": True, "reachable": True, "competitions_sample": len(data.get("data", []))}
        except ProviderError as exc:
            return {"configured": True, "reachable": False, "reason": str(exc), "status_code": exc.status_code}

    def _normalize_live_item(self, item: dict[str, Any]) -> NormalizedMatch:
        teams = item.get("teams") or []
        t1 = teams[0] if len(teams) > 0 else {}
        t2 = teams[1] if len(teams) > 1 else {}
        comp = item.get("competition") or {}
        venue = item.get("venue") or {}
        comp_name = comp.get("name") if isinstance(comp, dict) else str(comp or "International Cricket")
        status_text = item.get("summary") or item.get("status") or "Live"
        status = _map_live_status(item.get("state"), status_text)

        return NormalizedMatch(
            source_provider=self.name,
            external_match_id=str(item.get("id") or item.get("source_id")),
            title=item.get("title") or f"{t1.get('name', 'Team A')} vs {t2.get('name', 'Team B')}",
            series_name=comp_name,
            series_external_id=str(comp.get("id")) if isinstance(comp, dict) and comp.get("id") else None,
            format=(item.get("format") or "T20").upper(),
            team_a_name=t1.get("name") or "Team A",
            team_b_name=t2.get("name") or "Team B",
            team_a_short=t1.get("abbreviation"),
            team_b_short=t2.get("abbreviation"),
            team_a_score=t1.get("score") or "Yet to bat",
            team_b_score=t2.get("score") or "Yet to bat",
            venue_name=venue.get("name") if isinstance(venue, dict) else None,
            city=venue.get("city") if isinstance(venue, dict) else None,
            status=status,
            provider_state=item.get("state"),
            status_text=status_text,
            result_text=status_text if status == "RESULT" else None,
            toss_text=item.get("toss"),
            start_time=_parse_dt(item.get("start")),
            end_time=_parse_dt(item.get("end")),
            source_url=f"{self.settings.opencricket_base_url}/v1/live/{item.get('id')}",
            source_licence="OpenCricket API",
            data_freshness="LIVE" if status == "LIVE" else "RECENT",
            data_availability="SUMMARY",
            raw_metadata=item,
        )

    def _normalize_match_item(self, item: dict[str, Any]) -> NormalizedMatch:
        teams = item.get("teams") or []
        t1 = teams[0] if len(teams) > 0 else {}
        t2 = teams[1] if len(teams) > 1 else {}
        comp = item.get("competition") or {}
        venue = item.get("venue") or {}
        innings_raw = item.get("innings") or []
        comp_name = comp.get("name") if isinstance(comp, dict) else str(comp or "International Cricket")

        t1_score = None
        t2_score = None
        innings_list: list[NormalizedInnings] = []
        for idx, inn in enumerate(innings_raw, start=1):
            team_name = inn.get("team") or inn.get("team_name") or (t1.get("name") if idx % 2 == 1 else t2.get("name")) or "Team"
            runs = int(inn.get("runs") or 0)
            wickets = int(inn.get("wickets") or 0)
            overs = str(inn.get("overs")) if inn.get("overs") is not None else None
            score_str = f"{runs}/{wickets}" + (f" ({overs})" if overs else "")
            if t1.get("name") and team_name.lower() == t1["name"].lower() and t1_score is None:
                t1_score = score_str
            elif t2.get("name") and team_name.lower() == t2["name"].lower() and t2_score is None:
                t2_score = score_str
            innings_list.append(
                NormalizedInnings(
                    innings_number=int(inn.get("innings") or idx),
                    batting_team_name=team_name,
                    runs=runs,
                    wickets=wickets,
                    overs=overs,
                    declared=bool(inn.get("declared", False)),
                    super_over=bool(inn.get("super_over", False)),
                )
            )

        result_text = item.get("result")
        status = "RESULT" if result_text or item.get("winner_id") else "UPCOMING"
        source_meta = item.get("source") or {}

        return NormalizedMatch(
            source_provider=self.name,
            external_match_id=str(item.get("id")),
            title=f"{t1.get('name', 'Team A')} vs {t2.get('name', 'Team B')}",
            series_name=comp_name,
            series_external_id=str(comp.get("id")) if isinstance(comp, dict) and comp.get("id") else None,
            season=str(item.get("season")) if item.get("season") else None,
            stage=item.get("stage"),
            format=(item.get("format") or "T20").upper(),
            gender=item.get("gender"),
            team_a_name=t1.get("name") or "Team A",
            team_b_name=t2.get("name") or "Team B",
            team_a_short=t1.get("abbreviation"),
            team_b_short=t2.get("abbreviation"),
            team_a_score=t1_score or "Yet to bat",
            team_b_score=t2_score or "Yet to bat",
            venue_name=venue.get("name") if isinstance(venue, dict) else None,
            city=venue.get("city") if isinstance(venue, dict) else None,
            status=status,
            status_text=result_text or "Completed",
            result_text=result_text,
            start_time=_parse_dt(item.get("date")),
            end_time=_parse_dt(item.get("end_date")),
            source_url=source_meta.get("url") if isinstance(source_meta, dict) else None,
            source_licence=source_meta.get("licence") if isinstance(source_meta, dict) else "OpenCricket API",
            data_freshness="HISTORICAL" if status == "RESULT" else "RECENT",
            data_availability="SUMMARY",
            innings=innings_list,
            raw_metadata=item,
        )

    async def fetch_live_matches(self) -> list[NormalizedMatch]:
        payload = await self._get("/v1/live")
        items = payload.get("data") or []
        return [self._normalize_live_item(item) for item in items]

    async def fetch_upcoming_fixtures(self, days: int = 14) -> list[NormalizedMatch]:
        today = datetime.now(timezone.utc).date()
        end = today + timedelta(days=min(max(days, 1), 14))
        payload = await self._get("/v1/fixtures", params={"from": today.isoformat(), "to": end.isoformat()})
        items = payload.get("data") or []
        matches = []
        for item in items:
            m = self._normalize_live_item(item)
            if m.status == "LIVE":
                m.status = "UPCOMING"
            m.data_freshness = "RECENT"
            matches.append(m)
        return matches

    async def fetch_historical_matches(self, limit: int = 50, cursor: Optional[str] = None) -> tuple[list[NormalizedMatch], Optional[str]]:
        params: dict[str, Any] = {"limit": min(max(limit, 1), 100)}
        if cursor:
            params["cursor"] = cursor
        payload = await self._get("/v1/matches", params=params)
        items = payload.get("data") or []
        meta = payload.get("meta") or {}
        next_cursor = meta.get("next_cursor") or meta.get("cursor")
        return [self._normalize_match_item(item) for item in items], next_cursor

    async def fetch_match_scorecard(self, external_match_id: str) -> list[NormalizedInnings]:
        payload = await self._get(f"/v1/matches/{external_match_id}/scorecard")
        items = payload.get("data") or []
        result: list[NormalizedInnings] = []
        for idx, inn in enumerate(items, start=1):
            total = inn.get("total") or {}
            entries: list[NormalizedScorecardEntry] = []
            for b_idx, bat in enumerate(inn.get("batting") or []):
                dismissal = bat.get("dismissal") or {}
                dismissal_text = dismissal.get("text") if isinstance(dismissal, dict) else (str(dismissal) if dismissal else "not out")
                entries.append(
                    NormalizedScorecardEntry(
                        role="BATTING",
                        order_index=b_idx,
                        player_name=bat.get("name") or bat.get("player") or "Batter",
                        runs=bat.get("runs"),
                        balls=bat.get("balls"),
                        fours=bat.get("fours"),
                        sixes=bat.get("sixes"),
                        strike_rate=bat.get("strike_rate"),
                        dismissal_text=dismissal_text,
                    )
                )
            for bw_idx, bowl in enumerate(inn.get("bowling") or []):
                entries.append(
                    NormalizedScorecardEntry(
                        role="BOWLING",
                        order_index=bw_idx,
                        player_name=bowl.get("name") or bowl.get("player") or "Bowler",
                        overs_bowled=str(bowl.get("overs")) if bowl.get("overs") is not None else None,
                        maidens=bowl.get("maidens"),
                        runs_conceded=bowl.get("runs"),
                        wickets_taken=bowl.get("wickets"),
                        economy=bowl.get("economy"),
                    )
                )
            runs = int(total.get("runs") or 0)
            wickets = int(total.get("wickets") or 0)
            overs = str(total.get("overs")) if total.get("overs") is not None else None
            result.append(
                NormalizedInnings(
                    innings_number=int(inn.get("innings") or idx),
                    batting_team_name=inn.get("team") or "Team",
                    runs=runs,
                    wickets=wickets,
                    overs=overs,
                    declared=bool(inn.get("declared", False)),
                    super_over=bool(inn.get("super_over", False)),
                    extras_json=inn.get("extras"),
                    fall_of_wickets_json=inn.get("fall_of_wickets"),
                    scorecard_entries=entries,
                )
            )
        return result

    async def fetch_competitions(self) -> list[NormalizedCompetition]:
        payload = await self._get("/v1/competitions")
        items = payload.get("data") or []
        return [
            NormalizedCompetition(
                source_provider=self.name,
                external_id=str(item.get("id")),
                name=item.get("name") or "Competition",
                format=item.get("format"),
                gender=item.get("gender"),
                group_name=item.get("group"),
            )
            for item in items
        ]

    async def fetch_standings(self, competition_external_id: str, season: Optional[str] = None) -> list[NormalizedStandingRow]:
        params = {"season": season} if season else None
        payload = await self._get(f"/v1/competitions/{competition_external_id}/standings", params=params)
        groups = payload.get("data") or []
        rows: list[NormalizedStandingRow] = []
        for grp in groups:
            g_name = grp.get("group") or "Overall"
            for idx, r in enumerate(grp.get("table") or [], start=1):
                rows.append(
                    NormalizedStandingRow(
                        group_name=g_name,
                        position=int(r.get("position") or idx),
                        team_name=r.get("team") or r.get("team_name") or "Team",
                        played=int(r.get("played") or 0),
                        won=int(r.get("won") or 0),
                        lost=int(r.get("lost") or 0),
                        tied=int(r.get("tied") or 0),
                        no_result=int(r.get("no_result") or 0),
                        nrr=float(r["nrr"]) if r.get("nrr") is not None else None,
                        points=int(r.get("points") or 0),
                    )
                )
        return rows

    async def fetch_live_match_detail(self, external_match_id: str) -> dict[str, Any]:
        """GET /v1/live/{id} — live match centre (batters, bowlers, last 18 balls)."""
        payload = await self._get(f"/v1/live/{external_match_id}")
        return payload.get("data") or {}

    async def fetch_match_detail(self, external_match_id: str) -> NormalizedMatch:
        """GET /v1/matches/{id} — detailed match summary."""
        payload = await self._get(f"/v1/matches/{external_match_id}")
        return self._normalize_match_item(payload.get("data") or {})

    async def fetch_match_deliveries(
        self,
        external_match_id: str,
        innings: Optional[int] = None,
        cursor: Optional[str] = None,
    ) -> tuple[list[NormalizedDelivery], Optional[str]]:
        """GET /v1/matches/{id}/deliveries — cursor-paginated ball-by-ball deliveries."""
        params: dict[str, Any] = {}
        if innings is not None:
            params["innings"] = innings
        if cursor:
            params["cursor"] = cursor
        payload = await self._get(f"/v1/matches/{external_match_id}/deliveries", params=params or None)
        items = payload.get("data") or []
        meta = payload.get("meta") or {}
        next_cursor = meta.get("next_cursor") or meta.get("cursor")
        deliveries = [
            NormalizedDelivery(
                innings_number=int(d.get("innings") or 1),
                over_number=int(d.get("over") or 0),
                ball_number=int(d.get("ball") or 0),
                batter_name=d.get("batter") or "Batter",
                bowler_name=d.get("bowler") or "Bowler",
                non_striker_name=d.get("non_striker"),
                runs_batter=int(d.get("runs_batter") or 0),
                runs_extras=int(d.get("runs_extras") or 0),
                runs_total=int(d.get("runs_total") or 0),
                extras_type=d.get("extras_type"),
                wicket_kind=d.get("wicket_kind"),
                player_out=d.get("player_out"),
            )
            for d in items
        ]
        return deliveries, next_cursor

    async def fetch_team_profile(self, team_id: str) -> dict[str, Any]:
        """GET /v1/teams/{id}"""
        payload = await self._get(f"/v1/teams/{team_id}")
        return payload.get("data") or {}

    async def fetch_player_profile(self, player_id: str) -> dict[str, Any]:
        """GET /v1/players/{id}"""
        payload = await self._get(f"/v1/players/{player_id}")
        return payload.get("data") or {}

    async def fetch_venue_profile(self, venue_id: str) -> dict[str, Any]:
        """GET /v1/venues/{id}"""
        payload = await self._get(f"/v1/venues/{venue_id}")
        return payload.get("data") or {}
