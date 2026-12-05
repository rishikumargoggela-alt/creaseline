import csv
import io
import json
import zipfile
from datetime import datetime, timezone
from typing import Any, Optional

import httpx

from app.config import Settings, get_settings
from app.providers.base import (
    CricketDataProvider,
    NormalizedDelivery,
    NormalizedInnings,
    NormalizedMatch,
    NormalizedScorecardEntry,
    ProviderCapabilities,
    ProviderError,
)


def _format_overs(legal_balls: int, balls_per_over: int = 6) -> str:
    overs = legal_balls // balls_per_over
    rem = legal_balls % balls_per_over
    return f"{overs}.{rem}" if rem else str(overs)


def parse_cricsheet_match(raw: dict[str, Any], external_id: str) -> NormalizedMatch:
    """Parse a single Cricsheet JSON match object into a NormalizedMatch with scorecard & deliveries."""
    info = raw.get("info") or {}
    teams = info.get("teams") or ["Team A", "Team B"]
    team_a = teams[0] if len(teams) > 0 else "Team A"
    team_b = teams[1] if len(teams) > 1 else "Team B"

    event = info.get("event") or {}
    series_name = event.get("name") or f"{info.get('match_type', 'Cricket')} Match"
    dates = info.get("dates") or []
    start_dt = None
    end_dt = None
    if dates:
        try:
            start_dt = datetime.strptime(dates[0], "%Y-%m-%d").replace(tzinfo=timezone.utc)
            end_dt = datetime.strptime(dates[-1], "%Y-%m-%d").replace(tzinfo=timezone.utc)
        except ValueError:
            pass

    outcome = info.get("outcome") or {}
    winner = outcome.get("winner")
    result_text = None
    status = "RESULT"
    if outcome.get("result") in ("no result", "tie", "draw"):
        res_word = outcome["result"].title()
        if outcome.get("result") == "no result":
            status = "ABANDONED"
        result_text = f"Match {res_word}"
    elif winner:
        by = outcome.get("by") or {}
        if "runs" in by:
            result_text = f"{winner} won by {by['runs']} runs"
        elif "wickets" in by:
            result_text = f"{winner} won by {by['wickets']} wickets"
        else:
            result_text = f"{winner} won"
    else:
        result_text = "Completed"

    toss = info.get("toss") or {}
    toss_text = f"{toss.get('winner')} elected to {toss.get('decision')}" if toss.get("winner") else None

    balls_per_over = int(info.get("balls_per_over") or 6)
    innings_list: list[NormalizedInnings] = []
    deliveries_list: list[NormalizedDelivery] = []
    team_scores: dict[str, list[str]] = {team_a: [], team_b: []}

    for inn_idx, inn_raw in enumerate(raw.get("innings") or [], start=1):
        batting_team = inn_raw.get("team") or (team_a if inn_idx % 2 == 1 else team_b)
        total_runs = 0
        total_wickets = 0
        legal_balls = 0
        declared = bool(inn_raw.get("declared", False))
        super_over = bool(inn_raw.get("super_over", False))

        bat_stats: dict[str, dict[str, Any]] = {}
        bowl_stats: dict[str, dict[str, Any]] = {}
        fow: list[dict[str, Any]] = []
        extras_totals: dict[str, int] = {}

        for over_obj in inn_raw.get("overs") or []:
            over_num = int(over_obj.get("over") or 0)
            ball_in_over = 0
            for d in over_obj.get("deliveries") or []:
                ball_in_over += 1
                batter = d.get("batter") or "Batter"
                bowler = d.get("bowler") or "Bowler"
                non_striker = d.get("non_striker")
                runs = d.get("runs") or {}
                r_bat = int(runs.get("batter") or 0)
                r_ext = int(runs.get("extras") or 0)
                r_tot = int(runs.get("total") or (r_bat + r_ext))
                extras = d.get("extras") or {}
                is_wide = "wides" in extras
                is_noball = "noballs" in extras
                is_legal = not (is_wide or is_noball)

                for ek, ev in extras.items():
                    extras_totals[ek] = extras_totals.get(ek, 0) + int(ev)

                total_runs += r_tot
                if is_legal:
                    legal_balls += 1

                if batter not in bat_stats:
                    bat_stats[batter] = {"runs": 0, "balls": 0, "fours": 0, "sixes": 0, "dismissal": "not out"}
                bat_stats[batter]["runs"] += r_bat
                if not is_wide:
                    bat_stats[batter]["balls"] += 1
                if r_bat == 4:
                    bat_stats[batter]["fours"] += 1
                elif r_bat == 6:
                    bat_stats[batter]["sixes"] += 1

                if bowler not in bowl_stats:
                    bowl_stats[bowler] = {"legal_balls": 0, "runs": 0, "wickets": 0}
                if is_legal:
                    bowl_stats[bowler]["legal_balls"] += 1
                # Byes and legbyes are not charged to the bowler
                bowler_runs = r_tot - int(extras.get("byes", 0)) - int(extras.get("legbyes", 0))
                bowl_stats[bowler]["runs"] += bowler_runs

                wicket_kind = None
                player_out = None
                for w in d.get("wickets") or []:
                    total_wickets += 1
                    wicket_kind = w.get("kind")
                    player_out = w.get("player_out")
                    if player_out and player_out in bat_stats:
                        fielders = [f.get("name") for f in (w.get("fielders") or []) if f.get("name")]
                        f_str = f" ({', '.join(fielders)})" if fielders else ""
                        bat_stats[player_out]["dismissal"] = f"{wicket_kind} b {bowler}{f_str}" if wicket_kind != "run out" else f"run out{f_str}"
                    if wicket_kind not in ("run out", "retired hurt", "retired out", "obstructing the field"):
                        bowl_stats[bowler]["wickets"] += 1
                    fow.append({
                        "wicket": total_wickets,
                        "score": total_runs,
                        "over": _format_overs(legal_balls, balls_per_over),
                        "player": player_out,
                    })

                deliveries_list.append(
                    NormalizedDelivery(
                        innings_number=inn_idx,
                        over_number=over_num,
                        ball_number=ball_in_over,
                        batter_name=batter,
                        bowler_name=bowler,
                        non_striker_name=non_striker,
                        runs_batter=r_bat,
                        runs_extras=r_ext,
                        runs_total=r_tot,
                        extras_type=",".join(extras.keys()) if extras else None,
                        wicket_kind=wicket_kind,
                        player_out=player_out,
                    )
                )

        overs_str = _format_overs(legal_balls, balls_per_over)
        score_str = f"{total_runs}/{total_wickets} ({overs_str})"
        if batting_team in team_scores:
            team_scores[batting_team].append(score_str)

        entries: list[NormalizedScorecardEntry] = []
        for idx, (b_name, st) in enumerate(bat_stats.items()):
            sr = round((st["runs"] / st["balls"]) * 100, 2) if st["balls"] > 0 else 0.0
            entries.append(
                NormalizedScorecardEntry(
                    role="BATTING",
                    order_index=idx,
                    player_name=b_name,
                    runs=st["runs"],
                    balls=st["balls"],
                    fours=st["fours"],
                    sixes=st["sixes"],
                    strike_rate=sr,
                    dismissal_text=st["dismissal"],
                )
            )
        for idx, (bw_name, st) in enumerate(bowl_stats.items()):
            ov = _format_overs(st["legal_balls"], balls_per_over)
            econ = round(st["runs"] / (st["legal_balls"] / balls_per_over), 2) if st["legal_balls"] > 0 else 0.0
            entries.append(
                NormalizedScorecardEntry(
                    role="BOWLING",
                    order_index=idx,
                    player_name=bw_name,
                    overs_bowled=ov,
                    runs_conceded=st["runs"],
                    wickets_taken=st["wickets"],
                    economy=econ,
                )
            )

        innings_list.append(
            NormalizedInnings(
                innings_number=inn_idx,
                batting_team_name=batting_team,
                runs=total_runs,
                wickets=total_wickets,
                overs=overs_str,
                declared=declared,
                super_over=super_over,
                extras_json=extras_totals or None,
                fall_of_wickets_json=fow or None,
                scorecard_entries=entries,
            )
        )

    return NormalizedMatch(
        source_provider="cricsheet",
        external_match_id=str(external_id),
        title=f"{team_a} vs {team_b}",
        series_name=series_name,
        season=str(info.get("season")) if info.get("season") else None,
        stage=event.get("stage"),
        format=(info.get("match_type") or "T20").upper(),
        gender=info.get("gender"),
        overs_limit=info.get("overs"),
        team_a_name=team_a,
        team_b_name=team_b,
        team_a_score=" & ".join(team_scores[team_a]) if team_scores[team_a] else "Yet to bat",
        team_b_score=" & ".join(team_scores[team_b]) if team_scores[team_b] else "Yet to bat",
        venue_name=info.get("venue"),
        city=info.get("city"),
        status=status,
        status_text=result_text,
        result_text=result_text,
        winner_team_name=winner,
        toss_text=toss_text,
        start_time=start_dt,
        end_time=end_dt,
        source_url="https://cricsheet.org/downloads/",
        source_licence="Cricsheet Open Data (https://cricsheet.org/about/)",
        data_freshness="HISTORICAL",
        data_availability="BALL_BY_BALL" if deliveries_list else "SCORECARD",
        innings=innings_list,
        deliveries=deliveries_list,
        raw_metadata={"info": info},
    )


