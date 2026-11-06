from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter
from pydantic import BaseModel

from app.engine import get_engine
from app.core.database import get_db

router = APIRouter(tags=["Health"])


class HealthResponse(BaseModel):
    status: str
    service: str
    version: str
    timestamp: str
    database_connected: bool = False
    active_rules_loaded: int = 0


class InternalHealthResponse(BaseModel):
    status: str = "HEALTHY"
    active_rules_loaded: int
    active_iocs_cached: int = 0
    database_connected: bool
    timestamp: str


@router.get("/health", response_model=HealthResponse)
async def get_health():
    engine = get_engine()
    db = get_db()
    is_db_connected = False
    if db is not None:
        try:
            await db.command("ping")
            is_db_connected = True
        except Exception:
            is_db_connected = False

    return HealthResponse(
        status="ok",
        service="sentinelx-detection-service",
        version="0.1.0",
        timestamp=datetime.now(timezone.utc).isoformat(),
        database_connected=is_db_connected,
        active_rules_loaded=len(engine.rules)
    )


@router.get("/internal/health", response_model=InternalHealthResponse)
async def get_internal_health():
    engine = get_engine()
    db = get_db()
    is_db_connected = False
    if db is not None:
        try:
            await db.command("ping")
            is_db_connected = True
        except Exception:
            is_db_connected = False

    return InternalHealthResponse(
        status="HEALTHY",
        active_rules_loaded=len([r for r in engine.rules.values() if r.status in ("ENABLED", "TESTING")]),
        active_iocs_cached=0,
        database_connected=is_db_connected,
        timestamp=datetime.now(timezone.utc).isoformat()
    )
