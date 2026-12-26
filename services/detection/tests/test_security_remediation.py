"""
Regression tests for Detection Engine security and reliability remediations
(DET-01, DET-02, DET-03, DET-04, DET-05, MED-09, MED-10).
"""

from __future__ import annotations

from datetime import datetime, timezone
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from fastapi.testclient import TestClient

from app.engine.detector import DetectionEngine
from app.engine.evaluator import SafeEvaluator
from app.engine.suppression import SuppressionManager
from app.main import app
from app.models.rule import DetectionRuleModel


client = TestClient(app)


def test_det01_alerts_and_rules_require_internal_auth():
    """DET-01: /api/v1/alerts and /api/v1/rules reject unauthenticated requests."""
    assert client.get("/api/v1/alerts").status_code == 401
    assert client.get("/api/v1/rules").status_code == 401
    assert client.post("/api/v1/rules", json={}).status_code == 401


def test_det03_legitimate_security_keywords_allowed_and_code_injection_blocked():
    """DET-03: Substrings like ExecutionPolicy / psexec are allowed; bare eval()/exec() blocked."""
    valid_rule = {
        "process.command_line": {"$regex": r"(?i)ExecutionPolicy\s+Bypass|psexec\.exe"},
        "event.category": "process",
    }
    is_valid, err = SafeEvaluator.validate_syntax(valid_rule)
    assert is_valid is True, f"Unexpectedly rejected legitimate rule: {err}"

    bad_rule = {"process.command_line": "eval(user_input)"}
    is_valid, _ = SafeEvaluator.validate_syntax(bad_rule)
    assert is_valid is False


def test_det05_mongo_style_regex_redos_rejected():
    """DET-05: Mongo-style $regex operator validates against nested quantifier ReDoS."""
    redos_rule = {"process.command_line": {"$regex": r"(a+)+b"}}
    is_valid, err = SafeEvaluator.validate_syntax(redos_rule)
    assert is_valid is False
    assert "redos" in err.lower() or "unsafe" in err.lower() or "nested" in err.lower()


@pytest.mark.asyncio
async def test_det02_sync_rules_prunes_disabled_and_deleted_rules():
    """DET-02: sync_rules_from_db replaces self.rules so disabled/deleted rules are evicted."""
    keep_doc = {
        "_id": "keep-id",
        "rule_id": "RULE-KEEP",
        "name": "Keep Rule",
        "description": "Active rule",
        "severity": "MEDIUM",
        "status": "ENABLED",
        "rule_type": "SINGLE_EVENT",
        "detection_logic": {"event.code": 4625},
        "suppression_window_seconds": 60,
    }

    async def _async_iter():
        yield keep_doc

    mock_collection = MagicMock()
    mock_collection.count_documents = AsyncMock(return_value=2)
    mock_collection.find = MagicMock(return_value=_async_iter())

    mock_db = MagicMock()
    mock_db.__getitem__ = MagicMock(return_value=mock_collection)

    engine = DetectionEngine(db=mock_db)
    assert len(engine.rules) > 0  # baseline rules loaded initially

    count = await engine.sync_rules_from_db()
    assert count == 1
    assert list(engine.rules.keys()) == ["RULE-KEEP"]


@pytest.mark.asyncio
async def test_det04_custom_sequence_rule_executes():
    """DET-04: Arbitrary custom SEQUENCE rules fire via check_generic_sequence."""
    engine = DetectionEngine()
    custom_rule = DetectionRuleModel(
        rule_id="CUSTOM-SEQ-001",
        name="Recon Followed By Exfil",
        description="Custom two-step sequence",
        severity="HIGH",
        status="ENABLED",
        rule_type="SEQUENCE",
        detection_logic={
            "sequence_steps": [
                {"conditions": {"event.action": "recon"}, "min_count": 1},
                {"conditions": {"event.action": "exfil"}, "min_count": 1},
            ],
            "window_seconds": 300,
            "group_by_fields": ["host.hostname"],
        },
        suppression_window_sec=60,
    )
    engine.rules = {"CUSTOM-SEQ-001": custom_rule}

    now = datetime.now(timezone.utc).isoformat()
    ev1 = {"event_uuid": "s1", "@timestamp": now, "event": {"action": "recon"}, "host": {"hostname": "WS-01"}}
    ev2 = {"event_uuid": "s2", "@timestamp": now, "event": {"action": "exfil"}, "host": {"hostname": "WS-01"}}

    with patch.object(engine, "_persist_alert", new=AsyncMock()):
        res1 = await engine.process_batch([ev1])
        assert res1["matched_rules_count"] == 0
        res2 = await engine.process_batch([ev2])
        assert res2["matched_rules_count"] == 1


