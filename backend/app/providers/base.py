from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from datetime import datetime
from typing import Any, Optional


class ProviderError(Exception):
    """Base exception for provider adapter failures."""

    def __init__(self, message: str, status_code: Optional[int] = None, retryable: bool = False):
        super().__init__(message)
        self.status_code = status_code
        self.retryable = retryable


class ProviderAuthError(ProviderError):
    """Raised when API key is missing, invalid, or plan-restricted."""


class ProviderRateLimitError(ProviderError):
    """Raised when provider rate limit or monthly quota is exceeded."""


@dataclass
class ProviderCapabilities:
    supports_live: bool = False
    supports_fixtures: bool = False
    supports_historical: bool = False
    supports_scorecards: bool = False
    supports_deliveries: bool = False
    supports_standings: bool = False
    requires_api_key: bool = True
    licence_notice: str = ""


@dataclass
class NormalizedScorecardEntry:
    role: str  # BATTING | BOWLING
    order_index: int
    player_name: str
    runs: Optional[int] = None
    balls: Optional[int] = None
    fours: Optional[int] = None
    sixes: Optional[int] = None
    strike_rate: Optional[float] = None
    dismissal_text: Optional[str] = None
    overs_bowled: Optional[str] = None
    maidens: Optional[int] = None
    runs_conceded: Optional[int] = None
    wickets_taken: Optional[int] = None
    economy: Optional[float] = None


@dataclass
class NormalizedDelivery:
    innings_number: int
    over_number: int
    ball_number: int
    batter_name: str
    bowler_name: str
    non_striker_name: Optional[str] = None
    runs_batter: int = 0
    runs_extras: int = 0
    runs_total: int = 0
    extras_type: Optional[str] = None
    wicket_kind: Optional[str] = None
    player_out: Optional[str] = None


@dataclass
class NormalizedInnings:
    innings_number: int
    batting_team_name: str
    runs: int = 0
    wickets: int = 0
    overs: Optional[str] = None
    declared: bool = False
    super_over: bool = False
    extras_json: Optional[dict] = None
    fall_of_wickets_json: Optional[list] = None
    scorecard_entries: list[NormalizedScorecardEntry] = field(default_factory=list)


@dataclass
class NormalizedMatch:
    source_provider: str
    external_match_id: str
    title: str
    series_name: str
    format: str
    team_a_name: str
    team_b_name: str
    status: str  # LIVE | UPCOMING | RESULT | ABANDONED | POSTPONED | CANCELLED
    status_text: str
    series_external_id: Optional[str] = None
    season: Optional[str] = None
    stage: Optional[str] = None
    gender: Optional[str] = None
    overs_limit: Optional[int] = None
    team_a_short: Optional[str] = None
    team_b_short: Optional[str] = None
    team_a_score: Optional[str] = None
    team_b_score: Optional[str] = None
    venue_name: Optional[str] = None
    city: Optional[str] = None
    provider_state: Optional[str] = None
    result_text: Optional[str] = None
    winner_team_name: Optional[str] = None
    toss_text: Optional[str] = None
    start_time: Optional[datetime] = None
    end_time: Optional[datetime] = None
    source_url: Optional[str] = None
    source_licence: Optional[str] = None
    data_freshness: str = "RECENT"
    data_availability: str = "SUMMARY"
    canonical_key: Optional[str] = None
    retrieved_at: Optional[datetime] = None
    conflict_metadata: Optional[dict[str, Any]] = None
    innings: list[NormalizedInnings] = field(default_factory=list)
    deliveries: list[NormalizedDelivery] = field(default_factory=list)
    raw_metadata: Optional[dict[str, Any]] = None


@dataclass
class NormalizedStandingRow:
    group_name: str
    position: int
    team_name: str
    played: int
    won: int
    lost: int
    tied: int = 0
    no_result: int = 0
    nrr: Optional[float] = None
    points: int = 0


@dataclass
class NormalizedCompetition:
    source_provider: str
    external_id: str
    name: str
    format: Optional[str] = None
    gender: Optional[str] = None
    group_name: Optional[str] = None


class CricketDataProvider(ABC):
    """Provider-agnostic interface so additional cricket data providers can be plugged in."""

    name: str = "base"

    @abstractmethod
    def capabilities(self) -> ProviderCapabilities:
        ...

    @abstractmethod
    async def health_check(self) -> dict[str, Any]:
        ...

    async def fetch_live_matches(self) -> list[NormalizedMatch]:
        return []

    async def fetch_upcoming_fixtures(self, days: int = 14) -> list[NormalizedMatch]:
        return []

    async def fetch_historical_matches(self, limit: int = 50, cursor: Optional[str] = None) -> tuple[list[NormalizedMatch], Optional[str]]:
        return [], None

    async def fetch_match_scorecard(self, external_match_id: str) -> list[NormalizedInnings]:
        return []

    async def fetch_competitions(self) -> list[NormalizedCompetition]:
        return []

    async def fetch_standings(self, competition_external_id: str, season: Optional[str] = None) -> list[NormalizedStandingRow]:
        return []
