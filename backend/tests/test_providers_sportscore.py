import json
from pathlib import Path

import httpx
import pytest

from app.config import Settings
from app.providers.base import ProviderError, ProviderRateLimitError
from app.providers.sportscore import SportScoreProvider

FIXTURE_PATH = Path(__file__).parent / "fixtures" / "sportscore_matches.json"


@pytest.mark.asyncio
async def test_fixture_sportscore_matches_and_scorecard_enrichment():
    """[FIXTURE] Stored SportScore matches payload + live scorecard enrichment."""
    fixture_data = json.loads(FIXTURE_PATH.read_text(encoding="utf-8"))

    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/api/widget/matches/":
            return httpx.Response(200, json=fixture_data)
        if request.url.path == "/api/widget/match/":
            slug = request.url.params.get("slug")
            if slug == "canada-vs-kuwait":
                return httpx.Response(
                    200,
                    json={
                        "sport": "cricket",
                        "match": {
                            "id": "8yomo3c6x6dem0j",
                            "home": "Kuwait",
                            "away": "Canada",
                            "status": "live",
                            "status_text": "1st innings (home)",
                            "time": "2026-12-05T03:15:00+00:00",
                            "competition": "ICC World Cup Qualifiers",
                            "competition_slug": "icc-world-cup-qualifiers",
                            "url": "/cricket/match/canada-vs-kuwait/",
                            "scorecard": {
                                "innings": [
                                    {
                                        "inning": 1,
                                        "batting_runs": 173,
                                        "batting_balls": 288,
                                        "extras": 24,
                                        "batting": [
                                            {"name": "Yuvraj Samra", "runs": 6, "balls": 9, "fours": 1, "sixes": 0, "sr": "66.67", "out": True, "dismissal": "c Clinto Anto b Mohamed Shafeeq"}
                                        ],
                                        "bowling": [
                                            {"name": "Mohamed Shafeeq", "overs": 9, "maidens": 1, "runs": 50, "wickets": 3, "econ": "5.56"}
                                        ],
                                    }
                                ]
                            },
                        },
                    },
                )
            return httpx.Response(404, json={"error": "not found"})
        return httpx.Response(404)

    async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as mock_client:
        provider = SportScoreProvider(settings=Settings(sportscore_enabled=True), client=mock_client)
        live = await provider.fetch_live_matches()
        upcoming = await provider.fetch_upcoming_fixtures()

    assert len(live) == 1
    assert live[0].external_match_id == "8yomo3c6x6dem0j"
    assert live[0].team_a_score == "173/1 (48)"
    assert live[0].data_availability == "SCORECARD"
    assert len(upcoming) == 1
    assert upcoming[0].status == "UPCOMING"
    assert upcoming[0].team_a_score == "Yet to bat"


@pytest.mark.asyncio
async def test_mock_sportscore_timeout_5xx_recovery_and_429():
    """[MOCK] Retry and recovery on ReadTimeout -> 503 -> 200, and 429 exhaustion."""
    attempts = 0

    def handler_recover(_req: httpx.Request) -> httpx.Response:
        nonlocal attempts
        attempts += 1
        if attempts == 1:
            raise httpx.ReadTimeout("timeout")
        if attempts == 2:
            return httpx.Response(503, json={"error": "unavailable"})
        return httpx.Response(200, json={"sport": "cricket", "count": 0, "matches": []})

    async with httpx.AsyncClient(transport=httpx.MockTransport(handler_recover)) as mock_client:
        provider = SportScoreProvider(settings=Settings(sportscore_max_retries=3), client=mock_client)
        res = await provider.fetch_live_matches()
    assert res == []
    assert attempts == 3

    def handler_429(_req: httpx.Request) -> httpx.Response:
        return httpx.Response(429, json={"error": "rate limited"})

    async with httpx.AsyncClient(transport=httpx.MockTransport(handler_429)) as mock_client:
        provider = SportScoreProvider(settings=Settings(sportscore_max_retries=2), client=mock_client)
        with pytest.raises(ProviderRateLimitError):
            await provider.fetch_live_matches()


@pytest.mark.asyncio
async def test_live_sportscore_api_connectivity_and_data():
    """[LIVE] Actual live HTTP call to SportScore API (non-mocked)."""
    provider = SportScoreProvider(settings=Settings(sportscore_enabled=True, sportscore_timeout_seconds=10.0))
    health = await provider.health_check()
    assert health["configured"] is True
    assert health["reachable"] is True

    matches = await provider.fetch_all_matches(limit=15, enrich_live=True)
    assert len(matches) > 0
    for m in matches:
        assert m.source_provider == "sportscore"
        assert m.external_match_id
        assert m.status in {"LIVE", "UPCOMING", "COMPLETED", "ABANDONED", "POSTPONED", "CANCELLED"}


@pytest.mark.asyncio
async def test_mock_sportscore_caching_and_skip_detail_slugs():
    """[MOCK] Repeated polls within TTL and skip_detail_slugs avoid duplicate HTTP calls."""
    fixture_data = json.loads(FIXTURE_PATH.read_text(encoding="utf-8"))
    http_calls = []

    def handler(request: httpx.Request) -> httpx.Response:
        http_calls.append(request.url.path)
        if request.url.path == "/api/widget/matches/":
            return httpx.Response(200, json=fixture_data)
        return httpx.Response(200, json={"sport": "cricket", "match": {"id": "m1", "home": "A", "away": "B"}})

    async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as mock_client:
        provider = SportScoreProvider(settings=Settings(sportscore_enabled=True), client=mock_client)
        await provider.fetch_all_matches(enrich_live=True, skip_detail_slugs={"jersey-vs-united-arab-emirates"})
        # Second call within 25s list TTL + 60s detail TTL should make 0 additional HTTP requests
        await provider.fetch_all_matches(enrich_live=True, skip_detail_slugs={"jersey-vs-united-arab-emirates"})

    # Only 1 list call + 1 detail call (canada-vs-kuwait); jersey-vs-united-arab-emirates skipped
    assert http_calls == ["/api/widget/matches/", "/api/widget/match/"]
