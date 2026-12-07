"""Zentrale Konfiguration. Werte lassen sich per Umgebungsvariable (Präfix SPM_) überschreiben."""

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="SPM_")

    # Sessions: Löschung nach Inaktivität
    session_ttl_minutes: int = 120
    session_cleanup_interval_seconds: int = 60

    # Upload-Grenzen
    max_upload_bytes: int = 10 * 1024 * 1024
    max_rows: int = 50_000

    # Erlaubte Frontend-Herkünfte (nur für lokale Entwicklung ohne Proxy relevant)
    cors_origins: list[str] = ["http://localhost:5173"]


@lru_cache
def get_settings() -> Settings:
    return Settings()
