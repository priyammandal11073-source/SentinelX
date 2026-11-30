from typing import List, Dict, Any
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


class NavigationAndRouteRule(BaseRule):
    """Audits page loading health, blank screen detection, and authentication redirection integrity."""

    name = "navigation_and_route_health"
    description = "Checks that pages load completely, avoids blank screens, and handles session routing correctly"

    async def evaluate(self, page: Page, context: AuditContext) -> List[AuditCheckResult]:
        results: List[AuditCheckResult] = []
        page_title = await page.title()
        current_url = page.url

        # 1. Blank Screen Detection
        dom_health: Dict[str, Any] = await page.evaluate(
            """() => {
            const root = document.getElementById('root');
            const rootChildren = root ? root.children.length : 0;
            const rootHeight = root ? Math.round(root.getBoundingClientRect().height) : 0;
            const bodyTextLength = document.body ? document.body.innerText.trim().length : 0;
            const hasFatalError = Boolean(document.querySelector('[data-fatal-error], .fatal-error, #error-boundary'));

            return {
                rootExists: Boolean(root),
                rootChildren,
                rootHeight,
                bodyTextLength,
                hasFatalError
            };
        }"""
        )

        is_blank = not dom_health.get("rootExists") or dom_health.get("rootChildren") == 0 or dom_health.get("rootHeight", 0) < 50
        has_fatal = dom_health.get("hasFatalError", False)

        if is_blank or has_fatal:
            issue_id = context.collector.generate_issue_id(
                category=AuditCategory.NAVIGATION,
                route=context.route_config.path,
                selector="#root",
                title="Blank screen or React mounting failure",
            )

            screenshot_path = await context.collector.capture_screenshot(
                page=page,
                issue_id=issue_id,
                viewport_name=context.viewport.name,
                theme=context.theme.value,
            )

            evidence = AuditEvidence(
                screenshot_path=screenshot_path,
                selector="#root",
                html_snippet=f"DOM Health Metrics: {dom_health}",
                console_errors=context.collector.get_console_errors(),
                network_failures=context.collector.get_network_failures(),
                route=context.route_config.path,
                viewport=context.viewport.name,
                theme=context.theme.value,
            )

            issue = AuditIssue(
                id=issue_id,
                title="Fatal Blank Screen / Mounting Failure",
                category=AuditCategory.NAVIGATION,
                severity=AuditSeverity.CRITICAL,
                raw_severity=AuditSeverity.CRITICAL,
                normalized_severity=AuditSeverity.CRITICAL,
                description=(
                    f"Route '{context.route_config.path}' resulted in a blank or unmounted screen. "
                    f"#root children: {dom_health.get('rootChildren')}, height: {dom_health.get('rootHeight')}px."
                ),
                route=context.route_config.path,
                affected_routes=[context.route_config.path],
                page_title=page_title,
                affected_viewports=[f"{context.viewport.name} ({context.viewport.width}x{context.viewport.height})"],
                affected_themes=[context.theme.value],
                selector="#root",
                evidence=evidence,
                classification=IssueClassification.CONFIRMED_ISSUE,
                wcag_level=WCAGLevel.A,
                wcag_criterion="3.2.3 Consistent Navigation",
                remediation="Inspect React root component mounting, suspense boundaries, and unhandled startup errors.",
                certainty="CONFIRMED",
            )

            results.append(
                AuditCheckResult(
                    route=context.route_config.path,
                    viewport=context.viewport.name,
                    theme=context.theme.value,
                    category=AuditCategory.NAVIGATION,
                    check_name="blank_screen_check",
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
                    category=AuditCategory.NAVIGATION,
                    check_name="blank_screen_check",
                    passed=True,
                )
            )

        # 2. Expected DOM elements verification (with comprehensive empty-state & loading awareness)
        if context.route_config.expected_elements and not is_blank:
            missing_elements = []
            for sel in context.route_config.expected_elements:
                el = await page.query_selector(sel)
                if not el:
                    # If this is a protected route accessed unauthenticated, check if login elements are present instead
                    if context.route_config.requires_auth and not context.is_authenticated:
                        login_form = await page.query_selector("form, #login-email")
                        if login_form:
                            # Safely redirected to login as expected by security design
                            continue

                    # If expecting a table or list, verify if legitimate empty-state or loading container is displayed
                    if "table" in sel.lower() or "tbody" in sel.lower() or "tr" in sel.lower():
                        is_empty_or_loading: bool = await page.evaluate(
                            """() => {
                            // Check for structured empty-state attributes or classes
                            const markers = document.querySelector(
                                '[data-empty-state], .empty-state, [data-testid="empty-state"], [role="status"], [data-empty="true"]'
                            );
                            if (markers) return true;

                            // Check body text for standard empty-state or loading indicators
                            const text = document.body ? document.body.innerText.toLowerCase() : '';
                            const emptyPhrases = [
                                'no active alerts',
                                'no alerts',
                                'no threats detected',
                                'no blocked ips',
                                'no incidents',
                                'no logs found',
                                'no security events',
                                'no records found',
                                'no data available',
                                'no log sources',
                                'no detection rules',
                                'no sources',
                                'no rules',
                                'all clear',
                                'zero threats',
                                'system normal',
                                'nothing to display',
                                'loading log source',
                                'loading detection rules',
                                'loading inventory',
                                'loading '
                            ];
                            return emptyPhrases.some(phrase => text.includes(phrase));
                        }"""
                        )
                        if is_empty_or_loading:
                            # Valid empty or loading state rendered; table element is legitimately absent
                            continue

                    missing_elements.append(sel)

            if missing_elements:
                issue_id = context.collector.generate_issue_id(
                    category=AuditCategory.NAVIGATION,
                    route=context.route_config.path,
                    selector=", ".join(missing_elements),
                    title=f"Missing expected route landmarks: {missing_elements}",
                )

                screenshot_path = await context.collector.capture_screenshot(
                    page=page,
                    issue_id=issue_id,
                    viewport_name=context.viewport.name,
                    theme=context.theme.value,
                )

                evidence = AuditEvidence(
                    screenshot_path=screenshot_path,
                    html_snippet=f"Missing expected selectors: {missing_elements}. Current URL: {current_url}",
                    route=context.route_config.path,
                    viewport=context.viewport.name,
                    theme=context.theme.value,
                )

                issue = AuditIssue(
                    id=issue_id,
                    title="Missing Route Landmark Element",
                    category=AuditCategory.NAVIGATION,
                    severity=AuditSeverity.MEDIUM,
                    raw_severity=AuditSeverity.MEDIUM,
                    normalized_severity=AuditSeverity.MEDIUM,
                    description=(
                        f"Route '{context.route_config.path}' was expected to contain selectors {missing_elements}, "
                        "but they were absent from the rendered DOM and no legitimate empty state was found."
                    ),
                    route=context.route_config.path,
                    affected_routes=[context.route_config.path],
                    page_title=page_title,
                    affected_viewports=[f"{context.viewport.name} ({context.viewport.width}x{context.viewport.height})"],
                    affected_themes=[context.theme.value],
                    selector=", ".join(missing_elements),
                    evidence=evidence,
                    classification=IssueClassification.CONFIRMED_ISSUE,
                    wcag_level=WCAGLevel.AA,
                    wcag_criterion="1.3.1 Info and Relationships",
                    remediation="Verify that the target component renders standard landmark elements or designated empty-state banners.",
                    certainty="SUSPECTED",
                )

                results.append(
                    AuditCheckResult(
                        route=context.route_config.path,
                        viewport=context.viewport.name,
                        theme=context.theme.value,
                        category=AuditCategory.NAVIGATION,
                        check_name="expected_route_elements",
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
                        category=AuditCategory.NAVIGATION,
                        check_name="expected_route_elements",
                        passed=True,
                    )
                )

        return results
