import os
import json
from typing import List, Optional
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


class AccessibilityAndContrastRule(BaseRule):
    """Executes axe-core WCAG 2.2 AA inspection and extracts accessibility and contrast violations."""

    name = "axe_wcag_2_2_aa"
    description = "Scans the active document for WCAG 2.2 AA compliance using axe-core"

    def __init__(self):
        self.local_axe_path = os.path.abspath(
            os.path.join(os.path.dirname(__file__), "..", "vendor", "axe.min.js")
        )

    async def _inject_axe(self, page: Page) -> bool:
        """Injects axe-core into the page from local vendor file or CDN fallback."""
        if os.path.exists(self.local_axe_path):
            with open(self.local_axe_path, "r", encoding="utf-8") as f:
                axe_source = f.read()
            await page.evaluate(axe_source)
            return True
        else:
            try:
                await page.add_script_tag(
                    url="https://cdnjs.cloudflare.com/ajax/libs/axe-core/4.8.2/axe.min.js"
                )
                return True
            except Exception:
                return False

    async def evaluate(self, page: Page, context: AuditContext) -> List[AuditCheckResult]:
        results: List[AuditCheckResult] = []

        injected = await self._inject_axe(page)
        if not injected:
            results.append(
                AuditCheckResult(
                    route=context.route_config.path,
                    viewport=context.viewport.name,
                    theme=context.theme.value,
                    category=AuditCategory.ACCESSIBILITY,
                    check_name="axe_injection",
                    passed=False,
                    error_message="Failed to inject axe-core script into document",
                )
            )
            return results

        axe_raw = await page.evaluate(
            """() => {
            return new Promise((resolve) => {
                if (typeof window.axe === 'undefined') {
                    resolve({ error: 'axe-core not loaded on window' });
                    return;
                }
                window.axe.run(document, {
                    runOnly: {
                        type: 'tag',
                        values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']
                    }
                }, (err, results) => {
                    if (err) resolve({ error: err.message });
                    else resolve(results);
                });
            });
        }"""
        )

        if not axe_raw or "error" in axe_raw:
            err_msg = axe_raw.get("error", "Unknown axe execution error") if axe_raw else "Empty response"
            results.append(
                AuditCheckResult(
                    route=context.route_config.path,
                    viewport=context.viewport.name,
                    theme=context.theme.value,
                    category=AuditCategory.ACCESSIBILITY,
                    check_name="axe_run",
                    passed=False,
                    error_message=err_msg,
                )
            )
            return results

        violations = axe_raw.get("violations", [])

        # If zero violations, record passing checks for both A11Y and CONTRAST
        if not violations:
            results.append(
                AuditCheckResult(
                    route=context.route_config.path,
                    viewport=context.viewport.name,
                    theme=context.theme.value,
                    category=AuditCategory.ACCESSIBILITY,
                    check_name="wcag_aa_rules",
                    passed=True,
                )
            )
            results.append(
                AuditCheckResult(
                    route=context.route_config.path,
                    viewport=context.viewport.name,
                    theme=context.theme.value,
                    category=AuditCategory.CONTRAST,
                    check_name="wcag_aa_color_contrast",
                    passed=True,
                )
            )
            return results

        # Process each axe violation
        page_title = await page.title()
        for v in violations:
            rule_id = v.get("id", "unknown-rule")
            impact = v.get("impact", "moderate")
            description = v.get("description", "")
            help_url = v.get("helpUrl", "")

            # Determine category: Contrast vs Accessibility
            is_contrast = rule_id == "color-contrast"
            category = AuditCategory.CONTRAST if is_contrast else AuditCategory.ACCESSIBILITY

            # Map raw severity from axe-core impact
            severity_map = {
                "critical": AuditSeverity.CRITICAL,
                "serious": AuditSeverity.HIGH,
                "moderate": AuditSeverity.MEDIUM,
                "minor": AuditSeverity.LOW,
            }
            raw_severity = severity_map.get(impact, AuditSeverity.MEDIUM)

            # Compute normalized severity contextually
            normalized_severity = raw_severity
            if rule_id in ("button-name", "link-name"):
                # Missing name on interactive button/link is a high accessibility barrier
                normalized_severity = AuditSeverity.HIGH

            # Determine WCAG criterion
            wcag_criterion_map = {
                "color-contrast": "1.4.3 Contrast (Minimum)",
                "button-name": "4.1.2 Name, Role, Value",
                "image-alt": "1.1.1 Non-text Content",
                "link-name": "2.4.4 Link Purpose (In Context)",
                "aria-allowed-attr": "4.1.2 Name, Role, Value",
                "aria-roles": "4.1.2 Name, Role, Value",
                "aria-required-attr": "4.1.2 Name, Role, Value",
                "aria-required-children": "1.3.1 Info and Relationships",
                "document-title": "2.4.2 Page Titled",
                "html-has-lang": "3.1.1 Language of Page",
                "landmark-one-main": "1.3.1 Info and Relationships",
                "region": "1.3.1 Info and Relationships",
            }
            wcag_crit = wcag_criterion_map.get(rule_id, "WCAG 2.2 AA Standard")

            nodes = v.get("nodes", [])
            for node in nodes:
                targets = node.get("target", [])
                css_selector = " > ".join(targets) if isinstance(targets, list) else str(targets)
                html_snippet = node.get("html", "")
                failure_summary = node.get("failureSummary", "")

                issue_id = context.collector.generate_issue_id(
                    category=category,
                    route=context.route_config.path,
                    selector=css_selector,
                    title=f"{rule_id}: {description}",
                )

                screenshot_path = await context.collector.capture_screenshot(
                    page=page,
                    issue_id=issue_id,
                    viewport_name=context.viewport.name,
                    theme=context.theme.value,
                    selector=css_selector if css_selector and css_selector != "html" else None,
                )

                evidence = AuditEvidence(
                    screenshot_path=screenshot_path,
                    selector=css_selector,
                    html_snippet=html_snippet[:300] if html_snippet else None,
                    failure_summary=failure_summary,
                    console_errors=context.collector.get_console_errors(),
                    network_failures=context.collector.get_network_failures(),
                    route=context.route_config.path,
                    viewport=context.viewport.name,
                    theme=context.theme.value,
                )

                remediation = f"Remediation Guidance ({rule_id}): {description}. Reference: {help_url}"
                if is_contrast:
                    remediation += " | Adjust text foreground or background tokens to meet minimum WCAG AA 4.5:1 (normal text) or 3:1 (large text/graphics)."

                issue = AuditIssue(
                    id=issue_id,
                    title=f"WCAG AA Violation ({rule_id})",
                    category=category,
                    severity=normalized_severity,
                    raw_severity=raw_severity,
                    normalized_severity=normalized_severity,
                    description=f"{description} on element `{css_selector}`.",
                    route=context.route_config.path,
                    affected_routes=[context.route_config.path],
                    page_title=page_title,
                    affected_viewports=[f"{context.viewport.name} ({context.viewport.width}x{context.viewport.height})"],
                    affected_themes=[context.theme.value],
                    selector=css_selector,
                    evidence=evidence,
                    classification=IssueClassification.CONFIRMED_ISSUE,
                    wcag_level=WCAGLevel.AA,
                    wcag_criterion=wcag_crit,
                    remediation=remediation,
                    certainty="CONFIRMED",
                )

                results.append(
                    AuditCheckResult(
                        route=context.route_config.path,
                        viewport=context.viewport.name,
                        theme=context.theme.value,
                        category=category,
                        check_name=f"axe_{rule_id}",
                        passed=False,
                        issue=issue,
                    )
                )

        return results
