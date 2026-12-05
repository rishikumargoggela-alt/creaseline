import logging
from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import (
    Competition,
    DataSourceMetadata,
    Delivery,
    Innings,
    Match,
    MatchEvent,
    Player,
    ScorecardEntry,
    Series,
    StandingRow,
    SyncHistory,
    Team,
    Venue,
)
from app.providers.base import (
    NormalizedCompetition,
    NormalizedInnings,
    NormalizedMatch,
    NormalizedStandingRow,
)
from app.services.reconciliation import (
    build_reconciliation_key,
    find_reconcilable_match,
    should_skip_overwrite,
)
from app.services.validation import is_valid_status_transition, validate_normalized_match

logger = logging.getLogger(__name__)


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _get_or_create_team(db: Session, provider: str, name: str, short_name: Optional[str] = None) -> Team:
    ext_id = name.lower().strip()
    stmt = select(Team).where(Team.source_provider == provider, Team.external_id == ext_id)
    team = db.scalar(stmt)
    if team is None:
        team = Team(
            source_provider=provider,
            external_id=ext_id,
            name=name.strip(),
            short_name=short_name,
        )
        db.add(team)
        db.flush()
    elif short_name and not team.short_name:
        team.short_name = short_name
    return team


def _get_or_create_venue(db: Session, provider: str, name: Optional[str], city: Optional[str]) -> Optional[Venue]:
    if not name:
        return None
    ext_id = name.lower().strip()
    stmt = select(Venue).where(Venue.source_provider == provider, Venue.external_id == ext_id)
    venue = db.scalar(stmt)
    if venue is None:
        venue = Venue(source_provider=provider, external_id=ext_id, name=name.strip(), city=city)
        db.add(venue)
        db.flush()
    return venue


def _get_or_create_series(
    db: Session,
    provider: str,
    series_name: str,
    series_external_id: Optional[str],
    season: Optional[str],
    fmt: Optional[str],
) -> Series:
    ext_id = series_external_id or f"{series_name.lower().strip()}|{season or ''}"
    stmt = select(Series).where(Series.source_provider == provider, Series.external_id == ext_id)
    series = db.scalar(stmt)
    if series is None:
        series = Series(
            source_provider=provider,
            external_id=ext_id,
            name=series_name.strip(),
            season=season,
            format=fmt,
        )
        db.add(series)
        db.flush()
    return series


def upsert_competitions(db: Session, items: list[NormalizedCompetition]) -> int:
    count = 0
    for item in items:
        stmt = select(Competition).where(
            Competition.source_provider == item.source_provider,
            Competition.external_id == item.external_id,
        )
        comp = db.scalar(stmt)
        if comp is None:
            comp = Competition(
                source_provider=item.source_provider,
                external_id=item.external_id,
                name=item.name,
                format=item.format,
                gender=item.gender,
                group_name=item.group_name,
            )
            db.add(comp)
        else:
            comp.name = item.name
            comp.format = item.format
            comp.gender = item.gender
            comp.group_name = item.group_name
        count += 1
    db.flush()
    return count


def upsert_standings(
    db: Session,
    provider: str,
    series_external_id: str,
    series_name: str,
    rows: list[NormalizedStandingRow],
    season: Optional[str] = None,
) -> int:
    series = _get_or_create_series(db, provider, series_name, series_external_id, season, None)
    series.has_standings = len(rows) > 0
    count = 0
    for r in rows:
        team = _get_or_create_team(db, provider, r.team_name)
        stmt = select(StandingRow).where(
            StandingRow.series_id == series.id,
            StandingRow.group_name == r.group_name,
            StandingRow.team_name == r.team_name,
        )
        existing = db.scalar(stmt)
        if existing is None:
            db.add(
                StandingRow(
                    series_id=series.id,
                    group_name=r.group_name,
                    position=r.position,
                    team_id=team.id,
                    team_name=r.team_name,
                    played=r.played,
                    won=r.won,
                    lost=r.lost,
                    tied=r.tied,
                    no_result=r.no_result,
                    nrr=r.nrr,
                    points=r.points,
                )
            )
        else:
            existing.position = r.position
            existing.played = r.played
            existing.won = r.won
            existing.lost = r.lost
            existing.tied = r.tied
            existing.no_result = r.no_result
            existing.nrr = r.nrr
            existing.points = r.points
        count += 1
    db.flush()
    return count


