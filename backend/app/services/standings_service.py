from typing import Optional
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Series, StandingRow


def get_series_standings(db: Session, series_id: str) -> Optional[dict]:
    series = db.scalar(select(Series).where(Series.id == series_id))
    if not series:
        return None
    rows = db.scalars(
        select(StandingRow)
        .where(StandingRow.series_id == series_id)
        .order_by(StandingRow.group_name, StandingRow.position)
    ).all()
    return {
        "series_id": series.id,
        "series_name": series.name,
        "season": series.season,
        "source_provider": series.source_provider,
        "standings_available": len(rows) > 0,
        "rows": [
            {
                "group": r.group_name,
                "pos": r.position,
                "team": r.team_name,
                "played": r.played,
                "won": r.won,
                "lost": r.lost,
                "tied": r.tied,
                "no_result": r.no_result,
                "nrr": f"{r.nrr:.3f}" if r.nrr is not None else "N/A",
                "pts": r.points,
            }
            for r in rows
        ],
    }
