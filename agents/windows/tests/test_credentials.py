"""
Tests for encrypted credential storage and DPAPI handling.
"""

from pathlib import Path
import pytest

from sentinelx_agent.security.credentials import (
    save_credentials,
    load_credentials,
    has_credentials,
    clear_credentials,
)


def test_save_and_load_credentials(temp_dir: Path):
    creds_path = temp_dir / ".credentials.enc"
    assert not has_credentials(creds_path)
    assert load_credentials(creds_path) is None

    agent_id = "agt_1a2b3c4d5e6f7a8b"
    api_key = "agk_live_0123456789abcdef0123456789abcdef"
    gateway_url = "http://127.0.0.1:3000"

    save_credentials(agent_id, api_key, gateway_url, creds_path)
    assert creds_path.exists()
    assert has_credentials(creds_path)

    # Verify file is not plaintext
    with open(creds_path, "rb") as f:
        raw_bytes = f.read()
    assert api_key.encode("utf-8") not in raw_bytes

    loaded = load_credentials(creds_path)
    assert loaded is not None
    assert loaded["agent_id"] == agent_id
    assert loaded["agent_api_key"] == api_key
    assert loaded["gateway_url"] == gateway_url


def test_invalid_credential_formats(temp_dir: Path):
    creds_path = temp_dir / ".bad_creds.enc"

    # Bad agent_id
    with pytest.raises(ValueError):
        save_credentials("bad_id_without_prefix", "agk_live_validkey123456789", "http://localhost", creds_path)

    # Bad api_key
    with pytest.raises(ValueError):
        save_credentials("agt_validid123456789", "bad_key_without_prefix", "http://localhost", creds_path)


def test_clear_credentials(temp_dir: Path):
    creds_path = temp_dir / ".clear_creds.enc"
    save_credentials("agt_test001", "agk_live_testkey123456789", "http://localhost", creds_path)
    assert has_credentials(creds_path)

    deleted = clear_credentials(creds_path)
    assert deleted is True
    assert not creds_path.exists()
    assert not has_credentials(creds_path)