class CricsheetProvider(CricketDataProvider):
    """Adapter for Cricsheet open-data historical JSON archives (no API key required)."""

    name = "cricsheet"

    def __init__(self, settings: Optional[Settings] = None):
        self.settings = settings or get_settings()

    def capabilities(self) -> ProviderCapabilities:
        return ProviderCapabilities(
            supports_live=False,
            supports_fixtures=False,
            supports_historical=self.settings.cricsheet_enabled,
            supports_scorecards=True,
            supports_deliveries=True,
            supports_standings=False,
            requires_api_key=False,
            licence_notice="Cricsheet Open Data (attribution required; Afghanistan matches withheld per Cricsheet policy)",
        )

    async def health_check(self) -> dict[str, Any]:
        if not self.settings.cricsheet_enabled:
            return {"configured": False, "reachable": False, "reason": "CRICSHEET_ENABLED=false"}
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                resp = await client.head(f"{self.settings.cricsheet_base_url.rstrip('/')}/recently_played_2_json.zip")
                return {"configured": True, "reachable": resp.status_code < 400, "status_code": resp.status_code}
        except Exception as exc:
            return {"configured": True, "reachable": False, "reason": str(exc)}

    async def fetch_people_registry(self) -> dict[str, str]:
        """Download and parse Cricsheet's people.csv register (name -> registry_id)."""
        url = "https://cricsheet.org/register/people.csv"
        try:
            async with httpx.AsyncClient(timeout=20.0) as client:
                resp = await client.get(url)
                resp.raise_for_status()
            return parse_people_csv(resp.text)
        except Exception as exc:
            raise ProviderError(f"Failed to download Cricsheet people.csv: {exc}", retryable=True) from exc

    async def fetch_historical_matches(
        self,
        limit: int = 20,
        cursor: Optional[str] = None,
        archive_name: str = "recently_played_7_json.zip",
        skip_external_ids: Optional[set[str]] = None,
    ) -> tuple[list[NormalizedMatch], Optional[str]]:
        url = f"{self.settings.cricsheet_base_url.rstrip('/')}/{archive_name}"
        try:
            async with httpx.AsyncClient(timeout=30.0) as client:
                resp = await client.get(url)
                resp.raise_for_status()
        except Exception as exc:
            raise ProviderError(f"Failed to download Cricsheet archive {archive_name}: {exc}", retryable=True) from exc

        offset = int(cursor) if cursor and cursor.isdigit() else 0
        matches, next_offset = parse_cricsheet_zip_batch(
            resp.content,
            batch_size=limit,
            offset=offset,
            skip_external_ids=skip_external_ids,
        )
        return matches, (str(next_offset) if next_offset is not None else None)


