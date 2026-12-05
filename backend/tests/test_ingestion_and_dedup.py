from datetime import datetime, timezone
from sqlalchemy import func, select

from app.models import Match
from app.providers.base import NormalizedMatch, NormalizedStandingRow
from app.services.ingestion import upsert_match, upsert_standings


def _sample_match(status="LIVE", score_a="120/2 (14.0)") -> NormalizedMatch:
    return NormalizedMatch(
        source_provider="opencricket",
        external_match_id="ext_999",
        title="India vs England",
        series_name="India vs England T20I",
        series_external_id="ind_eng_2026",
        format="T20",
        team_a_name="India",
        team_b_name="England",
        team_a_score=score_a,
        team_b_score="Yet to bat",
        status=status,
        status_text="India batting",
        start_time=datetime(2026, 12, 5, 14, 0, tzinfo=timezone.utc),
    )


def test_idempotent_upsert_prevents_duplicates_and_tracks_updates(db_session):
    m1, changed1 = upsert_match(db_session, _sample_match())
    db_session.commit()
    assert m1 is not None and changed1 is True

    # Same external ID with updated score should update existing row, not insert duplicate
    m2, changed2 = upsert_match(db_session, _sample_match(score_a="132/2 (15.0)"))
    db_session.commit()
    assert m2.id == m1.id
    assert changed2 is True
    assert m2.team_a_score == "132/2 (15.0)"
    assert db_session.scalar(select(func.count(Match.id))) == 1


def test_standings_upsert(db_session):
    rows = [
        NormalizedStandingRow(group_name="Group A", position=1, team_name="India", played=3, won=3, lost=0, nrr=1.45, points=6),
        NormalizedStandingRow(group_name="Group A", position=2, team_name="Australia", played=3, won=2, lost=1, nrr=0.55, points=4),
    ]
    count = upsert_standings(db_session, "opencricket", "icc_t20", "ICC T20 World Cup", rows, season="2026")
    db_session.commit()
    assert count == 2