def test_med10_suppression_manager_bounds_and_pruning():
    """MED-10: SuppressionManager prunes expired entries and bounds memory cache."""
    mgr = SuppressionManager()
    mgr._memory_cache["expired-fp"] = 1.0
    mgr._prune_expired(now=1000.0)
    assert "expired-fp" not in mgr._memory_cache


def test_deh2_redos_variants_depth_and_input_bounds():
    """DE-H2: Reject nested quantifier variants, overlapping quantifiers, deep nesting, and bound regex input."""
    bad_patterns = [
        r"(a+b?)+",
        r"(a+.)+",
        r"((a)+)+",
        r"(a+?)+",
        r"a+a+",
        r"\w+\w+",
    ]
    for pat in bad_patterns:
        is_valid, err = SafeEvaluator.validate_syntax({"process.command_line": {"$regex": pat}})
        assert is_valid is False, f"Expected ReDoS rejection for {pat}"
        assert "redos" in (err or "").lower()

    # Depth limit > 16 rejected in both validate_syntax and evaluate_condition
    deep: dict = {"event.code": 4688}
    for _ in range(20):
        deep = {"and": [deep]}
    is_valid, err = SafeEvaluator.validate_syntax(deep)
    assert is_valid is False
    assert "depth" in (err or "").lower()
    assert SafeEvaluator.evaluate_condition({"event": {"code": 4688}}, deep) is False

    # Input length cap (16384) prevents regex search beyond bound
    long_ev = {"process": {"command_line": ("x" * 17000) + "EVIL_TAIL"}}
    assert SafeEvaluator.evaluate_condition(long_ev, {"process.command_line": {"$regex": "EVIL_TAIL"}}) is False
    prefix_ev = {"process": {"command_line": "EVIL_HEAD" + ("x" * 17000)}}
    assert SafeEvaluator.evaluate_condition(prefix_ev, {"process.command_line": {"$regex": "EVIL_HEAD"}}) is True


def test_deh3_mixed_compound_fail_closed_nin_bool_and_validation():
    """DE-H3: Mixed compound+field keys, fail-closed $ ops, nin None/type handling, bool/int isolation, logic validation."""
    ev = {"event": {"code": 4688}, "process": {"name": "powershell.exe"}, "user": {"name": "alice"}}
    mixed_cond = {
        "event.code": 4688,
        "or": [{"process.name": "powershell.exe"}, {"process.name": "pwsh.exe"}],
        "not": {"user.name": "SYSTEM"},
    }
    assert SafeEvaluator.evaluate_condition(ev, mixed_cond) is True
    matched, traces, exc = SafeEvaluator.evaluate_with_details(ev, mixed_cond)
    assert matched is True
    assert exc is None
    assert len(traces) >= 2

    ev_system = {"event": {"code": 4688}, "process": {"name": "powershell.exe"}, "user": {"name": "SYSTEM"}}
    assert SafeEvaluator.evaluate_condition(ev_system, mixed_cond) is False
    matched_sys, _, _ = SafeEvaluator.evaluate_with_details(ev_system, mixed_cond)
    assert matched_sys is False

    # Fail closed on unknown or malformed $ root operators
    assert SafeEvaluator.evaluate_condition(ev, {"$unknownOp": 123}) is False
    assert SafeEvaluator.evaluate_condition(ev, {"$and": "not-a-list"}) is False
    m_unk, _, _ = SafeEvaluator.evaluate_with_details(ev, {"$unknownOp": 123})
    assert m_unk is False

    # nin / not_in returns False when actual is None or expected is not a sequence
    assert SafeEvaluator.evaluate_condition({}, {"user.name": {"$nin": ["admin"]}}) is False
    assert SafeEvaluator.evaluate_condition(ev, {"user.name": {"$nin": "not-a-list"}}) is False
    assert SafeEvaluator.evaluate_condition(ev, {"user.name": {"$nin": ["bob"]}}) is True

    # bool vs int non-confusion
    assert SafeEvaluator.evaluate_condition({"flag": True}, {"flag": 1}) is False
    assert SafeEvaluator.evaluate_condition({"flag": 1}, {"flag": True}) is False
    assert SafeEvaluator.evaluate_condition({"flag": 1}, {"flag": {"$in": [True]}}) is False

    # validate_syntax rejects unknown $ operators and validates exceptions / sequence_steps
    ok, _ = SafeEvaluator.validate_syntax({"$where": "1==1"})
    assert ok is False
    ok_sub, _ = SafeEvaluator.validate_syntax({"event.code": {"$bogus": 1}})
    assert ok_sub is False

    from app.core.config import settings
    bad_exc_rule = {
        "rule_id": "BAD-EXC-RULE",
        "name": "Bad Exception",
        "description": "Contains ReDoS in exception",
        "severity": "MEDIUM",
        "detection_logic": {
            "query_conditions": {"event.code": 4688},
            "exceptions": [{"process.command_line": {"$regex": "(a+)+"}}],
        },
    }
    res = client.post(
        "/api/v1/rules",
        json=bad_exc_rule,
        headers={"X-Internal-Service-Key": settings.INTERNAL_SERVICE_KEY},
    )
    assert res.status_code == 400


