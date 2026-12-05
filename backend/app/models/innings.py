import uuid
from typing import Optional
from sqlalchemy import Boolean, Float, ForeignKey, Integer, JSON, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin


class Innings(Base, TimestampMixin):
    __tablename__ = "innings"
    __table_args__ = (
        UniqueConstraint("match_id", "innings_number", name="uq_innings_match_num"),
    )

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: str(uuid.uuid4()))
    match_id: Mapped[str] = mapped_column(ForeignKey("matches.id", ondelete="CASCADE"), nullable=False, index=True)
    innings_number: Mapped[int] = mapped_column(Integer, nullable=False)
    batting_team_id: Mapped[Optional[str]] = mapped_column(ForeignKey("teams.id", ondelete="SET NULL"), nullable=True)
    batting_team_name: Mapped[str] = mapped_column(String(128), nullable=False)
    runs: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    wickets: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    overs: Mapped[Optional[str]] = mapped_column(String(16), nullable=True)
    declared: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    super_over: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    extras_json: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
    fall_of_wickets_json: Mapped[Optional[list]] = mapped_column(JSON, nullable=True)

    match: Mapped["Match"] = relationship(back_populates="innings")
    scorecard_entries: Mapped[list["ScorecardEntry"]] = relationship(back_populates="innings", cascade="all, delete-orphan")


class ScorecardEntry(Base, TimestampMixin):
    __tablename__ = "scorecard_entries"
    __table_args__ = (
        UniqueConstraint("innings_id", "role", "player_name", name="uq_scorecard_entry"),
    )

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: str(uuid.uuid4()))
    innings_id: Mapped[str] = mapped_column(ForeignKey("innings.id", ondelete="CASCADE"), nullable=False, index=True)
    player_id: Mapped[Optional[str]] = mapped_column(ForeignKey("players.id", ondelete="SET NULL"), nullable=True)
    role: Mapped[str] = mapped_column(String(16), nullable=False)  # BATTING | BOWLING
    order_index: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    player_name: Mapped[str] = mapped_column(String(128), nullable=False)

    # Batting fields
    runs: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    balls: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    fours: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    sixes: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    strike_rate: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    dismissal_text: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)

    # Bowling fields
    overs_bowled: Mapped[Optional[str]] = mapped_column(String(16), nullable=True)
    maidens: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    runs_conceded: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    wickets_taken: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    economy: Mapped[Optional[float]] = mapped_column(Float, nullable=True)

    innings: Mapped["Innings"] = relationship(back_populates="scorecard_entries")
