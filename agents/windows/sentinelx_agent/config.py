"""
SentinelX Agent Configuration Module
Provides centralized runtime configuration with file and environment variable overrides.
"""

from __future__ import annotations

import json
import os
import sys
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Optional


def get_default_data_dir() -> Path:
    """Returns the default SentinelX data directory based on platform and user context."""
    if sys.platform == "win32":
        program_data = os.environ.get("ProgramData")
        if program_data:
            base_dir = Path(program_data) / "SentinelX"
            try:
                base_dir.mkdir(parents=True, exist_ok=True)
                return base_dir
            except (PermissionError, OSError):
                # Fall back to user home directory if running without administrative rights
                pass
    return Path.home() / ".sentinelx"


@dataclass
class AgentConfig:
    gateway_url: str = "http://127.0.0.1:3000"
    data_dir: Path = field(default_factory=get_default_data_dir)
    spool_db_name: str = "agent_buffer.db"
    credentials_file_name: str = ".credentials.enc"
    heartbeat_interval_sec: int = 30
    batch_flush_interval_sec: int = 5
    collection_interval_sec: int = 2
    max_batch_size: int = 50
    max_spool_events: int = 50000
    max_spool_size_mb: int = 100
    log_level: str = "INFO"
    verify_tls: bool = True
    ca_cert_path: Optional[Path] = None
    allow_insecure_http: bool = False
    agent_version: str = "1.0.0"
    channels: list[str] = field(default_factory=lambda: ["Security", "System"])
    included_event_ids: list[int] = field(default_factory=lambda: [4624, 4625, 4688, 7045])

    @property
    def spool_db_path(self) -> Path:
        return self.data_dir / self.spool_db_name

    @property
    def credentials_path(self) -> Path:
        return self.data_dir / self.credentials_file_name

    @classmethod
    def load(cls, config_path: str | Path | None = None) -> AgentConfig:
        """Loads configuration from an optional file and overlays environment variables."""
        cfg = cls()

        # 1. Overlay config file if provided or if default exists
        file_to_check: Path | None = None
        if config_path:
            file_to_check = Path(config_path)
        else:
            default_path = cfg.data_dir / "agent_config.json"
            if default_path.exists():
                file_to_check = default_path

        if file_to_check and file_to_check.exists():
            try:
                with open(file_to_check, "r", encoding="utf-8") as f:
                    data = json.load(f)
                    cfg._apply_dict(data)
            except Exception as e:
                print(f"[WARN] Failed to load config file {file_to_check}: {e}", file=sys.stderr)

        # 2. Overlay environment variables
        if "SENTINELX_GATEWAY_URL" in os.environ:
            cfg.gateway_url = os.environ["SENTINELX_GATEWAY_URL"].rstrip("/")

        if "SENTINELX_DATA_DIR" in os.environ:
            cfg.data_dir = Path(os.environ["SENTINELX_DATA_DIR"])

        if "SENTINELX_HEARTBEAT_INTERVAL" in os.environ:
            cfg.heartbeat_interval_sec = int(os.environ["SENTINELX_HEARTBEAT_INTERVAL"])

        if "SENTINELX_MAX_BATCH_SIZE" in os.environ:
            cfg.max_batch_size = min(100, max(1, int(os.environ["SENTINELX_MAX_BATCH_SIZE"])))

        if "SENTINELX_MAX_SPOOL_EVENTS" in os.environ:
            cfg.max_spool_events = int(os.environ["SENTINELX_MAX_SPOOL_EVENTS"])

        if "SENTINELX_LOG_LEVEL" in os.environ:
            cfg.log_level = os.environ["SENTINELX_LOG_LEVEL"].upper()

        if "SENTINELX_VERIFY_TLS" in os.environ:
            val = os.environ["SENTINELX_VERIFY_TLS"].strip().lower()
            cfg.verify_tls = val in ("1", "true", "yes")

        if "SENTINELX_CA_CERT_PATH" in os.environ:
            cfg.ca_cert_path = Path(os.environ["SENTINELX_CA_CERT_PATH"])
        elif "SENTINELX_CA_CERT" in os.environ:
            cfg.ca_cert_path = Path(os.environ["SENTINELX_CA_CERT"])

        if "SENTINELX_ALLOW_INSECURE_HTTP" in os.environ:
            val = os.environ["SENTINELX_ALLOW_INSECURE_HTTP"].strip().lower()
            cfg.allow_insecure_http = val in ("1", "true", "yes")

        # 3. Ensure data directory exists
        cfg.data_dir.mkdir(parents=True, exist_ok=True)

        # 4. Validate CA cert path if configured
        if cfg.ca_cert_path and not cfg.ca_cert_path.is_file():
            raise ValueError(f"Configured CA certificate bundle does not exist: {cfg.ca_cert_path}")

        # 5. Localhost development & private network TLS policy:
        # Permit plain HTTP for loopback / localhost; require HTTPS or explicit opt-in for remote
        if cfg.gateway_url.startswith("http://"):
            parsed_host = cfg.gateway_url.split("://")[1].split(":")[0].lower()
            is_loopback = parsed_host in ("127.0.0.1", "localhost", "::1")
            if not is_loopback and not cfg.allow_insecure_http:
                raise ValueError(
                    f"Plaintext HTTP is only permitted for local development. "
                    f"Remote endpoint '{cfg.gateway_url}' requires HTTPS (TLS 1.2+), or explicit opt-in "
                    f"via 'allow_insecure_http' on isolated private networks."
                )

        return cfg

    def _apply_dict(self, data: dict[str, Any]) -> None:
        if "gateway_url" in data:
            self.gateway_url = str(data["gateway_url"]).rstrip("/")
        if "data_dir" in data:
            self.data_dir = Path(data["data_dir"])
        if "heartbeat_interval_sec" in data:
            self.heartbeat_interval_sec = int(data["heartbeat_interval_sec"])
        if "batch_flush_interval_sec" in data:
            self.batch_flush_interval_sec = int(data["batch_flush_interval_sec"])
        if "max_batch_size" in data:
            self.max_batch_size = min(100, max(1, int(data["max_batch_size"])))
        if "max_spool_events" in data:
            self.max_spool_events = int(data["max_spool_events"])
        if "max_spool_size_mb" in data:
            self.max_spool_size_mb = int(data["max_spool_size_mb"])
        if "log_level" in data:
            self.log_level = str(data["log_level"]).upper()
        if "verify_tls" in data:
            self.verify_tls = bool(data["verify_tls"])
        if "ca_cert_path" in data and data["ca_cert_path"]:
            self.ca_cert_path = Path(data["ca_cert_path"])
        if "allow_insecure_http" in data:
            self.allow_insecure_http = bool(data["allow_insecure_http"])
        if "channels" in data and isinstance(data["channels"], list):
            self.channels = [str(c) for c in data["channels"]]
        if "included_event_ids" in data and isinstance(data["included_event_ids"], list):
            self.included_event_ids = [int(i) for i in data["included_event_ids"]]

    def to_dict(self) -> dict[str, Any]:
        return {
            "gateway_url": self.gateway_url,
            "data_dir": str(self.data_dir),
            "spool_db_name": self.spool_db_name,
            "heartbeat_interval_sec": self.heartbeat_interval_sec,
            "batch_flush_interval_sec": self.batch_flush_interval_sec,
            "collection_interval_sec": self.collection_interval_sec,
            "max_batch_size": self.max_batch_size,
            "max_spool_events": self.max_spool_events,
            "max_spool_size_mb": self.max_spool_size_mb,
            "log_level": self.log_level,
            "verify_tls": self.verify_tls,
            "ca_cert_path": str(self.ca_cert_path) if self.ca_cert_path else None,
            "allow_insecure_http": self.allow_insecure_http,
            "agent_version": self.agent_version,
            "channels": self.channels,
            "included_event_ids": self.included_event_ids,
        }

