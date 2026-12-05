from app.providers.cricsheet import parse_cricsheet_match
from app.providers.base import NormalizedMatch, NormalizedStandingRow
from app.services.ingestion import upsert_match, upsert_standings
from tests.test_providers_cricsheet import SAMPLE_CRICSHEET_JSON


def test_api_endpoints_end_to_end(client, db_session):
    # Seed one historical Cricsheet match and one upcoming fixture + standings
    hist = parse_cricsheet_match(SAMPLE_CRICSHEET_JSON, external_id="cs_api_1")
    m_hist, _ = upsert_match(db_session, hist)

    upcoming = NormalizedMatch(
        source_provider="opencricket",
        external_match_id="oc_up_1",
        title="Australia vs New Zealand",
        series_name="Trans-Tasman Trophy",
        series_external_id="tt_2026",
        format="ODI",
        team_a_name="Australia",
        team_b_name="New Zealand",
        status="UPCOMING",
        status_text="Scheduled",
    )
    upsert_match(db_session, upcoming)
    upsert_standings(
        db_session,
        "opencricket",
        "tt_2026",
        "Trans-Tasman Trophy",
        [NormalizedStandingRow(group_name="Overall", position=1, team_name="Australia", played=1, won=1, lost=0, nrr=0.8, points=2)],
    )
    db_session.commit()

    assert client.get("/api/health").status_code == 200
    assert client.get("/api/data-status").json()["counts"]["total_matches"] == 2
    assert client.get("/api/sync-status").status_code == 200

    res_all = client.get("/api/matches").json()
    assert res_all["meta"]["total"] == 2

    res_hist = client.get("/api/history").json()
    assert res_hist["meta"]["total"] == 1
    assert res_hist["data"][0]["source_provider"] == "cricsheet"

    res_comp = client.get("/api/matches/completed").json()
    assert res_comp["meta"]["total"] == 1

    res_fix = client.get("/api/fixtures").json()
    assert res_fix["meta"]["total"] == 1
    assert res_fix["data"][0]["status"] == "UPCOMING"

    sc = client.get(f"/api/matches/{m_hist.id}/scorecard").json()
    assert len(sc["data"]["innings"]) == 1

    series_list = client.get("/api/series").json()["data"]
    with_standings = [s for s in series_list if s["has_standings"]]
    assert len(with_standings) == 1
    standings = client.get(f"/api/series/{with_standings[0]['id']}/standings").json()
    assert standings["data"]["rows"][0]["team"] == "Australia"

    assert client.get("/api/players").json()["meta"]["total"] >= 1
    assert client.get("/api/teams").json()["meta"]["total"] >= 2
    assert client.get("/api/matches/nonexistent-id").status_code == 404
