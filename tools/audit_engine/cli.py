import argparse
import asyncio
import sys
import os
import json
import time
import uuid
import random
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
        "--allow-remote-target",
        action="store_true",
        default=False,
        help="Allow non-loopback --base-url targets (disabled by default to prevent SSRF)",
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


def _is_process_alive(pid: int) -> bool:
    """Checks whether a local PID appears alive without sending terminating signals."""
    if not isinstance(pid, int) or pid <= 0:
        return False
    if os.name == "nt":
        try:
            import ctypes
            PROCESS_QUERY_LIMITED_INFORMATION = 0x1000
            STILL_ACTIVE = 259
            handle = ctypes.windll.kernel32.OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, False, pid)
            if not handle:
                return False
            try:
                exit_code = ctypes.c_ulong()
                if ctypes.windll.kernel32.GetExitCodeProcess(handle, ctypes.byref(exit_code)):
                    return exit_code.value == STILL_ACTIVE
                return True
            finally:
                ctypes.windll.kernel32.CloseHandle(handle)
        except Exception:
            return True
    try:
        os.kill(pid, 0)
        return True
    except ProcessLookupError:
        return False
    except PermissionError:
        return True
    except OSError:
        return False


class RepairProposalsLock:
    """
    Cross-process exclusive lock for repair-proposals.json using atomic O_CREAT|O_EXCL.
    Works across Windows NTFS and POSIX filesystems with bounded timeouts,
    owner-verified release, and safe stale-lock tombstone recovery.
    """

    LOCK_FILENAME = ".repair-proposals.lock"

    def __init__(self, output_dir: str, timeout_sec: float = 15.0, stale_sec: float = 120.0):
        self.output_dir = os.path.abspath(output_dir)
        self.lock_path = os.path.join(self.output_dir, self.LOCK_FILENAME)
        self.timeout_sec = timeout_sec
        self.stale_sec = stale_sec
        self.owner_token = f"{os.getpid()}-{uuid.uuid4().hex}"
        self._acquired = False

    def _try_reclaim_stale_lock(self) -> None:
        try:
            with open(self.lock_path, "r", encoding="utf-8") as f:
                meta = json.load(f)
        except FileNotFoundError:
            return
        except Exception:
            meta = {}

        created_ms = meta.get("created_at_ms", 0)
        pid = meta.get("pid")
        age_sec = (time.time() * 1000 - created_ms) / 1000 if created_ms else self.stale_sec + 1

        is_stale = age_sec >= self.stale_sec
        if not is_stale and isinstance(pid, int) and not _is_process_alive(pid):
            is_stale = True

        if not is_stale:
            return

        # Atomically move stale lock to a unique tombstone so competing processes
        # never delete each other's freshly acquired lock file.
        tombstone = f"{self.lock_path}.stale.{uuid.uuid4().hex}"
        try:
            os.replace(self.lock_path, tombstone)
        except OSError:
            return
        try:
            os.unlink(tombstone)
        except OSError:
            pass

    def acquire(self) -> None:
        os.makedirs(self.output_dir, exist_ok=True)
        deadline = time.monotonic() + self.timeout_sec
        payload = json.dumps({
            "pid": os.getpid(),
            "owner": self.owner_token,
            "created_at_ms": int(time.time() * 1000),
        })

        while True:
            try:
                fd = os.open(self.lock_path, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
                try:
                    os.write(fd, payload.encode("utf-8"))
                    os.fsync(fd)
                finally:
                    os.close(fd)
                self._acquired = True
                return
            except FileExistsError:
                self._try_reclaim_stale_lock()
                if time.monotonic() >= deadline:
                    raise TimeoutError(
                        f"Timed out after {self.timeout_sec}s waiting for repair proposals lock"
                    )
                time.sleep(random.uniform(0.025, 0.075))

    def release(self) -> None:
        if not self._acquired:
            return
        try:
            with open(self.lock_path, "r", encoding="utf-8") as f:
                meta = json.load(f)
            if meta.get("owner") == self.owner_token:
                os.unlink(self.lock_path)
        except FileNotFoundError:
            pass
        except Exception:
            pass
        finally:
            self._acquired = False

    def __enter__(self) -> "RepairProposalsLock":
        self.acquire()
        return self

    def __exit__(self, exc_type, exc_val, exc_tb) -> None:
        self.release()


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


ALLOWED_APPROVAL_TRANSITIONS = {
    RepairApprovalState.PROPOSED: {RepairApprovalState.APPROVED, RepairApprovalState.REJECTED},
    RepairApprovalState.AWAITING_APPROVAL: {RepairApprovalState.APPROVED, RepairApprovalState.REJECTED},
    RepairApprovalState.NEEDS_MANUAL_REVIEW: {RepairApprovalState.APPROVED, RepairApprovalState.REJECTED},
}


def validate_state_transition(current: RepairApprovalState, target: RepairApprovalState) -> None:
    """
    Strictly validates human-approval state transitions on the backend CLI.
    Rejected, applied, or verified proposals cannot transition back to APPROVED
    or be overwritten by another approval/rejection transition.
    """
    allowed = ALLOWED_APPROVAL_TRANSITIONS.get(current, set())
    if target not in allowed:
        raise ValueError(
            f"Invalid state transition: '{current.value}' -> '{target.value}' is not permitted."
        )


def apply_proposal_approval(proposal: RepairProposal, approver: str) -> None:
    """Validates transition and approves a repair proposal with UTC timestamp."""
    clean_approver = (approver or "").strip()
    if not clean_approver:
        raise ValueError("Explicit authenticated approver identity is required.")
    validate_state_transition(proposal.state, RepairApprovalState.APPROVED)
    from datetime import datetime, timezone
    proposal.state = RepairApprovalState.APPROVED
    proposal.approved_by = clean_approver
    proposal.approved_at = datetime.now(timezone.utc).isoformat()
    proposal.verification_log.append(f"Approved by {clean_approver} at {proposal.approved_at}")


def apply_proposal_rejection(proposal: RepairProposal, reason: str) -> None:
    """Validates transition and rejects a repair proposal with UTC timestamp."""
    validate_state_transition(proposal.state, RepairApprovalState.REJECTED)
    from datetime import datetime, timezone
    clean_reason = (reason or "Rejected by authorized operator").strip()[:500]
    proposal.state = RepairApprovalState.REJECTED
    proposal.rejection_reason = clean_reason
    proposal.verification_log.append(f"Rejected at {datetime.now(timezone.utc).isoformat()}: {clean_reason}")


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

        try:
            with RepairProposalsLock(output_dir):
                save_proposals(proposals, output_dir)
        except TimeoutError as e:
            print(f"[Repair] Error: {e}", file=sys.stderr)
            return False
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
        try:
            with RepairProposalsLock(output_dir):
                proposals = load_proposals(output_dir)
                target = next((p for p in proposals if p.proposal_id == args.repair_approve), None)
                if not target:
                    print(f"[Repair] Error: Proposal '{args.repair_approve}' not found.", file=sys.stderr)
                    return False

                try:
                    apply_proposal_approval(target, args.approver)
                except ValueError as e:
                    print(f"[Repair] Error: {e}", file=sys.stderr)
                    return False

                save_proposals(proposals, output_dir)
                print(f"[Repair] ✅ Proposal '{target.proposal_id}' is now APPROVED by {target.approved_by}.")
                print("Run '--repair-apply " + target.proposal_id + "' to safely apply.")
                return True
        except TimeoutError as e:
            print(f"[Repair] Error: {e}", file=sys.stderr)
            return False

    # 5. REJECT
    if args.repair_reject:
        try:
            with RepairProposalsLock(output_dir):
                proposals = load_proposals(output_dir)
                target = next((p for p in proposals if p.proposal_id == args.repair_reject), None)
                if not target:
                    print(f"[Repair] Error: Proposal '{args.repair_reject}' not found.", file=sys.stderr)
                    return False

                try:
                    apply_proposal_rejection(target, args.reason)
                except ValueError as e:
                    print(f"[Repair] Error: {e}", file=sys.stderr)
                    return False

                save_proposals(proposals, output_dir)
                print(f"[Repair] ❌ Proposal '{target.proposal_id}' REJECTED: {target.rejection_reason}")
                return True
        except TimeoutError as e:
            print(f"[Repair] Error: {e}", file=sys.stderr)
            return False

    # 6. APPLY
    if args.repair_apply:
        try:
            with RepairProposalsLock(output_dir):
                proposals = load_proposals(output_dir)
                target = next((p for p in proposals if p.proposal_id == args.repair_apply), None)
                if not target:
                    print(f"[Repair] Error: Proposal '{args.repair_apply}' not found.", file=sys.stderr)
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
                    verified = await verifier.verify_proposal(
                        target,
                        executor=executor,
                        auto_rollback_on_failure=True,
                        skip_audit=True,
                    )
                    save_proposals(proposals, output_dir)
                    if verified:
                        print(f"[Repair] 🎉 Post-repair verification PASSED. State: VERIFIED.")
                    else:
                        print(f"[Repair] ❌ Post-repair verification FAILED. Auto-rolled back. State: FAILED.")
                        return False

                return True
        except TimeoutError as e:
            print(f"[Repair] Error: {e}", file=sys.stderr)
            return False

    # 7. VERIFY
    if args.repair_verify:
        try:
            with RepairProposalsLock(output_dir):
                proposals = load_proposals(output_dir)
                target = next((p for p in proposals if p.proposal_id == args.repair_verify), None)
                if not target:
                    print(f"[Repair] Error: Proposal '{args.repair_verify}' not found.", file=sys.stderr)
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
        except TimeoutError as e:
            print(f"[Repair] Error: {e}", file=sys.stderr)
            return False

    # 8. ROLLBACK
    if args.repair_rollback:
        try:
            with RepairProposalsLock(output_dir):
                proposals = load_proposals(output_dir)
                target = next((p for p in proposals if p.proposal_id == args.repair_rollback), None)
                if not target:
                    print(f"[Repair] Error: Proposal '{args.repair_rollback}' not found.", file=sys.stderr)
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
        except TimeoutError as e:
            print(f"[Repair] Error: {e}", file=sys.stderr)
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
                parts = vp_arg.split("x")
                if len(parts) != 2:
                    raise ValueError("invalid format")
                w, h = map(int, parts)
                if not (200 <= w <= 7680 and 200 <= h <= 4320):
                    raise ValueError("out of bounds")
                selected_viewports = [
                    AuditViewport(name=f"custom_{w}x{h}", width=w, height=h, is_mobile=(w <= 768))
                ]
            except Exception:
                print(f"Error: Invalid custom viewport '{vp_arg}'. Expected WxH within 200..7680 x 200..4320 (e.g. 390x844).")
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
        allow_remote=args.allow_remote_target,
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
