from typing import List
from playwright.async_api import Page
from .base import BaseRule, AuditContext
from ..models import (
    AuditCheckResult,
    AuditCategory,
    AuditSeverity,
    AuditIssue,
    AuditEvidence,
    IssueClassification,
    WCAGLevel,
)


class RuntimeErrorsRule(BaseRule):
    """Detects unhandled JavaScript exceptions, React error boundary triggers, and unexpected network failures."""

    name = "runtime_errors"
    description = "Checks browser console error streams and network response status codes"

    async def evaluate(self, page: Page, context: AuditContext) -> List[AuditCheckResult]:
        results: List[AuditCheckResult] = []
        page_title = await page.title()

        raw_errors = context.collector.get_console_errors()
        # Filter out expected or non-fatal informational notices and network reflection logs
        fatal_errors = [
            e for e in raw_errors
            if not any(ign in e.lower() for ign in [
                "failed to load resource: net::err_connection_refused",
                "failed to load resource: the server responded with a status of 404",
                "status of 401",
                "401 (unauthorized)",
            ])
        ]

        if fatal_errors:
            issue_id = context.collector.generate_issue_id(
                category=AuditCategory.RUNTIME_ERRORS,
                route=context.route_config.path,
                selector=None,
                title=f"Browser runtime error: {fatal_errors[0][:50]}",
            )

            screenshot_path = await context.collector.capture_screenshot(
                page=page,
                issue_id=issue_id,
                viewport_name=context.viewport.name,
                theme=context.theme.value,
            )

            evidence = AuditEvidence(
                screenshot_path=screenshot_path,
                console_errors=fatal_errors,
                failure_summary="; ".join(fatal_errors[:3]),
                route=context.route_config.path,
                viewport=context.viewport.name,
                theme=context.theme.value,
            )

            severity = AuditSeverity.CRITICAL if any(
                "uncaught" in e.lower() or "error boundary" in e.lower() for e in fatal_errors
            ) else AuditSeverity.HIGH

            issue = AuditIssue(
                id=issue_id,
                title="JavaScript Runtime Console Error",
                category=AuditCategory.RUNTIME_ERRORS,
                severity=severity,
                raw_severity=severity,
                normalized_severity=severity,
                description=f"Encountered {len(fatal_errors)} console error(s) during route rendering: {fatal_errors[0]}",
                route=context.route_config.path,
                affected_routes=[context.route_config.path],
                page_title=page_title,
                affected_viewports=[f"{context.viewport.name} ({context.viewport.width}x{context.viewport.height})"],
                affected_themes=[context.theme.value],
                evidence=evidence,
                classification=IssueClassification.CONFIRMED_ISSUE,
                wcag_level=WCAGLevel.A,
                wcag_criterion="3.3.1 Error Identification",
                remediation="Investigate stack trace and resolve unhandled promises or null-dereference errors.",
                certainty="CONFIRMED",
            )

            results.append(
                AuditCheckResult(
                    route=context.route_config.path,
                    viewport=context.viewport.name,
                    theme=context.theme.value,
                    category=AuditCategory.RUNTIME_ERRORS,
                    check_name="console_runtime_errors",
                    passed=False,
                    issue=issue,
                )
            )
        else:
            results.append(
                AuditCheckResult(
                    route=context.route_config.path,
                    viewport=context.viewport.name,
                    theme=context.theme.value,
                    category=AuditCategory.RUNTIME_ERRORS,
                    check_name="console_runtime_errors",
                    passed=True,
                )
            )

        # Network failures check
        network_failures = context.collector.get_network_failures()
        # Filter out intentional 401 responses on unauthenticated session probing
        unhandled_network_failures = [
            f for f in network_failures
            if not ("401" in f and ("/auth/refresh" in f or "/auth/me" in f))
        ]

        if unhandled_network_failures:
            first_fail = unhandled_network_failures[0]
            is_404_endpoint = "404" in first_fail and "/api/" in first_fail

            if is_404_endpoint:
                title = f"API Service Endpoint Unavailable (HTTP 404)"
                remediation = (
                    "The backend API endpoint returned 404 in this test environment. "
                    "Ensure mock endpoints are registered in '@sentinelx/api' or seed required test records."
                )
                classification = IssueClassification.LIKELY_ISSUE
                severity = AuditSeverity.MEDIUM
            else:
                title = f"HTTP Network Resource Failure"
                remediation = "Ensure backend API endpoints are available and asset URLs are properly formed."
                classification = IssueClassification.CONFIRMED_ISSUE
                severity = AuditSeverity.HIGH

            issue_id = context.collector.generate_issue_id(
                category=AuditCategory.RUNTIME_ERRORS,
                route=context.route_config.path,
                selector=None,
                title=f"{title}: {first_fail[:40]}",
            )

            evidence = AuditEvidence(
                network_failures=unhandled_network_failures,
                failure_summary="; ".join(unhandled_network_failures[:3]),
                route=context.route_config.path,
                viewport=context.viewport.name,
                theme=context.theme.value,
            )

            issue = AuditIssue(
                id=issue_id,
                title=title,
                category=AuditCategory.RUNTIME_ERRORS,
                severity=severity,
                raw_severity=severity,
                normalized_severity=severity,
                description=f"Encountered {len(unhandled_network_failures)} failed HTTP request(s): {first_fail}",
                route=context.route_config.path,
                affected_routes=[context.route_config.path],
                page_title=page_title,
                affected_viewports=[f"{context.viewport.name} ({context.viewport.width}x{context.viewport.height})"],
                affected_themes=[context.theme.value],
                evidence=evidence,
                classification=classification,
                wcag_level=WCAGLevel.NA,
                wcag_criterion="Network & Service Availability",
                remediation=remediation,
                certainty="CONFIRMED",
            )

            results.append(
                AuditCheckResult(
                    route=context.route_config.path,
                    viewport=context.viewport.name,
                    theme=context.theme.value,
                    category=AuditCategory.RUNTIME_ERRORS,
                    check_name="network_resource_failures",
                    passed=False,
                    issue=issue,
                )
            )
        else:
            results.append(
                AuditCheckResult(
                    route=context.route_config.path,
                    viewport=context.viewport.name,
                    theme=context.theme.value,
                    category=AuditCategory.RUNTIME_ERRORS,
                    check_name="network_resource_failures",
                    passed=True,
                )
            )

        return results
