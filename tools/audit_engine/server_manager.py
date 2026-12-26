import os
import shutil
import signal
import sys
import time
import subprocess
import atexit
import urllib.parse
import urllib.request
from typing import Optional

LOOPBACK_HOSTS = {"localhost", "127.0.0.1", "::1"}


def validate_audit_base_url(base_url: str, allow_remote: bool = False) -> str:
    """Validates audit target URL to block file://, SSRF, and non-HTTP schemes."""
    parsed = urllib.parse.urlparse((base_url or "").strip())
    if parsed.scheme not in ("http", "https"):
        raise ValueError(f"Unsupported URL scheme '{parsed.scheme}'. Only http and https are allowed.")
    if not parsed.hostname:
        raise ValueError(f"Invalid base URL (missing hostname): '{base_url}'")
    if parsed.username or parsed.password:
        raise ValueError("Credentials in base URL are disallowed.")
    if not allow_remote and parsed.hostname.lower() not in LOOPBACK_HOSTS:
        raise ValueError(
            f"Refusing non-loopback target '{parsed.hostname}'. Pass --allow-remote-target to override."
        )
    return base_url.rstrip("/")


class ServerManager:
    """Ensures SentinelX web server is available, safely reusing existing processes or launching on-demand."""

    def __init__(
        self,
        base_url: str = "http://localhost:5173",
        root_dir: Optional[str] = None,
        allow_remote: bool = False,
    ):
        self.base_url = validate_audit_base_url(base_url, allow_remote=allow_remote)
        self.root_dir = os.path.abspath(root_dir or os.path.join(os.path.dirname(__file__), "..", ".."))
        self._spawned_process: Optional[subprocess.Popen] = None
        atexit.register(self.shutdown)

    def is_server_reachable(self, timeout: float = 2.0) -> bool:
        """Pings the base URL to verify if Vite web server is responsive."""
        try:
            req = urllib.request.Request(
                self.base_url,
                headers={"User-Agent": "SentinelX-UI-Audit-Engine/1.0"},
            )
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                return resp.status in (200, 304, 302)
        except Exception:
            return False

    def ensure_server_running(self, max_wait_seconds: int = 15) -> bool:
        """Connects to running instance or spawns Vite dev server."""
        if self.is_server_reachable(timeout=1.5):
            print(f"[ServerManager] Successfully connected to existing SentinelX server at {self.base_url}")
            return True

        print(f"[ServerManager] SentinelX server not responding at {self.base_url}. Starting Vite development server...")
        try:
            # Launch npm run dev:web in SentinelX workspace root without shell wrapper
            npm_bin = shutil.which("npm") or ("npm.cmd" if sys.platform == "win32" else "npm")
            popen_kwargs = {
                "shell": False,
                "cwd": self.root_dir,
                "stdout": subprocess.DEVNULL,
                "stderr": subprocess.DEVNULL,
            }
            if sys.platform != "win32":
                popen_kwargs["start_new_session"] = True
            self._spawned_process = subprocess.Popen([npm_bin, "run", "dev:web"], **popen_kwargs)

            start_time = time.time()
            while time.time() - start_time < max_wait_seconds:
                if self.is_server_reachable(timeout=1.0):
                    print(f"[ServerManager] Spawned server is online and ready at {self.base_url}")
                    return True
                time.sleep(0.8)

            print(f"[ServerManager] Timed out waiting for {self.base_url} after {max_wait_seconds}s")
            self.shutdown()
            return False
        except Exception as e:
            print(f"[ServerManager] Failed to launch server process: {e}")
            return False

    def shutdown(self):
        """Terminates spawned server process cleanly."""
        if self._spawned_process:
            print("[ServerManager] Cleaning up spawned server process...")
            try:
                if sys.platform == "win32":
                    subprocess.call(["taskkill", "/F", "/T", "/PID", str(self._spawned_process.pid)])
                else:
                    os.killpg(os.getpgid(self._spawned_process.pid), signal.SIGTERM)
                    try:
                        self._spawned_process.wait(timeout=5)
                    except subprocess.TimeoutExpired:
                        os.killpg(os.getpgid(self._spawned_process.pid), signal.SIGKILL)
            except Exception:
                pass
            self._spawned_process = None
