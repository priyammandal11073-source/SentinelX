import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.core.config import settings

client = TestClient(app)


def test_health_endpoints():
    # Without a live DB connection in unit tests, health endpoints fail closed with 503 degraded
    res = client.get("/health")
    assert res.status_code == 503
    data = res.json()
    assert data["status"] == "degraded"
    assert data["database_connected"] is False
    assert data["service"] == "sentinelx-detection-service"
    assert "active_rules_loaded" not in data

    # /internal/health requires internal service key
    assert client.get("/internal/health").status_code == 401

    res_internal = client.get(
        "/internal/health",
        headers={"X-Internal-Service-Key": settings.INTERNAL_SERVICE_KEY},
    )
    assert res_internal.status_code == 503
    int_data = res_internal.json()
    assert int_data["status"] == "DEGRADED"
    assert int_data["database_connected"] is False
    assert int_data["active_rules_loaded"] >= 7


def test_internal_rules_active():
    res = client.get(
        "/internal/rules/active",
        headers={"X-Internal-Service-Key": settings.INTERNAL_SERVICE_KEY}
    )
    assert res.status_code == 200
    rules = res.json()
    assert isinstance(rules, list)
    assert len(rules) >= 7
    assert any(r["rule_id"] == "WIN-BRUTE-FORCE-001" for r in rules)


def test_detect_batch_endpoint(sample_powershell_suspicious_event):
    payload = {
        "batch_id": "bch_test_api_01",
        "event_count": 1,
        "events": [sample_powershell_suspicious_event]
    }

    res = client.post(
        "/internal/detect/batch",
        json=payload,
        headers={"X-Internal-Service-Key": settings.INTERNAL_SERVICE_KEY}
    )

    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "PROCESSED"
    assert data["matched_rules_count"] == 1
    assert len(data["alerts"]) == 1
    assert data["alerts"][0]["rule_id"] == "WIN-POWERSHELL-ENCODED-002"


def test_create_and_toggle_rule():
    new_rule = {
        "rule_id": "API-TEST-RULE-001",
        "name": "API Test Detection Rule",
        "description": "Rule created via API test",
        "severity": "HIGH",
        "status": "ENABLED",
        "rule_type": "SINGLE_EVENT",
        "confidence": 85,
        "detection_logic": {
            "query_conditions": {"event.code": 9999}
        },
        "mitre_techniques": [
            {
                "tactic": "Execution",
                "technique_id": "T1059",
                "technique_name": "Command Execution"
            }
        ],
        "suppression_window_sec": 300
    }

    auth_headers = {"X-Internal-Service-Key": settings.INTERNAL_SERVICE_KEY}
    # Unauthenticated calls must be rejected
    assert client.post("/api/v1/rules", json=new_rule).status_code == 401

    create_res = client.post("/api/v1/rules", json=new_rule, headers=auth_headers)
    assert create_res.status_code == 201
    created = create_res.json()
    assert created["rule_id"] == "API-TEST-RULE-001"

    # Toggle status to DISABLED
    toggle_res = client.patch(
        "/api/v1/rules/API-TEST-RULE-001/toggle",
        json={"status": "DISABLED"},
        headers=auth_headers
    )
    assert toggle_res.status_code == 200
    assert toggle_res.json()["status"] == "DISABLED"


def test_create_rule_rejects_eval_injection():
    malicious_rule = {
        "rule_id": "API-MALICIOUS-001",
        "name": "Malicious Rule",
        "description": "Injects eval",
        "severity": "CRITICAL",
        "status": "ENABLED",
        "rule_type": "SINGLE_EVENT",
        "confidence": 90,
        "detection_logic": {
            "query_conditions": {"expr": "eval('exploit')"}
        },
        "mitre_techniques": []
    }

    res = client.post(
        "/api/v1/rules",
        json=malicious_rule,
        headers={"X-Internal-Service-Key": settings.INTERNAL_SERVICE_KEY}
    )
    assert res.status_code == 400
    assert "Forbidden keyword detected" in res.json()["detail"]


def test_internal_endpoints_reject_missing_empty_and_invalid_keys_even_in_dev(monkeypatch):
    monkeypatch.setattr(settings, "ENVIRONMENT", "development")

    for headers in [{}, {"X-Internal-Service-Key": ""}, {"X-Internal-Service-Key": "wrong_key"}]:
        r_rules = client.get("/internal/rules/active", headers=headers)
        assert r_rules.status_code == 401

        r_detect = client.post(
            "/internal/detect/batch",
            json={"batch_id": "bch_unauth", "events": []},
            headers=headers
        )
        assert r_detect.status_code == 401


def test_settings_production_rejects_default_internal_key():
    from pydantic import ValidationError
    from app.core.config import Settings, DEFAULT_DEV_INTERNAL_SERVICE_KEY

    with pytest.raises(ValidationError):
        Settings(ENVIRONMENT="production", INTERNAL_SERVICE_KEY=DEFAULT_DEV_INTERNAL_SERVICE_KEY)

    with pytest.raises(ValidationError):
        Settings(ENVIRONMENT="invalid_env", INTERNAL_SERVICE_KEY="super_secret_custom_key_123456")

    valid_prod = Settings(
        ENVIRONMENT="production",
        INTERNAL_SERVICE_KEY="super_secret_custom_key_1234567890",
        MONGO_URI="mongodb://sentinelx_app:StrongPass99@sentinelx-mongo:27017/sentinelx?authSource=sentinelx",
    )
    assert valid_prod.ENVIRONMENT == "production"

