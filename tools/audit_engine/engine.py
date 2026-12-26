import os
import sys
import time
from datetime import datetime
from typing import List, Optional, Dict, Any
from playwright.async_api import async_playwright, Browser, BrowserContext, Page

from .models import (
    AuditReport,
    AuditSummary,
    AuditRouteStatus,
    AuditSeverity,
    AuditCategory,
    AuditRouteConfig,
    AuditViewport,
    ThemeMode,
    AuditCheckResult,
    AuditIssue,
    IssueClassification,
)
from .config import (
    VIEWPORTS,
    ROUTES,
    THEMES,
    DEFAULT_BASE_URL,
    DEFAULT_OUTPUT_DIR,
    DEFAULT_ADMIN_CREDENTIALS,
)
from .collector import EvidenceCollector
from .deduplicator import IssueDeduplicator
from .reporter import ReportGenerator
from .server_manager import ServerManager
from .rules import (
    BaseRule,
    AuditContext,
    AccessibilityAndContrastRule,
    LayoutAndOverflowRule,
    InteractionAndAccessibilityRule,
    NavigationAndRouteRule,
    RuntimeErrorsRule,
)


class UIAuditEngine:
    """Core orchestrator for SentinelX UI Self-Audit operations."""

    def __init__(
        self,
        base_url: str = DEFAULT_BASE_URL,
        output_dir: str = DEFAULT_OUTPUT_DIR,
        routes: Optional[List[AuditRouteConfig]] = None,
        viewports: Optional[List[AuditViewport]] = None,
        themes: Optional[List[ThemeMode]] = None,
        rules: Optional[List[BaseRule]] = None,
        admin_credentials: Optional[Dict[str, str]] = None,
        headless: bool = True,
        allow_remote: bool = False,
    ):
        self.base_url = base_url.rstrip("/")
        self.output_dir = os.path.abspath(output_dir)
        self.routes = routes if routes is not None else list(ROUTES)
        self.viewports = viewports if viewports is not None else list(VIEWPORTS)
        self.themes = themes if themes is not None else list(THEMES)
        self.admin_credentials = admin_credentials or DEFAULT_ADMIN_CREDENTIALS
        self.headless = headless

        self.collector = EvidenceCollector(output_dir=self.output_dir)
        self.reporter = ReportGenerator(output_dir=self.output_dir)
        self.server_manager = ServerManager(base_url=self.base_url, allow_remote=allow_remote)

        self.rules: List[BaseRule] = rules if rules is not None else [
            AccessibilityAndContrastRule(),
            LayoutAndOverflowRule(),
            InteractionAndAccessibilityRule(),
            NavigationAndRouteRule(),
            RuntimeErrorsRule(),
        ]

    async def _setup_authenticated_session(self, browser: Browser) -> Optional[BrowserContext]:
        """Establishes an authenticated analyst session context."""
        context = await browser.new_context()
        page = await context.new_page()

        try:
            print(f"[Engine] Authenticating administrative session at {self.base_url}/login...")
            await page.goto(f"{self.base_url}/login", wait_until="load", timeout=12000)
            await page.wait_for_timeout(600)

            email_input = await page.query_selector('#desktop-signin-email, #mobile-signin-email, input[autocomplete="username"]')
            password_input = await page.query_selector('#desktop-signin-password, #mobile-signin-password, input[autocomplete="current-password"]')
            submit_btn = await page.query_selector('button[type="submit"]')

            if email_input and password_input and submit_btn:
                await email_input.fill(self.admin_credentials["email"])
                await password_input.fill(self.admin_credentials["password"])
                await submit_btn.click()
                await page.wait_for_url("**/dashboard", wait_until="commit", timeout=10000)
                await page.wait_for_timeout(800)
                print("[Engine] Authentication succeeded; session storage active.")
                await page.close()
                return context
            else:
                print("[Engine] Warning: Could not locate login form fields; continuing unauthenticated.")
                await page.close()
                return context
        except Exception as e:
            print(f"[Engine] Authentication failed: {e}. Authenticated checks will run with session fallback.")
            await page.close()
            return context

    async def run_audit(
        self,
        routes: Optional[List[AuditRouteConfig]] = None,
        viewports: Optional[List[AuditViewport]] = None,
        themes: Optional[List[ThemeMode]] = None,
    ) -> AuditReport:
        """Executes a scoped audit with optional route/viewport/theme overrides."""
        orig_routes, orig_viewports, orig_themes = self.routes, self.viewports, self.themes
        try:
            if routes is not None:
                self.routes = list(routes)
            if viewports is not None:
                self.viewports = list(viewports)
            if themes is not None:
                self.themes = list(themes)
            return await self.run()
        finally:
            self.routes, self.viewports, self.themes = orig_routes, orig_viewports, orig_themes

    async def run(self) -> AuditReport:
        """Executes full or scoped audit suite and generates structured outputs."""
        start_time = time.time()
        timestamp = datetime.now().isoformat()
        audit_id = f"audit-{int(start_time)}"

        print(f"\n========================================================")
        print(f"🚀 SentinelX UI Self-Audit Engine (Phase 1) Starting")
        print(f"========================================================")
        print(f"Target URL:     {self.base_url}")
        print(f"Output Dir:     {self.output_dir}")
        print(f"Routes ({len(self.routes)}):    {', '.join(r.path for r in self.routes)}")
        print(f"Viewports ({len(self.viewports)}): {', '.join(v.name for v in self.viewports)}")
        print(f"Themes ({len(self.themes)}):    {', '.join(t.value for t in self.themes)}")
        print(f"Rules ({len(self.rules)}):     {', '.join(r.name for r in self.rules)}")
        print(f"========================================================\n")

        # 1. Verify / Connect to server
        server_ready = self.server_manager.ensure_server_running()
        if not server_ready:
            raise RuntimeError(f"Unable to connect to SentinelX web server at {self.base_url}")

        raw_results: List[AuditCheckResult] = []
        raw_issues: List[AuditIssue] = []
        skipped_checks: List[Dict[str, Any]] = []
        route_stats: Dict[str, Dict[str, Any]] = {
            r.path: {"checks": 0, "issues": 0, "failed": False} for r in self.routes
        }

        async with async_playwright() as p:
            browser = await p.chromium.launch(headless=self.headless)

            # Establish authenticated session
            auth_context = await self._setup_authenticated_session(browser)
            unauth_context = await browser.new_context()

            # Execute audits across themes, viewports, and routes
            for theme in self.themes:
                theme_val = theme.value
                print(f"\n--- Testing Theme: {theme_val.upper()} ---")

                for vp in self.viewports:
                    print(f"\n>> Viewport: {vp.name} ({vp.width}x{vp.height})")

                    for route in self.routes:
                        # Choose appropriate context
                        ctx = auth_context if route.requires_auth else unauth_context
                        page = await ctx.new_page()
                        await page.set_viewport_size({"width": vp.width, "height": vp.height})

                        target_url = f"{self.base_url}{route.path}"

                        try:
                            # Attach telemetry collector
                            self.collector.attach_telemetry(page)

                            # Navigate
                            await page.goto(target_url, wait_until="load", timeout=12000)
                            await page.wait_for_timeout(400)

                            # Apply theme to DOM
                            await page.evaluate(
                                f"""(themeMode) => {{
                                if (themeMode === 'dark') {{
                                    document.documentElement.classList.add('dark');
                                    localStorage.setItem('sentinelx_theme', 'dark');
                                }} else {{
                                    document.documentElement.classList.remove('dark');
                                    localStorage.setItem('sentinelx_theme', 'light');
                                }}
                            }}""",
                                theme_val,
                            )
                            await page.wait_for_timeout(300)

                            # Create AuditContext for rules
                            audit_ctx = AuditContext(
                                route_config=route,
                                viewport=vp,
                                theme=theme,
                                collector=self.collector,
                                is_authenticated=route.requires_auth,
                                base_url=self.base_url,
                            )

                            # Run each active detection rule
                            for rule in self.rules:
                                try:
                                    rule_results = await rule.evaluate(page, audit_ctx)
                                    for res in rule_results:
                                        raw_results.append(res)
                                        route_stats[route.path]["checks"] += 1
                                        if not res.passed:
                                            route_stats[route.path]["failed"] = True
                                            if res.issue:
                                                raw_issues.append(res.issue)
                                                route_stats[route.path]["issues"] += 1
                                except Exception as rule_err:
                                    err_str = f"Rule '{rule.name}' threw exception: {rule_err}"
                                    print(f"    [!] Error running {rule.name} on {route.path}: {rule_err}")
                                    skipped_checks.append({
                                        "route": route.path,
                                        "viewport": vp.name,
                                        "theme": theme_val,
                                        "reason": err_str,
                                    })
                        except Exception as nav_err:
                            err_str = f"Navigation failed for {target_url}: {nav_err}"
                            print(f"    [!] Navigation failure on {route.path}: {nav_err}")
                            skipped_checks.append({
                                "route": route.path,
                                "viewport": vp.name,
                                "theme": theme_val,
                                "reason": err_str,
                            })
                            route_stats[route.path]["failed"] = True
                        finally:
                            self.collector.detach_telemetry(page)
                            await page.close()

            # Clean up browser contexts
            if auth_context:
                await auth_context.close()
            await unauth_context.close()
            await browser.close()

        # 2. Deduplicate issues across viewports and themes
        deduped_issues = IssueDeduplicator.deduplicate(raw_issues)

        # 3. Compute summaries and breakdowns
        duration_ms = int((time.time() - start_time) * 1000)
        total_checks = len(raw_results)
        total_passed = len([r for r in raw_results if r.passed])
        total_failed = len([r for r in raw_results if not r.passed])

        severity_counts = {sev.value: 0 for sev in AuditSeverity}
        for iss in deduped_issues:
            sev_val = iss.severity.value if hasattr(iss.severity, "value") else iss.severity
            severity_counts[sev_val] = severity_counts.get(sev_val, 0) + 1

        category_counts = {cat.value: 0 for cat in AuditCategory}
        for iss in deduped_issues:
            cat_val = iss.category.value if hasattr(iss.category, "value") else iss.category
            category_counts[cat_val] = category_counts.get(cat_val, 0) + 1

        classification_counts = {cls_item.value: 0 for cls_item in IssueClassification}
        for iss in deduped_issues:
            c_val = iss.classification.value if hasattr(iss.classification, "value") else iss.classification
            classification_counts[c_val] = classification_counts.get(c_val, 0) + 1

        unique_components = len(set(iss.component for iss in deduped_issues if iss.component))
        total_occurrences = sum(iss.occurrence_count for iss in deduped_issues)

        routes_tested_status: List[AuditRouteStatus] = []
        for route in self.routes:
            stats = route_stats.get(route.path, {"checks": 0, "issues": 0, "failed": False})
            status = "FAIL" if stats["failed"] else ("WARN" if stats["issues"] > 0 else "PASS")
            routes_tested_status.append(
                AuditRouteStatus(
                    path=route.path,
                    title=route.title,
                    requires_auth=route.requires_auth,
                    status=status,
                    issues_count=stats["issues"],
                    checks_performed=stats["checks"],
                )
            )

        summary = AuditSummary(
            timestamp=timestamp,
            duration_ms=duration_ms,
            total_routes=len(self.routes),
            total_viewports=len(self.viewports),
            total_themes=len(self.themes),
            total_checks=total_checks,
            total_passed=total_passed,
            total_failed=total_failed,
            total_issues=len(raw_issues),
            deduplicated_issues=len(deduped_issues),
            unique_component_issues=unique_components,
            total_occurrences=total_occurrences,
            severity_breakdown=severity_counts,
            category_breakdown=category_counts,
            classification_breakdown=classification_counts,
        )

        metadata = {
            "engine_version": "1.0.0",
            "sentinelx_version": "1.0.0",
            "base_url": self.base_url,
            "executed_at": timestamp,
            "runner": "SentinelX UI Self-Audit CLI",
        }

        report = AuditReport(
            id=audit_id,
            metadata=metadata,
            summary=summary,
            routes_tested=routes_tested_status,
            issues=deduped_issues,
            skipped_or_failed_checks=skipped_checks,
        )

        # 4. Generate Reports
        json_file = self.reporter.write_json_report(report)
        md_file = self.reporter.write_markdown_report(report)

        print("\n========================================================")
        print("✅ SentinelX UI Self-Audit Complete")
        print("========================================================")
        print(f"Total Checks:       {total_checks}")
        print(f"Passed:             {total_passed}")
        print(f"Failed:             {total_failed}")
        print(f"Raw Issues:         {len(raw_issues)}")
        print(f"Deduplicated Issues:{len(deduped_issues)}")
        print(f"Duration:           {duration_ms / 1000:.2f}s")
        print(f"JSON Report:        {json_file}")
        print(f"Markdown Report:    {md_file}")
        print("========================================================\n")

        return report
