from datetime import datetime, timezone
import pytest
from sqlalchemy import func, select

from app.models import Match
from app.providers.base import NormalizedMatch
from app.providers.cricsheet import parse_cricsheet_match
from app.services.ingestion import upsert_match
from tests.test_providers_cricsheet import SAMPLE_CRICSHEET_JSON


def test_lifecycle_upcoming_live_completed_and_historical_reconciliation(db_session):
    """[MOCK] Verify UPCOMING -> LIVE -> COMPLETED -> HISTORICAL (Cricsheet) without overwriting BALL_BY_BALL."""
    match_dt = datetime(2026, 3, 15, 14, 0, tzinfo=timezone.utc)

    # 1. UPCOMING from SportScore
    up = NormalizedMatch(
        source_provider="sportscore",
        external_match_id="ss_ipl_final",
        title="Mumbai Indians vs Chennai Super Kings",
        series_name="Indian Premier League",
        format="T20",
        team_a_name="Mumbai Indians",
        team_b_name="Chennai Super Kings",
        status="UPCOMING",
        status_text="Scheduled",
        start_time=match_dt,
    )
    m1, _ = upsert_match(db_session, up)
    db_session.commit()
    assert m1.status == "UPCOMING"

    # 2. LIVE from SportScore
    live = NormalizedMatch(
        source_provider="sportscore",
        external_match_id="ss_ipl_final",
        title="Mumbai Indians vs Chennai Super Kings",
        series_name="Indian Premier League",
        format="T20",
        team_a_name="Mumbai Indians",
        team_b_name="Chennai Super Kings",
        team_a_score="180/4 (19.0)",
        status="LIVE",
        status_text="1st innings",
        start_time=match_dt,
    )
    m2, _ = upsert_match(db_session, live)
    db_session.commit()
    assert m2.id == m1.id
    assert m2.status == "LIVE"

    # 3. COMPLETED from SportScore
    comp = NormalizedMatch(
        source_provider="sportscore",
        external_match_id="ss_ipl_final",
        title="Mumbai Indians vs Chennai Super Kings",
        series_name="Indian Premier League",
        format="T20",
        team_a_name="Mumbai Indians",
        team_b_name="Chennai Super Kings",
        team_a_score="195/5 (20.0)",
        team_b_score="183/8 (20.0)",
        status="COMPLETED",
        status_text="Finished",
        start_time=match_dt,
    )
    m3, _ = upsert_match(db_session, comp)
    db_session.commit()
    assert m3.id == m1.id
    assert m3.status == "COMPLETED"

    # 4. HISTORICAL (BALL_BY_BALL) from Cricsheet reconciles onto the same match via canonical_key
    cs = parse_cricsheet_match(SAMPLE_CRICSHEET_JSON, external_id="cs_ipl_final")
    m4, _ = upsert_match(db_session, cs)
    db_session.commit()
    assert m4.id == m1.id
    assert m4.data_availability == "BALL_BY_BALL"
    assert db_session.scalar(select(func.count(Match.id))) == 1

    # 5. Late SportScore update must NOT overwrite BALL_BY_BALL Cricsheet record
    m5, changed = upsert_match(db_session, comp)
    db_session.commit()
    assert m5.id == m1.id
    assert changed is False
    assert m5.data_availability == "BALL_BY_BALL"


def test_same_teams_different_dates_are_not_merged_as_duplicates(db_session):
    """[MOCK] Two matches with identical teams on different dates must remain distinct."""
    d1 = NormalizedMatch(
        source_provider="sportscore",
        external_match_id="ss_m_day1",
        title="India vs Australia",
        series_name="Border-Gavaskar",
        format="T20",
        team_a_name="India",
        team_b_name="Australia",
        status="COMPLETED",
        status_text="Finished",
        start_time=datetime(2026, 3, 10, 14, 0, tzinfo=timezone.utc),
    )
    d2 = NormalizedMatch(
        source_provider="sportscore",
        external_match_id="ss_m_day2",
        title="India vs Australia",
        series_name="Border-Gavaskar",
        format="T20",
        team_a_name="India",
        team_b_name="Australia",
        status="UPCOMING",
        status_text="Scheduled",
        start_time=datetime(2026, 3, 14, 14, 0, tzinfo=timezone.utc),
    )
    upsert_match(db_session, d1)
    upsert_match(db_session, d2)
    db_session.commit()
    assert db_session.scalar(select(func.count(Match.id))) == 2


