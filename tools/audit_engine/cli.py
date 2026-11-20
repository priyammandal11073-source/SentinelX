import argparse
import asyncio
import sys
import os
import json
from typing import List, Optional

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
from tools.audit_engine.models import (
    ThemeMode,
    AuditViewport,
    AuditRouteConfig,
    AuditSeverity,
    AuditIssue,
    AuditCategory,
    IssueClassification,
    RepairApprovalState,
    RepairProposal,
)
from tools.audit_engine.engine import UIAuditEngine
from tools.audit_engine.test_engine import run_rule_verification_suite
from tools.audit_engine.repair_planner import RepairPlanner
from tools.audit_engine.repair_executor import RepairExecutor, RepairExecutionError
from tools.audit_engine.repair_verifier import RepairVerifier
from tools.audit_engine.repair_reporter import RepairReportGenerator


def parse_args():
    parser = argparse.ArgumentParser(
        description="SentinelX UI Self-Audit Engine & Human-Approved UI Self-Repair Workflow"
    )

    # Audit execution options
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
        help="Execute controlled verification test suite against mock bad UI samples",
    )
    parser.add_argument(
        "--verify-repair-suite",
        action="store_true",
        default=False,
        help="Execute controlled self-repair workflow test suite verifying human approval, boundaries, rollback, and safety",
    )

    # Self-Repair Workflow options
    parser.add_argument(
        "--repair-plan",
        action="store_true",
        default=False,
        help="Generate human-approvable repair proposals from the latest audit findings",
    )
    parser.add_argument(
        "--repair-status",
        action="store_true",
        default=False,
        help="Show status of current repair proposals register",
    )
    parser.add_argument(
        "--repair-diff",
        type=str,
        metavar="PROPOSAL_ID",
        help="Display unified diff preview and details for a specific proposal ID",
    )
    parser.add_argument(
        "--repair-approve",
        type=str,
        metavar="PROPOSAL_ID",
        help="Explicitly grant developer approval for a repair proposal",
    )
    parser.add_argument(
        "--repair-reject",
        type=str,
        metavar="PROPOSAL_ID",
        help="Explicitly reject a repair proposal",
    )
    parser.add_argument(
        "--repair-apply",
        type=str,
        metavar="PROPOSAL_ID",
        help="Safely apply an approved repair proposal to disk with backup snapshot",
    )
    parser.add_argument(
        "--repair-verify",
        type=str,
        metavar="PROPOSAL_ID",
        help="Run post-repair verification (typecheck & targeted re-audit) on applied proposal",
    )
    parser.add_argument(
        "--repair-rollback",
        type=str,
        metavar="PROPOSAL_ID",
        help="Rollback an applied repair proposal to pre-patch state using backup snapshot",
    )
    parser.add_argument(
        "--approver",
        type=str,
        default="developer@sentinelx.local",
        help="Identity of developer approving repair (default: developer@sentinelx.local)",
    )
    parser.add_argument(
        "--reason",
        type=str,
        default="Rejected during developer review",
        help="Reason for rejecting repair proposal",
    )
    parser.add_argument(
        "--auto-verify",
        action="store_true",
        default=False,
        help="Automatically trigger verification immediately after applying repair",
    )

    return parser.parse_args()


def load_proposals(output_dir: str) -> List[RepairProposal]:
    """Loads existing repair proposals from reports/ui-audit/repair-proposals.json."""
    proposals_path = os.path.join(output_dir, "repair-proposals.json")
    if not os.path.isfile(proposals_path):
        return []
    try:
        with open(proposals_path, "r", encoding="utf-8") as f:
            data = json.load(f)
        proposals_data = data.get("proposals", [])
        return [RepairProposal.from_dict(p) for p in proposals_data]
    except Exception as e:
        print(f"[Repair] Warning: Failed to load proposals from {proposals_path}: {e}")
        return []


def save_proposals(proposals: List[RepairProposal], output_dir: str):
    """Saves proposals to JSON and Markdown reports."""
    reporter = RepairReportGenerator(output_dir=output_dir)
    json_path = reporter.write_proposals_json(proposals)
    md_path = reporter.write_proposals_markdown(proposals)
    print(f"[Repair] Updated proposals register:")
    print(f"  - JSON: {json_path}")
    print(f"  - Markdown: {md_path}")


