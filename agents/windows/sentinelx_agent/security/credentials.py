"""
SentinelX Agent Credential Storage Module
Secures agent credentials on disk using Windows DPAPI (CryptProtectData) with
optional machine-scope support for service mode and cross-platform fallback for tests.
Plaintext API keys are never stored unencrypted.
"""

from __future__ import annotations

import base64
import getpass
import json
import logging
import os
import subprocess
import sys
from pathlib import Path
from typing import Optional

logger = logging.getLogger("sentinelx.credentials")

CRYPTPROTECT_LOCAL_MACHINE = 0x4
_DPAPI_MACHINE_ENTROPY = b"SentinelX-Windows-Endpoint-Agent-DPAPI-v1"

# Check for native Windows DPAPI support via win32crypt
_HAS_WIN32CRYPT = False
if sys.platform == "win32":
    try:
        import win32crypt  # type: ignore
        _HAS_WIN32CRYPT = True
    except ImportError:
        _HAS_WIN32CRYPT = False


def _is_mock_dpapi_allowed() -> bool:
    """Mock DPAPI is only permitted on non-Windows hosts or when explicitly opted in for tests."""
    if sys.platform != "win32":
        return True
    return os.environ.get("SENTINELX_ALLOW_MOCK_DPAPI", "").strip() == "1"


def _encrypt_bytes(data: bytes, use_machine_scope: bool = False) -> bytes:
    """
    Encrypts bytes using Windows DPAPI. Fails closed on Windows if DPAPI is unavailable.
    When use_machine_scope=True (e.g. Windows Service mode), uses CRYPTPROTECT_LOCAL_MACHINE
    with application-specific entropy.
    """
    if _HAS_WIN32CRYPT:
        if use_machine_scope:
            return win32crypt.CryptProtectData(
                data,
                "SentinelX Agent Credentials",
                _DPAPI_MACHINE_ENTROPY,
                None,
                None,
                CRYPTPROTECT_LOCAL_MACHINE,
            )
        return win32crypt.CryptProtectData(data, "SentinelX Agent Credentials", None, None, None, 0)
    if _is_mock_dpapi_allowed():
        encoded = base64.b64encode(data).decode("ascii")
        return f"MOCK_DPAPI:{encoded}".encode("utf-8")
    raise RuntimeError(
        "Windows DPAPI (win32crypt) is required to encrypt agent credentials on Windows. "
        "Refusing to store plaintext credentials."
    )


def _decrypt_bytes(encrypted_data: bytes) -> bytes:
    """
    Decrypts bytes using Windows DPAPI. Supports both legacy user-scope blobs and
    machine-scope blobs with application entropy. Never silently falls back to plaintext on Windows.
    """
    if _HAS_WIN32CRYPT:
        if encrypted_data.startswith(b"MOCK_DPAPI:"):
            raise RuntimeError(
                "Refusing to load unencrypted MOCK_DPAPI credentials when Windows DPAPI is available."
            )
        try:
            _, decrypted = win32crypt.CryptUnprotectData(encrypted_data, None, None, None, 0)
            return decrypted
        except Exception:
            # Backwards-compatible fallback for machine-scope DPAPI blobs protected with application entropy
            _, decrypted = win32crypt.CryptUnprotectData(
                encrypted_data, _DPAPI_MACHINE_ENTROPY, None, None, 0
            )
            return decrypted
    if _is_mock_dpapi_allowed() and encrypted_data.startswith(b"MOCK_DPAPI:"):
        raw_b64 = encrypted_data[len(b"MOCK_DPAPI:"):]
        return base64.b64decode(raw_b64)
    raise RuntimeError("Native Windows DPAPI is not available on this platform to decrypt credentials.")


def _get_icacls_path() -> str:
    system_root = os.environ.get("SystemRoot") or r"C:\Windows"
    return os.path.join(system_root, "System32", "icacls.exe")