def test_deh4_batch_max_length_and_dem2_config_hardening():
    """DE-H4 & DE-M2: Enforce max 1000 events per batch; reject unauthenticated non-localhost Mongo & wildcard CORS in prod."""
    from pydantic import ValidationError
    from app.core.config import Settings, settings

    res = client.post(
        "/internal/detect/batch",
        json={"batch_id": "oversized", "events": [{"event": {"code": 1}}] * 1001},
        headers={"X-Internal-Service-Key": settings.INTERNAL_SERVICE_KEY},
    )
    assert res.status_code == 422

    # Non-localhost unauthenticated MONGO_URI rejected in production
    with pytest.raises(ValidationError, match="authentication credentials"):
        Settings(
            ENVIRONMENT="production",
            INTERNAL_SERVICE_KEY="s" * 48,
            MONGO_URI="mongodb://mongo-prod:27017/sentinelx",
        )

    # X509 authMechanism accepted in production
    cfg_x509 = Settings(
        ENVIRONMENT="production",
        INTERNAL_SERVICE_KEY="s" * 48,
        MONGO_URI="mongodb://mongo-prod:27017/sentinelx?authMechanism=MONGODB-X509",
    )
    assert cfg_x509.ENVIRONMENT == "production"

    # Wildcard CORS rejected in production
    with pytest.raises(ValidationError, match="ALLOWED_ORIGINS"):
        Settings(
            ENVIRONMENT="production",
            INTERNAL_SERVICE_KEY="s" * 48,
            MONGO_URI="mongodb://u:p@mongo-prod:27017/sentinelx",
            ALLOWED_ORIGINS="*",
        )


@pytest.mark.asyncio
async def test_dem4_to_m8_correlation_suppression_alert_and_powershell():
    """DE-M4..M8: Future skew clamp, Step-0 refresh, CROSS_ENDPOINT default grouping, bounded evidence, and PowerShell filter."""
    from datetime import timedelta
    from app.engine.correlation import SlidingWindowManager, parse_event_timestamp

    # 1. Future skew clamped to now + 60s
    far_future = (datetime.now(timezone.utc) + timedelta(hours=5)).isoformat()
    parsed = parse_event_timestamp({"@timestamp": far_future})
    assert (parsed - datetime.now(timezone.utc)).total_seconds() <= 65

    # 2. Generic sequence strips min_count and refreshes Step 0
    mgr = SlidingWindowManager()
    steps = [{"event.action": "recon", "min_count": 1}, {"event.action": "exfil", "min_count": 1}]
    t0 = datetime.now(timezone.utc) - timedelta(seconds=90)
    t1 = datetime.now(timezone.utc) - timedelta(seconds=20)
    t2 = datetime.now(timezone.utc)
    assert mgr.check_generic_sequence("R1", "k", {"@timestamp": t0.isoformat(), "event": {"action": "recon"}}, steps, window_seconds=60)[0] is False
    # Refreshes step 0 at t1
    assert mgr.check_generic_sequence("R1", "k", {"@timestamp": t1.isoformat(), "event": {"action": "recon"}}, steps, window_seconds=60)[0] is False
    # Step 1 at t2 fires against refreshed t1 even though t0 expired
    fired, evs = mgr.check_generic_sequence("R1", "k", {"@timestamp": t2.isoformat(), "event": {"action": "exfil"}}, steps, window_seconds=60)
    assert fired is True
    assert len(evs) == 2

    # 3. CROSS_ENDPOINT default grouping excludes host.hostname so distinct hosts correlate
    engine = DetectionEngine(db=None, backend_api_url="")
    cross_rule = DetectionRuleModel(
        rule_id="CROSS-HOST-TEST",
        name="Lateral Movement",
        description="Same user on 2 hosts",
        severity="HIGH",
        rule_type="CROSS_ENDPOINT",
        detection_logic={
            "query_conditions": {"event.code": 4624},
            "threshold_count": 2,
            "window_seconds": 300,
        },
        suppression_window_sec=60,
    )
    engine.rules = {"CROSS-HOST-TEST": cross_rule}
    now_iso = datetime.now(timezone.utc).isoformat()
    res = await engine.process_batch([
        {"event_uuid": "c1", "@timestamp": now_iso, "event": {"code": 4624}, "user": {"name": "jdoe"}, "host": {"hostname": "H1"}},
        {"event_uuid": "c2", "@timestamp": now_iso, "event": {"code": 4624}, "user": {"name": "jdoe"}, "host": {"hostname": "H2"}},
    ])
    assert res["matched_rules_count"] == 1

    # 4. _build_alert handles host=None, non-int event.code, and caps evidence to 25 while preserving matched_event_count
    many_events = [{"event_uuid": f"e{i}", "event": {"code": "not-an-int"}, "host": None} for i in range(40)]
    alert = engine._build_alert(cross_rule, many_events[-1], many_events, "fp1", "entity1")
    assert len(alert.evidence) == 25
    assert alert.matched_event_count == 40
    assert alert.endpoint_details == {}
    assert alert.trigger_summary.hostname == "UNKNOWN_HOST"
    assert alert.evidence[0].event_code == 0

    # 5. Suppression is NOT recorded when both webhook delivery and DB persistence fail
    mock_db = MagicMock()
    fail_engine = DetectionEngine(db=mock_db, backend_api_url="http://127.0.0.1:3000", internal_service_key="k")
    fail_engine._notify_backend = AsyncMock(return_value=False)
    fail_engine._persist_alert = AsyncMock(return_value=False)
    fail_engine.rules = {
        "SINGLE-1": DetectionRuleModel(
            rule_id="SINGLE-1",
            name="Single",
            description="Single",
            severity="LOW",
            detection_logic={"query_conditions": {"event.code": 7045}},
            suppression_window_sec=300,
        )
    }
    ev_7045 = {"event_uuid": "x1", "@timestamp": now_iso, "event": {"code": 7045}, "host": {"hostname": "H1"}}
    await fail_engine.process_batch([ev_7045])
    assert len(fail_engine.suppression_mgr._memory_cache) == 0

    # 6. WIN-POWERSHELL-ENCODED-002 does not match non-PowerShell processes
    ps_engine = DetectionEngine(db=None, backend_api_url="")
    non_ps = {
        "event_uuid": "np1",
        "@timestamp": now_iso,
        "event": {"code": 4688},
        "host": {"hostname": "H1"},
        "process": {"name": "notepad.exe", "command_line": "notepad.exe -executionpolicy bypass"},
    }
    res_np = await ps_engine.process_batch([non_ps])
    assert res_np["matched_rules_count"] == 0


