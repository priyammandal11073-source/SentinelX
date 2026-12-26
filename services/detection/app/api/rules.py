from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from fastapi import APIRouter, Depends, Header, HTTPException, Query, status

from app.engine import get_engine
from app.engine.evaluator import SafeEvaluator
from app.models.rule import (
    DetectionRuleModel,
    RuleCreateRequest,
    RuleToggleRequest,
    RuleTestRequest,
    RuleTestResponse,
    RuleSeverity,
    RuleStatus,
    RuleType
)
from app.core.database import get_db
from app.core.config import verify_internal_service_key
from app.core.logging import logger


def verify_internal_key(x_internal_service_key: Optional[str] = Header(None)) -> None:
    verify_internal_service_key(x_internal_service_key)


router = APIRouter(tags=["Rules"], dependencies=[Depends(verify_internal_key)])


@router.get(
    "/internal/rules/active",
    response_model=List[DetectionRuleModel],
    summary="Get all currently active detection rules"
)
async def get_active_rules():
    engine = get_engine()
    return [r for r in engine.rules.values() if r.status in ("ENABLED", "TESTING")]


@router.post(
    "/internal/rules/reload",
    summary="Reload detection rules from MongoDB catalog"
)
async def reload_rules():
    engine = get_engine()
    loaded_count = await engine.sync_rules_from_db()
    return {
        "status": "RELOADED",
        "rules_count": loaded_count,
        "timestamp": datetime.now(timezone.utc).isoformat()
    }


@router.get(
    "/api/v1/rules",
    response_model=List[DetectionRuleModel],
    summary="List all detection rules"
)
async def list_rules(
    status_filter: Optional[RuleStatus] = Query(None, alias="status"),
    severity_filter: Optional[RuleSeverity] = Query(None, alias="severity"),
    rule_type_filter: Optional[RuleType] = Query(None, alias="rule_type"),
    limit: int = Query(default=100, ge=1, le=500),
    skip: int = Query(default=0, ge=0)
):
    db = get_db()
    if db is not None:
        try:
            query: Dict[str, Any] = {}
            if status_filter:
                query["status"] = status_filter
            if severity_filter:
                query["severity"] = severity_filter
            if rule_type_filter:
                query["rule_type"] = rule_type_filter

            rules: List[DetectionRuleModel] = []
            cursor = db["detection_rules"].find(query).skip(skip).limit(limit)
            async for doc in cursor:
                doc["_id"] = str(doc["_id"])
                try:
                    rules.append(DetectionRuleModel(**doc))
                except Exception as exc:
                    logger.warning("Skipping malformed rule %s: %s", doc.get("rule_id"), str(exc))
            return rules
        except Exception as exc:
            logger.warning("Failed to list rules from MongoDB, falling back to in-memory cache: %s", str(exc))

    # Fallback to in-memory rules
    engine = get_engine()
    res = list(engine.rules.values())
    if status_filter:
        res = [r for r in res if r.status == status_filter]
    if severity_filter:
        res = [r for r in res if r.severity == severity_filter]
    if rule_type_filter:
        res = [r for r in res if r.rule_type == rule_type_filter]
    return res[skip: skip + limit]


@router.post(
    "/api/v1/rules",
    response_model=DetectionRuleModel,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new detection rule"
)
async def create_rule(rule_in: RuleCreateRequest):
    # Safe validation of query_conditions, exceptions, and sequence_steps - strict zero-eval
    is_valid, error_msg = SafeEvaluator.validate_detection_logic(rule_in.detection_logic)
    if not is_valid:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid rule conditions syntax: {error_msg}"
        )

    db = get_db()
    rule_doc = DetectionRuleModel(
        rule_id=rule_in.rule_id,
        name=rule_in.name,
        description=rule_in.description,
        severity=rule_in.severity,
        status=rule_in.status,
        rule_type=rule_in.rule_type,
        confidence=rule_in.confidence,
        detection_logic=rule_in.detection_logic,
        mitre_techniques=rule_in.mitre_techniques,
        suppression_window_sec=rule_in.suppression_window_sec,
        author=rule_in.author or "SentinelX Detection Engineering",
        version=1,
        created_at=datetime.now(timezone.utc),
        updated_at=datetime.now(timezone.utc)
    )

    if db is not None:
        existing = await db["detection_rules"].find_one({"rule_id": rule_in.rule_id})
        if existing:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Detection rule with rule_id '{rule_in.rule_id}' already exists"
            )
        rule_dict = rule_doc.model_dump(by_alias=True)
        rule_dict.pop("_id", None)
        rule_dict.pop("id", None)
        res = await db["detection_rules"].insert_one(rule_dict)
        rule_doc.id = str(res.inserted_id)

    # Update in-memory engine rules
    engine = get_engine()
    engine.rules[rule_doc.rule_id] = rule_doc

    return rule_doc


@router.patch(
    "/api/v1/rules/{rule_id}/toggle",
    response_model=DetectionRuleModel,
    summary="Enable, disable, or test a detection rule"
)
async def toggle_rule(rule_id: str, payload: RuleToggleRequest):
    engine = get_engine()
    db = get_db()

    target_rule: Optional[DetectionRuleModel] = engine.rules.get(rule_id)

    if db is not None:
        existing = await db["detection_rules"].find_one({"rule_id": rule_id})
        if not existing and not target_rule:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Rule with rule_id '{rule_id}' not found"
            )
        now = datetime.now(timezone.utc)
        await db["detection_rules"].update_one(
            {"rule_id": rule_id},
            {"$set": {"status": payload.status, "updated_at": now}}
        )
        updated_doc = await db["detection_rules"].find_one({"rule_id": rule_id})
        if updated_doc:
            updated_doc["_id"] = str(updated_doc["_id"])
            target_rule = DetectionRuleModel(**updated_doc)
            engine.rules[rule_id] = target_rule
            return target_rule

    if target_rule:
        target_rule.status = payload.status
        target_rule.updated_at = datetime.now(timezone.utc)
        engine.rules[rule_id] = target_rule
        return target_rule

    raise HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail=f"Rule with rule_id '{rule_id}' not found"
    )


@router.post(
    "/api/v1/rules/test",
    response_model=RuleTestResponse,
    summary="Safely evaluate a rule against a sample event without generating production alerts"
)
async def test_rule_endpoint(payload: RuleTestRequest):
    engine = get_engine()
    rule_data = payload.rule
    try:
        if isinstance(rule_data, dict):
            if "rule_id" not in rule_data:
                rule_data["rule_id"] = "TEST-RULE-001"
            if "name" not in rule_data:
                rule_data["name"] = "Test Rule"
            if "description" not in rule_data:
                rule_data["description"] = "Test evaluation"
            if "severity" not in rule_data:
                rule_data["severity"] = "MEDIUM"
            if "detection_logic" not in rule_data:
                rule_data["detection_logic"] = {"query_conditions": {}}
            rule_obj = DetectionRuleModel(**rule_data)
        elif isinstance(rule_data, DetectionRuleModel):
            rule_obj = rule_data
        else:
            rule_dict = rule_data.model_dump()
            rule_obj = DetectionRuleModel(**rule_dict)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid rule model definition: {str(e)}"
        )

    result = engine.test_rule(rule_obj, payload.sample_event)
    return RuleTestResponse(
        matched=result["matched"],
        rule_id=result["rule_id"],
        matched_conditions=result.get("matched_conditions", []),
        excluded_by=result.get("excluded_by"),
        details=result.get("details", {})
    )