def parse_people_csv(csv_text: str) -> dict[str, str]:
    """Map lowercase Cricsheet player names/unique_names to their 8-char registry identifier."""
    mapping: dict[str, str] = {}
    reader = csv.DictReader(io.StringIO(csv_text))
    for row in reader:
        ident = (row.get("identifier") or "").strip()
        if not ident:
            continue
        for col in ("unique_name", "name"):
            val = (row.get(col) or "").strip().lower()
            if val and val not in mapping:
                mapping[val] = ident
    return mapping


def parse_cricsheet_zip_batch(
    zip_bytes: bytes,
    batch_size: int = 20,
    offset: int = 0,
    skip_external_ids: Optional[set[str]] = None,
) -> tuple[list[NormalizedMatch], Optional[int]]:
    """
    Parse a bounded batch of Cricsheet JSON files from a zip archive,
    skipping already-ingested external_ids before JSON decoding.
    """
    skip = skip_external_ids or set()
    matches: list[NormalizedMatch] = []
    with zipfile.ZipFile(io.BytesIO(zip_bytes)) as zf:
        pending_files: list[tuple[str, str]] = []
        for fname in zf.namelist():
            if not fname.endswith(".json"):
                continue
            ext_id = fname.rsplit("/", 1)[-1].replace(".json", "")
            if ext_id in skip:
                continue
            pending_files.append((fname, ext_id))

        slice_files = pending_files[offset : offset + batch_size]
        for fname, ext_id in slice_files:
            raw = json.loads(zf.read(fname).decode("utf-8"))
            matches.append(parse_cricsheet_match(raw, external_id=ext_id))

        next_offset = offset + len(slice_files)
        has_more = next_offset < len(pending_files)
    return matches, (next_offset if has_more else None)
