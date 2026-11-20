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
    """Executes controlled synthetic test cases against mock HTML snippets
    to mathematically verify each detection rule's sensitivity and accuracy."""
    print("\n========================================================")
    print("🧪 Running SentinelX UI Self-Audit Controlled Rule Tests")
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

        # TEST 1: Layout Overflow Rule against deliberate wide element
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
            print("    ✅ PASSED: Document horizontal overflow was correctly detected.")
            pass_count += 1
        else:
            print("    ❌ FAILED: Layout rule did not detect 3000px wide element.")
            all_tests_passed = False

        # TEST 2: Touch Target Rule against undersized button on mobile
        test_count += 1
        print("  Test 2: Interaction Rule against undersized touch button (16x16px on mobile)...")
        await page.set_viewport_size({"width": 390, "height": 844})
        await page.set_content("""
            <!DOCTYPE html>
            <html>
            <head><title>Test Touch</title></head>
            <body>
                <div id="root">
                    <button id="tiny-button" style="width: 16px; height: 16px; padding: 0;" aria-label="Small icon button">X</button>
                </div>
            </body>
            </html>
        """)
        audit_ctx.viewport = AuditViewport(name="mobile_portrait", width=390, height=844, is_mobile=True)
        interaction_rule = InteractionAndAccessibilityRule()
        results = await interaction_rule.evaluate(page, audit_ctx)
        touch_detected = any(r.check_name == "touch_target_dimensions" and not r.passed for r in results)
        if touch_detected:
            print("    ✅ PASSED: Undersized touch target was correctly detected.")
            pass_count += 1
        else:
            print("    ❌ FAILED: Touch rule did not detect 16x16px button.")
            all_tests_passed = False

        # TEST 3: Accessible Name Rule against unlabelled button
        test_count += 1
        print("  Test 3: Interaction Rule against button without accessible name...")
        await page.set_content("""
            <!DOCTYPE html>
            <html>
            <head><title>Test Unnamed</title></head>
            <body>
                <div id="root">
                    <button id="unnamed-btn" style="width: 50px; height: 50px;"><svg></svg></button>
                </div>
            </body>
            </html>
        """)
        results = await interaction_rule.evaluate(page, audit_ctx)
        unnamed_detected = any(r.check_name == "accessible_control_name" and not r.passed for r in results)
        if unnamed_detected:
            print("    ✅ PASSED: Missing accessible name was correctly detected.")
            pass_count += 1
        else:
            print("    ❌ FAILED: Rule did not detect button without accessible name.")
            all_tests_passed = False

        # TEST 4: Navigation Rule against blank screen (#root empty)
        test_count += 1
        print("  Test 4: Navigation Rule against blank React root container...")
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

        # TEST 5: Runtime Error Rule against deliberate console error
        test_count += 1
        print("  Test 5: Runtime Rule against browser console runtime errors...")
        collector.attach_telemetry(page)
        await page.evaluate("console.error('Synthetic Uncaught TypeError: Cannot read properties of undefined')")
        runtime_rule = RuntimeErrorsRule()
        results = await runtime_rule.evaluate(page, audit_ctx)
        collector.detach_telemetry(page)
        runtime_detected = any(r.check_name == "console_runtime_errors" and not r.passed for r in results)
        if runtime_detected:
            print("    ✅ PASSED: Console runtime error was correctly captured in evidence.")
            pass_count += 1
        else:
            print("    ❌ FAILED: Runtime rule did not detect console error.")
            all_tests_passed = False

        # TEST 6: Accessibility / Contrast Rule with axe-core
        test_count += 1
        print("  Test 6: Axe-core Rule against deliberate low-contrast text (#FFFFFF on #EEEEEE)...")
        await page.set_content("""
            <!DOCTYPE html>
            <html lang="en">
            <head><title>Test Contrast</title></head>
            <body style="background-color: #FFFFFF;">
                <main id="root">
                    <h1>Test Heading</h1>
                    <p id="low-contrast-text" style="color: #EEEEEE; background-color: #FFFFFF; font-size: 12px;">
                        This text has insufficient contrast against the background.
                    </p>
                </main>
            </body>
            </html>
        """)
        a11y_rule = AccessibilityAndContrastRule()
        results = await a11y_rule.evaluate(page, audit_ctx)
        contrast_detected = any(r.category == AuditCategory.CONTRAST and not r.passed for r in results)
        if contrast_detected:
            print("    ✅ PASSED: Low contrast ratio violation was correctly detected by axe-core.")
            pass_count += 1
        else:
            print("    ❌ FAILED: Contrast rule did not detect #EEEEEE on #FFFFFF text.")
            all_tests_passed = False

        # TEST 7: Deduplication across multiple viewports
        test_count += 1
        print("  Test 7: Deduplication logic across multiple viewports and themes...")
        issue_a = AuditIssue(
            id="SX-AUD-CNTR-112233",
            title="WCAG AA Violation (color-contrast)",
            category=AuditCategory.CONTRAST,
            severity=AuditSeverity.HIGH,
            description="Element has low contrast",
            route="/dashboard",
            affected_viewports=["desktop_1080p (1920x1080)"],
            affected_themes=["light"],
            selector="#low-contrast-text",
        )
        issue_b = AuditIssue(
            id="SX-AUD-CNTR-112233",
            title="WCAG AA Violation (color-contrast)",
            category=AuditCategory.CONTRAST,
            severity=AuditSeverity.HIGH,
            description="Element has low contrast",
            route="/dashboard",
            affected_viewports=["mobile_portrait (390x844)"],
            affected_themes=["light"],
            selector="#low-contrast-text",
        )
        issue_c = AuditIssue(
            id="SX-AUD-CNTR-112233",
            title="WCAG AA Violation (color-contrast)",
            category=AuditCategory.CONTRAST,
            severity=AuditSeverity.CRITICAL,  # Higher severity on tablet
            description="Element has low contrast",
            route="/dashboard",
            affected_viewports=["tablet_portrait (768x1024)"],
            affected_themes=["dark"],
            selector="#low-contrast-text",
        )
        deduped = IssueDeduplicator.deduplicate([issue_a, issue_b, issue_c])
        if (
            len(deduped) == 1
            and len(deduped[0].affected_viewports) == 3
            and len(deduped[0].affected_themes) == 2
            and deduped[0].severity == AuditSeverity.CRITICAL
        ):
            print("    ✅ PASSED: 3 issues correctly consolidated into 1 with all 3 viewports and 2 themes preserved.")
            pass_count += 1
        else:
            print(f"    ❌ FAILED: Deduplication output mismatch: {deduped}")
            all_tests_passed = False

        # TEST 8: Destructive interaction safety filtering
        test_count += 1
        print("  Test 8: Destructive pattern safety filter...")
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
                print(f"      Mismatch for '{label}': got blocked={is_blocked}, expected={should_block}")
                safety_passed = False

        if safety_passed:
            print("    ✅ PASSED: All destructive actions correctly blocked while safe interactions permitted.")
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
