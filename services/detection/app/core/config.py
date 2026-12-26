import hmac
import os
from pathlib import Path
from typing import List, Literal, Optional
from fastapi import HTTPException, status
from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


DEFAULT_DEV_INTERNAL_SERVICE_KEY = "dev_internal_secret_key_change_in_production"


class Settings(BaseSettings):
    HOST: str = "127.0.0.1"
    PORT: int = 8000
    ENVIRONMENT: Literal["development", "production", "test"] = "development"
    LOG_LEVEL: str = "INFO"
    INTERNAL_SERVICE_KEY: str = DEFAULT_DEV_INTERNAL_SERVICE_KEY
    ALLOWED_ORIGINS: str = "http://localhost:5173,http://localhost:3000"

    # Database
    MONGO_URI: str = "mongodb://127.0.0.1:27017/sentinelx"
    MONGO_DB_NAME: str = "sentinelx"

    # Integration
    BACKEND_API_URL: str = "http://127.0.0.1:3000"
    DEFAULT_SUPPRESSION_WINDOW_SEC: int = 300
    WATERMARK_POLL_INTERVAL_SEC: int = 10

    model_config = SettingsConfigDict(
        env_file=(
            str(Path(__file__).resolve().parent.parent.parent / ".env")
            if os.access(Path(__file__).resolve().parent.parent.parent / ".env", os.R_OK)
            else None
        ),
        env_file_encoding="utf-8",
        extra="ignore"
    )

    @model_validator(mode="after")
    def validate_production_secrets(self) -> "Settings":
        if self.ENVIRONMENT == "production":
            key = (self.INTERNAL_SERVICE_KEY or "").strip()
            if not key or key == DEFAULT_DEV_INTERNAL_SERVICE_KEY:
                raise ValueError(
                    "INTERNAL_SERVICE_KEY must be explicitly set to a non-default secret in production"
                )
            if len(key) < 32:
                raise ValueError(
                    "INTERNAL_SERVICE_KEY must be at least 32 characters in production"
                )
            uri_raw = (self.MONGO_URI or "").strip()
            uri = uri_raw.lower()
            if uri.startswith("mongodb://") or uri.startswith("mongodb+srv://"):
                without_scheme = uri.split("://", 1)[1]
                authority = without_scheme.split("/", 1)[0]
                has_credentials = "@" in authority or "authmechanism=mongodb-x509" in uri
                if not has_credentials:
                    if (
                        authority.startswith("127.0.0.1")
                        or authority.startswith("localhost")
                        or authority.startswith("[::1]")
                    ):
                        raise ValueError(
                            "MONGO_URI cannot use an unauthenticated localhost connection in production"
                        )
                    raise ValueError(
                        "MONGO_URI must include authentication credentials (user:pass@ or authMechanism=MONGODB-X509) in production"
                    )
            if "*" in self.cors_origins:
                raise ValueError(
                    "ALLOWED_ORIGINS cannot contain '*' when credentials are enabled in production"
                )
        return self

    @property
    def cors_origins(self) -> List[str]:
        return [origin.strip() for origin in self.ALLOWED_ORIGINS.split(",") if origin.strip()]


settings = Settings()


def verify_internal_service_key(provided_key: Optional[str]) -> None:
    """
    Validates X-Internal-Service-Key using constant-time comparison.
    Fails closed in every environment (including development) when missing,
    empty, malformed, or mismatched. Never logs secret values.
    """
    expected_key = (settings.INTERNAL_SERVICE_KEY or "").strip()
    if not expected_key:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Internal service authentication is not configured"
        )

    candidate = provided_key.strip() if isinstance(provided_key, str) else ""
    if not candidate or not hmac.compare_digest(
        candidate.encode("utf-8"),
        expected_key.encode("utf-8")
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or missing X-Internal-Service-Key"
        )
