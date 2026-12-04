import os
import sys
import time
import subprocess
import atexit
import urllib.request
from typing import Optional


class ServerManager:
    """Ensures SentinelX web server is available, safely reusing existing processes or launching on-demand."""

    def __init__(self, base_url: str = "http://localhost:5173", root_dir: Optional[str] = None):
        self.base_url = base_url.rstrip("/")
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
            # Launch npm run dev:web in SentinelX workspace root
            cmd = "npm.cmd run dev:web" if sys.platform == "win32" else "npm run dev:web"
            self._spawned_process = subprocess.Popen(
                cmd,
                shell=True,
                cwd=self.root_dir,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
            )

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
                    self._spawned_process.terminate()
            except Exception:
                pass
            self._spawned_process = None
