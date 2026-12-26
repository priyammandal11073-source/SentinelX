import pytest
from pydantic import ValidationError
from app.core.config import Settings, DEFAULT_DEV_INTERNAL_SERVICE_KEY


def test_production_accepts_strong_key_and_authenticated_mongo():
    cfg = Settings(
        ENVIRONMENT="production",
        INTERNAL_SERVICE_KEY="s" * 48,
        MONGO_URI="mongodb://sentinelx_app:StrongPass99@sentinelx-mongo:27017/sentinelx?authSource=sentinelx",
    )
    assert cfg.ENVIRONMENT == "production"


def test_production_rejects_default_internal_service_key():
    with pytest.raises(ValidationError, match="non-default secret"):
        Settings(
            ENVIRONMENT="production",
            INTERNAL_SERVICE_KEY=DEFAULT_DEV_INTERNAL_SERVICE_KEY,
            MONGO_URI="mongodb://sentinelx_app:StrongPass99@sentinelx-mongo:27017/sentinelx?authSource=sentinelx",
        )


def test_production_rejects_short_internal_service_key():
    with pytest.raises(ValidationError, match="at least 32 characters"):
        Settings(
            ENVIRONMENT="production",
            INTERNAL_SERVICE_KEY="short-key-123",
            MONGO_URI="mongodb://sentinelx_app:StrongPass99@sentinelx-mongo:27017/sentinelx?authSource=sentinelx",
        )


def test_production_rejects_unauthenticated_localhost_mongo_uri():
    with pytest.raises(ValidationError, match="unauthenticated localhost"):
        Settings(
            ENVIRONMENT="production",
            INTERNAL_SERVICE_KEY="s" * 48,
            MONGO_URI="mongodb://127.0.0.1:27017/sentinelx",
        )


def test_development_allows_local_defaults():
    cfg = Settings(
        ENVIRONMENT="development",
        INTERNAL_SERVICE_KEY=DEFAULT_DEV_INTERNAL_SERVICE_KEY,
        MONGO_URI="mongodb://127.0.0.1:27017/sentinelx",
    )
    assert cfg.ENVIRONMENT == "development"
