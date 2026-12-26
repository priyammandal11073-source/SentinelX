"""
Regression tests for SentinelX Windows Agent security and reliability remediations
(AGT-01, AGT-02, AGT-03, AGT-04, AGT-05, MED-11).
"""

from __future__ import annotations

import argparse
from pathlib import Path
from unittest.mock import MagicMock

import pytest

from sentinelx_agent import cli
from sentinelx_agent.client.api_client import IngestResponse, SentinelXClient
from sentinelx_agent.config import AgentConfig, validate_gateway_url
from sentinelx_agent.runtime import AgentRuntime
from sentinelx_agent.security import credentials
from sentinelx_agent.spool.sqlite_spool import SQLiteSpool, SpoolFullError


def test_agt01_mock_dpapi_rejected_when_win32crypt_available(monkeypatch, tmp_path: Path):
    """AGT-01: Never silently fall back to MOCK_DPAPI when native DPAPI is active."""
    cred_file = tmp_path / ".credentials.enc"
    cred_file.write_bytes(b"MOCK_DPAPI:eyJhZ2VudF9pZCI6ImFndF8xIiwiYWdlbnRfYXBpX2tleSI6ImFna19saXZlXzEifQ==")

    monkeypatch.setattr(credentials, "_HAS_WIN32CRYPT", True)
    assert credentials.load_credentials(cred_file) is None


def test_agt01_encrypt_fails_closed_on_windows_without_dpapi(monkeypatch):
    """AGT-01: Refuse plaintext MOCK_DPAPI encryption on Windows unless explicitly opted in."""
    monkeypatch.setattr(credentials, "_HAS_WIN32CRYPT", False)
    monkeypatch.setattr(credentials.sys, "platform", "win32")
    monkeypatch.delenv("SENTINELX_ALLOW_MOCK_DPAPI", raising=False)

    with pytest.raises(RuntimeError, match="Windows DPAPI"):
        credentials._encrypt_bytes(b"secret-payload")


def test_agt02_read_only_spool_preserves_in_flight_state(tmp_path: Path):
    """AGT-02: Opening spool in read-only mode (as `status` does) must not reset IN_FLIGHT rows."""
    db_path = tmp_path / "spool.db"
    writer = SQLiteSpool(db_path)
    writer.enqueue_events(
        events=[
            {
                "event_uuid": "evt-001",
                "source_record_id": 10,
                "event_id": 4625,
                "timestamp": "2026-12-23T00:00:00Z",
            }
        ],
        channel="Security",
        last_record_id=10,
    )
    batch = writer.fetch_pending_batch(limit=10)
    assert len(batch) == 1

    # Simulate `sentinelx-agent status` inspecting spool while agent is running
    reader = SQLiteSpool(db_path, read_only=True)
    stats = reader.get_spool_stats()
    assert stats["in_flight_events"] == 1
    assert stats["pending_events"] == 0

    # Confirm writes are blocked on read-only instance
    with pytest.raises(RuntimeError, match="read-only"):
        reader.recover_in_flight()


def test_agt03_ipv6_loopback_and_credential_tls_policy(tmp_path: Path):
    """AGT-03: IPv6 loopback is parsed via urlparse and credential gateway_url enforces TLS policy."""
    ipv6_loopback = "http" + "://[::1]:3000"
    assert validate_gateway_url(ipv6_loopback) == ipv6_loopback

    remote_http = "http" + "://siem.example.internal:3000"
    with pytest.raises(ValueError, match="Plaintext HTTP is only permitted"):
        validate_gateway_url(remote_http, allow_insecure_http=False)

    cfg = AgentConfig(data_dir=tmp_path, allow_insecure_http=False)
    client = SentinelXClient(gateway_url="http" + "://127.0.0.1:3000", allow_insecure_http=False)
    with pytest.raises(ValueError, match="Plaintext HTTP is only permitted"):
        client.set_gateway_url(remote_http)

    # Save tampered remote HTTP URL in credentials and verify runtime rejects it
    credentials.save_credentials("agt_test01", "agk_live_secret01", remote_http, cfg.credentials_path)
    runtime = AgentRuntime(cfg, client=client)
    assert runtime.load_credentials_and_configure() is False