def restrict_path_permissions(path: Path, is_dir: bool = False) -> bool:
    """
    Applies strict owner/admin/SYSTEM permissions:
    - Windows: uses full %SystemRoot%\\System32\\icacls.exe granting SYSTEM, Administrators, and current user.
    - POSIX: 0700 for directories, 0600 for files.
    Logs warnings on failure instead of silently swallowing errors.
    """
    if sys.platform == "win32":
        icacls_exe = _get_icacls_path()
        perm = "(OI)(CI)(F)" if is_dir else "(F)"
        try:
            username = getpass.getuser()
            cmd = [
                icacls_exe,
                str(path),
                "/inheritance:r",
                "/grant:r",
                f"*S-1-5-18:{perm}",
                f"*S-1-5-32-544:{perm}",
                f"{username}:{perm}",
            ]
            res = subprocess.run(cmd, check=False, capture_output=True, text=True, timeout=10)
            if res.returncode != 0:
                stderr_snippet = (res.stderr or res.stdout or "").strip()[:200]
                logger.warning(
                    "Failed to apply restrictive NTFS ACLs to %s (exit=%d): %s",
                    path,
                    res.returncode,
                    stderr_snippet,
                )
                return False
            return True
        except Exception as exc:
            logger.warning("Unable to apply restrictive NTFS ACLs to %s: %s", path, exc)
            return False
    else:
        mode = 0o700 if is_dir else 0o600
        try:
            os.chmod(path, mode)
            return True
        except OSError as exc:
            logger.warning("Unable to set permissions %o on %s: %s", mode, path, exc)
            return False


def _restrict_file_permissions(path: Path) -> bool:
    """Applies strict owner-only permissions on POSIX and NTFS ACLs on Windows."""
    return restrict_path_permissions(path, is_dir=False)


def save_credentials(
    agent_id: str,
    api_key: str,
    gateway_url: str,
    path: Path,
    use_machine_scope: bool = False,
) -> None:
    """Encrypts and persists agent credentials to disk with restrictive permissions."""
    if not agent_id.startswith("agt_"):
        raise ValueError("Invalid agent_id format: must begin with 'agt_'")
    if not api_key.startswith("agk_live_"):
        raise ValueError("Invalid agent_api_key format: must begin with 'agk_live_'")

    payload = {
        "agent_id": agent_id,
        "agent_api_key": api_key,
        "gateway_url": gateway_url,
    }

    serialized = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    encrypted = _encrypt_bytes(serialized, use_machine_scope=use_machine_scope)

    path.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    restrict_path_permissions(path.parent, is_dir=True)

    # Create file with restrictive permissions from inception (0o600 on POSIX)
    flags = os.O_WRONLY | os.O_CREAT | os.O_TRUNC
    if hasattr(os, "O_BINARY"):
        flags |= os.O_BINARY
    fd = os.open(str(path), flags, 0o600)
    try:
        with os.fdopen(fd, "wb") as f:
            f.write(encrypted)
            f.flush()
            os.fsync(f.fileno())
    except Exception:
        try:
            os.close(fd)
        except OSError:
            pass
        raise

    # Enforce NTFS ACLs on Windows / 0600 on POSIX
    _restrict_file_permissions(path)


def load_credentials(path: Path) -> Optional[dict[str, str]]:
    """Loads and decrypts agent credentials from disk. Returns None if file does not exist."""
    if not path.exists():
        return None

    try:
        with open(path, "rb") as f:
            encrypted_data = f.read()

        if not encrypted_data:
            return None

        decrypted = _decrypt_bytes(encrypted_data)
        data = json.loads(decrypted.decode("utf-8"))

        if "agent_id" in data and "agent_api_key" in data:
            return {
                "agent_id": data["agent_id"],
                "agent_api_key": data["agent_api_key"],
                "gateway_url": data.get("gateway_url", "http://127.0.0.1:3000"),
            }
        return None
    except Exception as e:
        # Never leak credential data in error message
        print(f"[SECURITY] Failed to decrypt agent credentials: {type(e).__name__}", file=sys.stderr)
        return None


def clear_credentials(path: Path) -> bool:
    """Securely overwrites in-place with zeros, fsyncs, and deletes the credentials file."""
    if path.exists():
        try:
            file_size = path.stat().st_size
            if file_size > 0:
                with open(path, "r+b") as f:
                    f.seek(0)
                    f.write(b"\x00" * file_size)
                    f.flush()
                    os.fsync(f.fileno())
            path.unlink()
            return True
        except OSError as exc:
            logger.warning("Failed to securely clear credentials file %s: %s", path, exc)
    return False


def has_credentials(path: Path) -> bool:
    """Returns True if valid encrypted credentials exist on disk."""
    creds = load_credentials(path)
    return creds is not None and "agent_id" in creds and "agent_api_key" in creds
