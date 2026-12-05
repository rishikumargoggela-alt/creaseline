import uuid
from typing import Optional
from sqlalchemy import Float, ForeignKey, Integer, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin


class StandingRow(Base, TimestampMixin):
    __tablename__ = "standings"
    __table_args__ = (
        UniqueConstraint("series_id", "group_name", "team_name", name="uq_standing_series_group_team"),
    )

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: str(uuid.uuid4()))
    series_id: Mapped[str] = mapped_column(ForeignKey("series.id", ondelete="CASCADE"), nullable=False, index=True)
    group_name: Mapped[str] = mapped_column(String(64), default="Overall", nullable=False)
    position: Mapped[int] = mapped_column(Integer, nullable=False)
    team_id: Mapped[Optional[str]] = mapped_column(ForeignKey("teams.id", ondelete="SET NULL"), nullable=True)
    team_name: Mapped[str] = mapped_column(String(128), nullable=False)
    played: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    won: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    lost: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    tied: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    no_result: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    nrr: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    points: Mapped[int] = mapped_column(Integer, default=0, nullable=False)

    series: Mapped["Series"] = relationship(back_populates="standings")