def upsert_innings_for_match(db: Session, match: Match, innings_list: list[NormalizedInnings]) -> None:
    for inn_dto in innings_list:
        stmt = select(Innings).where(
            Innings.match_id == match.id,
            Innings.innings_number == inn_dto.innings_number,
        )
        inn = db.scalar(stmt)
        if inn is None:
            inn = Innings(
                match_id=match.id,
                innings_number=inn_dto.innings_number,
                batting_team_name=inn_dto.batting_team_name,
                runs=inn_dto.runs,
                wickets=inn_dto.wickets,
                overs=inn_dto.overs,
                declared=inn_dto.declared,
                super_over=inn_dto.super_over,
                extras_json=inn_dto.extras_json,
                fall_of_wickets_json=inn_dto.fall_of_wickets_json,
            )
            db.add(inn)
            db.flush()
        else:
            inn.batting_team_name = inn_dto.batting_team_name
            inn.runs = inn_dto.runs
            inn.wickets = inn_dto.wickets
            inn.overs = inn_dto.overs
            inn.declared = inn_dto.declared
            inn.super_over = inn_dto.super_over
            inn.extras_json = inn_dto.extras_json
            inn.fall_of_wickets_json = inn_dto.fall_of_wickets_json

        seen_entries: set[tuple[str, str]] = set()
        for entry_dto in inn_dto.scorecard_entries:
            base_name = (entry_dto.player_name or "Unknown").strip()
            p_name = base_name
            if (entry_dto.role, p_name.lower()) in seen_entries:
                p_name = f"{base_name} #{entry_dto.order_index + 1}"
            seen_entries.add((entry_dto.role, p_name.lower()))

            player = db.scalar(
                select(Player).where(
                    Player.source_provider == match.source_provider,
                    Player.external_id == p_name.lower(),
                )
            )
            if player is None:
                player = Player(
                    source_provider=match.source_provider,
                    external_id=p_name.lower(),
                    name=p_name,
                )
                db.add(player)
                db.flush()

            e_stmt = select(ScorecardEntry).where(
                ScorecardEntry.innings_id == inn.id,
                ScorecardEntry.role == entry_dto.role,
                ScorecardEntry.player_name == p_name,
            )
            existing_entry = db.scalar(e_stmt)
            if existing_entry is None:
                db.add(
                    ScorecardEntry(
                        innings_id=inn.id,
                        player_id=player.id,
                        role=entry_dto.role,
                        order_index=entry_dto.order_index,
                        player_name=p_name,
                        runs=entry_dto.runs,
                        balls=entry_dto.balls,
                        fours=entry_dto.fours,
                        sixes=entry_dto.sixes,
                        strike_rate=entry_dto.strike_rate,
                        dismissal_text=entry_dto.dismissal_text,
                        overs_bowled=entry_dto.overs_bowled,
                        maidens=entry_dto.maidens,
                        runs_conceded=entry_dto.runs_conceded,
                        wickets_taken=entry_dto.wickets_taken,
                        economy=entry_dto.economy,
                    )
                )
            else:
                existing_entry.runs = entry_dto.runs
                existing_entry.balls = entry_dto.balls
                existing_entry.fours = entry_dto.fours
                existing_entry.sixes = entry_dto.sixes
                existing_entry.strike_rate = entry_dto.strike_rate
                existing_entry.dismissal_text = entry_dto.dismissal_text
                existing_entry.overs_bowled = entry_dto.overs_bowled
                existing_entry.maidens = entry_dto.maidens
                existing_entry.runs_conceded = entry_dto.runs_conceded
                existing_entry.wickets_taken = entry_dto.wickets_taken
                existing_entry.economy = entry_dto.economy


