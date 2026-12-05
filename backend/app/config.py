from functools import lru_cache
from typing import List
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "CreaseLine Cricket Intelligence API"
    app_env: str = "development"
    log_level: str = "INFO"

    # Database: PostgreSQL in production; SQLite fallback for local dev/testing
    database_url: str = "sqlite:///./creaseline.db"

    # SportScore API (live matches & upcoming fixtures)
    sportscore_enabled: bool = True
    sportscore_base_url: str = "https://sportscore.com"
    sportscore_api_key: str = ""
    sportscore_rapidapi_host: str = ""
    sportscore_timeout_seconds: float = 10.0
    sportscore_max_retries: int = 3
    sportscore_requests_per_minute: int = 20

    # OpenCricket API (optional secondary/legacy provider)
    opencricket_api_key: str = ""
    opencricket_base_url: str = "https://opencricketapi.com"
    opencricket_plan: str = "starter"  # starter | developer | pro
    opencricket_timeout_seconds: float = 10.0
    opencricket_max_retries: int = 3
    opencricket_requests_per_minute: int = 10  # 10 for starter, 100 for developer

    # Cricsheet supplementary historical dataset
    cricsheet_enabled: bool = True
    cricsheet_base_url: str = "https://cricsheet.org/downloads"

    # Background worker intervals (seconds)
    enable_scheduler: bool = True
    live_poll_interval_seconds: int = 30
    fixtures_poll_interval_seconds: int = 1800
    historical_sync_interval_seconds: int = 21600
    stale_after_seconds: int = 180

    # CORS & API protection (explicit trusted origins; no wildcard in production)
    cors_origins: str = "https://rishikumargoggela-alt.github.io,https://surajkankanti0112-web.github.io,http://localhost:5500,http://127.0.0.1:5500"
    rate_limit_per_minute: int = 120

    @property
    def cors_origin_list(self) -> List[str]:
        raw = self.cors_origins.strip()
        if raw == "*":
            return ["*"]
        return [o.strip() for o in raw.split(",") if o.strip()]

    @property
    def has_opencricket_key(self) -> bool:
        return bool(self.opencricket_api_key and self.opencricket_api_key.strip())

    @property
    def supports_live_polling(self) -> bool:
        return self.has_opencricket_key and self.opencricket_plan.lower() in {"developer", "pro", "enterprise"}


@lru_cache
def get_settings() -> Settings:
    return Settings()
