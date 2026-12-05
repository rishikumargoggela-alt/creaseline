import json
import httpx
import pytest

from app.config import Settings
from app.providers.base import ProviderAuthError, ProviderRateLimitError
from app.providers.opencricket import OpenCricketProvider


@pytest.mark.asyncio
async def test_opencricket_missing_key_raises_auth_error():
    settings = Settings(opencricket_api_key="")
    provider = OpenCricketProvider(settings=settings)
    with pytest.raises(ProviderAuthError):
        await provider.fetch_live_matches()


@pytest.mark.asyncio
async def test_opencricket_live_and_fixtures_parsing_mocked():
    def handler(request: httpx.Request) -> httpx.Response:
        assert request.headers.get("Authorization") == "Bearer oc_live_test_key"
        if request.url.path == "/v1/live":
            return httpx.Response(
                200,
                json={
                    "data": [
                        {
                            "id": "oc_m_1",
                            "competition": {"id": "icc_wc", "name": "ICC World Cup"},
                            "title": "India vs Australia",
                            "format": "ODI",
                            "state": "in_progress",
                            "summary": "India need 45 runs in 30 balls",
                            "venue": {"name": "MCG", "city": "Melbourne"},
                            "teams": [
                                {"name": "India", "abbreviation": "IND", "score": "240/4 (45.0)"},
                                {"name": "Australia", "abbreviation": "AUS", "score": "284/8 (50.0)"},
                            ],
                        }
                    ]
                },
            )
        if request.url.path == "/v1/fixtures":
            return httpx.Response(
                200,
                json={
                    "data": [
                        {
                            "id": "oc_f_1",
                            "competition": {"id": "ipl_2026", "name": "IPL 2026"},
                            "format": "T20",
                            "state": "pre",
                            "summary": "Starts at 19:30 IST",
                            "start": "2026-12-10T14:00:00Z",
                            "teams": [{"name": "RCB"}, {"name": "CSK"}],
                        }
                    ]
                },
            )
        return httpx.Response(404, json={"error": "not found"})

    async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as mock_client:
        settings = Settings(opencricket_api_key="oc_live_test_key", opencricket_plan="developer")
        provider = OpenCricketProvider(settings=settings, client=mock_client)
        live = await provider.fetch_live_matches()
        fixtures = await provider.fetch_upcoming_fixtures()

    assert len(live) == 1
    assert live[0].status == "LIVE"
    assert live[0].team_a_score == "240/4 (45.0)"
    assert len(fixtures) == 1
    assert fixtures[0].status == "UPCOMING"


@pytest.mark.asyncio
async def test_opencricket_rate_limit_retries_and_raises():
    calls = 0

    def handler(_request: httpx.Request) -> httpx.Response:
        nonlocal calls
        calls += 1
        return httpx.Response(429, json={"error": {"code": "rate_limited"}})

    async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as mock_client:
        settings = Settings(opencricket_api_key="oc_live_test_key", opencricket_max_retries=2)
        provider = OpenCricketProvider(settings=settings, client=mock_client)
        with pytest.raises(ProviderRateLimitError):
            await provider.fetch_live_matches()

    assert calls == 2


@pytest.mark.asyncio
async def test_opencricket_timeout_and_5xx_retry_recovery():
    attempts = 0

    def handler(_request: httpx.Request) -> httpx.Response:
        nonlocal attempts
        attempts += 1
        if attempts == 1:
            raise httpx.ReadTimeout("simulated timeout")
        if attempts == 2:
            return httpx.Response(503, json={"error": "upstream unavailable"})
        return httpx.Response(200, json={"data": []})

    async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as mock_client:
        settings = Settings(opencricket_api_key="oc_live_test_key", opencricket_plan="developer", opencricket_max_retries=3)
        provider = OpenCricketProvider(settings=settings, client=mock_client)
        result = await provider.fetch_live_matches()

    assert result == []
    assert attempts == 3


@pytest.mark.asyncio
async def test_opencricket_extended_endpoints_mocked():
    """[MOCK] Verify /v1/live/{id}, /v1/matches/{id}, /v1/matches/{id}/deliveries, teams, players, venues."""
    def handler(request: httpx.Request) -> httpx.Response:
        p = request.url.path
        if p == "/v1/live/m1":
            return httpx.Response(200, json={"data": {"id": "m1", "state": "in_progress"}})
        if p == "/v1/matches/m1":
            return httpx.Response(
                200,
                json={
                    "data": {
                        "id": "m1",
                        "format": "T20",
                        "teams": [{"name": "India"}, {"name": "Australia"}],
                        "result": "India won by 5 runs",
                    }
                },
            )
        if p == "/v1/matches/m1/deliveries":
            return httpx.Response(
                200,
                json={
                    "data": [{"innings": 1, "over": 0, "ball": 1, "batter": "Rohit", "bowler": "Starc", "runs_batter": 4, "runs_total": 4}],
                    "meta": {"next_cursor": "cur_2"},
                },
            )
        if p == "/v1/teams/ind":
            return httpx.Response(200, json={"data": {"id": "ind", "name": "India"}})
        if p == "/v1/players/vk":
            return httpx.Response(200, json={"data": {"id": "vk", "name": "Virat Kohli"}})
        if p == "/v1/venues/mcg":
            return httpx.Response(200, json={"data": {"id": "mcg", "name": "Melbourne Cricket Ground"}})
        return httpx.Response(404)

    async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as mock_client:
        provider = OpenCricketProvider(settings=Settings(opencricket_api_key="oc_live_test"), client=mock_client)
        live_detail = await provider.fetch_live_match_detail("m1")
        match_detail = await provider.fetch_match_detail("m1")
        deliveries, next_cur = await provider.fetch_match_deliveries("m1")
        team = await provider.fetch_team_profile("ind")
        player = await provider.fetch_player_profile("vk")
        venue = await provider.fetch_venue_profile("mcg")

    assert live_detail["id"] == "m1"
    assert match_detail.result_text == "India won by 5 runs"
    assert len(deliveries) == 1 and deliveries[0].runs_batter == 4 and next_cur == "cur_2"
    assert team["name"] == "India"
    assert player["name"] == "Virat Kohli"
    assert venue["name"] == "Melbourne Cricket Ground"
