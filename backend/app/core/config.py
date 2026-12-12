from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables or .env."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    database_url: str = "sqlite:///./fireflies.db"
    cors_origins: str = "http://localhost:3000"
    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.5-flash-lite"
    openai_api_key: str = ""
    app_title: str = "Fireflies.ai Clone API"
    app_version: str = "1.0.0"

    @property
    def cors_origins_list(self) -> list[str]:
        origins = [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]
        return origins or ["http://localhost:3000"]

    @property
    def ai_mode(self) -> str:
        if self.gemini_api_key.strip() or self.openai_api_key.strip():
            return "llm"
        return "deterministic"


@lru_cache
def get_settings() -> Settings:
    return Settings()