@pytest.mark.asyncio
async def test_deh1_and_deh5_lifespan_sync_list_rules_and_atomic_alert_update(monkeypatch):
    """DE-H1 & DE-H5: Lifespan background sync + close, list_rules empty DB result, atomic alert update 404."""
    import asyncio
    from app.core.config import settings
    from app.main import lifespan

    sync_calls = {"n": 0}
    closed = {"called": False}

    class FakeEngine:
        def __init__(self, **_kwargs):
            self.rules = {}

        async def sync_rules_from_db(self):
            sync_calls["n"] += 1
            if sync_calls["n"] == 2:
                raise RuntimeError("transient DB hiccup")
            return 0

        async def close(self):
            closed["called"] = True

    monkeypatch.setattr(settings, "WATERMARK_POLL_INTERVAL_SEC", 1)
    with patch("app.main.connect_to_mongo", new=AsyncMock()), \
         patch("app.main.close_mongo_connection", new=AsyncMock()), \
         patch("app.main.DetectionEngine", FakeEngine):
        async with lifespan(app):
            await asyncio.sleep(0.05)

    assert sync_calls["n"] >= 1
    assert closed["called"] is True

    # DE-H5: list_rules returns [] directly when DB returns 0 docs instead of falling back to in-memory rules
    class EmptyCursor:
        def skip(self, _n):
            return self

        def limit(self, _n):
            return self

        def __aiter__(self):
            return self

        async def __anext__(self):
            raise StopAsyncIteration

    mock_rules_coll = MagicMock()
    mock_rules_coll.find = MagicMock(return_value=EmptyCursor())
    mock_alerts_coll = MagicMock()
    mock_alerts_coll.find_one_and_update = AsyncMock(return_value=None)

    def _get_coll(name):
        return mock_rules_coll if name == "detection_rules" else mock_alerts_coll

    mock_db = MagicMock()
    mock_db.__getitem__ = MagicMock(side_effect=_get_coll)

    with patch("app.api.rules.get_db", return_value=mock_db), \
         patch("app.api.alerts.get_db", return_value=mock_db):
        auth = {"X-Internal-Service-Key": settings.INTERNAL_SERVICE_KEY}
        res_rules = client.get("/api/v1/rules?status=DISABLED", headers=auth)
        assert res_rules.status_code == 200
        assert res_rules.json() == []

        res_alert = client.patch(
            "/api/v1/alerts/alt_nonexistent/status",
            json={"status": "ACKNOWLEDGED"},
            headers=auth,
        )
        assert res_alert.status_code == 404
        mock_alerts_coll.find_one_and_update.assert_awaited_once()
