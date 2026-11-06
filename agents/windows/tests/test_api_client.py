"""
Tests for SentinelX Ingestion Client, backoff calculation, batch transmission,
rate-limiting, and error handling.
"""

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