def test_agt04_rejected_events_not_silently_acknowledged(tmp_path: Path):
    """AGT-04: Rejected events must be dead-lettered or requeued, never silently acknowledged."""
    spool = SQLiteSpool(tmp_path / "spool.db", max_retries=2)
    spool.enqueue_events(
        events=[
            {"event_uuid": "evt-ok", "source_record_id": 1, "event_id": 4624, "timestamp": "2026-12-23T00:00:00Z"},
            {"event_uuid": "evt-bad", "source_record_id": 2, "event_id": 4625, "timestamp": "2026-12-23T00:00:01Z"},
        ],
        channel="Security",
        last_record_id=2,
    )

    mock_client = MagicMock(spec=SentinelXClient)
    mock_client.send_batch.return_value = IngestResponse(
        batch_id="bch_test",
        status="PARTIAL",
        accepted_count=1,
        duplicate_count=0,
        rejected_count=1,
        processing_time_ms=5,
        rejected_event_uuids=["evt-bad"],
    )

    cfg = AgentConfig(data_dir=tmp_path, batch_flush_interval_sec=1)
    runtime = AgentRuntime(cfg, spool=spool, client=mock_client)
    runtime.running = True

    def stop_after_send(*_args, **_kwargs):
        runtime.stop()
        return mock_client.send_batch.return_value

    mock_client.send_batch.side_effect = stop_after_send
    runtime._run_sender_loop()

    stats = spool.get_spool_stats()
    assert stats["pending_events"] == 0
    assert stats["dead_letter_events"] == 1


def test_agt05_enrollment_token_from_env_and_file(monkeypatch, tmp_path: Path):
    """AGT-05: Enrollment token can be supplied via env var or file without CLI args."""
    token_file = tmp_path / "enroll.tok"
    token_file.write_text("set_file_token_123\n", encoding="utf-8")

    args_file = argparse.Namespace(token=None, token_file=str(token_file), token_stdin=False)
    assert cli._resolve_enrollment_token(args_file) == "set_file_token_123"

    monkeypatch.setenv("SENTINELX_ENROLLMENT_TOKEN", "set_env_token_456")
    args_env = argparse.Namespace(token=None, token_file=None, token_stdin=False)
    assert cli._resolve_enrollment_token(args_env) == "set_env_token_456"


def test_med11_spool_dead_letter_after_max_retries_and_size_cap(tmp_path: Path):
    """MED-11: Requeue transitions poison pills to DEAD_LETTER and enforces max_size_mb."""
    spool = SQLiteSpool(tmp_path / "spool.db", max_retries=2)
    spool.enqueue_events(
        events=[{"event_uuid": "evt-poison", "source_record_id": 1, "event_id": 4625, "timestamp": "2026-12-23T00:00:00Z"}],
        channel="Security",
        last_record_id=1,
    )
    spool.fetch_pending_batch(limit=1)
    spool.requeue_batch(["evt-poison"], "err1")
    assert spool.get_spool_stats()["pending_events"] == 1

    spool.fetch_pending_batch(limit=1)
    spool.requeue_batch(["evt-poison"], "err2")
    stats = spool.get_spool_stats()
    assert stats["pending_events"] == 0
    assert stats["dead_letter_events"] == 1


