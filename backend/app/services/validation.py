from datetime import datetime, timezone
from typing import Optional

from app.providers.base import NormalizedMatch

VALID_STATUSES = {"LIVE", "UPCOMING", "COMPLETED", "RESULT", "ABANDONED", "POSTPONED", "CANCELLED"}
TERMINAL_STATUSES = {"COMPLETED", "RESULT", "ABANDONED", "CANCELLED"}


def validate_normalized_match(match: NormalizedMatch) -> list[str]:
    """Return a list of validation errors; empty list means valid."""
    errors: list[str] = []
    if not match.external_match_id or not str(match.external_match_id).strip():
        errors.append("external_match_id is required")
    if not match.source_provider or not match.source_provider.strip():
        errors.append("source_provider is required")
    if not match.team_a_name or not match.team_b_name:
        errors.append("both team_a_name and team_b_name are required")
    if match.status not in VALID_STATUSES:
        errors.append(f"invalid status: {match.status}")
    return errors


def is_valid_status_transition(current_status: Optional[str], new_status: str) -> bool:
    """Prevent terminal completed matches from regressing back to UPCOMING or LIVE."""
    if not current_status:
        return True
    if current_status in TERMINAL_STATUSES and new_status in {"UPCOMING", "LIVE"}:
        return False
    return True


def compute_freshness(
    status: str,
    last_updated_at: Optional[datetime],
    stale_after_seconds: int = 180,
    now: Optional[datetime] = None,
) -> str:
    if status in TERMINAL_STATUSES:
        return "HISTORICAL"
    if not last_updated_at:
        return "STALE"
    current = now or datetime.now(timezone.utc)
    ts = last_updated_at if last_updated_at.tzinfo else last_updated_at.replace(tzinfo=timezone.utc)
    age_seconds = (current - ts).total_seconds()
    if age_seconds > stale_after_seconds:
        return "STALE"
    return "LIVE" if status == "LIVE" else "RECENT"