def test_duplicate_unknown_player_names_in_scorecard_do_not_crash(db_session):
    """[MOCK] Two batters named 'Unknown' in the same innings must be disambiguated safely."""
    from app.providers.base import NormalizedInnings, NormalizedScorecardEntry

    m_dto = NormalizedMatch(
        source_provider="sportscore",
        external_match_id="ss_unknown_batters",
        title="Team A vs Team B",
        series_name="Qualifier",
        format="CRICKET",
        team_a_name="Team A",
        team_b_name="Team B",
        status="LIVE",
        status_text="1st innings",
        innings=[
            NormalizedInnings(
                innings_number=1,
                batting_team_name="Team A",
                runs=20,
                wickets=0,
                overs="4.0",
                scorecard_entries=[
                    NormalizedScorecardEntry(role="BATTING", order_index=0, player_name="Unknown", runs=5, balls=10),
                    NormalizedScorecardEntry(role="BATTING", order_index=1, player_name="Unknown", runs=12, balls=14),
                ],
            )
        ],
    )
    m, changed = upsert_match(db_session, m_dto)
    db_session.commit()
    assert m is not None and changed is True
    assert len(m.innings[0].scorecard_entries) == 2


def test_reconcile_stale_upcoming_fixtures_marks_expired_as_stale(db_session):
    """[MOCK] Expired UPCOMING fixtures (>6h past start_time) are marked STALE, never fabricated CANCELLED."""
    from datetime import timedelta
    from app.workers.scheduler import SyncScheduler

    now = datetime(2026, 12, 5, 12, 0, tzinfo=timezone.utc)
    old_up = NormalizedMatch(
        source_provider="sportscore",
        external_match_id="ss_expired_up",
        title="Team X vs Team Y",
        series_name="Cup",
        format="T20",
        team_a_name="Team X",
        team_b_name="Team Y",
        status="UPCOMING",
        status_text="Not started",
        start_time=now - timedelta(hours=8),
    )
    m, _ = upsert_match(db_session, old_up)
    db_session.commit()
    assert m.data_freshness == "RECENT"

    updated = SyncScheduler.reconcile_stale_upcoming_fixtures(db_session, now=now)
    db_session.commit()
    db_session.refresh(m)
    assert updated == 1
    assert m.status == "UPCOMING"
    assert m.data_freshness == "STALE"


@pytest.mark.asyncio
async def test_scheduler_backfill_missing_scorecards_mocked(db_session, monkeypatch):
    """[MOCK] Verify SyncScheduler.backfill_missing_scorecards upgrades SUMMARY -> SCORECARD."""
    from app.config import Settings
    from app.providers.base import NormalizedInnings, NormalizedScorecardEntry
    from app.workers.scheduler import SyncScheduler
    import app.workers.scheduler as sched_mod

    m_dto = NormalizedMatch(
        source_provider="opencricket",
        external_match_id="oc_sum_1",
        title="England vs Pakistan",
        series_name="T20I Series",
        format="T20",
        team_a_name="England",
        team_b_name="Pakistan",
        status="RESULT",
        status_text="England won by 10 runs",
        data_availability="SUMMARY",
    )
    m, _ = upsert_match(db_session, m_dto)
    db_session.commit()

    # Point scheduler's session_scope to test db_session
    from contextlib import contextmanager

    @contextmanager
    def _test_scope():
        yield db_session
        db_session.commit()

    monkeypatch.setattr(sched_mod, "session_scope", _test_scope)

    sched = SyncScheduler(Settings(opencricket_api_key="oc_live_test", enable_scheduler=False))

    async def _fake_sc(_ext_id: str):
        return [
            NormalizedInnings(
                innings_number=1,
                batting_team_name="England",
                runs=180,
                wickets=5,
                overs="20",
                scorecard_entries=[
                    NormalizedScorecardEntry(role="BATTING", order_index=0, player_name="J Buttler", runs=72, balls=44)
                ],
            )
        ]

    monkeypatch.setattr(sched.opencricket, "fetch_match_scorecard", _fake_sc)
    count = await sched.backfill_missing_scorecards(limit=5)
    db_session.refresh(m)
    assert count == 1
    assert m.data_availability == "SCORECARD"
