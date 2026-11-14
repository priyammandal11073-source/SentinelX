from datetime import datetime, timezone
from typing import Any, Dict, List, Literal, Optional, Union
from pydantic import BaseModel, Field, field_validator


def get_utc_now() -> datetime:
    return datetime.now(timezone.utc)


RuleSeverity = Literal['CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'INFORMATIONAL']
RuleStatus = Literal['ENABLED', 'DISABLED', 'TESTING']
RuleType = Literal['SINGLE_EVENT', 'THRESHOLD_WINDOW', 'SEQUENCE', 'CROSS_ENDPOINT', 'MULTI_EVENT']


class MitreTechnique(BaseModel):
    tactic: str
    technique_id: str
    technique_name: str


class DetectionLogic(BaseModel):
    # Declarative condition tree or direct key-value map
    query_conditions: Union[Dict[str, Any], List[Any]] = Field(default_factory=dict)
    # Optional list of exception conditions that prevent an alert if matched
    exceptions: Optional[List[Dict[str, Any]]] = Field(default_factory=list)
    window_seconds: Optional[int] = 60
    threshold_count: Optional[int] = 1
    group_by_fields: Optional[List[str]] = Field(default_factory=lambda: ["user.name", "host.hostname"])
    # Optional sequence definition (e.g., failed logon followed by success)
    sequence_steps: Optional[List[Dict[str, Any]]] = None

    @field_validator("window_seconds")
    @classmethod
    def validate_window(cls, v):
        if v is not None and (v < 1 or v > 86400):
            raise ValueError("window_seconds must be between 1 and 86400 (24h)")
        return v

    @field_validator("threshold_count")
    @classmethod
    def validate_threshold(cls, v):
        if v is not None and v < 1:
            raise ValueError("threshold_count must be >= 1")
        return v


class DetectionRuleModel(BaseModel):
    id: Optional[str] = Field(default=None, alias="_id")
    rule_id: str
    name: str
    description: str
    severity: RuleSeverity
    status: RuleStatus = "ENABLED"
    rule_type: RuleType = "SINGLE_EVENT"
    confidence: int = Field(default=80, ge=0, le=100)
    detection_logic: DetectionLogic
    mitre_techniques: List[MitreTechnique] = Field(default_factory=list)
    suppression_window_sec: int = Field(default=300, ge=0, le=86400)
    author: str = "SentinelX Detection Engineering"
    version: int = 1
    version_history: Optional[List[Dict[str, Any]]] = Field(default_factory=list)
    execution_stats: Optional[Dict[str, Any]] = Field(
        default_factory=lambda: {"last_triggered_at": None, "trigger_count": 0}
    )
    created_at: datetime = Field(default_factory=get_utc_now)
    updated_at: datetime = Field(default_factory=get_utc_now)

    model_config = {
        "populate_by_name": True,
        "arbitrary_types_allowed": True
    }


class RuleCreateRequest(BaseModel):
    rule_id: str
    name: str
    description: str
    severity: RuleSeverity
    status: RuleStatus = "ENABLED"
    rule_type: RuleType = "SINGLE_EVENT"
    confidence: int = Field(default=80, ge=0, le=100)
    detection_logic: DetectionLogic
    mitre_techniques: List[MitreTechnique] = Field(default_factory=list)
    suppression_window_sec: int = Field(default=300, ge=0, le=86400)
    author: Optional[str] = "SentinelX Detection Engineering"


class RuleUpdateRequest(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    severity: Optional[RuleSeverity] = None
    status: Optional[RuleStatus] = None
    rule_type: Optional[RuleType] = None
    confidence: Optional[int] = Field(default=None, ge=0, le=100)
    detection_logic: Optional[DetectionLogic] = None
    mitre_techniques: Optional[List[MitreTechnique]] = None
    suppression_window_sec: Optional[int] = Field(default=None, ge=0, le=86400)


class RuleToggleRequest(BaseModel):
    status: RuleStatus


class RuleTestRequest(BaseModel):
    rule: Union[DetectionRuleModel, RuleCreateRequest, Dict[str, Any]]
    sample_event: Dict[str, Any]


class RuleTestResponse(BaseModel):
    matched: bool
    rule_id: str
    matched_conditions: List[str] = Field(default_factory=list)
    excluded_by: Optional[str] = None
    details: Dict[str, Any] = Field(default_factory=dict)
