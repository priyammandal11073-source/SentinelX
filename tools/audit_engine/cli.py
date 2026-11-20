import argparse
import asyncio
import sys
import os

# Ensure project root is in sys.path for direct execution
_root_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
if _root_dir not in sys.path:
    sys.path.insert(0, _root_dir)

from tools.audit_engine.config import (
    DEFAULT_BASE_URL,
    DEFAULT_OUTPUT_DIR,
    ROUTES,
    VIEWPORTS,
    THEMES,
)
from tools.audit_engine.models import ThemeMode, AuditViewport, AuditRouteConfig, AuditSeverity
from tools.audit_engine.engine import UIAuditEngine
from tools.audit_engine.test_engine import run_rule_verification_suite


def parse_args():
    parser = argparse.ArgumentParser(
        description="SentinelX UI Self-Audit Engine — Phase 1 CLI"
    )
    parser.add_argument(
        "--route",
        type=str,
        default="all",
        help="Target route to audit (e.g., '/dashboard', '/login', or 'all')",
    )
    parser.add_argument(
        "--viewport",
        type=str,
        default="all",
        help="Target viewport (e.g., 'desktop_1080p', 'mobile_portrait', '390x844', or 'all')",
    )
    parser.add_argument(
        "--theme",
        type=str,
        choices=["light", "dark", "both"],
        default="both",
        help="Theme mode to evaluate (light, dark, or both)",
    )
    parser.add_argument(
        "--base-url",
        type=str,
        default=DEFAULT_BASE_URL,
        help=f"Base URL of running SentinelX web frontend (default: {DEFAULT_BASE_URL})",
    )
    parser.add_argument(
        "--output-dir",
        type=str,
        default=DEFAULT_OUTPUT_DIR,
        help=f"Directory to store JSON/MD reports and screenshots (default: {DEFAULT_OUTPUT_DIR})",
    )
    parser.add_argument(
        "--headless",
        action="store_true",
        default=True,
        help="Run browser in headless mode (default: True)",
    )
    parser.add_argument(
        "--no-headless",
        dest="headless",
        action="store_false",
        help="Run browser in visible window mode",
    )
    parser.add_argument(
        "--fail-on-critical",
        action="store_true",
        default=False,
        help="Exit with code 1 if CRITICAL severity issues are detected",
    )
    parser.add_argument(
        "--verify-rules",
        action="store_true",
        default=False,
        help="Execute controlled verification test suite against mock bad UI samples to prove detection capability",
    )

    return parser.parse_args()


async def main():
    args = parse_args()

    # 1. If --verify-rules requested, run the controlled verification test suite
    if args.verify_rules:
        success = await run_rule_verification_suite()
        sys.exit(0 if success else 1)

    # 2. Filter Routes
    if args.route.lower() == "all":
        selected_routes = list(ROUTES)
    else:
        target_path = args.route if args.route.startswith("/") else f"/{args.route}"
        selected_routes = [r for r in ROUTES if r.path == target_path]
        if not selected_routes:
            print(f"Error: Route '{target_path}' not recognized. Available routes:")
            for r in ROUTES:
                print(f"  - {r.path} ({r.title})")
            sys.exit(1)

    # 3. Filter Viewports
    if args.viewport.lower() == "all":
        selected_viewports = list(VIEWPORTS)
    else:
        vp_arg = args.viewport.lower()
        if "x" in vp_arg:
            try:
                w, h = map(int, vp_arg.split("x"))
                selected_viewports = [
                    AuditViewport(name=f"custom_{w}x{h}", width=w, height=h, is_mobile=(w <= 768))
                ]
            except Exception:
                print(f"Error: Invalid custom viewport format '{vp_arg}'. Expected WxH (e.g. 390x844).")
                sys.exit(1)
        else:
            selected_viewports = [v for v in VIEWPORTS if v.name == vp_arg]
            if not selected_viewports:
                print(f"Error: Viewport '{vp_arg}' not found. Available viewports:")
                for v in VIEWPORTS:
                    print(f"  - {v.name} ({v.width}x{v.height})")
                sys.exit(1)

    # 4. Filter Themes
    if args.theme == "both":
        selected_themes = [ThemeMode.DARK, ThemeMode.LIGHT]
    elif args.theme == "dark":
        selected_themes = [ThemeMode.DARK]
    else:
        selected_themes = [ThemeMode.LIGHT]

    engine = UIAuditEngine(
        base_url=args.base_url,
        output_dir=args.output_dir,
        routes=selected_routes,
        viewports=selected_viewports,
        themes=selected_themes,
        headless=args.headless,
    )

    try:
        report = await engine.run()
        critical_count = report.summary.severity_breakdown.get(AuditSeverity.CRITICAL.value, 0)
        if args.fail_on_critical and critical_count > 0:
            print(f"\n[CLI] Exiting with code 1 due to {critical_count} CRITICAL issue(s).")
            sys.exit(1)
        sys.exit(0)
    except Exception as e:
        print(f"\n[CLI] Audit engine execution failed: {e}", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    asyncio.run(main())