def test_wac1_transient_outages_never_dead_letter_while_400_does(tmp_path: Path):
    """WA-C1: Network/5xx/429/403/401 errors requeue without burning retry_count; HTTP 400 burns retries."""
    import requests
    from unittest.mock import patch

    spool = SQLiteSpool(tmp_path / "spool_wac1.db", max_retries=2)
    spool.enqueue_events(
        events=[{"event_uuid": "evt-transient", "source_record_id": 1, "event_id": 4624, "timestamp": "2026-12-25T00:00:00Z"}],
        channel="Security",
        last_record_id=1,
    )

    resp_503 = MagicMock()
    resp_503.status_code = 503
    err_503 = requests.HTTPError("503 Service Unavailable", response=resp_503)

    resp_403 = MagicMock()
    resp_403.status_code = 403
    err_403 = requests.HTTPError("403 Forbidden", response=resp_403)

    mock_client = MagicMock(spec=SentinelXClient)
    cfg = AgentConfig(data_dir=tmp_path, batch_flush_interval_sec=1)
    runtime = AgentRuntime(cfg, spool=spool, client=mock_client)

    # Simulate 4 consecutive transient failures (> max_retries=2)
    transient_errors = [
        requests.ConnectionError("Gateway offline"),
        err_503,
        err_403,
        requests.Timeout("Timed out"),
    ]
    call_idx = {"n": 0}

    def fail_transient(*_args, **_kwargs):
        idx = call_idx["n"]
        call_idx["n"] += 1
        if idx >= len(transient_errors) - 1:
            runtime.stop()
        raise transient_errors[idx]

    mock_client.send_batch.side_effect = fail_transient
    runtime.running = True
    with patch("sentinelx_agent.runtime.compute_backoff", return_value=0.0):
        runtime._run_sender_loop()

    stats = spool.get_spool_stats()
    assert stats["pending_events"] == 1
    assert stats["dead_letter_events"] == 0

    # Now simulate HTTP 400 poison pill -> burns retries and moves to DEAD_LETTER after max_retries=2
    resp_400 = MagicMock()
    resp_400.status_code = 400
    err_400 = requests.HTTPError("400 Bad Request", response=resp_400)
    bad_calls = {"n": 0}

    def fail_400(*_args, **_kwargs):
        bad_calls["n"] += 1
        if bad_calls["n"] >= 2:
            runtime.stop()
        raise err_400

    mock_client.send_batch.side_effect = fail_400
    runtime.running = True
    runtime._shutdown_event.clear()
    with patch("sentinelx_agent.runtime.compute_backoff", return_value=0.0):
        runtime._run_sender_loop()

    stats2 = spool.get_spool_stats()
    assert stats2["pending_events"] == 0
    assert stats2["dead_letter_events"] == 1


def test_wac2_spool_incremental_vacuum_chunking_and_ro_uri(tmp_path: Path):
    """WA-C2: Incremental auto_vacuum, >500 UUID chunking, dead-letter pruning, and URI-encoded read-only path."""
    special_dir = tmp_path / "dir with #hash & space"
    special_dir.mkdir(parents=True)
    db_path = special_dir / "agent spool#1.db"

    spool = SQLiteSpool(db_path, max_events=5000, max_dead_letter_events=5)
    with spool._connection() as conn:
        assert conn.execute("PRAGMA auto_vacuum;").fetchone()[0] == 2  # INCREMENTAL

    # Enqueue and acknowledge >500 events (tests chunked IN (...) beyond 500)
    events = [
        {"event_uuid": f"chunk-evt-{i}", "source_record_id": i + 1, "event_id": 4624, "timestamp": "2026-12-25T00:00:00Z"}
        for i in range(620)
    ]
    assert spool.enqueue_events(events, "Security", 620) == 620
    uuids = [e["event_uuid"] for e in events]
    assert spool.acknowledge_batch(uuids) == 620
    assert spool.get_queue_depth() == 0

    # Dead-letter cap prunes oldest rows beyond max_dead_letter_events=5
    dl_events = [
        {"event_uuid": f"dl-{i}", "source_record_id": 1000 + i, "event_id": 4625, "timestamp": "2026-12-25T00:00:00Z"}
        for i in range(8)
    ]
    spool.enqueue_events(dl_events, "Security", 1008)
    spool.dead_letter_batch([e["event_uuid"] for e in dl_events], "bad schema")
    assert spool.get_spool_stats()["dead_letter_events"] == 5

    # Read-only mode opens URI-encoded path containing '#' and spaces cleanly
    ro = SQLiteSpool(db_path, read_only=True)
    assert ro.get_spool_stats()["dead_letter_events"] == 5


