"""Centralized application settings loaded from environment / .env."""

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    database_url: str = "postgresql+psycopg2://kridha@localhost:5432/event_booking_db"
    secret_key: str = "super-secret-dev-key-change-in-prod"
    access_token_expire_minutes: int = 60
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173,https://stagepass-ashen.vercel.app"
    allowed_origins: str = ""
    allow_vercel_previews: bool = True
    auth_rate_limit_per_minute: int = 60
    skip_create_all: bool = False
    auto_seed: bool = True
    google_client_id: str = ""
    rsa_private_key_pem: str = ""
    rsa_public_key_pem: str = ""
    aes_master_key: str = ""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    @field_validator("database_url", mode="before")
    @classmethod
    def normalize_database_url(cls, v: str) -> str:
        if isinstance(v, str):
            if v.startswith("postgres://"):
                return v.replace("postgres://", "postgresql+psycopg2://", 1)
            if v.startswith("postgresql://"):
                return v.replace("postgresql://", "postgresql+psycopg2://", 1)
        return v

    @property
    def cors_origins_list(self) -> list[str]:
        raw = f"{self.cors_origins},{self.allowed_origins}"
        seen: list[str] = []
        for origin in raw.split(","):
            cleaned = origin.strip().rstrip("/")
            if cleaned and cleaned not in seen:
                seen.append(cleaned)
        return seen


settings = Settings()
