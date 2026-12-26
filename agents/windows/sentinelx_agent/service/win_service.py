"""
SentinelX Windows Service Integration
Enables running the SentinelX Agent as a background Windows Service managed via services.msc.
The core AgentRuntime is fully decoupled and runnable interactively.
"""

from __future__ import annotations

import logging
import sys
import threading

logger = logging.getLogger("sentinelx.service")

# Optional pywin32 service framework
_HAS_WIN32SERVICE = False
if sys.platform == "win32":
    try:
        import win32serviceutil  # type: ignore
        import win32service      # type: ignore
        import win32event        # type: ignore
        import servicemanager    # type: ignore
        _HAS_WIN32SERVICE = True
    except ImportError:
        _HAS_WIN32SERVICE = False

if _HAS_WIN32SERVICE:
    class SentinelXAgentService(win32serviceutil.ServiceFramework):
        _svc_name_ = "SentinelXAgent"
        _svc_display_name_ = "SentinelX Windows Endpoint Security Agent"
        _svc_description_ = "Collects Windows security event telemetry and transmits to SentinelX SIEM."

        def __init__(self, args: list[str]) -> None:
            super().__init__(args)
            self.stop_event = win32event.CreateEvent(None, 0, 0, None)
            self.runtime = None

        def SvcStop(self) -> None:
            self.ReportServiceStatus(win32service.SERVICE_STOP_PENDING)
            win32event.SetEvent(self.stop_event)
            if self.runtime:
                self.runtime.stop()

        def SvcDoRun(self) -> None:
            from ..config import AgentConfig
            from ..runtime import AgentRuntime

            servicemanager.LogMsg(
                servicemanager.EVENTLOG_INFORMATION_TYPE,
                servicemanager.PYS_SERVICE_STARTED,
                (self._svc_name_, ""),
            )

            runtime_error: list[BaseException] = []

            def _run_runtime() -> None:
                try:
                    assert self.runtime is not None
                    self.runtime.start()
                except BaseException as exc:
                    runtime_error.append(exc)
                    logger.critical("Windows Service runtime exited with exception: %s", exc, exc_info=True)

            try:
                config = AgentConfig.load()
                self.runtime = AgentRuntime(config)
                runtime_thread = threading.Thread(target=_run_runtime, daemon=True, name="ServiceRuntime")
                runtime_thread.start()

                exited_early = False
                while True:
                    rc = win32event.WaitForSingleObject(self.stop_event, 1000)
                    if rc == win32event.WAIT_OBJECT_0:
                        break
                    if not runtime_thread.is_alive():
                        exited_early = True
                        break

                if self.runtime:
                    self.runtime.stop()
                runtime_thread.join(timeout=5.0)

                if exited_early or runtime_error:
                    err_detail = str(runtime_error[0]) if runtime_error else "Runtime thread exited unexpectedly"
                    servicemanager.LogErrorMsg(
                        f"{self._svc_name_} stopped abnormally: {err_detail}"
                    )
                    self.ReportServiceStatus(win32service.SERVICE_STOPPED, win32ExitCode=1)
                    return
            except Exception as exc:
                servicemanager.LogErrorMsg(f"{self._svc_name_} startup failure: {exc}")
                self.ReportServiceStatus(win32service.SERVICE_STOPPED, win32ExitCode=1)
                return

            servicemanager.LogMsg(
                servicemanager.EVENTLOG_INFORMATION_TYPE,
                servicemanager.PYS_SERVICE_STOPPED,
                (self._svc_name_, ""),
            )

    def handle_service_command(args: list[str]) -> None:
        """Command handler for installing, starting, stopping, and removing the Windows Service."""
        win32serviceutil.HandleCommandLine(SentinelXAgentService, argv=args)  # type: ignore

else:
    class SentinelXAgentService:  # type: ignore
        pass

    def handle_service_command(args: list[str]) -> None:
        print("[ERROR] pywin32 is required to manage Windows Services.", file=sys.stderr)


if __name__ == "__main__":
    handle_service_command(sys.argv)
