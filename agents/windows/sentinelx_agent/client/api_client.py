"""
SentinelX Gateway API Client
Handles authenticated event batch ingestion, heartbeat transmission, retry logic
with exponential backoff and jitter, rate-limit backpressure, and TLS enforcement.
"""

from __future__ import annotations

import logging
import random
import time
import uuid
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Optional, Union

import requests

logger = logging.getLogger("sentinelx.client")


class AgentRevokedError(Exception):
    """Raised when the agent has been revoked by an administrator."""
    pass


class AgentAuthenticationError(Exception):
    """Raised when agent credentials are invalid or rejected."""
    pass


class RateLimitError(Exception):
    """Raised when the gateway rate limit is hit."""
    def __init__(self, message: str, retry_after_sec: float = 5.0) -> None:
        super().__init__(message)
        self.retry_after_sec = retry_after_sec


@dataclass
class IngestResponse:
    batch_id: str
    status: str
    accepted_count: int
    duplicate_count: int
    rejected_count: int
    processing_time_ms: int

    @property
    def total_acknowledged(self) -> int:
        """Both accepted and duplicate events are safely stored and can be removed from spool."""
        return self.accepted_count + self.duplicate_count


class SentinelXClient:
    """HTTP client communicating with SentinelX Ingestion Gateway."""

    def __init__(
        self,
        gateway_url: str,
        agent_id: str = "",
        api_key: str = "",
        verify_tls: bool = True,
        ca_cert_path: str | Path | None = None,
        allow_insecure_http: bool = False,
        timeout_sec: float = 15.0,
    ) -> None:
        self.gateway_url = gateway_url.rstrip("/")
        self.agent_id = agent_id
        self.api_key = api_key
        self.verify_tls = verify_tls
        self.ca_cert_path = Path(ca_cert_path) if ca_cert_path else None
        self.allow_insecure_http = allow_insecure_http
        self.timeout_sec = timeout_sec
        self.session = requests.Session()

        # Validate CA cert path if configured
        if self.ca_cert_path and not self.ca_cert_path.is_file():
            raise ValueError(f"Configured CA certificate bundle does not exist: {self.ca_cert_path}")

        # Enforce TLS policy
        if self.gateway_url.startswith("http://"):
            parsed_host = self.gateway_url.split("://")[1].split(":")[0].lower()
            is_loopback = parsed_host in ("127.0.0.1", "localhost", "::1")
            if not is_loopback and not self.allow_insecure_http:
                raise ValueError(
                    f"Plaintext HTTP is only permitted for local development. "
                    f"Remote endpoint '{self.gateway_url}' requires HTTPS (TLS 1.2+), or explicit opt-in "
                    f"via 'allow_insecure_http' on isolated private networks."
                )

    @property
    def tls_verification(self) -> Union[bool, str]:
        """
        Resolves TLS verification argument for requests.
        Uses the custom CA certificate bundle path if configured, else the boolean flag.
        """
        if self.ca_cert_path:
            return str(self.ca_cert_path)
        return self.verify_tls

    def set_credentials(self, agent_id: str, api_key: str) -> None:
        """Updates client credentials after enrollment or key rotation."""
        self.agent_id = agent_id
        self.api_key = api_key

    def _get_auth_headers(self) -> dict[str, str]:
        """Returns standard SentinelX Agent authentication headers."""
        if not self.agent_id or not self.api_key:
            raise AgentAuthenticationError("Agent ID and API key are required for authenticated requests.")
        return {
            "X-SentinelX-Agent-ID": self.agent_id,
            "X-SentinelX-Agent-Key": self.api_key,
            "Content-Type": "application/json",
            "User-Agent": "SentinelX-Windows-Agent/1.0.0",
        }

    def check_health(self) -> dict[str, Any]:
        """Queries /api/v1/health to verify connectivity to gateway."""
        url = f"{self.gateway_url}/api/v1/health"
        resp = self.session.get(url, timeout=self.timeout_sec, verify=self.tls_verification)
        resp.raise_for_status()
        return resp.json()

    def send_heartbeat(self, health_metrics: dict[str, Any]) -> bool:
        """
        Sends agent heartbeat telemetry to /api/v1/agents/heartbeat.
        Returns True if acknowledged by gateway.
        """
        url = f"{self.gateway_url}/api/v1/agents/heartbeat"
        headers = self._get_auth_headers()

        payload = {
            "cpu_usage_pct": health_metrics.get("cpu_usage_pct", 0.0),
            "ram_usage_mb": health_metrics.get("ram_usage_mb", 0.0),
            "spool_queue_depth": health_metrics.get("spool_queue_depth", 0),
            "total_events_sent": health_metrics.get("total_events_sent", 0),
            "timestamp": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        }

        try:
            resp = self.session.post(
                url, json=payload, headers=headers, timeout=self.timeout_sec, verify=self.tls_verification
            )
            if resp.status_code == 200:
                return True
            elif resp.status_code == 401:
                data = resp.json() if resp.content else {}
                code = data.get("error", {}).get("code", "")
                if code == "AGENT_REVOKED":
                    raise AgentRevokedError("Agent has been permanently revoked by administrator.")
                raise AgentAuthenticationError(f"Heartbeat rejected: {code}")
            else:
                logger.warning(f"Heartbeat returned HTTP {resp.status_code}: {resp.text}")
                return False
        except (requests.ConnectionError, requests.Timeout) as e:
            logger.debug(f"Heartbeat transmission failed: {e}")
            return False

    def send_batch(self, events: list[dict[str, Any]], batch_id: Optional[str] = None) -> IngestResponse:
        """
        Transmits a batch of events (max 100) to /api/v1/events/ingest.
        Returns IngestResponse detailing accepted, duplicate, and rejected counts.
        """
        if not events:
            return IngestResponse(
                batch_id=batch_id or "",
                status="ACCEPTED",
                accepted_count=0,
                duplicate_count=0,
                rejected_count=0,
                processing_time_ms=0,
            )

        if len(events) > 100:
            raise ValueError(f"Batch size {len(events)} exceeds maximum gateway limit of 100 events.")

        b_id = batch_id or f"bch_{uuid.uuid4().hex[:16]}"
        url = f"{self.gateway_url}/api/v1/events/ingest"
        headers = self._get_auth_headers()

        payload = {
            "batch_id": b_id,
            "agent_id": self.agent_id,
            "sent_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
            "events": events,
        }

        resp = self.session.post(
            url, json=payload, headers=headers, timeout=self.timeout_sec, verify=self.tls_verification
        )

        if resp.status_code == 202:
            body = resp.json()
            data = body.get("data", {})
            return IngestResponse(
                batch_id=data.get("batch_id", b_id),
                status=data.get("status", "ACCEPTED"),
                accepted_count=data.get("accepted_count", 0),
                duplicate_count=data.get("duplicate_count", 0),
                rejected_count=data.get("rejected_count", 0),
                processing_time_ms=data.get("processing_time_ms", 0),
            )

        # Handle Gateway Errors
        if resp.status_code == 429:
            retry_after_hdr = resp.headers.get("Retry-After", "5")
            try:
                retry_sec = float(retry_after_hdr)
            except ValueError:
                retry_sec = 5.0
            raise RateLimitError("Agent rate limit exceeded by gateway.", retry_after_sec=retry_sec)

        if resp.status_code == 401:
            err_data = resp.json() if resp.content else {}
            code = err_data.get("error", {}).get("code", "")
            if code == "AGENT_REVOKED":
                raise AgentRevokedError("Agent credentials have been permanently revoked.")
            raise AgentAuthenticationError(f"Authentication failed: {code}")

        # Other HTTP errors (400, 500, 503)
        resp.raise_for_status()
        raise RuntimeError(f"Unexpected response code {resp.status_code} from ingestion gateway.")


def compute_backoff(attempt: int, base_delay: float = 1.0, max_delay: float = 60.0) -> float:
    """Computes exponential backoff with full jitter to avoid herd problems."""
    raw_delay = min(max_delay, base_delay * (2 ** attempt))
    # Full jitter: random uniform value between raw_delay * 0.5 and raw_delay * 1.5
    jittered = random.uniform(raw_delay * 0.5, raw_delay * 1.5)
    return min(max_delay, max(base_delay, jittered))

