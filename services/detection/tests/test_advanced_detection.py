import pytest
from datetime import datetime, timezone, timedelta
from app.engine.evaluator import SafeEvaluator
from app.engine.correlation import SlidingWindowManager
from app.models.rule import DetectionRuleModel, DetectionLogic, MitreTechnique
from app.engine.detector import DetectionEngine
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_complex_and_or_not_evaluator():
    event = {
        "event": {"code": 4688, "category": "process"},
        "process": {
            "name": "powershell.exe",
            "command_line": "powershell.exe -enc aW52b2tlLW1pbWlrYXR6"
        },
        "user": {"name": "Administrator"}
    }

    # Complex condition: (code == 4688 AND process.name == powershell.exe) AND NOT (user.name == SYSTEM)
    condition = {
        "and": [
            {"field": "event.code", "operator": "eq", "value": 4688},
            {"field": "process.name", "operator": "in", "value": ["powershell.exe", "pwsh.exe"]}
        ],
        "not": {
            "field": "user.name", "operator": "eq", "value": "SYSTEM"
        }
    }

    assert SafeEvaluator.evaluate_condition(event, condition) is True

    # If user was SYSTEM, should not match
    event_system = dict(event, user={"name": "SYSTEM"})
    assert SafeEvaluator.evaluate_condition(event_system, condition) is False


def test_redos_and_regex_length_bounds():
    # Length > 250 characters
    long_pattern = "a" * 260
    is_valid, err = SafeEvaluator.validate_syntax({
        "field": "process.name", "operator": "regex", "value": long_pattern
    })
    assert is_valid is False
    assert "exceeds length bound" in err

    # Catastrophic ReDoS pattern like (a+)+
    redos_pattern = r"(a+)+"
    is_valid_redos, err_redos = SafeEvaluator.validate_syntax({
        "field": "process.name", "operator": "regex", "value": redos_pattern
    })
    assert is_valid_redos is False
    assert "ReDoS" in err_redos


def test_rule_exceptions_evaluation():
    rule = DetectionRuleModel(
        rule_id="TEST-EXC-001",
        name="Suspicious Cmd Execution",
        description="Detects cmd.exe except by authorized backup user",
        severity="HIGH",
        detection_logic=DetectionLogic(
            query_conditions={"field": "process.name", "operator": "eq", "value": "cmd.exe"},
            exceptions=[{"field": "user.name", "operator": "eq", "value": "backup_svc"}]
        )
    )

    engine = DetectionEngine(db=None)

    # 1. Normal user executing cmd.exe -> should match
    ev_normal = {
        "host": {"hostname": "WS-01"},
        "user": {"name": "alice"},
        "process": {"name": "cmd.exe"}
    }
    res_normal = engine.test_rule(rule, ev_normal)
    assert res_normal["matched"] is True
    assert res_normal["excluded_by"] is None

    # 2. Excluded backup user executing cmd.exe -> should be excluded
    ev_backup = {
        "host": {"hostname": "WS-01"},
        "user": {"name": "backup_svc"},
        "process": {"name": "cmd.exe"}
    }
    res_backup = engine.test_rule(rule, ev_backup)
    assert res_backup["matched"] is False
    assert res_backup["excluded_by"] is not None
    assert "backup_svc" in res_backup["excluded_by"]


def test_cross_endpoint_correlation():
    window_mgr = SlidingWindowManager()
    rule_id = "CORR-CROSS-HOST-001"
    group_key = "attacker_user"

    now = datetime.now(timezone.utc)

    # Event 1 on HOST-A
    ev1 = {
        "@timestamp": (now - timedelta(seconds=20)).isoformat(),
        "host": {"hostname": "HOST-A"},
        "user": {"name": "attacker_user"}
    }
    triggered1, _ = window_mgr.check_cross_endpoint_threshold(
        rule_id, group_key, ev1, distinct_endpoint_threshold=2, window_seconds=60
    )
    assert triggered1 is False  # Only 1 host so far

    # Event 2 on HOST-A again -> still 1 distinct host
    ev2 = {
        "@timestamp": (now - timedelta(seconds=10)).isoformat(),
        "host": {"hostname": "HOST-A"},
        "user": {"name": "attacker_user"}
    }
    triggered2, _ = window_mgr.check_cross_endpoint_threshold(
        rule_id, group_key, ev2, distinct_endpoint_threshold=2, window_seconds=60
    )
    assert triggered2 is False

    # Event 3 on HOST-B -> 2 distinct hosts within window -> triggers cross-endpoint alert!
    ev3 = {
        "@timestamp": now.isoformat(),
        "host": {"hostname": "HOST-B"},
        "user": {"name": "attacker_user"}
    }
    triggered3, evidence = window_mgr.check_cross_endpoint_threshold(
        rule_id, group_key, ev3, distinct_endpoint_threshold=2, window_seconds=60
    )
    assert triggered3 is True
    assert len(evidence) == 3


def test_safe_rule_test_endpoint():
    payload = {
        "rule": {
            "rule_id": "TEST-ENDPOINT-RULE",
            "name": "LSASS Access Rule",
            "description": "Detects LSASS process open",
            "severity": "CRITICAL",
            "detection_logic": {
                "query_conditions": {
                    "field": "process.name",
                    "operator": "eq",
                    "value": "lsass.exe"
                }
            }
        },
        "sample_event": {
            "process": {"name": "lsass.exe", "pid": 744},
            "host": {"hostname": "WIN-SRV-DC01"}
        }
    }

    from app.core.config import settings
    res = client.post(
        "/api/v1/rules/test",
        json=payload,
        headers={"X-Internal-Service-Key": settings.INTERNAL_SERVICE_KEY}
    )
    assert res.status_code == 200
    data = res.json()
    assert data["matched"] is True
    assert data["rule_id"] == "TEST-ENDPOINT-RULE"
    assert len(data["matched_conditions"]) > 0
