import re
from typing import Optional
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Match
from app.providers.base import NormalizedMatch


def _slug(val: Optional[str]) -> str:
    return re.sub(r"[^a-z0-9]+", "-", (val or "").lower()).strip("-")


def build_reconciliation_key(dto: NormalizedMatch) -> str:
    """
    Build a deterministic cross-provider key using date, sorted teams, and series/competition.
    Never matches solely on team names.
    """
    date_part = dto.start_time.strftime("%Y-%m-%d") if dto.start_time else "undated"
    teams = sorted([_slug(dto.team_a_name), _slug(dto.team_b_name)])
    series_part = _slug(dto.series_name) or _slug(dto.format) or "cricket"
    return f"{date_part}|{teams[0]}|{teams[1]}|{series_part}"


def find_reconcilable_match(db: Session, dto: NormalizedMatch, canonical_key: str) -> Optional[Match]:
    """
    Locate an existing match either by (source_provider, external_match_id) or by
    date+teams+series canonical_key (for cross-provider live-to-historical reconciliation).
    """
    exact = db.scalar(
        select(Match).where(
            Match.source_provider == dto.source_provider,
            Match.external_match_id == dto.external_match_id,
        )
    )
    if exact is not None:
        return exact

    if not dto.start_time:
        return None

    return db.scalar(select(Match).where(Match.canonical_key == canonical_key))


def should_skip_overwrite(existing: Match, incoming: NormalizedMatch) -> bool:
    """
    Protect richer historical ball-by-ball Cricsheet data from being overwritten
    by incomplete live or summary-only provider data.
    """
    if existing.data_availability == "BALL_BY_BALL" and incoming.data_availability != "BALL_BY_BALL":
        return True
    if existing.source_provider == "cricsheet" and incoming.source_provider != "cricsheet":
        return True
    return False