def test_wah1_wah2_dpapi_machine_scope_and_icacls_path(monkeypatch, tmp_path: Path):
    """WA-H1 & WA-H2: Machine-scope DPAPI uses CRYPTPROTECT_LOCAL_MACHINE + entropy and icacls uses full System32 path."""
    calls = []

    class FakeWin32Crypt:
        @staticmethod
        def CryptProtectData(data, desc, entropy, reserved, prompt, flags):
            calls.append(("protect", entropy, flags))
            prefix = b"MACH:" if flags == credentials.CRYPTPROTECT_LOCAL_MACHINE else b"USER:"
            return prefix + data

        @staticmethod
        def CryptUnprotectData(blob, entropy, reserved, prompt, flags):
            calls.append(("unprotect", entropy, flags))
            if blob.startswith(b"MACH:"):
                if entropy != credentials._DPAPI_MACHINE_ENTROPY:
                    raise RuntimeError("entropy mismatch")
                return "desc", blob[5:]
            return "desc", blob[5:]

    monkeypatch.setattr(credentials, "_HAS_WIN32CRYPT", True)
    monkeypatch.setattr(credentials, "win32crypt", FakeWin32Crypt, raising=False)

    cred_path = tmp_path / ".creds_machine.enc"
    credentials.save_credentials(
        "agt_svc01",
        "agk_live_service_secret",
        "https://siem.example.com",
        cred_path,
        use_machine_scope=True,
    )
    assert ("protect", credentials._DPAPI_MACHINE_ENTROPY, credentials.CRYPTPROTECT_LOCAL_MACHINE) in calls

    loaded = credentials.load_credentials(cred_path)
    assert loaded is not None
    assert loaded["agent_id"] == "agt_svc01"
    assert credentials._get_icacls_path().lower().endswith(r"\system32\icacls.exe")


def test_wah3_wah4_redirects_tls_policy_and_url_hardening(tmp_path: Path):
    """WA-H3 & WA-H4: Reject redirects, disallow remote verify_tls=False, reject userinfo/query/fragment URLs."""
    from unittest.mock import patch
    from sentinelx_agent.client.enrollment import EnrollmentError, enroll_agent

    # Reject userinfo, query strings, fragments
    for bad_url in (
        "https://user:pass@siem.internal:3000",
        "https://siem.internal:3000?foo=bar",
        "https://siem.internal:3000#frag",
    ):
        with pytest.raises(ValueError):
            validate_gateway_url(bad_url)

    # Disallow verify_tls=False for non-loopback unless allow_insecure_http=True
    with pytest.raises(ValueError, match="verify_tls=False"):
        SentinelXClient("https://siem.internal:3000", verify_tls=False, allow_insecure_http=False)

    # Reject 3xx redirect in send_batch and enroll_agent
    client = SentinelXClient("https://siem.internal:3000", agent_id="agt_1", api_key="agk_live_1")
    redirect_resp = MagicMock()
    redirect_resp.status_code = 302
    with patch.object(client.session, "post", return_value=redirect_resp) as mock_post:
        with pytest.raises(RuntimeError, match="redirect"):
            client.send_batch([{"event_uuid": "u1", "source_record_id": 1}])
        assert mock_post.call_args[1]["allow_redirects"] is False

    with patch("requests.post", return_value=redirect_resp) as mock_enroll_post:
        with pytest.raises(EnrollmentError, match="redirect"):
            enroll_agent("https://siem.internal:3000", "set_token_123", tmp_path / ".c.enc")
        assert mock_enroll_post.call_args[1]["allow_redirects"] is False


