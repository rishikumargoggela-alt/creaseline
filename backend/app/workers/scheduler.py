import asyncio
import logging
from datetime import datetime, timedelta, timezone
from typing import Optional

from sqlalchemy import select

from app.config import Settings, get_settings
from app.database.session import session_scope
from app.models import DataSourceMetadata, Match, Player
from app.providers.base import ProviderError
from app.providers.cricsheet import CricsheetProvider
from app.providers.opencricket import OpenCricketProvider
from app.providers.sportscore import SportScoreProvider
from app.realtime.broadcaster import broadcaster
from app.services.ingestion import (
    record_sync_run,
    upsert_competitions,
    upsert_innings_for_match,
    upsert_match,
    upsert_standings,
)
from app.services.match_service import serialize_match

logger = logging.getLogger(__name__)


class SyncScheduler:
    """Manages periodic live, fixture, historical, and standings synchronization."""

    def __init__(self, settings: Optional[Settings] = None):
        self.settings = settings or get_settings()
        self.sportscore = SportScoreProvider(self.settings)
        self.opencricket = OpenCricketProvider(self.settings)
        self.cricsheet = CricsheetProvider(self.settings)
        self._tasks: list[asyncio.Task] = []
        self._stop_event = asyncio.Event()
        self._people_registry: Optional[dict[str, str]] = None

    def ensure_provider_metadata(self) -> None:
        with session_scope() as db:
            for name, display, configured, plan, licence in [
                (
                    "sportscore",
                    "SportScore Cricket API",
                    self.settings.sportscore_enabled,
                    "widget",
                    "SportScore Cricket Widget API (https://sportscore.com)",
                ),
                (
                    "opencricket",
                    "OpenCricket API",
                    self.settings.has_opencricket_key,
                    self.settings.opencricket_plan,
                    "OpenCricket API Terms (https://opencricketapi.com/terms)",
                ),
                (
                    "cricsheet",
                    "Cricsheet Open Data",
                    self.settings.cricsheet_enabled,
                    "open-data",
                    "Cricsheet Open Data (https://cricsheet.org/about/)",
                ),
            ]:
                meta = db.scalar(select(DataSourceMetadata).where(DataSourceMetadata.provider_name == name))
                if meta is None:
                    db.add(
                        DataSourceMetadata(
                            provider_name=name,
                            display_name=display,
                            is_configured=configured,
                            plan_name=plan,
                            licence_notice=licence,
                        )
                    )
                else:
                    meta.is_configured = configured
                    meta.plan_name = plan
                    meta.licence_notice = licence

    async def sync_live(self) -> int:
        if self.settings.sportscore_enabled:
            try:
                with session_scope() as db:
                    completed_rows = db.scalars(
                        select(Match).where(
                            Match.source_provider == "sportscore",
                            Match.status.in_(["COMPLETED", "RESULT"]),
                            Match.data_availability == "SCORECARD",
                        )
                    ).all()
                    skip_slugs = {
                        (m.raw_metadata or {}).get("slug")
                        for m in completed_rows
                        if (m.raw_metadata or {}).get("slug")
                    }

                all_matches = await self.sportscore.fetch_all_matches(
                    limit=50,
                    enrich_live=True,
                    skip_detail_slugs=skip_slugs,
                )
                changed_payloads: list[dict] = []
                with session_scope() as db:
                    upserted = 0
                    for dto in all_matches:
                        m, changed = upsert_match(db, dto)
                        if m is not None:
                            upserted += 1
                            if changed:
                                changed_payloads.append(serialize_match(m))
                    record_sync_run(db, "sportscore", "LIVE", "SUCCESS", len(all_matches), upserted)
                if changed_payloads:
                    await broadcaster.publish(
                        "live_matches",
                        {"matches": changed_payloads, "updated_at": datetime.now(timezone.utc).isoformat()},
                    )
                return upserted
            except (ProviderError, Exception) as exc:
                logger.warning("SportScore live/fixtures sync failed: %s", exc)
                with session_scope() as db:
                    record_sync_run(db, "sportscore", "LIVE", "FAILED", error_message=str(exc))
                return 0

        if not self.settings.supports_live_polling:
            with session_scope() as db:
                reason = (
                    "OPENCRICKET_API_KEY not set"
                    if not self.settings.has_opencricket_key
                    else f"Plan '{self.settings.opencricket_plan}' does not include /v1/live (requires Developer+)"
                )
                record_sync_run(db, "opencricket", "LIVE", "SKIPPED", error_message=reason)
            return 0

        try:
            matches = await self.opencricket.fetch_live_matches()
            changed_payloads: list[dict] = []
            with session_scope() as db:
                upserted = 0
                for dto in matches:
                    m, changed = upsert_match(db, dto)
                    if m is not None:
                        upserted += 1
                        if changed:
                            changed_payloads.append(serialize_match(m))
                record_sync_run(db, "opencricket", "LIVE", "SUCCESS", len(matches), upserted)

            if changed_payloads:
                await broadcaster.publish("live_matches", {"matches": changed_payloads, "updated_at": datetime.now(timezone.utc).isoformat()})
            return upserted
        except ProviderError as exc:
            logger.warning("Live sync failed: %s", exc)
            with session_scope() as db:
                record_sync_run(db, "opencricket", "LIVE", "FAILED", error_message=str(exc))
            return 0

    @staticmethod
    def reconcile_stale_upcoming_fixtures(db, now: Optional[datetime] = None) -> int:
        """Mark UPCOMING fixtures whose start_time passed >6h ago as STALE without fabricating status."""
        cutoff = (now or datetime.now(timezone.utc)) - timedelta(hours=6)
        expired = db.scalars(
            select(Match).where(
                Match.status == "UPCOMING",
                Match.start_time.is_not(None),
                Match.data_freshness != "STALE",
            )
        ).all()
        updated = 0
        for m in expired:
            st = m.start_time if m.start_time.tzinfo else m.start_time.replace(tzinfo=timezone.utc)
            if st < cutoff:
                m.data_freshness = "STALE"
                updated += 1
        return updated

    async def sync_fixtures(self) -> int:
        if self.settings.sportscore_enabled:
            try:
                fixtures = await self.sportscore.fetch_upcoming_fixtures(days=14)
                with session_scope() as db:
                    upserted = 0
                    for dto in fixtures:
                        m, _ = upsert_match(db, dto)
                        if m is not None:
                            upserted += 1
                    self.reconcile_stale_upcoming_fixtures(db)
                    record_sync_run(db, "sportscore", "FIXTURES", "SUCCESS", len(fixtures), upserted)
                return upserted
            except ProviderError as exc:
                logger.warning("SportScore fixtures sync failed: %s", exc)
                with session_scope() as db:
                    record_sync_run(db, "sportscore", "FIXTURES", "FAILED", error_message=str(exc))
                return 0

        if not self.settings.supports_live_polling:
            return 0
        try:
            fixtures = await self.opencricket.fetch_upcoming_fixtures(days=14)
            with session_scope() as db:
                upserted = 0
                for dto in fixtures:
                    m, _ = upsert_match(db, dto)
                    if m is not None:
                        upserted += 1
                record_sync_run(db, "opencricket", "FIXTURES", "SUCCESS", len(fixtures), upserted)
            return upserted
        except ProviderError as exc:
            logger.warning("Fixtures sync failed: %s", exc)
            with session_scope() as db:
                record_sync_run(db, "opencricket", "FIXTURES", "FAILED", error_message=str(exc))
            return 0

    async def backfill_missing_scorecards(self, limit: int = 5) -> int:
        """Fetch scorecards for completed OpenCricket matches that only have SUMMARY data."""
        if not self.settings.has_opencricket_key:
            return 0
        with session_scope() as db:
            pending = db.scalars(
                select(Match)
                .where(
                    Match.source_provider == "opencricket",
                    Match.status.in_(["RESULT", "COMPLETED"]),
                    Match.data_availability == "SUMMARY",
                )
                .limit(limit)
            ).all()
            targets = [(m.id, m.external_match_id) for m in pending]

        updated = 0
        for match_id, ext_id in targets:
            try:
                innings_list = await self.opencricket.fetch_match_scorecard(ext_id)
                if not innings_list:
                    continue
                with session_scope() as db:
                    m = db.scalar(select(Match).where(Match.id == match_id))
                    if m is not None:
                        upsert_innings_for_match(db, m, innings_list)
                        m.data_availability = "SCORECARD"
                        updated += 1
            except ProviderError as exc:
                logger.debug("Scorecard backfill skipped for %s: %s", ext_id, exc)
        return updated

    async def sync_historical(self, limit: int = 20, max_pages: int = 3) -> int:
        total_upserted = 0
        if self.settings.has_opencricket_key:
            try:
                cursor: Optional[str] = None
                fetched_total = 0
                upserted_total = 0
                for _ in range(max_pages):
                    matches, cursor = await self.opencricket.fetch_historical_matches(limit=limit, cursor=cursor)
                    fetched_total += len(matches)
                    with session_scope() as db:
                        for dto in matches:
                            m, _ = upsert_match(db, dto)
                            if m is not None:
                                upserted_total += 1
                    if not cursor or not matches:
                        break
                comps = await self.opencricket.fetch_competitions()
                with session_scope() as db:
                    upsert_competitions(db, comps)
                    record_sync_run(db, "opencricket", "HISTORICAL", "SUCCESS", fetched_total, upserted_total)
                total_upserted += upserted_total
                await self.backfill_missing_scorecards(limit=5)
            except ProviderError as exc:
                logger.warning("OpenCricket historical sync failed: %s", exc)
                with session_scope() as db:
                    record_sync_run(db, "opencricket", "HISTORICAL", "FAILED", error_message=str(exc))

        if self.settings.cricsheet_enabled:
            try:
                with session_scope() as db:
                    existing_ids = set(
                        db.scalars(
                            select(Match.external_match_id).where(
                                Match.source_provider == "cricsheet",
                                Match.data_availability == "BALL_BY_BALL",
                            )
                        ).all()
                    )

                matches, _ = await self.cricsheet.fetch_historical_matches(
                    limit=limit,
                    skip_external_ids=existing_ids,
                )

                if self._people_registry is None:
                    try:
                        self._people_registry = await self.cricsheet.fetch_people_registry()
                    except ProviderError as exc:
                        logger.debug("Skipping people.csv enrichment: %s", exc)
                        self._people_registry = {}

                with session_scope() as db:
                    upserted = 0
                    for dto in matches:
                        m, _ = upsert_match(db, dto)
                        if m is not None:
                            upserted += 1
                    if self._people_registry:
                        unlinked = db.scalars(
                            select(Player).where(
                                Player.source_provider == "cricsheet",
                                Player.registry_id.is_(None),
                            )
                        ).all()
                        for pl in unlinked:
                            reg_id = self._people_registry.get(pl.name.strip().lower())
                            if reg_id:
                                pl.registry_id = reg_id
                    record_sync_run(db, "cricsheet", "HISTORICAL", "SUCCESS", len(matches), upserted)
                    total_upserted += upserted
            except ProviderError as exc:
                logger.warning("Cricsheet historical sync failed: %s", exc)
                with session_scope() as db:
                    record_sync_run(db, "cricsheet", "HISTORICAL", "FAILED", error_message=str(exc))

        return total_upserted

    async def sync_standings_for_competition(self, comp_ext_id: str, comp_name: str, season: Optional[str] = None) -> int:
        if not self.settings.has_opencricket_key:
            return 0
        try:
            rows = await self.opencricket.fetch_standings(comp_ext_id, season=season)
            with session_scope() as db:
                count = upsert_standings(db, "opencricket", comp_ext_id, comp_name, rows, season=season)
                record_sync_run(db, "opencricket", "STANDINGS", "SUCCESS", len(rows), count)
                return count
        except ProviderError as exc:
            logger.warning("Standings sync failed for %s: %s", comp_ext_id, exc)
            return 0

    async def _loop(self, interval_seconds: int, fn) -> None:
        while not self._stop_event.is_set():
            try:
                await fn()
            except Exception as exc:
                logger.exception("Scheduler task error: %s", exc)
            try:
                await asyncio.wait_for(self._stop_event.wait(), timeout=interval_seconds)
            except asyncio.TimeoutError:
                continue

    def start(self) -> None:
        self.ensure_provider_metadata()
        if not self.settings.enable_scheduler:
            return
        self._stop_event.clear()
        self._tasks = [
            asyncio.create_task(self._loop(self.settings.live_poll_interval_seconds, self.sync_live)),
            asyncio.create_task(self._loop(self.settings.fixtures_poll_interval_seconds, self.sync_fixtures)),
            asyncio.create_task(self._loop(self.settings.historical_sync_interval_seconds, self.sync_historical)),
        ]

    async def stop(self) -> None:
        self._stop_event.set()
        for t in self._tasks:
            t.cancel()
        if self._tasks:
            await asyncio.gather(*self._tasks, return_exceptions=True)
        self._tasks.clear()
