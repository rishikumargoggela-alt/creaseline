import uuid
from typing import Optional
from sqlalchemy import Boolean, ForeignKey, Integer, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin


class Competition(Base, TimestampMixin):
    __tablename__ = "competitions"
    __table_args__ = (
        UniqueConstraint("source_provider", "external_id", name="uq_competition_provider_ext"),
    )

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: str(uuid.uuid4()))
    source_provider: Mapped[str] = mapped_column(String(32), nullable=False, index=True)
    external_id: Mapped[str] = mapped_column(String(128), nullable=False)
    name: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    format: Mapped[Optional[str]] = mapped_column(String(32), nullable=True)
    gender: Mapped[Optional[str]] = mapped_column(String(16), nullable=True)
    group_name: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    is_major: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    series_list: Mapped[list["Series"]] = relationship(back_populates="competition", cascade="all, delete-orphan")


class Series(Base, TimestampMixin):
    __tablename__ = "series"
    __table_args__ = (
        UniqueConstraint("source_provider", "external_id", name="uq_series_provider_ext"),
    )

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: str(uuid.uuid4()))
    competition_id: Mapped[Optional[str]] = mapped_column(ForeignKey("competitions.id", ondelete="SET NULL"), nullable=True)
    source_provider: Mapped[str] = mapped_column(String(32), nullable=False, index=True)
    external_id: Mapped[str] = mapped_column(String(128), nullable=False)
    name: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    season: Mapped[Optional[str]] = mapped_column(String(64), nullable=True, index=True)
    format: Mapped[Optional[str]] = mapped_column(String(32), nullable=True)
    match_count: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    has_standings: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    competition: Mapped[Optional["Competition"]] = relationship(back_populates="series_list")
    matches: Mapped[list["Match"]] = relationship(back_populates="series")
    standings: Mapped[list["StandingRow"]] = relationship(back_populates="series", cascade="all, delete-orphan")
