"""
SentinelX Agent Enrollment Module
Executes the agent enrollment handshake with the SentinelX Gateway.
Collects host inventory, presents the enrollment token, receives agent credentials,
and securely persists them using DPAPI.
"""

from __future__ import annotations

import logging
import platform
import re
import socket
import sys
from pathlib import Path
from typing import Any, Union

import psutil  # type: ignore[import-untyped]
import requests

from .. import __version__
from ..config import validate_gateway_url, validate_tls_policy
from ..security.credentials import save_credentials

logger = logging.getLogger("sentinelx.enrollment")

_CONTROL_CHARS_RE = re.compile(r"[\x00-\x1f\x7f]+")


def _sanitize_snippet(text: str | None, max_len: int = 200) -> str:
    if not text:
        return ""
    cleaned = _CONTROL_CHARS_RE.sub(" ", str(text)).strip()
    return cleaned[:max_len] + "...[truncated]" if len(cleaned) > max_len else cleaned


def _safe_json(resp: requests.Response) -> dict[str, Any]:
    try:
        parsed = resp.json()
        return parsed if isinstance(parsed, dict) else {}
    except ValueError:
        return {}


class EnrollmentError(Exception):
    """Raised when agent enrollment handshake fails."""
    pass


def collect_host_inventory() -> dict[str, Any]:
    """Collects operating system and network interface metadata for registration."""
    hostname = socket.gethostname() or platform.node() or "WIN-UNKNOWN"

    if sys.platform == "win32":
        os_family = "windows"
    elif sys.platform == "darwin":
        os_family = "darwin"
    else:
        os_family = "linux"

    machine_lower = platform.machine().lower()
    if machine_lower in ("amd64", "x86_64"):
        arch = "x64"
    elif "arm" in machine_lower or "aarch64" in machine_lower:
        arch = "arm64"
    else:
        arch = "x86"

    os_details = {
        "platform": platform.platform(),
        "release": platform.release() or "Windows",
        "build": platform.version() or "0",
        "arch": arch,
    }

    network_interfaces: list[dict[str, Any]] = []
    try:
        if_addrs = psutil.net_if_addrs()
        for if_name, addrs in if_addrs.items():
            ipv4_list: list[str] = []
            ipv6_list: list[str] = []
            mac_address = "00:00:00:00:00:00"

            for addr in addrs:
                if addr.family == socket.AF_INET:
                    if not addr.address.startswith("127."):
                        ipv4_list.append(addr.address)
                elif hasattr(socket, "AF_INET6") and addr.family == socket.AF_INET6:
                    if addr.address != "::1":
                        ipv6_list.append(addr.address)
                elif hasattr(psutil, "AF_LINK") and addr.family == psutil.AF_LINK:
                    if addr.address:
                        mac_address = addr.address

            if ipv4_list:
                network_interfaces.append({
                    "interface_name": if_name,
                    "mac_address": mac_address,
                    "ipv4": ipv4_list,
                    "ipv6": ipv6_list,
                })
    except Exception as e:
        logger.debug("Failed to query network interfaces: %s", e)

    # Fallback interface if none detected (never fabricate a static vendor OUI MAC)
    if not network_interfaces:
        network_interfaces.append({
            "interface_name": "loopback",
            "mac_address": "00:00:00:00:00:00",
            "ipv4": ["127.0.0.1"],
        })

    return {
        "hostname": hostname,
        "os_family": os_family,
        "os_details": os_details,
        "network_interfaces": network_interfaces,
        "agent_version": __version__,
    }


def enroll_agent(
    gateway_url: str,
    enrollment_token: str,
    credentials_path: Path,
    verify_tls: bool = True,
    ca_cert_path: str | Path | None = None,
    allow_insecure_http: bool = False,
    timeout_sec: float = 15.0,
    use_machine_scope: bool = False,
) -> dict[str, Any]:
    """
    Submits enrollment request to POST /api/v1/agents/register.
    Persists resulting agent ID and API key to encrypted DPAPI storage.
    Tokens and keys are never logged.
    """
    token_clean = enrollment_token.strip()
    if not token_clean.startswith("set_"):
        raise EnrollmentError("Invalid enrollment token format: must begin with 'set_'")

    # Validate CA certificate path if provided
    resolved_ca = Path(ca_cert_path) if ca_cert_path else None
    if resolved_ca and not resolved_ca.is_file():
        raise EnrollmentError(f"Configured CA certificate bundle does not exist: {resolved_ca}")

    # Enforce URL and TLS policy via centralized validators
    try:
        gateway = validate_gateway_url(gateway_url, allow_insecure_http=allow_insecure_http)
        validate_tls_policy(gateway, verify_tls, allow_insecure_http=allow_insecure_http)
    except ValueError as e:
        raise EnrollmentError(str(e)) from e

    url = f"{gateway}/api/v1/agents/register"

    host_info = collect_host_inventory()
    payload = {
        "enrollment_token": token_clean,
        **host_info,
    }

    tls_verify: Union[bool, str] = str(resolved_ca) if resolved_ca else verify_tls

    try:
        resp = requests.post(
            url,
            json=payload,
            timeout=timeout_sec,
            verify=tls_verify,
            allow_redirects=False,
            headers={
                "Content-Type": "application/json",
                "User-Agent": f"SentinelX-Windows-Agent/{__version__}",
            },
        )
    except requests.RequestException as e:
        raise EnrollmentError(f"Failed to connect to gateway at {gateway}: {e}")

    if 300 <= resp.status_code < 400:
        raise EnrollmentError(f"Registration rejected: unexpected redirect (HTTP {resp.status_code}).")

    if resp.status_code == 201:
        try:
            body = resp.json()
        except ValueError as exc:
            snippet = _sanitize_snippet(getattr(resp, "text", ""))
            raise EnrollmentError(f"Gateway returned invalid JSON on enrollment success: {snippet}") from exc

        data = body.get("data", {}) if isinstance(body, dict) else {}
        agent_id = data.get("agent_id")
        agent_key = data.get("agent_api_key")

        if not agent_id or not agent_key:
            raise EnrollmentError("Gateway response was missing agent_id or agent_api_key.")

        # Persist to DPAPI encrypted storage
        save_credentials(
            agent_id,
            agent_key,
            gateway,
            credentials_path,
            use_machine_scope=use_machine_scope,
        )
        logger.info("Agent successfully registered with Agent ID: %s", agent_id)

        return {
            "agent_id": agent_id,
            "heartbeat_interval_sec": data.get("heartbeat_interval_sec", 30),
            "gateway_url": gateway,
        }

    # Error diagnosis without leaking token or unsanitized bodies
    if resp.status_code == 401:
        err_msg = _safe_json(resp).get("error", {}).get("message", "Token expired or invalid.")
        raise EnrollmentError(f"Registration rejected: {_sanitize_snippet(err_msg)}")
    elif resp.status_code == 400:
        err_msg = _safe_json(resp).get("error", {}).get("message", "Validation failed.")
        raise EnrollmentError(f"Registration validation failure: {_sanitize_snippet(err_msg)}")
    else:
        snippet = _sanitize_snippet(getattr(resp, "text", ""))
        raise EnrollmentError(f"Gateway returned unexpected HTTP {resp.status_code}: {snippet}")
