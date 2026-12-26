import pytest
from app.engine.detector import DetectionEngine


@pytest.mark.asyncio
async def test_detector_encoded_powershell(sample_powershell_suspicious_event):
    engine = DetectionEngine(db=None)

    result = await engine.process_batch([sample_powershell_suspicious_event])

    assert result["status"] == "PROCESSED"
    assert result["matched_rules_count"] == 1
    assert len(result["alerts"]) == 1

    alert = result["alerts"][0]
    assert alert["rule_id"] == "WIN-POWERSHELL-ENCODED-002"
    assert alert["severity"] == "HIGH"
    assert any(m["technique_id"] == "T1059.001" for m in alert["mitre_mappings"])
    assert alert["trigger_summary"]["process_name"] == "powershell.exe"
    assert len(alert["evidence"]) == 1


@pytest.mark.asyncio
async def test_detector_service_created(sample_service_created_event):
    engine = DetectionEngine(db=None)

    result = await engine.process_batch([sample_service_created_event])

    assert result["matched_rules_count"] == 1
    alert = result["alerts"][0]
    assert alert["rule_id"] == "WIN-SERVICE-CREATED-003"
    assert alert["severity"] == "MEDIUM"
    assert any(m["technique_id"] == "T1543.003" for m in alert["mitre_mappings"])


@pytest.mark.asyncio
async def test_detector_security_log_cleared(sample_log_cleared_event):
    engine = DetectionEngine(db=None)

    result = await engine.process_batch([sample_log_cleared_event])

    assert result["matched_rules_count"] == 1
    alert = result["alerts"][0]
    assert alert["rule_id"] == "WIN-SECURITY-LOG-CLEARED-006"
    assert alert["severity"] == "HIGH"
    assert any(m["technique_id"] == "T1070.001" for m in alert["mitre_mappings"])


@pytest.mark.asyncio
async def test_detector_suspicious_rdp_logon(sample_successful_logon_factory):
    engine = DetectionEngine(db=None)

    # Standard interactive logon (LogonType 2) -> No RDP alert
    console_logon = sample_successful_logon_factory(logon_type=2)
    res1 = await engine.process_batch([console_logon])
    assert res1["matched_rules_count"] == 0

    # RDP Logon (LogonType 10) -> Alert WIN-RDP-SUSPICIOUS-005
    rdp_logon = sample_successful_logon_factory(logon_type=10)
    res2 = await engine.process_batch([rdp_logon])
    assert res2["matched_rules_count"] == 1
    assert res2["alerts"][0]["rule_id"] == "WIN-RDP-SUSPICIOUS-005"
    assert any(m["technique_id"] == "T1021.001" for m in res2["alerts"][0]["mitre_mappings"])


@pytest.mark.asyncio
async def test_detector_brute_force_threshold_and_suppression(sample_failed_logon_factory):
    engine = DetectionEngine(db=None, backend_api_url="")

    # Send 4 failed logons (below threshold of 5)
    batch1 = [sample_failed_logon_factory(seconds_offset=i * 2) for i in range(4)]
    res1 = await engine.process_batch(batch1)
    assert res1["matched_rules_count"] == 0

    # Send 5th failed logon (reaches threshold of 5)
    fifth_event = sample_failed_logon_factory(seconds_offset=10)
    res2 = await engine.process_batch([fifth_event])
    assert res2["matched_rules_count"] == 1
    assert res2["alerts"][0]["rule_id"] == "WIN-BRUTE-FORCE-001"
    assert any(m["technique_id"] == "T1110" for m in res2["alerts"][0]["mitre_mappings"])
    assert len(res2["alerts"][0]["evidence"]) == 5

    # Send 6th failed logon immediately (within suppression window 300s)
    sixth_event = sample_failed_logon_factory(seconds_offset=12)
    res3 = await engine.process_batch([sixth_event])
    assert res3["matched_rules_count"] == 0
    assert res3["suppressed_count"] == 1


@pytest.mark.asyncio
async def test_detector_login_burst_then_success(sample_failed_logon_factory, sample_successful_logon_factory):
    engine = DetectionEngine(db=None)

    # 3 failed logons
    events = [sample_failed_logon_factory(user_name="target_admin", seconds_offset=i * 5) for i in range(3)]
    # 1 successful logon shortly after
    events.append(sample_successful_logon_factory(user_name="target_admin", seconds_offset=20))

    result = await engine.process_batch(events)

    # Must match WIN-LOGON-BURST-SUCCESS-004
    sequence_alerts = [a for a in result["alerts"] if a["rule_id"] == "WIN-LOGON-BURST-SUCCESS-004"]
    assert len(sequence_alerts) == 1
    alert = sequence_alerts[0]
    assert alert["severity"] == "CRITICAL"
    assert any(m["technique_id"] == "T1078" for m in alert["mitre_mappings"])
    assert len(alert["evidence"]) == 4


@pytest.mark.asyncio
async def test_detector_benign_events_generate_no_alerts():
    engine = DetectionEngine(db=None)

    benign_event = {
        "event_uuid": "ev_benign_01",
        "schema_version": "1.0.0",
        "@timestamp": "2026-11-06T12:00:00Z",
        "event": {
            "code": 4688,
            "action": "ProcessCreation",
            "category": "process",
            "severity": "INFORMATIONAL",
            "provider": "Microsoft-Windows-Security-Auditing",
            "channel": "Security"
        },
        "host": {"hostname": "SRV01", "ip": "10.0.0.1", "os": "windows"},
        "user": {"name": "standard_user"},
        "process": {
            "name": "notepad.exe",
            "path": "C:\\Windows\\System32\\notepad.exe",
            "command_line": "notepad.exe C:\\notes.txt"
        }
    }

    result = await engine.process_batch([benign_event])
    assert result["status"] == "PROCESSED"
    assert result["matched_rules_count"] == 0
    assert len(result["alerts"]) == 0


@pytest.mark.asyncio
async def test_detector_prefers_node_webhook_over_direct_db_insert(sample_powershell_suspicious_event):
    called = {"notify": 0, "persist": 0}

    class DummyDB:
        pass

    engine = DetectionEngine(
        db=DummyDB(),
        backend_api_url="http://127.0.0.1:3000",
        internal_service_key="test_secret_key"
    )

    async def fake_notify(alert):
        called["notify"] += 1
        return True

    async def fake_persist(alert):
        called["persist"] += 1

    engine._notify_backend = fake_notify
    engine._persist_alert = fake_persist

    result = await engine.process_batch([sample_powershell_suspicious_event])
    assert result["matched_rules_count"] == 1
    assert called["notify"] == 1
    assert called["persist"] == 0


@pytest.mark.asyncio
async def test_detector_falls_back_to_db_when_webhook_fails(sample_powershell_suspicious_event):
    called = {"notify": 0, "persist": 0}

    class DummyDB:
        pass

    engine = DetectionEngine(
        db=DummyDB(),
        backend_api_url="http://127.0.0.1:3000",
        internal_service_key="test_secret_key"
    )

    async def fake_notify(alert):
        called["notify"] += 1
        return False

    async def fake_persist(alert):
        called["persist"] += 1

    engine._notify_backend = fake_notify
    engine._persist_alert = fake_persist

    result = await engine.process_batch([sample_powershell_suspicious_event])
    assert result["matched_rules_count"] == 1
    assert called["notify"] == 1
    assert called["persist"] == 1

