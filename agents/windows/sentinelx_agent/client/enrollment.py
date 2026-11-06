"""
SentinelX Agent Enrollment Module
Executes the agent enrollment handshake with the SentinelX Gateway.
Collects host inventory, presents the enrollment token, receives agent credentials,
and securely persists them using DPAPI.
"""

from __future__ import annotations

import logging
import platform
import socket
import sys
from pathlib import Path
from typing import Any, Optional, Union

import psutil  # type: ignore[import-untyped]
import requests

from ..security.credentials import save_credentials

logger = logging.getLogger("sentinelx.enrollment")


class EnrollmentError(Exception):
    """Raised when agent enrollment handshake fails."""
    pass


def collect_host_inventory() -> dict[str, Any]:
    """Collects operating system and network interface metadata for registration."""
    hostname = socket.gethostname() or platform.node() or "WIN-UNKNOWN"

    os_family = "windows" if sys.platform == "win32" else "linux"
    arch = "x64" if platform.machine().lower() in ("amd64", "x86_64") else "arm64" if "arm" in platform.machine().lower() else "x86"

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
                # AF_INET is IPv4, AF_INET6 is IPv6, AF_LINK is MAC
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
        logger.debug(f"Failed to query network interfaces: {e}")

    # Fallback interface if none detected
    if not network_interfaces:
        network_interfaces.append({
            "interface_name": "Ethernet",
            "mac_address": "00:1A:2B:3C:4D:5E",
            "ipv4": ["127.0.0.1"],
        })

    return {
        "hostname": hostname,
        "os_family": os_family,
        "os_details": os_details,
        "network_interfaces": network_interfaces,
        "agent_version": "1.0.0",
    }


def enroll_agent(
    gateway_url: str,
    enrollment_token: str,
    credentials_path: Path,
    verify_tls: bool = True,
    ca_cert_path: str | Path | None = None,
    allow_insecure_http: bool = False,
    timeout_sec: float = 15.0,
) -> dict[str, Any]:
    """
    Submits enrollment request to POST /api/v1/agents/register.
    Persists resulting agent ID and API key to encrypted DPAPI storage.
    Tokens and keys are never logged.
    """
    token_clean = enrollment_token.strip()
    if not token_clean.startswith("set_"):
        raise EnrollmentError("Invalid enrollment token format: must begin with 'set_'")

    gateway = gateway_url.rstrip("/")

    # Validate CA certificate path if provided
    resolved_ca = Path(ca_cert_path) if ca_cert_path else None
    if resolved_ca and not resolved_ca.is_file():
        raise EnrollmentError(f"Configured CA certificate bundle does not exist: {resolved_ca}")

    # Enforce TLS policy
    if gateway.startswith("http://"):
        parsed_host = gateway.split("://")[1].split(":")[0].lower()
        is_loopback = parsed_host in ("127.0.0.1", "localhost", "::1")
        if not is_loopback and not allow_insecure_http:
            raise EnrollmentError(
                f"Plaintext HTTP is only permitted for local development. "
                f"Remote endpoint '{gateway}' requires HTTPS (TLS 1.2+), or explicit opt-in "
                f"via 'allow_insecure_http' on isolated private networks."
            )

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
            headers={"Content-Type": "application/json", "User-Agent": "SentinelX-Windows-Agent/1.0.0"},
        )
    except requests.RequestException as e:
        raise EnrollmentError(f"Failed to connect to gateway at {gateway}: {e}")

    if resp.status_code == 201:
        data = resp.json().get("data", {})
        agent_id = data.get("agent_id")
        agent_key = data.get("agent_api_key")

        if not agent_id or not agent_key:
            raise EnrollmentError("Gateway response was missing agent_id or agent_api_key.")

        # Persist to DPAPI encrypted storage
        save_credentials(agent_id, agent_key, gateway, credentials_path)
        logger.info(f"Agent successfully registered with Agent ID: {agent_id}")

        return {
            "agent_id": agent_id,
            "heartbeat_interval_sec": data.get("heartbeat_interval_sec", 30),
            "gateway_url": gateway,
        }

    # Error diagnosis without leaking token
    if resp.status_code == 401:
        err_msg = resp.json().get("error", {}).get("message", "Token expired or invalid.")
        raise EnrollmentError(f"Registration rejected: {err_msg}")
    elif resp.status_code == 400:
        err_msg = resp.json().get("error", {}).get("message", "Validation failed.")
        raise EnrollmentError(f"Registration validation failure: {err_msg}")
    else:
        raise EnrollmentError(f"Gateway returned unexpected HTTP {resp.status_code}: {resp.text}")

