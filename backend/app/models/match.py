import uuid
from datetime import datetime
from typing import Optional
from sqlalchemy import DateTime, ForeignKey, Integer, JSON, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin, utcnow


class Match(Base, TimestampMixin):
    __tablename__ = "matches"
    __table_args__ = (
        UniqueConstraint("source_provider", "external_match_id", name="uq_match_provider_ext"),
    )

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: str(uuid.uuid4()))
    source_provider: Mapped[str] = mapped_column(String(32), nullable=False, index=True)
    external_match_id: Mapped[str] = mapped_column(String(128), nullable=False, index=True)
    canonical_key: Mapped[Optional[str]] = mapped_column(String(255), nullable=True, index=True)

    series_id: Mapped[Optional[str]] = mapped_column(ForeignKey("series.id", ondelete="SET NULL"), nullable=True, index=True)
    venue_id: Mapped[Optional[str]] = mapped_column(ForeignKey("venues.id", ondelete="SET NULL"), nullable=True)
    team_a_id: Mapped[Optional[str]] = mapped_column(ForeignKey("teams.id", ondelete="SET NULL"), nullable=True, index=True)
    team_b_id: Mapped[Optional[str]] = mapped_column(ForeignKey("teams.id", ondelete="SET NULL"), nullable=True, index=True)
    winner_team_id: Mapped[Optional[str]] = mapped_column(ForeignKey("teams.id", ondelete="SET NULL"), nullable=True)

    title: Mapped[str] = mapped_column(String(255), nullable=False)
    series_name: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    season: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    stage: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    format: Mapped[str] = mapped_column(String(32), nullable=False, default="T20", index=True)
    gender: Mapped[Optional[str]] = mapped_column(String(16), nullable=True)
    overs_limit: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)

    team_a_name: Mapped[str] = mapped_column(String(128), nullable=False)
    team_b_name: Mapped[str] = mapped_column(String(128), nullable=False)
    team_a_short: Mapped[Optional[str]] = mapped_column(String(32), nullable=True)
    team_b_short: Mapped[Optional[str]] = mapped_column(String(32), nullable=True)
    team_a_score: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    team_b_score: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)

    venue_name: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    city: Mapped[Optional[str]] = mapped_column(String(128), nullable=True)

    # Canonical match status: LIVE | UPCOMING | RESULT | ABANDONED | POSTPONED | CANCELLED
    status: Mapped[str] = mapped_column(String(24), nullable=False, default="UPCOMING", index=True)
    provider_state: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    status_text: Mapped[str] = mapped_column(Text, nullable=False, default="Scheduled")
    result_text: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    toss_text: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)

    start_time: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True, index=True)
    end_time: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    # Provenance & Freshness
    source_url: Mapped[Optional[str]] = mapped_column(String(512), nullable=True)
    source_licence: Mapped[Optional[str]] = mapped_column(String(128), nullable=True)
    last_fetched_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    last_updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    data_freshness: Mapped[str] = mapped_column(String(32), nullable=False, default="UNKNOWN")  # LIVE | RECENT | STALE | HISTORICAL
    data_availability: Mapped[str] = mapped_column(String(32), nullable=False, default="SUMMARY")  # SUMMARY | SCORECARD | BALL_BY_BALL
    raw_metadata: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)

    series: Mapped[Optional["Series"]] = relationship(back_populates="matches")
    innings: Mapped[list["Innings"]] = relationship(back_populates="match", cascade="all, delete-orphan", order_by="Innings.innings_number")
    events: Mapped[list["MatchEvent"]] = relationship(back_populates="match", cascade="all, delete-orphan")
