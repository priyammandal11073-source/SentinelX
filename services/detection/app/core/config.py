import os
from pathlib import Path
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    HOST: str = "127.0.0.1"
    PORT: int = 8000
    ENVIRONMENT: str = "development"
    LOG_LEVEL: str = "INFO"
    INTERNAL_SERVICE_KEY: str = "dev_internal_secret_key_change_in_production"
    ALLOWED_ORIGINS: str = "http://localhost:5173,http://localhost:3000"

    # Database
    MONGO_URI: str = "mongodb://127.0.0.1:27017/sentinelx"
    MONGO_DB_NAME: str = "sentinelx"

    # Integration
    BACKEND_API_URL: str = "http://127.0.0.1:3000"
    DEFAULT_SUPPRESSION_WINDOW_SEC: int = 300
    WATERMARK_POLL_INTERVAL_SEC: int = 10

    model_config = SettingsConfigDict(
        env_file=str(Path(__file__).resolve().parent.parent.parent / ".env"),
        env_file_encoding="utf-8",
        extra="ignore"
    )

    @property
    def cors_origins(self) -> List[str]:
        return [origin.strip() for origin in self.ALLOWED_ORIGINS.split(",") if origin.strip()]


settings = Settings()