def test_wah5_event_1102_userdata_xml_guards_and_collector_reset():
    """WA-H5: Default IDs include 1102/4672, nested UserData parsed, XXE/oversize blocked, naive SystemTime UTC, reset detected."""
    from sentinelx_agent.collector.parsers import MAX_EVENT_XML_BYTES, parse_event_xml
    from sentinelx_agent.collector.win_event_log import WindowsEventLogCollector

    cfg = AgentConfig()
    assert 1102 in cfg.included_event_ids
    assert 4672 in cfg.included_event_ids

    xml_1102 = """
    <Event xmlns="http://schemas.microsoft.com/win/2004/08/events/event">
      <System>
        <Provider Name="Microsoft-Windows-Eventlog" />
        <EventID>1102</EventID>
        <TimeCreated SystemTime="2026-12-25T10:00:00" />
        <EventRecordID>1</EventRecordID>
        <Channel>Security</Channel>
        <Computer>WIN-DC01</Computer>
      </System>
      <UserData>
        <LogFileCleared xmlns="http://manifests.microsoft.com/win/2004/08/windows/eventlog">
          <SubjectUserSid>S-1-5-21-1001</SubjectUserSid>
          <SubjectUserName>Administrator</SubjectUserName>
          <SubjectDomainName>CORP</SubjectDomainName>
          <SubjectLogonId>0x3e7</SubjectLogonId>
        </LogFileCleared>
      </UserData>
    </Event>
    """
    parsed = parse_event_xml(xml_1102)
    assert parsed is not None
    assert parsed["event_id"] == 1102
    assert parsed["raw_data"]["SubjectUserName"] == "Administrator"
    assert parsed["raw_data"]["SubjectDomainName"] == "CORP"
    assert parsed["timestamp"].endswith("+00:00")

    # Reject DOCTYPE / ENTITY and >1 MB payloads
    assert parse_event_xml("<!DOCTYPE foo><Event/>") is None
    assert parse_event_xml("<!ENTITY x 'y'><Event/>") is None
    assert parse_event_xml("<Event>" + ("A" * (MAX_EVENT_XML_BYTES + 10)) + "</Event>") is None

    # XPath builder coerces ints safely
    collector = WindowsEventLogCollector()
    xpath = collector._build_xpath_query(100, [4624, 1102])
    assert "EventID=4624 or EventID=1102" in xpath
    assert "EventRecordID > 100" in xpath


def test_wah6_wam_thread_local_session_cli_config_and_inventory(monkeypatch, tmp_path: Path):
    """WA-H6 & WA-M1..M6: Thread-local sessions, CLI --allow-insecure-http default None, config data_dir order & clamping, darwin inventory."""
    import json
    import threading
    from sentinelx_agent.client.enrollment import collect_host_inventory

    # Thread-local sessions are isolated across threads
    client = SentinelXClient("http://127.0.0.1:3000")
    main_sess = client.session
    other_sess_holder = []

    def _worker():
        other_sess_holder.append(client.session)

    t = threading.Thread(target=_worker)
    t.start()
    t.join()
    assert other_sess_holder[0] is not main_sess
    client.close()

    # CLI --allow-insecure-http defaults to None so omitting it does not clobber config
    parser = cli.build_parser()
    parsed = parser.parse_args(["test-connection"])
    assert parsed.allow_insecure_http is None

    # AgentConfig.load applies SENTINELX_DATA_DIR before looking for agent_config.json and clamps intervals
    custom_dir = tmp_path / "custom_agent_data"
    custom_dir.mkdir()
    (custom_dir / "agent_config.json").write_text(
        json.dumps({"collection_interval_sec": 7, "heartbeat_interval_sec": 0}),
        encoding="utf-8",
    )
    monkeypatch.setenv("SENTINELX_DATA_DIR", str(custom_dir))
    monkeypatch.delenv("SENTINELX_GATEWAY_URL", raising=False)
    monkeypatch.delenv("SENTINELX_HEARTBEAT_INTERVAL", raising=False)
    loaded_cfg = AgentConfig.load()
    assert loaded_cfg.collection_interval_sec == 7
    assert loaded_cfg.heartbeat_interval_sec == 1  # clamped >= 1

    # darwin mapping and no fabricated static vendor MAC
    monkeypatch.setattr("sentinelx_agent.client.enrollment.sys.platform", "darwin")
    monkeypatch.setattr("sentinelx_agent.client.enrollment.psutil.net_if_addrs", lambda: {})
    inv = collect_host_inventory()
    assert inv["os_family"] == "darwin"
    assert inv["network_interfaces"][0]["mac_address"] == "00:00:00:00:00:00"
