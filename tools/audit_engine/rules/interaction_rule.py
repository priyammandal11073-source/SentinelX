from typing import List, Dict, Any, Optional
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
    ComponentConfidence,
)
from ..config import DESTRUCTIVE_INTERACTION_PATTERNS


class InteractionAndAccessibilityRule(BaseRule):
    """Audits touch targets, accessible control names, keyboard navigability, and safe UI responsiveness."""

    name = "interaction_and_touch"
    description = "Checks touch target dimensions (WCAG 2.2 AA 24px vs AAA 44px), accessible control names, and non-destructive interaction safety"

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

                    // WCAG 2.2 AA (Criterion 2.5.8) requires 24x24px minimum
                    const failsAA = (w < 23.5 || h < 23.5);
                    // WCAG Level AAA (Criterion 2.5.5) recommends 44x44px target size (both width and height must be >= 44px)
                    const failsAAA = (w < 43.5 || h < 43.5);

                    if (failsAA || failsAAA) {
                        // Extract high-accuracy semantic label
                        let label = el.getAttribute('aria-label')
                            || el.getAttribute('title')
                            || (el.querySelector('[aria-label]') ? el.querySelector('[aria-label]').getAttribute('aria-label') : '')
                            || el.innerText.trim().slice(0, 30)
                            || el.tagName;

                        // Normalize common icons/buttons
                        const lowerLabel = label.toLowerCase();
                        if (lowerLabel.includes('command') || el.closest('[data-command-palette]')) {
                            label = 'Open Command Palette';
                        } else if (lowerLabel.includes('toggle theme') || el.getAttribute('aria-label') === 'Toggle theme') {
                            label = 'Toggle theme';
                        } else if (lowerLabel.includes('notification')) {
                            label = 'Notifications';
                        } else if (lowerLabel.includes('expand sidebar') || el.getAttribute('aria-label') === 'Expand Sidebar') {
                            label = 'Expand Sidebar';
                        } else if (lowerLabel.includes('collapse sidebar') || el.getAttribute('aria-label') === 'Collapse Sidebar') {
                            label = 'Collapse Sidebar';
                        }

                        // Identify component context directly from DOM hierarchy
                        const inHeader = Boolean(el.closest('header, [aria-label*="topbar" i], .topbar'));
                        const inSidebar = Boolean(el.closest('aside, [aria-label*="sidebar" i], .sidebar'));
                        const inferredComp = inHeader ? 'TopBar.tsx' : (inSidebar ? 'Sidebar.tsx' : null);

                        const id = el.id ? `#${el.id}` : '';
                        const cls = el.className && typeof el.className === 'string'
                            ? `.${el.className.trim().split(/\\s+/).slice(0, 2).join('.')}`
                            : '';
                        results.push({
                            selector: `${el.tagName.toLowerCase()}${id}${cls}`,
                            label,
                            component: inferredComp,
                            width: w,
                            height: h,
                            failsAA,
                            failsAAA: !failsAA && failsAAA
                        });
                        if (results.length >= 6) break;
                    }
                }
                return results;
            }"""
            )

            if touch_info:
                for bad_target in touch_info:
                    is_aa_violation = bad_target.get("failsAA", False)
                    label_text = bad_target['label']

                    if is_aa_violation:
                        sev = AuditSeverity.MEDIUM
                        classification = IssueClassification.CONFIRMED_ISSUE
                        wcag_lvl = WCAGLevel.AA
                        wcag_crit = "2.5.8 Target Size (Minimum)"
                        title = f"Undersized Mobile Touch Target (<24px): {label_text}"
                        desc = (
                            f"Interactive control '{label_text}' (`{bad_target['selector']}`) "
                            f"measures only {bad_target['width']}×{bad_target['height']}px, failing WCAG 2.2 AA "
                            "Criterion 2.5.8 minimum target size (24×24px)."
                        )
                        remediation = "Apply `min-h-[24px] min-w-[24px]` (or ideally `min-h-[44px] min-w-[44px]`) or adequate padding to prevent tap target misses."
                    else:
                        # AAA advisory
                        sev = AuditSeverity.LOW
                        classification = IssueClassification.USABILITY_RECOMMENDATION
                        wcag_lvl = WCAGLevel.AAA
                        wcag_crit = "2.5.5 Target Size (Enhanced)"
                        title = f"Touch Target Size Advisory (<44px): {label_text}"
                        desc = (
                            f"Interactive control '{label_text}' (`{bad_target['selector']}`) "
                            f"measures {bad_target['width']}×{bad_target['height']}px. It meets WCAG 2.2 AA (>=24px) "
                            "but does not satisfy WCAG AAA Criterion 2.5.5 recommended comfortable size (44×44px)."
                        )
                        remediation = "Consider expanding touch padding to 44×44px for optimal mobile touch usability."

                    issue_id = context.collector.generate_issue_id(
                        category=AuditCategory.RESPONSIVENESS,
                        route=context.route_config.path,
                        selector=bad_target["selector"],
                        title=title,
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
                        html_snippet=f"Measured dimensions: {bad_target['width']}px × {bad_target['height']}px (WCAG AA: 24×24px, WCAG AAA: 44×44px)",
                        route=context.route_config.path,
                        viewport=context.viewport.name,
                        theme=context.theme.value,
                    )

                    comp_val = bad_target.get("component")
                    comp_conf = ComponentConfidence.CONFIRMED if comp_val else ComponentConfidence.UNCERTAIN

                    issue = AuditIssue(
                        id=issue_id,
                        title=title,
                        category=AuditCategory.RESPONSIVENESS,
                        severity=sev,
                        raw_severity=sev,
                        normalized_severity=sev,
                        description=desc,
                        route=context.route_config.path,
                        affected_routes=[context.route_config.path],
                        page_title=page_title,
                        affected_viewports=[f"{context.viewport.name} ({context.viewport.width}x{context.viewport.height})"],
                        affected_themes=[context.theme.value],
                        selector=bad_target["selector"],
                        component=comp_val,
                        component_confidence=comp_conf,
                        evidence=evidence,
                        classification=classification,
                        wcag_level=wcag_lvl,
                        wcag_criterion=wcag_crit,
                        remediation=remediation,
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
                    route=context.route_config.path,
                    viewport=context.viewport.name,
                    theme=context.theme.value,
                )

                issue = AuditIssue(
                    id=issue_id,
                    title="Control Lacks Accessible Name",
                    category=AuditCategory.INTERACTION,
                    severity=AuditSeverity.HIGH,
                    raw_severity=AuditSeverity.HIGH,
                    normalized_severity=AuditSeverity.HIGH,
                    description=(
                        f"Interactive element `{un['selector']}` has no text, `aria-label`, "
                        "`aria-labelledby`, or `title`, rendering it inaccessible to screen readers (WCAG 4.1.2)."
                    ),
                    route=context.route_config.path,
                    affected_routes=[context.route_config.path],
                    page_title=page_title,
                    affected_viewports=[f"{context.viewport.name} ({context.viewport.width}x{context.viewport.height})"],
                    affected_themes=[context.theme.value],
                    selector=un["selector"],
                    evidence=evidence,
                    classification=IssueClassification.CONFIRMED_ISSUE,
                    wcag_level=WCAGLevel.AA,
                    wcag_criterion="4.1.2 Name, Role, Value",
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

        # 3. Safe non-destructive interaction probe with visibility pre-flight
        safe_buttons = await page.query_selector_all('button[aria-label="Toggle theme"]')
        for btn in safe_buttons[:1]:
            # Pre-flight check: ensure button is rendered, visible, and enabled
            try:
                is_visible = await btn.is_visible()
                is_enabled = await btn.is_enabled()
                if not is_visible or not is_enabled:
                    # Skip clicking controls hidden or collapsed on this viewport
                    continue
            except Exception:
                continue

            btn_text = (await btn.inner_text()).lower()
            btn_label = (await btn.get_attribute("aria-label") or "").lower()

            is_destructive = any(
                p.search(btn_text) or p.search(btn_label) for p in DESTRUCTIVE_INTERACTION_PATTERNS
            )

            if not is_destructive:
                try:
                    await btn.click(timeout=2500)
                    await page.wait_for_timeout(200)
                    # Click again to restore original state
                    await btn.click(timeout=2500)
                    await page.wait_for_timeout(200)
                except Exception as e:
                    err_msg = str(e)
                    is_intercepted = "intercepts pointer events" in err_msg or "other element would receive the click" in err_msg
                    is_stabilizing = "waiting for element to be visible, enabled and stable" in err_msg

                    if is_intercepted:
                        issue_title = "Pointer Interception on Control"
                        issue_desc = f"Clicking control was intercepted by an overlapping element: {err_msg}"
                        remediation = "Adjust z-index, pointer-events, or placement of adjacent badges/tags (e.g. keyboard shortcuts) to prevent pointer collision."
                        classification = IssueClassification.LIKELY_ISSUE
                        sev = AuditSeverity.HIGH
                    elif is_stabilizing:
                        # Non-fatal animation in flight
                        issue_title = "Control Stabilization Latency"
                        issue_desc = f"Control was animating or stabilizing during click probe: {err_msg[:80]}"
                        remediation = "Ensure transition animations settle quickly within frame budget."
                        classification = IssueClassification.USABILITY_RECOMMENDATION
                        sev = AuditSeverity.LOW
                    else:
                        issue_title = "Safe Interaction Exception"
                        issue_desc = f"Clicking safe control raised an exception: {err_msg}"
                        remediation = "Ensure event handlers do not throw unhandled runtime exceptions."
                        classification = IssueClassification.CONFIRMED_ISSUE
                        sev = AuditSeverity.HIGH

                    issue_id = context.collector.generate_issue_id(
                        category=AuditCategory.INTERACTION,
                        route=context.route_config.path,
                        selector='button[aria-label="Toggle theme"]',
                        title=f"{issue_title}: {err_msg[:60]}",
                    )
                    evidence = AuditEvidence(
                        console_errors=context.collector.get_console_errors(),
                        failure_summary=err_msg,
                        route=context.route_config.path,
                        viewport=context.viewport.name,
                        theme=context.theme.value,
                    )
                    issue = AuditIssue(
                        id=issue_id,
                        title=issue_title,
                        category=AuditCategory.INTERACTION,
                        severity=sev,
                        raw_severity=sev,
                        normalized_severity=sev,
                        description=issue_desc,
                        route=context.route_config.path,
                        affected_routes=[context.route_config.path],
                        page_title=page_title,
                        affected_viewports=[f"{context.viewport.name} ({context.viewport.width}x{context.viewport.height})"],
                        affected_themes=[context.theme.value],
                        selector='button[aria-label="Toggle theme"]',
                        component="TopBar.tsx",
                        component_confidence=ComponentConfidence.CONFIRMED,
                        evidence=evidence,
                        classification=classification,
                        wcag_level=WCAGLevel.AA,
                        wcag_criterion="2.1.1 Keyboard / Pointer Interaction",
                        remediation=remediation,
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
