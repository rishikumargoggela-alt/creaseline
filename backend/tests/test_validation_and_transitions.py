from datetime import datetime, timedelta, timezone

from app.providers.base import NormalizedMatch
from app.services.validation import (
    compute_freshness,
    is_valid_status_transition,
    validate_normalized_match,
)


def test_validate_normalized_match_catches_invalid_fields():
    bad = NormalizedMatch(
        source_provider="",
        external_match_id="",
        title="A vs B",
        series_name="Test",
        format="T20",
        team_a_name="",
        team_b_name="Team B",
        status="INVALID",
        status_text="Bad",
    )
    errs = validate_normalized_match(bad)
    assert len(errs) == 4


def test_status_transition_blocks_terminal_regression():
    assert is_valid_status_transition("UPCOMING", "LIVE") is True
    assert is_valid_status_transition("LIVE", "RESULT") is True
    assert is_valid_status_transition("RESULT", "LIVE") is False
    assert is_valid_status_transition("RESULT", "UPCOMING") is False


def test_compute_freshness():
    now = datetime(2026, 12, 5, 10, 0, 0, tzinfo=timezone.utc)
    assert compute_freshness("RESULT", now - timedelta(days=5), now=now) == "HISTORICAL"
    assert compute_freshness("LIVE", now - timedelta(seconds=30), stale_after_seconds=180, now=now) == "LIVE"
    assert compute_freshness("LIVE", now - timedelta(seconds=300), stale_after_seconds=180, now=now) == "STALE"
