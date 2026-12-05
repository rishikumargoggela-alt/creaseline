from typing import Optional

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, selectinload

from app.config import get_settings
from app.models import Innings, Match, Player, Series, Team
from app.services.validation import compute_freshness


def serialize_match(m: Match) -> dict:
    settings = get_settings()
    freshness = compute_freshness(m.status, m.last_updated_at, settings.stale_after_seconds)
    return {
        "id": m.id,
        "external_match_id": m.external_match_id,
        "source_provider": m.source_provider,
        "source_licence": m.source_licence,
        "series_id": m.series_id,
        "series": m.series_name,
        "season": m.season,
        "stage": m.stage,
        "format": m.format,
        "status": m.status,
        "status_text": m.status_text,
        "result_text": m.result_text,
        "toss_text": m.toss_text,
        "venue": m.venue_name or "TBA",
        "city": m.city,
        "start_time": m.start_time.isoformat() if m.start_time else None,
        "teamA": {
            "id": m.team_a_id,
            "name": m.team_a_name,
            "short": m.team_a_short,
            "scoreText": m.team_a_score or "Yet to bat",
        },
        "teamB": {
            "id": m.team_b_id,
            "name": m.team_b_name,
            "short": m.team_b_short,
            "scoreText": m.team_b_score or "Yet to bat",
        },
        "last_fetched_at": m.last_fetched_at.isoformat() if m.last_fetched_at else None,
        "last_updated_at": m.last_updated_at.isoformat() if m.last_updated_at else None,
        "data_freshness": freshness,
        "is_stale": freshness == "STALE",
        "data_availability": m.data_availability,
    }


def list_matches(
    db: Session,
    status: Optional[str] = None,
    format_filter: Optional[str] = None,
    q: Optional[str] = None,
    limit: int = 24,
    offset: int = 0,
) -> tuple[list[dict], int]:
    stmt = select(Match)
    count_stmt = select(func.count(Match.id))

    if status and status.upper() != "ALL":
        st_upper = status.upper()
        if st_upper in ("COMPLETED", "RESULT"):
            stmt = stmt.where(Match.status.in_(["COMPLETED", "RESULT"]))
            count_stmt = count_stmt.where(Match.status.in_(["COMPLETED", "RESULT"]))
        else:
            stmt = stmt.where(Match.status == st_upper)
            count_stmt = count_stmt.where(Match.status == st_upper)

    if format_filter:
        stmt = stmt.where(Match.format == format_filter.upper())
        count_stmt = count_stmt.where(Match.format == format_filter.upper())

    if q and q.strip():
        pattern = f"%{q.strip()}%"
        cond = or_(
            Match.team_a_name.ilike(pattern),
            Match.team_b_name.ilike(pattern),
            Match.series_name.ilike(pattern),
            Match.venue_name.ilike(pattern),
            Match.status_text.ilike(pattern),
        )
        stmt = stmt.where(cond)
        count_stmt = count_stmt.where(cond)

    total = db.scalar(count_stmt) or 0
    stmt = stmt.order_by(Match.start_time.desc().nullslast(), Match.last_updated_at.desc()).offset(offset).limit(limit)
    rows = db.scalars(stmt).all()
    return [serialize_match(m) for m in rows], total


def get_match_detail(db: Session, match_id: str) -> Optional[dict]:
    m = db.scalar(select(Match).where(Match.id == match_id))
    if not m:
        return None
    data = serialize_match(m)
    data["events"] = [
        {"type": e.event_type, "time": e.event_time.isoformat(), "summary": e.summary}
        for e in sorted(m.events, key=lambda x: x.event_time, reverse=True)[:20]
    ]
    return data


def get_match_scorecard(db: Session, match_id: str) -> Optional[dict]:
    m = db.scalar(select(Match).where(Match.id == match_id))
    if not m:
        return None
    innings = db.scalars(
        select(Innings)
        .where(Innings.match_id == match_id)
        .options(selectinload(Innings.scorecard_entries))
        .order_by(Innings.innings_number)
    ).all()

    return {
        "match_id": m.id,
        "title": m.title,
        "status": m.status,
        "data_availability": m.data_availability,
        "innings": [
            {
                "innings_number": inn.innings_number,
                "batting_team": inn.batting_team_name,
                "runs": inn.runs,
                "wickets": inn.wickets,
                "overs": inn.overs,
                "declared": inn.declared,
                "extras": inn.extras_json,
                "fall_of_wickets": inn.fall_of_wickets_json,
                "batting": [
                    {
                        "name": e.player_name,
                        "runs": e.runs,
                        "balls": e.balls,
                        "fours": e.fours,
                        "sixes": e.sixes,
                        "strike_rate": e.strike_rate,
                        "dismissal": e.dismissal_text,
                    }
                    for e in sorted(inn.scorecard_entries, key=lambda x: x.order_index)
                    if e.role == "BATTING"
                ],
                "bowling": [
                    {
                        "name": e.player_name,
                        "overs": e.overs_bowled,
                        "maidens": e.maidens,
                        "runs": e.runs_conceded,
                        "wickets": e.wickets_taken,
                        "economy": e.economy,
                    }
                    for e in sorted(inn.scorecard_entries, key=lambda x: x.order_index)
                    if e.role == "BOWLING"
                ],
            }
            for inn in innings
        ],
    }


def list_teams(db: Session, q: Optional[str] = None, limit: int = 50, offset: int = 0) -> tuple[list[dict], int]:
    stmt = select(Team)
    count_stmt = select(func.count(Team.id))
    if q and q.strip():
        cond = Team.name.ilike(f"%{q.strip()}%")
        stmt = stmt.where(cond)
        count_stmt = count_stmt.where(cond)
    total = db.scalar(count_stmt) or 0
    rows = db.scalars(stmt.order_by(Team.name).offset(offset).limit(limit)).all()
    return [
        {"id": t.id, "name": t.name, "short_name": t.short_name, "source_provider": t.source_provider}
        for t in rows
    ], total


def list_players(db: Session, q: Optional[str] = None, limit: int = 50, offset: int = 0) -> tuple[list[dict], int]:
    stmt = select(Player)
    count_stmt = select(func.count(Player.id))
    if q and q.strip():
        cond = Player.name.ilike(f"%{q.strip()}%")
        stmt = stmt.where(cond)
        count_stmt = count_stmt.where(cond)
    total = db.scalar(count_stmt) or 0
    rows = db.scalars(stmt.order_by(Player.name).offset(offset).limit(limit)).all()
    return [
        {
            "id": p.id,
            "name": p.name,
            "registry_id": p.registry_id,
            "country": p.country,
            "source_provider": p.source_provider,
        }
        for p in rows
    ], total


def list_series(db: Session, limit: int = 50, offset: int = 0) -> tuple[list[dict], int]:
    total = db.scalar(select(func.count(Series.id))) or 0
    rows = db.scalars(select(Series).order_by(Series.has_standings.desc(), Series.name).offset(offset).limit(limit)).all()
    return [
        {
            "id": s.id,
            "name": s.name,
            "season": s.season,
            "format": s.format,
            "has_standings": s.has_standings,
            "source_provider": s.source_provider,
        }
        for s in rows
    ], total
