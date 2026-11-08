from datetime import datetime, timezone
from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field


def get_utc_now() -> datetime:
    return datetime.now(timezone.utc)


EventCategory = Literal['authentication', 'process', 'network', 'privilege', 'system', 'file']
EventSeverity = Literal['CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'INFORMATIONAL']
HostOS = Literal['windows', 'linux']


class EventClassification(BaseModel):
    code: int
    action: str
    category: EventCategory
    severity: EventSeverity
    provider: str
    channel: str


class HostDetails(BaseModel):
    hostname: str
    ip: str
    os: HostOS
    os_version: Optional[str] = None


class UserDetails(BaseModel):
    name: Optional[str] = None
    domain: Optional[str] = None
    id: Optional[str] = None
    logon_type: Optional[int] = None


class ProcessDetails(BaseModel):
    name: Optional[str] = None
    path: Optional[str] = None
    command_line: Optional[str] = None
    pid: Optional[int] = None
    parent_name: Optional[str] = None
    parent_pid: Optional[int] = None
    hash_sha256: Optional[str] = None


class NetworkDetails(BaseModel):
    source_ip: Optional[str] = None
    source_port: Optional[int] = None
    destination_ip: Optional[str] = None
    destination_port: Optional[int] = None
    protocol: Optional[str] = None


class SecurityEventModel(BaseModel):
    id: Optional[str] = Field(default=None, alias="_id")
    event_uuid: str
    schema_version: str = "1.0.0"
    agent_id: Optional[str] = None
    endpoint_id: Optional[str] = None
    source_record_id: int = 0
    timestamp: datetime = Field(default_factory=get_utc_now, alias="@timestamp")
    ingested_at: Optional[datetime] = None

    event: EventClassification
    host: HostDetails
    user: Optional[UserDetails] = None
    process: Optional[ProcessDetails] = None
    network: Optional[NetworkDetails] = None

    message: str = ""
    source_data: Dict[str, Any] = Field(default_factory=dict)
    raw: Dict[str, Any] = Field(default_factory=dict)
    metadata: Dict[str, Any] = Field(default_factory=dict)

    model_config = {
        "populate_by_name": True,
        "arbitrary_types_allowed": True
    }