def print_proposals_table(proposals: List[RepairProposal]):
    """Prints a terminal-friendly summary table of repair proposals."""
    if not proposals:
        print("\nNo repair proposals found in register. Run '--repair-plan' to generate proposals from latest audit.")
        return

    print("\n=========================================================================================================")
    print("🛠️  SENTINELX UI SELF-REPAIR PROPOSALS REGISTER")
    print("=========================================================================================================")
    print(f"{'Proposal ID':<36} | {'State':<20} | {'Target File':<32} | {'Title'}")
    print("-" * 105)
    for p in proposals:
        state_str = p.state.value if hasattr(p.state, "value") else str(p.state)
        target = (p.target_files[0] if p.target_files else "N/A")
        if len(target) > 32:
            target = "..." + target[-29:]
        title = p.title[:45]
        print(f"{p.proposal_id:<36} | {state_str:<20} | {target:<32} | {title}")
    print("=" * 105)


async def handle_repair_cli(args) -> bool:
    """Handles all repair-related CLI commands."""
    output_dir = os.path.abspath(args.output_dir)
    project_root = _root_dir

    # 1. GENERATE REPAIR PLAN
    if args.repair_plan:
        latest_audit_path = os.path.join(output_dir, "latest.json")
        if not os.path.isfile(latest_audit_path):
            print(f"[Repair] Error: Latest audit report not found at {latest_audit_path}.")
            print("Run 'python tools/audit_engine/cli.py' first to produce an audit report.")
            return False

        with open(latest_audit_path, "r", encoding="utf-8") as f:
            audit_data = json.load(f)

        raw_issues = audit_data.get("issues", [])
        issues = []
        for i in raw_issues:
            issues.append(
                AuditIssue(
                    id=i.get("id", ""),
                    title=i.get("title", ""),
                    category=AuditCategory(i.get("category", AuditCategory.INTERACTION.value)),
                    severity=AuditSeverity(i.get("severity", AuditSeverity.LOW.value)),
                    description=i.get("description", ""),
                    route=i.get("route", "/dashboard"),
                    affected_routes=i.get("affected_routes", []),
                    affected_viewports=i.get("affected_viewports", []),
                    affected_themes=i.get("affected_themes", []),
                    selector=i.get("selector"),
                    component=i.get("component"),
                    classification=IssueClassification(i.get("classification", IssueClassification.CONFIRMED_ISSUE.value)),
                    remediation=i.get("remediation", ""),
                    wcag_criterion=i.get("wcag_criterion"),
                )
            )

        print(f"[Repair] Ingesting {len(issues)} deduplicated issues from latest audit...")
        planner = RepairPlanner(project_root=project_root)
        proposals = planner.plan_repairs(issues)

        save_proposals(proposals, output_dir)
        print_proposals_table(proposals)
        print(f"\n[Repair] Generated {len(proposals)} proposal(s). Human approval required before application.")
        return True

    # 2. STATUS
    if args.repair_status:
        proposals = load_proposals(output_dir)
        print_proposals_table(proposals)
        return True

    # 3. DIFF PREVIEW
    if args.repair_diff:
        proposals = load_proposals(output_dir)
        target = next((p for p in proposals if p.proposal_id == args.repair_diff), None)
        if not target:
            print(f"[Repair] Error: Proposal '{args.repair_diff}' not found.")
            return False

        print(f"\n========================================================")
        print(f"Proposal Details: {target.proposal_id}")
        print(f"========================================================")
        print(f"Title:            {target.title}")
        print(f"State:            {target.state.value}")
        print(f"Target Files:     {', '.join(target.target_files)}")
        print(f"Affected Routes:  {', '.join(target.affected_routes)}")
        print(f"Content Hash:     {target.content_hash}")
        if target.approved_by:
            print(f"Approved By:      {target.approved_by} at {target.approved_at}")
        print(f"\nProblem Statement:\n{target.problem_statement}")
        print(f"\nRoot Cause:\n{target.root_cause}")
        print(f"\nProposed Solution:\n{target.proposed_solution}")
        print(f"\nUnified Diff:\n")
        if target.diff_preview:
            print(target.diff_preview)
        else:
            print("(No automated diff preview available for this proposal)")
        print(f"\nRisks & Side Effects: {target.risks_and_side_effects}")
        print("========================================================\n")
        return True

    # 4. APPROVE
    if args.repair_approve:
        proposals = load_proposals(output_dir)
        target = next((p for p in proposals if p.proposal_id == args.repair_approve), None)
        if not target:
            print(f"[Repair] Error: Proposal '{args.repair_approve}' not found.")
            return False

        if target.state not in (RepairApprovalState.AWAITING_APPROVAL, RepairApprovalState.PROPOSED):
            print(f"[Repair] Warning: Proposal is in state '{target.state.value}'. Transitioning to APPROVED.")

        from datetime import datetime
        target.state = RepairApprovalState.APPROVED
        target.approved_by = args.approver
        target.approved_at = datetime.utcnow().isoformat()
        target.verification_log.append(f"Approved by {args.approver} at {target.approved_at}")

        save_proposals(proposals, output_dir)
        print(f"[Repair] ✅ Proposal '{target.proposal_id}' is now APPROVED by {args.approver}.")
        print("Run '--repair-apply " + target.proposal_id + "' to safely apply.")
        return True

    # 5. REJECT
    if args.repair_reject:
        proposals = load_proposals(output_dir)
        target = next((p for p in proposals if p.proposal_id == args.repair_reject), None)
        if not target:
            print(f"[Repair] Error: Proposal '{args.repair_reject}' not found.")
            return False

        from datetime import datetime
        target.state = RepairApprovalState.REJECTED
        target.rejection_reason = args.reason
        target.verification_log.append(f"Rejected at {datetime.utcnow().isoformat()}: {args.reason}")

        save_proposals(proposals, output_dir)
        print(f"[Repair] ❌ Proposal '{target.proposal_id}' REJECTED: {args.reason}")
        return True

    # 6. APPLY
    if args.repair_apply:
        proposals = load_proposals(output_dir)
        target = next((p for p in proposals if p.proposal_id == args.repair_apply), None)
        if not target:
            print(f"[Repair] Error: Proposal '{args.repair_apply}' not found.")
            return False

        executor = RepairExecutor(project_root=project_root)
        try:
            executor.apply_repair(target)
            save_proposals(proposals, output_dir)
            print(f"[Repair] 🔧 Successfully applied proposal '{target.proposal_id}'. State: APPLIED.")
        except RepairExecutionError as e:
            print(f"[Repair] ❌ Execution failed: {e}", file=sys.stderr)
            return False

        if args.auto_verify:
            print("\n[Repair] --auto-verify requested. Running post-repair verification...")
            verifier = RepairVerifier(project_root=project_root)
            verified = await verifier.verify_proposal(target, skip_audit=True)
            save_proposals(proposals, output_dir)
            if verified:
                print(f"[Repair] 🎉 Post-repair verification PASSED. State: VERIFIED.")
            else:
                print(f"[Repair] ❌ Post-repair verification FAILED. State: FAILED.")
                return False

        return True

    # 7. VERIFY
    if args.repair_verify:
        proposals = load_proposals(output_dir)
        target = next((p for p in proposals if p.proposal_id == args.repair_verify), None)
        if not target:
            print(f"[Repair] Error: Proposal '{args.repair_verify}' not found.")
            return False

        verifier = RepairVerifier(project_root=project_root)
        executor = RepairExecutor(project_root=project_root)
        verified = await verifier.verify_proposal(
            target,
            executor=executor,
            auto_rollback_on_failure=True,
            skip_audit=True,
        )
        save_proposals(proposals, output_dir)
        if verified:
            print(f"[Repair] 🎉 Post-repair verification PASSED. State: VERIFIED.")
            return True
        else:
            print(f"[Repair] ❌ Post-repair verification FAILED. State: FAILED.")
            return False

    # 8. ROLLBACK
    if args.repair_rollback:
        proposals = load_proposals(output_dir)
        target = next((p for p in proposals if p.proposal_id == args.repair_rollback), None)
        if not target:
            print(f"[Repair] Error: Proposal '{args.repair_rollback}' not found.")
            return False

        executor = RepairExecutor(project_root=project_root)
        try:
            executor.rollback(target)
            save_proposals(proposals, output_dir)
            print(f"[Repair] 🔄 Successfully rolled back proposal '{target.proposal_id}'. Files restored.")
            return True
        except RepairExecutionError as e:
            print(f"[Repair] ❌ Rollback failed: {e}", file=sys.stderr)
            return False

    return False


async def main():
    args = parse_args()

    # 1. If --verify-rules requested, run the controlled verification test suite
    if args.verify_rules:
        success = await run_rule_verification_suite()
        sys.exit(0 if success else 1)

    # 2. If --verify-repair-suite requested, run repair test suite
    if args.verify_repair_suite:
        from tools.audit_engine.test_repair_workflow import run_repair_workflow_test_suite
        success = await run_repair_workflow_test_suite()
        sys.exit(0 if success else 1)

    # 3. Check for any repair workflow commands
    if any([
        args.repair_plan,
        args.repair_status,
        args.repair_diff,
        args.repair_approve,
        args.repair_reject,
        args.repair_apply,
        args.repair_verify,
        args.repair_rollback,
    ]):
        success = await handle_repair_cli(args)
        sys.exit(0 if success else 1)

    # 4. Filter Routes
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

    # 5. Filter Viewports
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

    # 6. Filter Themes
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
