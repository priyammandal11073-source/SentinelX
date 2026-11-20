from typing import List, Optional, Dict, Any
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


class LayoutAndOverflowRule(BaseRule):
    """Detects page-level horizontal overflow, unhandled container clipping, and overlapping controls."""

    name = "layout_and_overflow"
    description = "Checks document horizontal scroll, container clipping, and layout geometry collisions"

    async def evaluate(self, page: Page, context: AuditContext) -> List[AuditCheckResult]:
        results: List[AuditCheckResult] = []
        page_title = await page.title()

        # 1. Document-level horizontal overflow check
        doc_overflow_info: Dict[str, Any] = await page.evaluate(
            """() => {
            const docWidth = document.documentElement.scrollWidth;
            const winWidth = window.innerWidth;
            const hasDocOverflow = docWidth > winWidth + 1; // 1px threshold for fractional subpixels

            const offendingElements = [];
            if (hasDocOverflow) {
                // Find visible elements extending past window.innerWidth
                const all = document.querySelectorAll('body *');
                for (const el of all) {
                    const rect = el.getBoundingClientRect();
                    if (rect.width > 0 && rect.height > 0 && rect.right > winWidth + 2) {
                        const style = window.getComputedStyle(el);
                        if (style.display !== 'none' && style.visibility !== 'hidden' && style.opacity !== '0') {
                            const tag = el.tagName.toLowerCase();
                            const id = el.id ? `#${el.id}` : '';
                            const cls = el.className && typeof el.className === 'string'
                                ? `.${el.className.trim().split(/\\s+/).slice(0, 2).join('.')}`
                                : '';
                            offendingElements.push({
                                selector: `${tag}${id}${cls}`,
                                right: Math.round(rect.right),
                                width: Math.round(rect.width),
                                excess: Math.round(rect.right - winWidth)
                            });
                            if (offendingElements.length >= 5) break;
                        }
                    }
                }
            }

            return {
                hasDocOverflow,
                docWidth,
                winWidth,
                offendingElements
            };
        }"""
        )

        has_overflow = doc_overflow_info.get("hasDocOverflow", False)
        if has_overflow:
            offenders = doc_overflow_info.get("offendingElements", [])
            primary_offender = offenders[0]["selector"] if offenders else "document.documentElement"
            excess_px = offenders[0]["excess"] if offenders else (doc_overflow_info["docWidth"] - doc_overflow_info["winWidth"])

            issue_id = context.collector.generate_issue_id(
                category=AuditCategory.LAYOUT_AND_OVERFLOW,
                route=context.route_config.path,
                selector=primary_offender,
                title="Page horizontal scroll overflow",
            )

            screenshot_path = await context.collector.capture_screenshot(
                page=page,
                issue_id=issue_id,
                viewport_name=context.viewport.name,
                theme=context.theme.value,
                selector=primary_offender if primary_offender != "document.documentElement" else None,
            )

            evidence = AuditEvidence(
                screenshot_path=screenshot_path,
                selector=primary_offender,
                html_snippet=f"Excess width: {excess_px}px. Top offending elements: {offenders}",
                console_errors=context.collector.get_console_errors(),
                network_failures=context.collector.get_network_failures(),
                route=context.route_config.path,
                viewport=context.viewport.name,
                theme=context.theme.value,
            )

            severity = AuditSeverity.CRITICAL if context.viewport.is_mobile else AuditSeverity.HIGH

            issue = AuditIssue(
                id=issue_id,
                title="Document Horizontal Scroll Overflow",
                category=AuditCategory.LAYOUT_AND_OVERFLOW,
                severity=severity,
                raw_severity=severity,
                normalized_severity=severity,
                description=(
                    f"Page width ({doc_overflow_info['docWidth']}px) exceeds viewport width "
                    f"({doc_overflow_info['winWidth']}px) by {excess_px}px. "
                    f"Primary offending selector: `{primary_offender}`."
                ),
                route=context.route_config.path,
                affected_routes=[context.route_config.path],
                page_title=page_title,
                affected_viewports=[f"{context.viewport.name} ({context.viewport.width}x{context.viewport.height})"],
                affected_themes=[context.theme.value],
                selector=primary_offender,
                evidence=evidence,
                classification=IssueClassification.CONFIRMED_ISSUE,
                wcag_level=WCAGLevel.AA,
                wcag_criterion="1.4.10 Reflow",
                remediation=(
                    "Enforce `max-w-full`, `overflow-hidden`, or wrap wide elements/tables in "
                    "`TableScrollContainer` with horizontal scrolling containment."
                ),
                certainty="CONFIRMED",
            )

            results.append(
                AuditCheckResult(
                    route=context.route_config.path,
                    viewport=context.viewport.name,
                    theme=context.theme.value,
                    category=AuditCategory.LAYOUT_AND_OVERFLOW,
                    check_name="document_horizontal_scroll",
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
                    category=AuditCategory.LAYOUT_AND_OVERFLOW,
                    check_name="document_horizontal_scroll",
                    passed=True,
                )
            )

        # 2. Check for overlapping interactive elements
        overlaps: List[Dict[str, Any]] = await page.evaluate(
            """() => {
            // Ensure main content scroll position is reset before evaluating layout positions
            const mainElem = document.querySelector('main');
            if (mainElem) mainElem.scrollTop = 0;
            window.scrollTo(0, 0);

            const isClippedByParent = (el, rect) => {
                let parent = el.parentElement;
                while (parent && parent !== document.body) {
                    const pStyle = window.getComputedStyle(parent);
                    const hasOverflow = pStyle.overflowY === 'hidden' || pStyle.overflowY === 'auto' || pStyle.overflowY === 'scroll' ||
                                        pStyle.overflowX === 'hidden' || pStyle.overflowX === 'auto' || pStyle.overflowX === 'scroll';
                    if (hasOverflow) {
                        const pRect = parent.getBoundingClientRect();
                        if (rect.bottom <= pRect.top || rect.top >= pRect.bottom || rect.right <= pRect.left || rect.left >= pRect.right) {
                            return true;
                        }
                    }
                    parent = parent.parentElement;
                }
                return false;
            };

            const interactive = Array.from(document.querySelectorAll('button, a[role="button"], input[type="submit"]'));
            const collisions = [];

            for (let i = 0; i < interactive.length; i++) {
                const elA = interactive[i];
                const rA = elA.getBoundingClientRect();
                if (rA.width <= 0 || rA.height <= 0) continue;
                const styleA = window.getComputedStyle(elA);
                if (styleA.display === 'none' || styleA.visibility === 'hidden' || styleA.opacity === '0') continue;
                if (isClippedByParent(elA, rA)) continue;

                for (let j = i + 1; j < interactive.length; j++) {
                    const elB = interactive[j];
                    // Skip if one contains the other (e.g. nested icon button)
                    if (elA.contains(elB) || elB.contains(elA)) continue;

                    const rB = elB.getBoundingClientRect();
                    if (rB.width <= 0 || rB.height <= 0) continue;
                    const styleB = window.getComputedStyle(elB);
                    if (styleB.display === 'none' || styleB.visibility === 'hidden' || styleB.opacity === '0') continue;
                    if (isClippedByParent(elB, rB)) continue;

                    // Header and main belong to separate view hierarchies; elements in main do not collide with header controls
                    const inHeaderA = Boolean(elA.closest('header'));
                    const inMainA = Boolean(elA.closest('main'));
                    const inHeaderB = Boolean(elB.closest('header'));
                    const inMainB = Boolean(elB.closest('main'));
                    if ((inHeaderA && inMainB) || (inHeaderB && inMainA)) continue;

                    // Calculate overlap area
                    const xOverlap = Math.max(0, Math.min(rA.right, rB.right) - Math.max(rA.left, rB.left));
                    const yOverlap = Math.max(0, Math.min(rA.bottom, rB.bottom) - Math.max(rA.top, rB.top));
                    const overlapArea = xOverlap * yOverlap;

                    const minArea = Math.min(rA.width * rA.height, rB.width * rB.height);
                    if (minArea > 0 && overlapArea / minArea > 0.35) { // 35% bounding overlap
                        const inSidebarA = Boolean(elA.closest('aside, [aria-label*="sidebar" i], .sidebar'));
                        const inSidebarB = Boolean(elB.closest('aside, [aria-label*="sidebar" i], .sidebar'));
                        const isSidebar = inSidebarA || inSidebarB;

                        collisions.push({
                            selectorA: elA.getAttribute('aria-label') || elA.innerText.trim().slice(0, 20) || elA.tagName,
                            selectorB: elB.getAttribute('aria-label') || elB.innerText.trim().slice(0, 20) || elB.tagName,
                            overlapPercent: Math.round((overlapArea / minArea) * 100),
                            isSidebar
                        });
                        if (collisions.length >= 3) break;
                    }
                }
                if (collisions.length >= 3) break;
            }
            return collisions;
        }"""
        )

        if overlaps:
            for coll in overlaps:
                issue_id = context.collector.generate_issue_id(
                    category=AuditCategory.RESPONSIVENESS,
                    route=context.route_config.path,
                    selector=coll["selectorA"],
                    title=f"Interactive elements overlapping: {coll['selectorA']} & {coll['selectorB']}",
                )

                screenshot_path = await context.collector.capture_screenshot(
                    page=page,
                    issue_id=issue_id,
                    viewport_name=context.viewport.name,
                    theme=context.theme.value,
                )

                evidence = AuditEvidence(
                    screenshot_path=screenshot_path,
                    html_snippet=f"Overlap: {coll['overlapPercent']}% between '{coll['selectorA']}' and '{coll['selectorB']}'",
                    route=context.route_config.path,
                    viewport=context.viewport.name,
                    theme=context.theme.value,
                )

                comp_val = "Sidebar.tsx" if coll.get("isSidebar") else None
                comp_conf = ComponentConfidence.CONFIRMED if comp_val else ComponentConfidence.UNCERTAIN

                issue = AuditIssue(
                    id=issue_id,
                    title="Overlapping Interactive Controls",
                    category=AuditCategory.RESPONSIVENESS,
                    severity=AuditSeverity.HIGH,
                    raw_severity=AuditSeverity.HIGH,
                    normalized_severity=AuditSeverity.HIGH,
                    description=(
                        f"Interactive elements '{coll['selectorA']}' and '{coll['selectorB']}' "
                        f"collide with {coll['overlapPercent']}% overlap, risking accidental tap or click misdirection."
                    ),
                    route=context.route_config.path,
                    affected_routes=[context.route_config.path],
                    page_title=page_title,
                    affected_viewports=[f"{context.viewport.name} ({context.viewport.width}x{context.viewport.height})"],
                    affected_themes=[context.theme.value],
                    selector=coll["selectorA"],
                    component=comp_val,
                    component_confidence=comp_conf,
                    evidence=evidence,
                    classification=IssueClassification.CONFIRMED_ISSUE,
                    wcag_level=WCAGLevel.AA,
                    wcag_criterion="2.5.8 Target Size (Minimum)",
                    remediation="Add adequate flex/grid gap or responsive stacking on small viewports.",
                    certainty="CONFIRMED",
                )

                results.append(
                    AuditCheckResult(
                        route=context.route_config.path,
                        viewport=context.viewport.name,
                        theme=context.theme.value,
                        category=AuditCategory.RESPONSIVENESS,
                        check_name="interactive_control_collision",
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
                    check_name="interactive_control_collision",
                    passed=True,
                )
            )

        return results
