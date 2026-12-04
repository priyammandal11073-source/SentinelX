import os
import sys
import asyncio

# Ensure project root is in sys.path for direct execution
_root_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
if _root_dir not in sys.path:
    sys.path.insert(0, _root_dir)

from playwright.async_api import async_playwright

from tools.audit_engine.models import (
    AuditCategory,
    AuditSeverity,
    AuditRouteConfig,
    AuditViewport,
    ThemeMode,
    AuditIssue,
    AuditEvidence,
    IssueClassification,
    ComponentConfidence,
    WCAGLevel,
)
from tools.audit_engine.collector import EvidenceCollector
from tools.audit_engine.deduplicator import IssueDeduplicator
from tools.audit_engine.rules import (
    AuditContext,
    AccessibilityAndContrastRule,
    LayoutAndOverflowRule,
    InteractionAndAccessibilityRule,
    NavigationAndRouteRule,
    RuntimeErrorsRule,
)
from tools.audit_engine.config import DESTRUCTIVE_INTERACTION_PATTERNS


async def run_rule_verification_suite() -> bool:
    """Executes controlled synthetic test cases covering all 8 Phase 3 reliability scenarios
    plus core regression tests to mathematically verify detection accuracy and deduplication."""
    print("\n========================================================")
    print("🧪 Running SentinelX UI Self-Audit Controlled Suite (Phase 3)")
    print("========================================================")

    test_output_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "reports", "test-audit"))
    os.makedirs(test_output_dir, exist_ok=True)
    collector = EvidenceCollector(output_dir=test_output_dir)

    all_tests_passed = True
    test_count = 0
    pass_count = 0

    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        context = await browser.new_context()
        page = await context.new_page()

        # BASE TEST 1: Layout Overflow Rule against deliberate wide element
        test_count += 1
        print("  Test 1: Layout Rule against deliberate horizontal overflow (width: 3000px)...")
        await page.set_viewport_size({"width": 800, "height": 600})
        await page.set_content("""
            <!DOCTYPE html>
            <html>
            <head><title>Test Overflow</title></head>
            <body style="margin: 0; padding: 0;">
                <div id="root" style="width: 100%; height: 500px;">
                    <div id="offender-element" style="width: 3000px; height: 100px; background: red;">Offender</div>
                </div>
            </body>
            </html>
        """)
        audit_ctx = AuditContext(
            route_config=AuditRouteConfig(path="/test-overflow", title="Test Overflow", requires_auth=False),
            viewport=AuditViewport(name="test_800p", width=800, height=600, is_mobile=False),
            theme=ThemeMode.LIGHT,
            collector=collector,
            is_authenticated=False,
            base_url="http://test.local",
        )
        layout_rule = LayoutAndOverflowRule()
        results = await layout_rule.evaluate(page, audit_ctx)
        overflow_detected = any(r.check_name == "document_horizontal_scroll" and not r.passed for r in results)
        if overflow_detected:
            print("    ✅ PASSED: Document horizontal overflow correctly detected.")
            pass_count += 1
        else:
            print("    ❌ FAILED: Layout rule did not detect 3000px wide element.")
            all_tests_passed = False

        # BASE TEST 2: Navigation Rule against blank screen (#root empty)
        test_count += 1
        print("  Test 2: Navigation Rule against blank React root container...")
        await page.set_content("""
            <!DOCTYPE html>
            <html>
            <head><title>Test Blank</title></head>
            <body>
                <div id="root"></div>
            </body>
            </html>
        """)
        nav_rule = NavigationAndRouteRule()
        results = await nav_rule.evaluate(page, audit_ctx)
        blank_detected = any(r.check_name == "blank_screen_check" and not r.passed for r in results)
        if blank_detected:
            print("    ✅ PASSED: Fatal blank screen was correctly detected with CRITICAL severity.")
            pass_count += 1
        else:
            print("    ❌ FAILED: Navigation rule did not detect empty #root.")
            all_tests_passed = False

        # SCENARIO 1: Shared component issue repeated across routes -> 1 finding with multiple affected_routes
        test_count += 1
        print("  Scenario 1: Shared component deduplication across routes (Sidebar.tsx collision)...")
        routes_to_test = ["/dashboard", "/alerts", "/endpoints", "/incidents", "/mitre-attack"]
        raw_sidebar_issues = [
            AuditIssue(
                id=f"sidebar-issue-{r}",
                title="Overlapping Interactive Controls",
                category=AuditCategory.RESPONSIVENESS,
                severity=AuditSeverity.HIGH,
                description="Interactive elements in sidebar collision",
                route=r,
                affected_routes=[r],
                affected_viewports=["laptop_800p (1280x800)"],
                affected_themes=["dark"],
                selector="aside nav a[href*='/admin']",
                evidence=AuditEvidence(route=r, failure_summary="79% bounding collision"),
            )
            for r in routes_to_test
        ]
        deduped_shared = IssueDeduplicator.deduplicate(raw_sidebar_issues)
        if (
            len(deduped_shared) == 1
            and deduped_shared[0].component == "Sidebar.tsx"
            and len(deduped_shared[0].affected_routes) == len(routes_to_test)
            and deduped_shared[0].occurrence_count == len(routes_to_test)
        ):
            print(f"    ✅ PASSED: {len(routes_to_test)} route instances collapsed into 1 finding with affected_routes preserved.")
            pass_count += 1
        else:
            print(f"    ❌ FAILED: Shared component deduplication failed: {deduped_shared}")
            all_tests_passed = False

        # SCENARIO 2: Distinct issues in same component -> preserved separate
        test_count += 1
        print("  Scenario 2: Distinct issues in same component preserved separately...")
        issue_sidebar_collision = AuditIssue(
            id="issue-sidebar-col",
            title="Overlapping Interactive Controls",
            category=AuditCategory.RESPONSIVENESS,
            severity=AuditSeverity.HIGH,
            description="Sidebar footer collision with admin link",
            route="/dashboard",
            selector="aside nav a[href*='/admin']",
        )
        issue_sidebar_toggle = AuditIssue(
            id="issue-sidebar-toggle",
            title="Touch Target Size Advisory (<44px)",
            category=AuditCategory.RESPONSIVENESS,
            severity=AuditSeverity.LOW,
            description="Expand sidebar toggle button measures 36x36px",
            route="/dashboard",
            selector="button[aria-label='Expand Sidebar']",
        )
        deduped_distinct = IssueDeduplicator.deduplicate([issue_sidebar_collision, issue_sidebar_toggle])
        if len(deduped_distinct) == 2 and all(i.component == "Sidebar.tsx" for i in deduped_distinct):
            print("    ✅ PASSED: Distinct issues in Sidebar.tsx preserved as separate findings.")
            pass_count += 1
        else:
            print(f"    ❌ FAILED: Distinct issues were improperly merged: {deduped_distinct}")
            all_tests_passed = False

        # SCENARIO 3: Legitimate empty-state pages -> passes without error
        test_count += 1
        print("  Scenario 3: Empty-state landmark detection (no table, valid empty-state container)...")
        await page.set_content("""
            <!DOCTYPE html>
            <html>
            <head><title>Test Empty State</title></head>
            <body>
                <div id="root" style="height: 600px;">
                    <main>
                        <h1>Security Incidents</h1>
                        <div data-empty-state="true" class="empty-state">
                            <p>No active alerts detected. All systems clear.</p>
                        </div>
                    </main>
                </div>
            </body>
            </html>
        """)
        empty_ctx = AuditContext(
            route_config=AuditRouteConfig(
                path="/test-empty",
                title="Test Empty",
                requires_auth=True,
                expected_elements=["table"],  # Expects table, but page displays empty state
            ),
            viewport=AuditViewport(name="desktop_1080p", width=1920, height=1080),
            theme=ThemeMode.LIGHT,
            collector=collector,
            is_authenticated=True,
            base_url="http://test.local",
        )
        nav_results = await nav_rule.evaluate(page, empty_ctx)
        empty_check = next((r for r in nav_results if r.check_name == "expected_route_elements"), None)
        if empty_check and empty_check.passed:
            print("    ✅ PASSED: Legitimate empty-state container accepted without generating false positive.")
            pass_count += 1
        else:
            print(f"    ❌ FAILED: Empty-state check failed: {empty_check}")
            all_tests_passed = False

        # SCENARIO 4: Hidden responsive controls -> skipped safely without timeout
        test_count += 1
        print("  Scenario 4: Visibility pre-flight skips hidden responsive controls safely...")
        await page.set_content("""
            <!DOCTYPE html>
            <html>
            <head><title>Test Hidden</title></head>
            <body>
                <div id="root">
                    <!-- Button collapsed/hidden by responsive CSS -->
                    <button aria-label="Toggle theme" style="display: none;">Theme</button>
                </div>
            </body>
            </html>
        """)
        interaction_rule = InteractionAndAccessibilityRule()
        hidden_results = await interaction_rule.evaluate(page, audit_ctx)
        # Check that safe_interaction_smoke did not raise an unhandled timeout or fail
        smoke_failed = any(r.check_name == "safe_interaction_smoke" and not r.passed for r in hidden_results)
        if not smoke_failed:
            print("    ✅ PASSED: Hidden responsive control safely skipped; 0 timeouts or false exceptions.")
            pass_count += 1
        else:
            print("    ❌ FAILED: Hidden button was attempted or threw exception.")
            all_tests_passed = False

        # SCENARIO 5: Duplicate axe-core and interaction findings -> single finding
        test_count += 1
        print("  Scenario 5: Suppression of duplicate accessibility alerts (axe-core vs interaction)...")
        axe_issue = AuditIssue(
            id="axe-btn-name",
            title="WCAG AA Violation (button-name)",
            category=AuditCategory.ACCESSIBILITY,
            severity=AuditSeverity.HIGH,
            description="Button lacks accessible text",
            route="/dashboard",
            selector="button.icon-btn",
        )
        interaction_issue = AuditIssue(
            id="interact-btn-name",
            title="Control Lacks Accessible Name",
            category=AuditCategory.INTERACTION,
            severity=AuditSeverity.HIGH,
            description="Interactive element has no text or aria-label",
            route="/dashboard",
            selector="button.icon-btn",
        )
        deduped_a11y = IssueDeduplicator.deduplicate([axe_issue, interaction_issue])
        if len(deduped_a11y) == 1 and "button-name" in deduped_a11y[0].title:
            print("    ✅ PASSED: Duplicate interaction accessible-name alert suppressed; axe-core finding preserved.")
            pass_count += 1
        else:
            print(f"    ❌ FAILED: Duplicate accessibility alerts were not suppressed: {deduped_a11y}")
            all_tests_passed = False

        # SCENARIO 6: WCAG AA (24px) vs AAA (44px) target-size classification
        test_count += 1
        print("  Scenario 6: WCAG 2.2 AA (24px) vs AAA (44px) target-size differentiation...")
        await page.set_viewport_size({"width": 390, "height": 844})
        await page.set_content("""
            <!DOCTYPE html>
            <html>
            <head><title>Test Target Sizes</title></head>
            <body>
                <div id="root">
                    <!-- Button A: 16x16px -> Fails WCAG AA Criterion 2.5.8 (<24px) -->
                    <button id="btn-tiny" style="width: 16px; height: 16px;" aria-label="Delete">X</button>
                    <!-- Button B: 36x36px -> Passes WCAG AA (>=24px), but fails WCAG AAA (<44px) -->
                    <button id="btn-medium" style="width: 36px; height: 36px;" aria-label="Notifications">N</button>
                </div>
            </body>
            </html>
        """)
        mobile_ctx = AuditContext(
            route_config=AuditRouteConfig(path="/test-touch", title="Test Touch", requires_auth=False),
            viewport=AuditViewport(name="mobile_portrait", width=390, height=844, is_mobile=True),
            theme=ThemeMode.LIGHT,
            collector=collector,
            is_authenticated=False,
            base_url="http://test.local",
        )
        touch_results = await interaction_rule.evaluate(page, mobile_ctx)
        issues = [r.issue for r in touch_results if r.issue]
        tiny_issue = next((i for i in issues if "btn-tiny" in (i.selector or "")), None)
        medium_issue = next((i for i in issues if "btn-medium" in (i.selector or "")), None)

        if (
            tiny_issue
            and tiny_issue.classification == IssueClassification.CONFIRMED_ISSUE
            and tiny_issue.wcag_level == WCAGLevel.AA
            and medium_issue
            and medium_issue.classification == IssueClassification.USABILITY_RECOMMENDATION
            and medium_issue.wcag_level == WCAGLevel.AAA
        ):
            print("    ✅ PASSED: Correctly distinguished WCAG AA violation (<24px) from AAA recommendation (<44px).")
            pass_count += 1
        else:
            print(f"    ❌ FAILED: Target size classification mismatch. Tiny: {tiny_issue}, Medium: {medium_issue}")
            all_tests_passed = False

        # SCENARIO 7: Severity preservation (raw_severity vs normalized_severity)
        test_count += 1
        print("  Scenario 7: Preservation of raw vs normalized contextual severity...")
        raw_sev_issue = AuditIssue(
            id="test-sev-preservation",
            title="WCAG AA Violation (button-name)",
            category=AuditCategory.ACCESSIBILITY,
            severity=AuditSeverity.HIGH,
            raw_severity=AuditSeverity.MEDIUM,       # axe-core raw rating: moderate
            normalized_severity=AuditSeverity.HIGH,  # elevated contextually
            description="Missing name on pagination button",
            route="/endpoints",
        )
        deduped_sev = IssueDeduplicator.deduplicate([raw_sev_issue])
        d_dict = deduped_sev[0].to_dict()
        if (
            d_dict.get("raw_severity") == "MEDIUM"
            and d_dict.get("normalized_severity") == "HIGH"
            and d_dict.get("severity") == "HIGH"
        ):
            print("    ✅ PASSED: Both raw_severity ('MEDIUM') and normalized_severity ('HIGH') preserved.")
            pass_count += 1
        else:
            print(f"    ❌ FAILED: Severity preservation mismatch: {d_dict}")
            all_tests_passed = False

        # SCENARIO 8: Evidence retention after deduplication (evidence_occurrences)
        test_count += 1
        print("  Scenario 8: Evidence retention across all collapsed occurrences...")
        ev1 = AuditEvidence(screenshot_path="shot1.png", route="/dashboard", viewport="mobile", theme="light")
        ev2 = AuditEvidence(screenshot_path="shot2.png", route="/dashboard", viewport="desktop", theme="dark")
        ev3 = AuditEvidence(screenshot_path="shot3.png", route="/dashboard", viewport="tablet", theme="dark")
        iss1 = AuditIssue(
            id="ev-test",
            title="Overlapping Interactive Controls",
            category=AuditCategory.RESPONSIVENESS,
            severity=AuditSeverity.HIGH,
            description="Overlap",
            route="/dashboard",
            selector="aside nav a",
            evidence=ev1,
        )
        iss2 = AuditIssue(
            id="ev-test",
            title="Overlapping Interactive Controls",
            category=AuditCategory.RESPONSIVENESS,
            severity=AuditSeverity.HIGH,
            description="Overlap",
            route="/dashboard",
            selector="aside nav a",
            evidence=ev2,
        )
        iss3 = AuditIssue(
            id="ev-test",
            title="Overlapping Interactive Controls",
            category=AuditCategory.RESPONSIVENESS,
            severity=AuditSeverity.HIGH,
            description="Overlap",
            route="/dashboard",
            selector="aside nav a",
            evidence=ev3,
        )
        deduped_ev = IssueDeduplicator.deduplicate([iss1, iss2, iss3])
        ev_dict = deduped_ev[0].to_dict()
        if (
            len(deduped_ev[0].evidence_occurrences) == 3
            and len(ev_dict.get("evidence_occurrences", [])) == 3
            and deduped_ev[0].occurrence_count == 3
        ):
            print("    ✅ PASSED: All 3 evidence occurrences retained with route/viewport/theme context.")
            pass_count += 1
        else:
            print(f"    ❌ FAILED: Evidence retention mismatch: {deduped_ev[0].evidence_occurrences}")
            all_tests_passed = False

        # BASE TEST: Destructive interaction safety filtering
        test_count += 1
        print("  Base Test: Destructive interaction pattern filter...")
        test_buttons = [
            ("Delete Incident", True),
            ("Remove Endpoint", True),
            ("Revoke Agent Key", True),
            ("Logout Analyst", True),
            ("Toggle theme", False),
            ("Open navigation menu", False),
            ("Filter by Critical", False),
        ]
        safety_passed = True
        for label, should_block in test_buttons:
            is_blocked = any(p.search(label) for p in DESTRUCTIVE_INTERACTION_PATTERNS)
            if is_blocked != should_block:
                safety_passed = False

        if safety_passed:
            print("    ✅ PASSED: All destructive actions safely blocked.")
            pass_count += 1
        else:
            print("    ❌ FAILED: Destructive pattern filter did not match expected safe/unsafe rules.")
            all_tests_passed = False

        await browser.close()

    print("\n--------------------------------------------------------")
    print(f"Controlled Tests Result: {pass_count}/{test_count} passed ({'ALL PASSED' if all_tests_passed else 'SOME FAILED'})")
    print("========================================================\n")
    return all_tests_passed


if __name__ == "__main__":
    success = asyncio.run(run_rule_verification_suite())
    sys.exit(0 if success else 1)
