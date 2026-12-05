import uuid
from datetime import datetime
from typing import Optional
from sqlalchemy import DateTime, ForeignKey, Integer, JSON, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin, utcnow


class Delivery(Base):
    __tablename__ = "deliveries"
    __table_args__ = (
        UniqueConstraint("match_id", "innings_number", "over_number", "ball_number", name="uq_delivery_ball"),
    )

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: str(uuid.uuid4()))
    match_id: Mapped[str] = mapped_column(ForeignKey("matches.id", ondelete="CASCADE"), nullable=False, index=True)
    innings_number: Mapped[int] = mapped_column(Integer, nullable=False)
    over_number: Mapped[int] = mapped_column(Integer, nullable=False)
    ball_number: Mapped[int] = mapped_column(Integer, nullable=False)
    batter_name: Mapped[str] = mapped_column(String(128), nullable=False)
    bowler_name: Mapped[str] = mapped_column(String(128), nullable=False)
    non_striker_name: Mapped[Optional[str]] = mapped_column(String(128), nullable=True)
    runs_batter: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    runs_extras: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    runs_total: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    extras_type: Mapped[Optional[str]] = mapped_column(String(32), nullable=True)
    wicket_kind: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    player_out: Mapped[Optional[str]] = mapped_column(String(128), nullable=True)


class MatchEvent(Base, TimestampMixin):
    __tablename__ = "match_events"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: str(uuid.uuid4()))
    match_id: Mapped[str] = mapped_column(ForeignKey("matches.id", ondelete="CASCADE"), nullable=False, index=True)
    event_type: Mapped[str] = mapped_column(String(32), nullable=False)  # SCORE_UPDATE | WICKET | STATUS_CHANGE | INNINGS_BREAK
    event_time: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    summary: Mapped[str] = mapped_column(Text, nullable=False)
    payload: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)

    match: Mapped["Match"] = relationship(back_populates="events")
