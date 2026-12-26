from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, Depends, Header, Response, status
from pydantic import BaseModel

from app import __version__
from app.core.config import verify_internal_service_key
from app.engine import get_engine
from app.core.database import get_db

router = APIRouter(tags=["Health"])


def verify_internal_key(x_internal_service_key: Optional[str] = Header(None)) -> None:
    verify_internal_service_key(x_internal_service_key)


class HealthResponse(BaseModel):
    status: str
    service: str
    version: str
    timestamp: str
    database_connected: bool = False


class InternalHealthResponse(BaseModel):
    status: str = "HEALTHY"
    active_rules_loaded: int
    active_iocs_cached: int = 0
    database_connected: bool
    timestamp: str


@router.get("/health", response_model=HealthResponse)
async def get_health(response: Response):
    db = get_db()
    is_db_connected = False
    if db is not None:
        try:
            await db.command("ping")
            is_db_connected = True
        except Exception:
            is_db_connected = False

    if not is_db_connected:
        response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE

    return HealthResponse(
        status="ok" if is_db_connected else "degraded",
        service="sentinelx-detection-service",
        version=__version__,
        timestamp=datetime.now(timezone.utc).isoformat(),
        database_connected=is_db_connected,
    )


@router.get(
    "/internal/health",
    response_model=InternalHealthResponse,
    dependencies=[Depends(verify_internal_key)],
)
async def get_internal_health(response: Response):
    engine = get_engine()
    db = get_db()
    is_db_connected = False
    if db is not None:
        try:
            await db.command("ping")
            is_db_connected = True
        except Exception:
            is_db_connected = False

    if not is_db_connected:
        response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE

    return InternalHealthResponse(
        status="HEALTHY" if is_db_connected else "DEGRADED",
        active_rules_loaded=len([r for r in engine.rules.values() if r.status in ("ENABLED", "TESTING")]),
        active_iocs_cached=0,
        database_connected=is_db_connected,
        timestamp=datetime.now(timezone.utc).isoformat()
    )
