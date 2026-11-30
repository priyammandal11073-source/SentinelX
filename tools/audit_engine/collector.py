import os
import hashlib
from typing import Optional, List, Dict, Any
from playwright.async_api import Page, ConsoleMessage, Response
from .models import AuditCategory, AuditEvidence


class EvidenceCollector:
    """Collects visual screenshots, DOM references, and browser runtime telemetry for audit issues."""

    def __init__(self, output_dir: str):
        self.output_dir = os.path.abspath(output_dir)
        self.screenshots_dir = os.path.join(self.output_dir, "screenshots")
        os.makedirs(self.screenshots_dir, exist_ok=True)

        self._console_errors: List[str] = []
        self._console_warnings: List[str] = []
        self._network_failures: List[str] = []
        self._active_listeners: Dict[str, Any] = {}

    def generate_issue_id(
        self,
        category: AuditCategory,
        route: str,
        selector: Optional[str],
        title: str,
    ) -> str:
        """Deterministically generates a concise unique issue ID based on category, route, and selector/title."""
        cat_prefix = {
            AuditCategory.ACCESSIBILITY: "A11Y",
            AuditCategory.CONTRAST: "CNTR",
            AuditCategory.RESPONSIVENESS: "RESP",
            AuditCategory.LAYOUT_AND_OVERFLOW: "LOVF",
            AuditCategory.INTERACTION: "INTR",
            AuditCategory.NAVIGATION: "NAVI",
            AuditCategory.RUNTIME_ERRORS: "RNTM",
            AuditCategory.PERFORMANCE: "PERF",
        }.get(category, "MISC")

        raw_key = f"{cat_prefix}|{route}|{selector or ''}|{title}".encode("utf-8")
        short_hash = hashlib.sha256(raw_key).hexdigest()[:6].upper()
        return f"SX-AUD-{cat_prefix}-{short_hash}"

    def attach_telemetry(self, page: Page):
        """Attaches console and network error listeners to the active page."""
        self._console_errors.clear()
        self._console_warnings.clear()
        self._network_failures.clear()

        def on_console(msg: ConsoleMessage):
            if msg.type == "error":
                text = msg.text
                # Ignore standard 401 responses on unauthenticated session initialization
                if "status of 401" in text.lower() or "401 (unauthorized)" in text.lower():
                    return
                if not any(ign in text for ign in ["favicon.ico"]):
                    self._console_errors.append(text)
            elif msg.type == "warning":
                self._console_warnings.append(msg.text)

        def on_response(resp: Response):
            if resp.status >= 400:
                # Capture failed API or asset fetches (excluding deliberate 401 unauth checks)
                url = resp.url
                if not url.endswith("/favicon.ico"):
                    self._network_failures.append(f"HTTP {resp.status} on {resp.request.method} {url}")

        def on_page_error(err: Exception):
            self._console_errors.append(f"Unhandled Exception: {str(err)}")

        page.on("console", on_console)
        page.on("response", on_response)
        page.on("pageerror", on_page_error)

        self._active_listeners = {
            "console": on_console,
            "response": on_response,
            "pageerror": on_page_error,
        }

    def detach_telemetry(self, page: Page):
        """Safely detaches telemetry listeners."""
        try:
            if "console" in self._active_listeners:
                page.remove_listener("console", self._active_listeners["console"])
            if "response" in self._active_listeners:
                page.remove_listener("response", self._active_listeners["response"])
            if "pageerror" in self._active_listeners:
                page.remove_listener("pageerror", self._active_listeners["pageerror"])
        except Exception:
            pass
        self._active_listeners.clear()

    def get_console_errors(self) -> List[str]:
        return list(self._console_errors)

    def get_network_failures(self) -> List[str]:
        return list(self._network_failures)

    async def capture_screenshot(
        self,
        page: Page,
        issue_id: str,
        viewport_name: str,
        theme: str,
        selector: Optional[str] = None,
        full_page: bool = False,
    ) -> str:
        """Captures a screenshot of the failure state, optionally highlighting the affected element."""
        clean_issue_id = issue_id.replace(":", "-").replace("/", "-")
        filename = f"{clean_issue_id}_{viewport_name}_{theme}.png"
        filepath = os.path.join(self.screenshots_dir, filename)

        # Highlight element if selector is present
        if selector:
            try:
                await page.evaluate(
                    """(sel) => {
                    const el = document.querySelector(sel);
                    if (el) {
                        el.scrollIntoView({ behavior: 'instant', block: 'center' });
                        el.style.outline = '3px solid #EF4444';
                        el.style.outlineOffset = '2px';
                    }
                }""",
                    selector,
                )
            except Exception:
                pass

        try:
            await page.screenshot(path=filepath, full_page=full_page)
        except Exception:
            # Fallback to standard viewport screenshot if full_page fails
            await page.screenshot(path=filepath, full_page=False)

        # Remove highlight styling after capture
        if selector:
            try:
                await page.evaluate(
                    """(sel) => {
                    const el = document.querySelector(sel);
                    if (el) {
                        el.style.outline = '';
                        el.style.outlineOffset = '';
                    }
                }""",
                    selector,
                )
            except Exception:
                pass

        # Return relative path for portable reports
        return os.path.join("screenshots", filename).replace("\\", "/")