def upsert_match(db: Session, dto: NormalizedMatch) -> tuple[Optional[Match], bool]:
    """
    Idempotently upsert a NormalizedMatch into the database.
    Returns (Match | None, changed: bool).
    """
    errors = validate_normalized_match(dto)
    if errors:
        logger.warning("Skipping invalid match %s: %s", dto.external_match_id, errors)
        return None, False

    now = _utcnow()
    canonical_key = dto.canonical_key or build_reconciliation_key(dto)

    existing = find_reconcilable_match(db, dto, canonical_key)

    if existing and should_skip_overwrite(existing, dto):
        meta = dict(existing.raw_metadata or {})
        meta["superseded_live_source"] = {
            "provider": dto.source_provider,
            "external_id": dto.external_match_id,
            "checked_at": now.isoformat(),
        }
        existing.raw_metadata = meta
        existing.last_fetched_at = now
        return existing, False

    if existing and not is_valid_status_transition(existing.status, dto.status):
        logger.warning(
            "Blocked invalid status transition for %s: %s -> %s",
            existing.id,
            existing.status,
            dto.status,
        )
        existing.last_fetched_at = now
        return existing, False

    team_a = _get_or_create_team(db, dto.source_provider, dto.team_a_name, dto.team_a_short)
    team_b = _get_or_create_team(db, dto.source_provider, dto.team_b_name, dto.team_b_short)
    winner_team = _get_or_create_team(db, dto.source_provider, dto.winner_team_name) if dto.winner_team_name else None
    venue = _get_or_create_venue(db, dto.source_provider, dto.venue_name, dto.city)
    series = _get_or_create_series(
        db,
        dto.source_provider,
        dto.series_name,
        dto.series_external_id,
        dto.season,
        dto.format,
    )

    changed = False
    if existing is None:
        match = Match(
            source_provider=dto.source_provider,
            external_match_id=dto.external_match_id,
            canonical_key=canonical_key,
            series_id=series.id,
            venue_id=venue.id if venue else None,
            team_a_id=team_a.id,
            team_b_id=team_b.id,
            winner_team_id=winner_team.id if winner_team else None,
            title=dto.title,
            series_name=dto.series_name,
            season=dto.season,
            stage=dto.stage,
            format=dto.format,
            gender=dto.gender,
            overs_limit=dto.overs_limit,
            team_a_name=dto.team_a_name,
            team_b_name=dto.team_b_name,
            team_a_short=dto.team_a_short,
            team_b_short=dto.team_b_short,
            team_a_score=dto.team_a_score,
            team_b_score=dto.team_b_score,
            venue_name=dto.venue_name,
            city=dto.city,
            status=dto.status,
            provider_state=dto.provider_state,
            status_text=dto.status_text,
            result_text=dto.result_text,
            toss_text=dto.toss_text,
            start_time=dto.start_time,
            end_time=dto.end_time,
            source_url=dto.source_url,
            source_licence=dto.source_licence,
            last_fetched_at=now,
            last_updated_at=now,
            data_freshness=dto.data_freshness,
            data_availability=dto.data_availability,
            raw_metadata=dto.raw_metadata,
        )
        db.add(match)
        db.flush()
        changed = True
    else:
        match = existing
        score_or_status_changed = (
            match.status != dto.status
            or match.team_a_score != dto.team_a_score
            or match.team_b_score != dto.team_b_score
            or match.status_text != dto.status_text
        )
        if score_or_status_changed:
            changed = True
            if match.status != dto.status:
                db.add(
                    MatchEvent(
                        match_id=match.id,
                        event_type="STATUS_CHANGE",
                        summary=f"{match.status} -> {dto.status}: {dto.status_text}",
                        payload={"from": match.status, "to": dto.status},
                    )
                )
            else:
                db.add(
                    MatchEvent(
                        match_id=match.id,
                        event_type="SCORE_UPDATE",
                        summary=f"{dto.team_a_name} {dto.team_a_score} | {dto.team_b_name} {dto.team_b_score}",
                    )
                )
            match.last_updated_at = now

        match.canonical_key = canonical_key
        match.series_id = series.id
        match.venue_id = venue.id if venue else match.venue_id
        match.winner_team_id = winner_team.id if winner_team else match.winner_team_id
        match.team_a_score = dto.team_a_score
        match.team_b_score = dto.team_b_score
        match.status = dto.status
        match.provider_state = dto.provider_state
        match.status_text = dto.status_text
        match.result_text = dto.result_text or match.result_text
        match.toss_text = dto.toss_text or match.toss_text
        match.start_time = dto.start_time or match.start_time
        match.end_time = dto.end_time or match.end_time
        match.last_fetched_at = now
        match.data_freshness = dto.data_freshness
        if dto.data_availability in ("SCORECARD", "BALL_BY_BALL"):
            match.data_availability = dto.data_availability

    if dto.innings:
        upsert_innings_for_match(db, match, dto.innings)
        if match.data_availability == "SUMMARY":
            match.data_availability = "SCORECARD"

    if dto.deliveries and db.scalar(select(Delivery.id).where(Delivery.match_id == match.id).limit(1)) is None:
        for d in dto.deliveries:
            db.add(
                Delivery(
                    match_id=match.id,
                    innings_number=d.innings_number,
                    over_number=d.over_number,
                    ball_number=d.ball_number,
                    batter_name=d.batter_name,
                    bowler_name=d.bowler_name,
                    non_striker_name=d.non_striker_name,
                    runs_batter=d.runs_batter,
                    runs_extras=d.runs_extras,
                    runs_total=d.runs_total,
                    extras_type=d.extras_type,
                    wicket_kind=d.wicket_kind,
                    player_out=d.player_out,
                )
            )
        match.data_availability = "BALL_BY_BALL"

    db.flush()
    return match, changed


def record_sync_run(
    db: Session,
    provider_name: str,
    sync_type: str,
    status: str,
    records_fetched: int = 0,
    records_upserted: int = 0,
    error_message: Optional[str] = None,
) -> SyncHistory:
    now = _utcnow()
    entry = SyncHistory(
        provider_name=provider_name,
        sync_type=sync_type,
        status=status,
        started_at=now,
        finished_at=now,
        records_fetched=records_fetched,
        records_upserted=records_upserted,
        error_message=error_message,
    )
    db.add(entry)

    meta = db.scalar(select(DataSourceMetadata).where(DataSourceMetadata.provider_name == provider_name))
    if meta is not None:
        if status == "SUCCESS":
            meta.last_success_at = now
            meta.last_error_message = None
        elif status == "FAILED":
            meta.last_error_at = now
            meta.last_error_message = error_message
    db.flush()
    return entry
