import pytest
from app.engine.evaluator import SafeEvaluator, get_nested_field


def test_get_nested_field():
    doc = {
        "event": {"code": 4625, "action": "LogonFailed"},
        "user": {"name": "Administrator", "domain": "CORP"},
        "@timestamp": "2026-11-06T12:00:00Z"
    }

    assert get_nested_field(doc, "event.code") == 4625
    assert get_nested_field(doc, "event.action") == "LogonFailed"
    assert get_nested_field(doc, "user.name") == "Administrator"
    assert get_nested_field(doc, "@timestamp") == "2026-11-06T12:00:00Z"
    assert get_nested_field(doc, "nonexistent.field") is None
    assert get_nested_field({}, "any.field") is None


def test_safe_evaluator_direct_equality():
    event = {
        "event": {"code": 4625, "category": "authentication"},
        "host": {"hostname": "SRV-SEC-01"}
    }

    # Match
    assert SafeEvaluator.evaluate_condition(event, {"event.code": 4625}) is True
    assert SafeEvaluator.evaluate_condition(event, {"event.category": "authentication"}) is True
    # Case insensitive string comparison
    assert SafeEvaluator.evaluate_condition(event, {"host.hostname": "srv-sec-01"}) is True

    # Mismatch
    assert SafeEvaluator.evaluate_condition(event, {"event.code": 4624}) is False
    assert SafeEvaluator.evaluate_condition(event, {"host.hostname": "OTHER-HOST"}) is False


def test_safe_evaluator_compound_operators():
    event = {
        "event": {"code": 4688},
        "process": {"name": "powershell.exe", "command_line": "powershell.exe -enc AAAA"}
    }

    # AND
    assert SafeEvaluator.evaluate_condition(event, {
        "and": [
            {"field": "event.code", "operator": "eq", "value": 4688},
            {"field": "process.name", "operator": "eq", "value": "powershell.exe"}
        ]
    }) is True

    # OR
    assert SafeEvaluator.evaluate_condition(event, {
        "or": [
            {"field": "event.code", "operator": "eq", "value": 4625},
            {"field": "event.code", "operator": "eq", "value": 4688}
        ]
    }) is True

    # NOT
    assert SafeEvaluator.evaluate_condition(event, {
        "not": {"field": "event.code", "operator": "eq", "value": 4625}
    }) is True


def test_safe_evaluator_mongo_style_operators():
    event = {
        "event": {"code": 4625},
        "user": {"logon_type": 10},
        "network": {"source_port": 54321}
    }

    # $in
    assert SafeEvaluator.evaluate_condition(event, {"event.code": {"$in": [4624, 4625]}}) is True
    assert SafeEvaluator.evaluate_condition(event, {"event.code": {"$in": [7045, 1102]}}) is False

    # $gt, $lte
    assert SafeEvaluator.evaluate_condition(event, {"network.source_port": {"$gt": 1024}}) is True
    assert SafeEvaluator.evaluate_condition(event, {"network.source_port": {"$lte": 1000}}) is False

    # $regex
    assert SafeEvaluator.evaluate_condition(event, {"user.logon_type": {"$exists": True}}) is True
    assert SafeEvaluator.evaluate_condition(event, {"missing.field": {"$exists": False}}) is True


def test_safe_evaluator_regex_matching():
    event = {
        "event": {"code": 4688},
        "process": {
            "name": "powershell.exe",
            "command_line": "powershell.exe -ExecutionPolicy Bypass -NoProfile -enc SQBFAFgAIAAoAE4AZQB3AC0ATwBiAGoAZQBjAHQAIABOAGUAdAAuAFcAZQBiAEMAbABpAGUAbgB0ACkALgBEAG8AdwBuAGwAbwBhAGQAUwB0AHIAaQBuAGcAKAApAA=="
        }
    }

    cond = {
        "event.code": 4688,
        "process.command_line": {
            "$regex": "-(?:enc|encodedcommand|e)\\s+[A-Za-z0-9+/=]{10,}|downloadstring|iex\\s*\\(|-executionpolicy\\s+bypass"
        }
    }
    assert SafeEvaluator.evaluate_condition(event, cond) is True

    # Benign powershell without suspicious patterns
    benign_event = {
        "event": {"code": 4688},
        "process": {
            "name": "powershell.exe",
            "command_line": "powershell.exe Get-Process"
        }
    }
    assert SafeEvaluator.evaluate_condition(benign_event, cond) is False


def test_syntax_validation_rejects_eval_and_injection():
    # Safe condition
    valid, err = SafeEvaluator.validate_syntax({"event.code": 4625, "user.name": "admin"})
    assert valid is True
    assert err is None

    # Forbidden patterns
    bad_conditions = [
        {"eval(malicious)": 1},
        {"exec": "rm -rf /"},
        {"field": "__import__('os').system('calc')"},
        {"test": {"sub": ["normal", "locals()"]}}
    ]

    for bad in bad_conditions:
        valid, err = SafeEvaluator.validate_syntax(bad)
        assert valid is False
        assert "Forbidden keyword detected" in err

