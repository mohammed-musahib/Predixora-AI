from functools import lru_cache
from typing import List, Optional
from urllib.parse import parse_qsl, quote, unquote, urlencode, urlparse, urlunparse

from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

_DEV_DEFAULT_SECRET = "dev-only-change-me-in-env-min-32-characters-long"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_NAME: str = "PREDIXORA AI"
    APP_TAGLINE: str = "Predict Smarter. Maintain Better."
    ENVIRONMENT: str = "development"
    DEBUG: bool = False

    # PostgreSQL / Supabase URL in production; local SQLite dev URL for offline verification
    DATABASE_URL: str = "sqlite:///./predixora_dev.db"
    # Set true when connecting through Supabase Transaction Pooler (port 6543)
    DB_USE_NULL_POOL: bool = False

    # Security — MUST be overridden via environment variable in production
    JWT_SECRET_KEY: str = _DEV_DEFAULT_SECRET
    JWT_ALGORITHM: str = "HS256"
    JWT_EXPIRE_MINUTES: int = 1440

    # Strict comma-separated CORS allowlist (no wildcards with credentials)
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"
    # Optional regex for preview deployments, e.g. ^https://predixora-ai.*\.vercel\.app$
    CORS_ORIGIN_REGEX: Optional[str] = None

    # ML model artifact paths (relative to backend/)
    MODEL_PATH: str = "ml/model.pkl"
    MODEL_METADATA_PATH: str = "ml/model_metadata.json"
    DEFAULT_FAILURE_THRESHOLD: float = 0.50

    @model_validator(mode="after")
    def validate_production_settings(self) -> "Settings":
        if self.ENVIRONMENT.strip().lower() == "production":
            if self.JWT_SECRET_KEY == _DEV_DEFAULT_SECRET or len(self.JWT_SECRET_KEY.strip()) < 32:
                raise ValueError(
                    "In production, JWT_SECRET_KEY must be set to a strong random secret (at least 32 characters)."
                )
            if self.DATABASE_URL.strip().lower().startswith("sqlite"):
                raise ValueError(
                    "In production, DATABASE_URL must point to PostgreSQL (e.g. Supabase), not SQLite."
                )
        return self

    @property
    def cors_origins_list(self) -> List[str]:
        origins: List[str] = []
        for raw in self.CORS_ORIGINS.split(","):
            cleaned = raw.strip().rstrip("/")
            if cleaned and cleaned not in origins:
                origins.append(cleaned)
        return origins

    @property
    def cors_origin_regex_clean(self) -> Optional[str]:
        if not self.CORS_ORIGIN_REGEX:
            return None
        val = self.CORS_ORIGIN_REGEX.strip()
        return val or None

    @property
    def sqlalchemy_database_url(self) -> str:
        url = self.DATABASE_URL.strip()
        # Normalize legacy/v3 schemes to psycopg2 (matches installed psycopg2-binary dependency)
        if url.startswith("postgres://"):
            url = "postgresql+psycopg2://" + url[len("postgres://"):]
        elif url.startswith("postgresql://"):
            url = "postgresql+psycopg2://" + url[len("postgresql://"):]
        elif url.startswith("postgresql+psycopg://"):
            url = "postgresql+psycopg2://" + url[len("postgresql+psycopg://"):]

        if url.startswith("postgresql+psycopg2://"):
            scheme, rest = url.split("://", 1)
            # Split authority/path on the LAST '@' so raw '@' inside passwords won't break parsing
            if "@" in rest:
                userinfo, host_and_rest = rest.rsplit("@", 1)
                if ":" in userinfo:
                    user, password = userinfo.split(":", 1)
                    # Decode once then encode so raw (@, #, :, /, ?, %) and pre-encoded (%40) passwords both work
                    safe_user = quote(unquote(user), safe="")
                    safe_password = quote(unquote(password), safe="")
                    url = f"{scheme}://{safe_user}:{safe_password}@{host_and_rest}"

            # Ensure Supabase PostgreSQL connections enforce SSL
            parsed = urlparse(url)
            host = (parsed.hostname or "").lower()
            query_params = dict(parse_qsl(parsed.query, keep_blank_values=True))
            if ("supabase.co" in host or "supabase.com" in host) and "sslmode" not in query_params:
                query_params["sslmode"] = "require"
                url = urlunparse(parsed._replace(query=urlencode(query_params)))
        return url


@lru_cache
def get_settings() -> Settings:
    return Settings()
