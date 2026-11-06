from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from fastapi import APIRouter, HTTPException, Query, status

from app.models.alert import (
    AlertModel,
    AlertStatusUpdateRequest,
    AlertSeverity,
    AlertStatus,
    TriageEntry
)
from app.core.database import get_db
from app.core.logging import logger

router = APIRouter(prefix="/api/v1/alerts", tags=["Alerts"])


@router.get("", response_model=List[AlertModel], summary="List and filter detection alerts")
async def list_alerts(
    status_filter: Optional[AlertStatus] = Query(None, alias="status"),
    severity_filter: Optional[AlertSeverity] = Query(None, alias="severity"),
    hostname: Optional[str] = Query(None),
    user_name: Optional[str] = Query(None),
    limit: int = Query(default=50, ge=1, le=200),
    skip: int = Query(default=0, ge=0)
):
    db = get_db()
    if db is None:
        return []

    query: Dict[str, Any] = {}
    if status_filter:
        query["status"] = status_filter
    if severity_filter:
        query["severity"] = severity_filter
    if hostname:
        query["trigger_summary.hostname"] = {"$regex": hostname, "$options": "i"}
    if user_name:
        query["trigger_summary.user_name"] = {"$regex": user_name, "$options": "i"}

    alerts = []
    cursor = db["alerts"].find(query).sort("created_at", -1).skip(skip).limit(limit)
    async for doc in cursor:
        doc["_id"] = str(doc["_id"])
        try:
            alerts.append(AlertModel(**doc))
        except Exception as e:
            logger.warning("Error parsing alert %s: %s", doc.get("alert_id"), str(e))

    return alerts


@router.get("/{alert_id}", response_model=AlertModel, summary="Get details of a specific alert")
async def get_alert(alert_id: str):
    db = get_db()
    if db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database unavailable"
        )

    doc = await db["alerts"].find_one({"alert_id": alert_id})
    if not doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Alert '{alert_id}' not found"
        )

    doc["_id"] = str(doc["_id"])
    return AlertModel(**doc)


@router.patch("/{alert_id}/status", response_model=AlertModel, summary="Update triage status of an alert")
async def update_alert_status(alert_id: str, payload: AlertStatusUpdateRequest):
    db = get_db()
    if db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database unavailable"
        )

    # Validation: Transitioning to CLOSED_FALSE_POSITIVE mandates an explanatory note
    if payload.status == "CLOSED_FALSE_POSITIVE" and (not payload.note or not payload.note.strip()):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Closing an alert as CLOSED_FALSE_POSITIVE requires an explanatory note"
        )

    doc = await db["alerts"].find_one({"alert_id": alert_id})
    if not doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Alert '{alert_id}' not found"
        )

    triage_entry = {
        "author": payload.author or "analyst",
        "action": f"STATUS_CHANGED_TO_{payload.status}",
        "notes": payload.note or f"Status transitioned to {payload.status}",
        "timestamp": datetime.now(timezone.utc)
    }

    now = datetime.now(timezone.utc)
    await db["alerts"].update_one(
        {"alert_id": alert_id},
        {
            "$set": {"status": payload.status, "updated_at": now},
            "$push": {"triage_history": triage_entry}
        }
    )

    updated_doc = await db["alerts"].find_one({"alert_id": alert_id})
    updated_doc["_id"] = str(updated_doc["_id"])
    return AlertModel(**updated_doc)

