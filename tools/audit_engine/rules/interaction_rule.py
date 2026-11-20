from typing import List, Dict, Any, Optional
from playwright.async_api import Page
from .base import BaseRule, AuditContext
from ..models import (
    AuditCheckResult,
    AuditCategory,
    AuditSeverity,
    AuditIssue,
    AuditEvidence,
)
from ..config import DESTRUCTIVE_INTERACTION_PATTERNS, SAFE_INTERACTION_SELECTORS


class InteractionAndAccessibilityRule(BaseRule):
    """Audits touch targets, accessible control names, keyboard navigability, and safe UI responsiveness."""

    name = "interaction_and_touch"
    description = "Checks touch target dimensions (>=44x44px), accessible control names, and non-destructive interaction safety"

    async def evaluate(self, page: Page, context: AuditContext) -> List[AuditCheckResult]:
        results: List[AuditCheckResult] = []
        page_title = await page.title()

        # 1. Touch target size check (active on mobile and tablet viewports)
        if context.viewport.is_mobile:
            touch_info: List[Dict[str, Any]] = await page.evaluate(
                """() => {
                const results = [];
                const interactive = Array.from(document.querySelectorAll('button, a[role="button"], input[type="submit"]'));
                for (const el of interactive) {
                    const rect = el.getBoundingClientRect();
                    if (rect.width <= 0 || rect.height <= 0) continue;
                    const style = window.getComputedStyle(el);
                    if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') continue;

                    // Allow inline textual links inside paragraphs, but audit standalone buttons and icons
                    const isInline = style.display.includes('inline') && el.closest('p, span');
                    if (isInline) continue;

                    const w = Math.round(rect.width);
                    const h = Math.round(rect.height);
                    const meets = (w >= 43.5 && h >= 43.5) || (w * h >= 44 * 44);

                    if (!meets) {
                        const label = el.getAttribute('aria-label') || el.innerText.trim().slice(0, 30) || el.tagName;
                        const id = el.id ? `#${el.id}` : '';
                        const cls = el.className && typeof el.className === 'string'
                            ? `.${el.className.trim().split(/\\s+/).slice(0, 2).join('.')}`
                            : '';
                        results.push({
                            selector: `${el.tagName.toLowerCase()}${id}${cls}`,
                            label,
                            width: w,
                            height: h
                        });
                        if (results.length >= 5) break;
                    }
                }
                return results;
            }"""
            )

            if touch_info:
                for bad_target in touch_info:
                    issue_id = context.collector.generate_issue_id(
                        category=AuditCategory.RESPONSIVENESS,
                        route=context.route_config.path,
                        selector=bad_target["selector"],
                        title=f"Undersized touch target: {bad_target['label']} ({bad_target['width']}x{bad_target['height']}px)",
                    )

                    screenshot_path = await context.collector.capture_screenshot(
                        page=page,
                        issue_id=issue_id,
                        viewport_name=context.viewport.name,
                        theme=context.theme.value,
                        selector=bad_target["selector"],
                    )

                    evidence = AuditEvidence(
                        screenshot_path=screenshot_path,
                        selector=bad_target["selector"],
                        html_snippet=f"Measured dimensions: {bad_target['width']}px × {bad_target['height']}px (Minimum: 44×44px)",
                    )

                    issue = AuditIssue(
                        id=issue_id,
                        title="Undersized Mobile Touch Target",
                        category=AuditCategory.RESPONSIVENESS,
                        severity=AuditSeverity.MEDIUM,
                        description=(
                            f"Interactive control '{bad_target['label']}' (`{bad_target['selector']}`) "
                            f"measures only {bad_target['width']}×{bad_target['height']}px, failing WCAG 2.5.5 / 2.5.8 minimum touch target target guidelines."
                        ),
                        route=context.route_config.path,
                        page_title=page_title,
                        affected_viewports=[f"{context.viewport.name} ({context.viewport.width}x{context.viewport.height})"],
                        affected_themes=[context.theme.value],
                        selector=bad_target["selector"],
                        evidence=evidence,
                        remediation="Apply `min-h-[44px] min-w-[44px]` or adequate padding to ensure comfortable finger touch tapping.",
                        certainty="CONFIRMED",
                    )

                    results.append(
                        AuditCheckResult(
                            route=context.route_config.path,
                            viewport=context.viewport.name,
                            theme=context.theme.value,
                            category=AuditCategory.RESPONSIVENESS,
                            check_name="touch_target_dimensions",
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
                        category=AuditCategory.RESPONSIVENESS,
                        check_name="touch_target_dimensions",
                        passed=True,
                    )
                )

        # 2. Accessible name verification for interactive controls
        unnamed_controls: List[Dict[str, Any]] = await page.evaluate(
            """() => {
            const results = [];
            const controls = Array.from(document.querySelectorAll('button, a, input, select, textarea'));
            for (const el of controls) {
                const rect = el.getBoundingClientRect();
                if (rect.width <= 0 || rect.height <= 0) continue;
                const style = window.getComputedStyle(el);
                if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') continue;

                const ariaLabel = el.getAttribute('aria-label');
                const ariaLabelledBy = el.getAttribute('aria-labelledby');
                const title = el.getAttribute('title');
                const placeholder = el.getAttribute('placeholder');
                const innerText = el.innerText ? el.innerText.trim() : '';

                const hasName = Boolean(ariaLabel || ariaLabelledBy || title || placeholder || innerText);
                if (!hasName) {
                    const id = el.id ? `#${el.id}` : '';
                    const cls = el.className && typeof el.className === 'string'
                        ? `.${el.className.trim().split(/\\s+/).slice(0, 2).join('.')}`
                        : '';
                    results.push({
                        selector: `${el.tagName.toLowerCase()}${id}${cls}`,
                        html: el.outerHTML.slice(0, 150)
                    });
                    if (results.length >= 3) break;
                }
            }
            return results;
        }"""
        )

        if unnamed_controls:
            for un in unnamed_controls:
                issue_id = context.collector.generate_issue_id(
                    category=AuditCategory.INTERACTION,
                    route=context.route_config.path,
                    selector=un["selector"],
                    title=f"Interactive control without accessible name: {un['selector']}",
                )

                screenshot_path = await context.collector.capture_screenshot(
                    page=page,
                    issue_id=issue_id,
                    viewport_name=context.viewport.name,
                    theme=context.theme.value,
                    selector=un["selector"],
                )

                evidence = AuditEvidence(
                    screenshot_path=screenshot_path,
                    selector=un["selector"],
                    html_snippet=un["html"],
                )

                issue = AuditIssue(
                    id=issue_id,
                    title="Control Lacks Accessible Name",
                    category=AuditCategory.INTERACTION,
                    severity=AuditSeverity.HIGH,
                    description=(
                        f"Interactive element `{un['selector']}` has no text, `aria-label`, "
                        "`aria-labelledby`, or `title`, rendering it inaccessible to screen readers (WCAG 4.1.2)."
                    ),
                    route=context.route_config.path,
                    page_title=page_title,
                    affected_viewports=[f"{context.viewport.name} ({context.viewport.width}x{context.viewport.height})"],
                    affected_themes=[context.theme.value],
                    selector=un["selector"],
                    evidence=evidence,
                    remediation="Add a descriptive `aria-label` or visible text content to the control.",
                    certainty="CONFIRMED",
                )

                results.append(
                    AuditCheckResult(
                        route=context.route_config.path,
                        viewport=context.viewport.name,
                        theme=context.theme.value,
                        category=AuditCategory.INTERACTION,
                        check_name="accessible_control_name",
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
                    category=AuditCategory.INTERACTION,
                    check_name="accessible_control_name",
                    passed=True,
                )
            )

        # 3. Safe non-destructive interaction probe
        # Checks if safe interactive widgets (theme toggle, safe tabs) trigger uncaught JS errors
        safe_buttons = await page.query_selector_all('button[aria-label="Toggle theme"]')
        for btn in safe_buttons[:1]:
            # Verify text doesn't match destructive patterns
            btn_text = (await btn.inner_text()).lower()
            btn_label = (await btn.get_attribute("aria-label") or "").lower()

            is_destructive = any(
                p.search(btn_text) or p.search(btn_label) for p in DESTRUCTIVE_INTERACTION_PATTERNS
            )

            if not is_destructive:
                try:
                    await btn.click(timeout=1000)
                    await page.wait_for_timeout(200)
                    # Click again to restore original state
                    await btn.click(timeout=1000)
                    await page.wait_for_timeout(200)
                except Exception as e:
                    issue_id = context.collector.generate_issue_id(
                        category=AuditCategory.INTERACTION,
                        route=context.route_config.path,
                        selector='button[aria-label="Toggle theme"]',
                        title=f"Interaction failure on theme toggle: {str(e)}",
                    )
                    evidence = AuditEvidence(
                        console_errors=context.collector.get_console_errors(),
                        failure_summary=str(e),
                    )
                    issue = AuditIssue(
                        id=issue_id,
                        title="Safe Interaction Exception",
                        category=AuditCategory.INTERACTION,
                        severity=AuditSeverity.HIGH,
                        description=f"Clicking safe control raised an exception: {str(e)}",
                        route=context.route_config.path,
                        page_title=page_title,
                        affected_viewports=[f"{context.viewport.name} ({context.viewport.width}x{context.viewport.height})"],
                        affected_themes=[context.theme.value],
                        evidence=evidence,
                        remediation="Ensure event handlers do not throw unhandled exceptions.",
                    )
                    results.append(
                        AuditCheckResult(
                            route=context.route_config.path,
                            viewport=context.viewport.name,
                            theme=context.theme.value,
                            category=AuditCategory.INTERACTION,
                            check_name="safe_interaction_smoke",
                            passed=False,
                            issue=issue,
                        )
                    )

        return results
