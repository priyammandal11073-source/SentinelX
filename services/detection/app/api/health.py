from fastapi import APIRouter
from datetime import datetime, timezone
from pydantic import BaseModel

router = APIRouter(tags=["Health"])


class HealthResponse(BaseModel):
    status: str
    service: str
    version: str
    timestamp: str


@router.get("/health", response_model=HealthResponse)
async def get_health():
    return HealthResponse(
        status="ok",
        service="sentinelx-detection-service",
        version="0.1.0",
        timestamp=datetime.now(timezone.utc).isoformat(),
    )
