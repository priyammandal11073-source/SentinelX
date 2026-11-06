"""
Tests for Agent Enrollment Handshake, host inventory collection, and token handling.
"""

from pathlib import Path
from unittest.mock import MagicMock, patch
import pytest

from sentinelx_agent.client.enrollment import (
    collect_host_inventory,
    enroll_agent,
    EnrollmentError,
)
from sentinelx_agent.security.credentials import load_credentials


def test_collect_host_inventory():
    inv = collect_host_inventory()
    assert "hostname" in inv
    assert inv["hostname"] != ""
    assert "os_details" in inv
    assert "platform" in inv["os_details"]
    assert "network_interfaces" in inv
    assert isinstance(inv["network_interfaces"], list)
    assert len(inv["network_interfaces"]) >= 1


def test_enroll_agent_success(temp_dir: Path):
    creds_path = temp_dir / ".creds.enc"

    mock_resp = MagicMock()
    mock_resp.status_code = 201
    mock_resp.json.return_value = {
        "success": True,
        "data": {
            "agent_id": "agt_enroll_test_01",
            "agent_api_key": "agk_live_enroll_test_key_12345678",
            "heartbeat_interval_sec": 30,
        },
    }

    with patch("requests.post", return_value=mock_resp) as mock_post:
        result = enroll_agent(
            gateway_url="http://127.0.0.1:3000",
            enrollment_token="set_valid_token_12345",
            credentials_path=creds_path,
        )

        assert result["agent_id"] == "agt_enroll_test_01"
        assert result["heartbeat_interval_sec"] == 30
        mock_post.assert_called_once()

        # Verify saved on disk
        saved = load_credentials(creds_path)
        assert saved is not None
        assert saved["agent_id"] == "agt_enroll_test_01"
        assert saved["agent_api_key"] == "agk_live_enroll_test_key_12345678"


def test_enroll_agent_invalid_token_format(temp_dir: Path):
    creds_path = temp_dir / ".creds.enc"
    with pytest.raises(EnrollmentError) as exc:
        enroll_agent("http://127.0.0.1:3000", "invalid_token_without_prefix", creds_path)
    assert "must begin with 'set_'" in str(exc.value)


def test_enroll_agent_unauthorized(temp_dir: Path):
    creds_path = temp_dir / ".creds.enc"

    mock_resp = MagicMock()
    mock_resp.status_code = 401
    mock_resp.json.return_value = {
        "error": {"code": "ENROLLMENT_TOKEN_INVALID", "message": "Token expired or already used"}
    }

    with patch("requests.post", return_value=mock_resp):
        with pytest.raises(EnrollmentError) as exc:
            enroll_agent("http://127.0.0.1:3000", "set_expired_token", creds_path)
        assert "Registration rejected" in str(exc.value)

