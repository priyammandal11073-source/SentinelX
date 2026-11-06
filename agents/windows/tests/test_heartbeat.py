"""
Tests for Heartbeat transmission and telemetry metrics.
"""

from unittest.mock import MagicMock, patch
import pytest

from sentinelx_agent.client.api_client import SentinelXClient, AgentRevokedError


def test_heartbeat_ack_success():
    client = SentinelXClient("http://127.0.0.1:3000", agent_id="agt_hb_test", api_key="agk_live_hb_key")

    mock_resp = MagicMock()
    mock_resp.status_code = 200
    mock_resp.json.return_value = {"status": "ACK"}

    with patch.object(client.session, "post", return_value=mock_resp) as mock_post:
        success = client.send_heartbeat({
            "cpu_usage_pct": 5.0,
            "ram_usage_mb": 128.0,
            "spool_queue_depth": 10,
            "total_events_sent": 200,
        })

        assert success is True
        mock_post.assert_called_once()
        call_args = mock_post.call_args[1]
        assert call_args["json"]["cpu_usage_pct"] == 5.0
        assert call_args["json"]["spool_queue_depth"] == 10


def test_heartbeat_agent_revoked():
    client = SentinelXClient("http://127.0.0.1:3000", agent_id="agt_hb_test", api_key="agk_live_hb_key")

    mock_resp = MagicMock()
    mock_resp.status_code = 401
    mock_resp.content = b'{"error":{"code":"AGENT_REVOKED"}}'
    mock_resp.json.return_value = {"error": {"code": "AGENT_REVOKED"}}

    with patch.object(client.session, "post", return_value=mock_resp):
        with pytest.raises(AgentRevokedError):
            client.send_heartbeat({})

