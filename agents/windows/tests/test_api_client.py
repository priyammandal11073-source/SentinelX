"""
Tests for SentinelX Ingestion Client, backoff calculation, batch transmission,
rate-limiting, and error handling.
"""

from pathlib import Path
from unittest.mock import MagicMock, patch
import pytest
import requests

from sentinelx_agent.client.api_client import (
    SentinelXClient,
    IngestResponse,
    RateLimitError,
    AgentRevokedError,
    AgentAuthenticationError,
    compute_backoff,
)


def test_auth_headers_generation():
    client = SentinelXClient("http://127.0.0.1:3000", agent_id="agt_12345", api_key="agk_live_abcde")
    headers = client._get_auth_headers()

    assert headers["X-SentinelX-Agent-ID"] == "agt_12345"
    assert headers["X-SentinelX-Agent-Key"] == "agk_live_abcde"
    assert headers["Content-Type"] == "application/json"


def test_missing_credentials_raises_error():
    client = SentinelXClient("http://127.0.0.1:3000")
    with pytest.raises(AgentAuthenticationError):
        client._get_auth_headers()


def test_remote_plain_http_raises_error():
    with pytest.raises(ValueError) as exc:
        SentinelXClient("http://sentinelx.internal.corp:3000")
    assert "Plaintext HTTP is only permitted for local development" in str(exc.value)


def test_send_batch_success():
    client = SentinelXClient("http://127.0.0.1:3000", agent_id="agt_test", api_key="agk_live_key")

    mock_resp = MagicMock()
    mock_resp.status_code = 202
    mock_resp.json.return_value = {
        "success": True,
        "data": {
            "batch_id": "bch_001",
            "status": "ACCEPTED",
            "accepted_count": 2,
            "duplicate_count": 1,
            "rejected_count": 0,
            "processing_time_ms": 15,
        },
    }

    with patch.object(client.session, "post", return_value=mock_resp) as mock_post:
        events = [
            {"event_uuid": "u1", "source_record_id": 1},
            {"event_uuid": "u2", "source_record_id": 2},
            {"event_uuid": "u3", "source_record_id": 3},
        ]
        resp = client.send_batch(events, batch_id="bch_001")

        assert resp.status == "ACCEPTED"
        assert resp.accepted_count == 2
        assert resp.duplicate_count == 1
        assert resp.total_acknowledged == 3
        mock_post.assert_called_once()


def test_send_batch_rate_limited():
    client = SentinelXClient("http://127.0.0.1:3000", agent_id="agt_test", api_key="agk_live_key")

    mock_resp = MagicMock()
    mock_resp.status_code = 429
    mock_resp.headers = {"Retry-After": "10"}
    mock_resp.json.return_value = {"error": {"code": "RATE_LIMIT_EXCEEDED"}}

    with patch.object(client.session, "post", return_value=mock_resp):
        with pytest.raises(RateLimitError) as exc:
            client.send_batch([{"event_uuid": "u1", "source_record_id": 1}])
        assert exc.value.retry_after_sec == 10.0


def test_send_batch_agent_revoked():
    client = SentinelXClient("http://127.0.0.1:3000", agent_id="agt_test", api_key="agk_live_key")

    mock_resp = MagicMock()
    mock_resp.status_code = 401
    mock_resp.content = b'{"error":{"code":"AGENT_REVOKED"}}'
    mock_resp.json.return_value = {"error": {"code": "AGENT_REVOKED"}}

    with patch.object(client.session, "post", return_value=mock_resp):
        with pytest.raises(AgentRevokedError):
            client.send_batch([{"event_uuid": "u1", "source_record_id": 1}])


def test_send_batch_size_ceiling_enforced():
    client = SentinelXClient("http://127.0.0.1:3000", agent_id="agt_test", api_key="agk_live_key")
    oversized = [{"event_uuid": f"u{i}", "source_record_id": i} for i in range(101)]

    with pytest.raises(ValueError) as exc:
        client.send_batch(oversized)
    assert "exceeds maximum gateway limit of 100" in str(exc.value)


def test_compute_backoff_jitter():
    # Attempt 0: base is 1.0, range 0.5 to 1.5
    for _ in range(10):
        delay = compute_backoff(attempt=0, base_delay=1.0, max_delay=60.0)
        assert 0.5 <= delay <= 1.5

    # High attempt: capped by max_delay
    for _ in range(10):
        delay = compute_backoff(attempt=10, base_delay=1.0, max_delay=30.0)
        assert delay <= 30.0


def test_loopback_http_connections_allowed():
    for loopback in ("http://127.0.0.1:3000", "http://localhost:3000", "http://127.0.0.1", "http://localhost"):
        client = SentinelXClient(loopback)
        assert client.gateway_url.startswith("http://")


def test_private_network_http_rejected_by_default():
    remote_private_hosts = [
        "http://192.168.1.50:3000",
        "http://10.0.0.10:3000",
        "http://172.16.5.20:3000",
        "http://corp-sentinelx.local:3000",
    ]
    for url in remote_private_hosts:
        with pytest.raises(ValueError) as exc:
            SentinelXClient(url)
        assert "Plaintext HTTP is only permitted for local development" in str(exc.value)


def test_explicit_insecure_http_opt_in():
    remote_private_hosts = [
        "http://192.168.1.50:3000",
        "http://10.0.0.10:3000",
        "http://172.16.5.20:3000",
    ]
    for url in remote_private_hosts:
        client = SentinelXClient(url, allow_insecure_http=True)
        assert client.gateway_url.startswith("http://")
        assert client.allow_insecure_http is True


def test_https_with_custom_ca_cert(tmp_path: Path):
    dummy_ca = tmp_path / "custom_internal_ca.crt"
    dummy_ca.write_text("-----BEGIN CERTIFICATE-----\nFAKE_CA\n-----END CERTIFICATE-----\n")

    client = SentinelXClient("https://sentinelx.internal:3000", ca_cert_path=dummy_ca)
    assert client.tls_verification == str(dummy_ca)

    mock_resp = MagicMock()
    mock_resp.status_code = 200
    mock_resp.json.return_value = {"status": "OK"}

    with patch.object(client.session, "get", return_value=mock_resp) as mock_get:
        health = client.check_health()
        assert health["status"] == "OK"
        mock_get.assert_called_once_with(
            "https://sentinelx.internal:3000/api/v1/health",
            timeout=15.0,
            verify=str(dummy_ca),
            allow_redirects=False,
        )


def test_invalid_ca_path_raises_error():
    non_existent = Path("C:/invalid_ca_dir/does_not_exist.crt")
    with pytest.raises(ValueError) as exc:
        SentinelXClient("https://sentinelx.internal:3000", ca_cert_path=non_existent)
    assert "Configured CA certificate bundle does not exist" in str(exc.value)


