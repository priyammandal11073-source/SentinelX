from typing import Any, Dict, List, Optional
from fastapi import APIRouter, Header, HTTPException, Query, status
from pydantic import BaseModel, Field

from app.engine import get_engine
from app.core.config import verify_internal_service_key
from app.core.logging import logger

router = APIRouter(tags=["Detection"])


class BatchDetectionRequest(BaseModel):
    batch_id: str = Field(..., description="Unique batch identifier")
    event_count: Optional[int] = Field(default=None, description="Reported event count")
    events: List[Dict[str, Any]] = Field(..., description="List of normalized CES events")


class BatchDetectionResponse(BaseModel):
    status: str = "PROCESSED"
    evaluated_rules_count: int
    matched_rules_count: int
    suppressed_count: int = 0
    processing_time_ms: int
    alerts: List[Dict[str, Any]] = []


def verify_internal_key(x_internal_service_key: Optional[str] = Header(None)) -> None:
    """Verifies inter-service authentication token using constant-time comparison."""
    verify_internal_service_key(x_internal_service_key)


@router.post(
    "/internal/detect/batch",
    response_model=BatchDetectionResponse,
    summary="Evaluate batch of normalized events against detection rules"
)
async def detect_batch(
    payload: BatchDetectionRequest,
    x_internal_service_key: Optional[str] = Header(None)
):
    verify_internal_key(x_internal_service_key)

    if not payload.events:
        return BatchDetectionResponse(
            status="PROCESSED",
            evaluated_rules_count=0,
            matched_rules_count=0,
            suppressed_count=0,
            processing_time_ms=0,
            alerts=[]
        )

    engine = get_engine()
    result = await engine.process_batch(payload.events)
    return BatchDetectionResponse(**result)


@router.post(
    "/internal/detect/run",
    summary="Process unprocessed security events from MongoDB"
)
async def detect_unprocessed(
    limit: int = Query(default=200, ge=1, le=1000),
    x_internal_service_key: Optional[str] = Header(None)
):
    verify_internal_key(x_internal_service_key)
    engine = get_engine()
    result = await engine.process_unprocessed_events(limit=limit)
    return result

