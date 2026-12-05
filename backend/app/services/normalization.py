import re
from app.providers.base import NormalizedMatch


def _slug(value: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-")


def build_canonical_key(match: NormalizedMatch) -> str:
    """Build a deterministic cross-provider key using date, sorted teams, and format."""
    date_part = match.start_time.strftime("%Y-%m-%d") if match.start_time else "undated"
    teams = sorted([_slug(match.team_a_name), _slug(match.team_b_name)])
    fmt = _slug(match.format or "cricket")
    return f"{date_part}|{teams[0]}|{teams[1]}|{fmt}"
