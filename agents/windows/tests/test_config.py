"""
Tests for AgentConfig loading, environment overrides, and TLS network policy validation.
"""

import os
from pathlib import Path
import pytest

from sentinelx_agent.config import AgentConfig


def test_default_config(temp_dir: Path):
    cfg = AgentConfig()
    assert cfg.gateway_url == "http://127.0.0.1:3000"
    assert cfg.verify_tls is True
    assert cfg.ca_cert_path is None
    assert cfg.allow_insecure_http is False


def test_config_rejects_remote_http_by_default(temp_dir: Path, monkeypatch):
    monkeypatch.setenv("SENTINELX_GATEWAY_URL", "http://192.168.1.100:3000")
    monkeypatch.setenv("SENTINELX_DATA_DIR", str(temp_dir))
    monkeypatch.delenv("SENTINELX_ALLOW_INSECURE_HTTP", raising=False)

    with pytest.raises(ValueError) as exc:
        AgentConfig.load()
    assert "Plaintext HTTP is only permitted for local development" in str(exc.value)


def test_config_allows_remote_http_with_env(temp_dir: Path, monkeypatch):
    monkeypatch.setenv("SENTINELX_GATEWAY_URL", "http://192.168.1.100:3000")
    monkeypatch.setenv("SENTINELX_DATA_DIR", str(temp_dir))
    monkeypatch.setenv("SENTINELX_ALLOW_INSECURE_HTTP", "1")

    cfg = AgentConfig.load()
    assert cfg.gateway_url == "http://192.168.1.100:3000"
    assert cfg.allow_insecure_http is True


def test_config_valid_ca_cert_path(temp_dir: Path, monkeypatch):
    ca_file = temp_dir / "internal_ca.crt"
    ca_file.write_text("-----BEGIN CERTIFICATE-----\nTEST\n-----END CERTIFICATE-----\n")

    monkeypatch.setenv("SENTINELX_GATEWAY_URL", "https://sentinelx.local:3000")
    monkeypatch.setenv("SENTINELX_DATA_DIR", str(temp_dir))
    monkeypatch.setenv("SENTINELX_CA_CERT_PATH", str(ca_file))

    cfg = AgentConfig.load()
    assert cfg.ca_cert_path == ca_file


def test_config_invalid_ca_cert_path_raises(temp_dir: Path, monkeypatch):
    bad_ca = temp_dir / "missing_ca.crt"
    monkeypatch.setenv("SENTINELX_GATEWAY_URL", "https://sentinelx.local:3000")
    monkeypatch.setenv("SENTINELX_DATA_DIR", str(temp_dir))
    monkeypatch.setenv("SENTINELX_CA_CERT_PATH", str(bad_ca))

    with pytest.raises(ValueError) as exc:
        AgentConfig.load()
    assert "Configured CA certificate bundle does not exist" in str(exc.value)


def test_config_to_dict_and_apply(temp_dir: Path):
    ca_file = temp_dir / "my_ca.crt"
    ca_file.write_text("CA")

    cfg = AgentConfig(
        gateway_url="https://sentinelx.local:3000",
        data_dir=temp_dir,
        ca_cert_path=ca_file,
        allow_insecure_http=True,
    )
    d = cfg.to_dict()
    assert d["gateway_url"] == "https://sentinelx.local:3000"
    assert d["ca_cert_path"] == str(ca_file)
    assert d["allow_insecure_http"] is True

    cfg2 = AgentConfig()
    cfg2._apply_dict(d)
    assert cfg2.gateway_url == "https://sentinelx.local:3000"
    assert cfg2.ca_cert_path == ca_file
    assert cfg2.allow_insecure_http is True

