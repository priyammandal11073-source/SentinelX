from datetime import datetime, timezone
from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field


def get_utc_now() -> datetime:
    return datetime.now(timezone.utc)


AlertSeverity = Literal['CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'INFORMATIONAL']
AlertStatus = Literal[
    'NEW',
    'ACKNOWLEDGED',
    'UNDER_INVESTIGATION',
    'CONFIRMED_TRUE_POSITIVE',
    'CLOSED_FALSE_POSITIVE',
    'ESCALATED'
]


class TriggerSummary(BaseModel):
    user_name: Optional[str] = None
    hostname: str
    source_ip: Optional[str] = None
    process_name: Optional[str] = None
    details: str


class EvidenceItem(BaseModel):
    event_uuid: str
    timestamp: str
    event_code: int
    action: str
    description: str
    data: Dict[str, Any] = Field(default_factory=dict)


class TriageEntry(BaseModel):
    author: str
    action: str
    notes: Optional[str] = None
    timestamp: datetime = Field(default_factory=get_utc_now)


class AlertModel(BaseModel):
    id: Optional[str] = Field(default=None, alias="_id")
    alert_id: str
    rule_id: str
    title: str
    severity: AlertSeverity
    confidence: int = Field(default=80, ge=0, le=100)
    status: AlertStatus = "NEW"
    agent_id: Optional[str] = None
    endpoint_id: Optional[str] = None
    endpoint_details: Dict[str, Any] = Field(default_factory=dict)
    trigger_event_ids: List[str] = Field(default_factory=list)
    trigger_summary: TriggerSummary
    evidence: List[EvidenceItem] = Field(default_factory=list)
    matched_event_count: int = Field(default=0, ge=0)
    mitre_mappings: List[Dict[str, str]] = Field(default_factory=list)
    assigned_to: Optional[str] = None
    incident_id: Optional[str] = None
    triage_history: List[TriageEntry] = Field(default_factory=list)
    suppression_fingerprint: str
    created_at: datetime = Field(default_factory=get_utc_now)
    updated_at: datetime = Field(default_factory=get_utc_now)

    model_config = {
        "populate_by_name": True,
        "arbitrary_types_allowed": True
    }


class AlertStatusUpdateRequest(BaseModel):
    status: AlertStatus
    note: Optional[str] = None
    author: Optional[str] = "analyst"

