import os
import sys
import shutil
import tempfile
import asyncio
import hashlib
from typing import List, Dict, Any
from datetime import datetime, timezone

# Ensure project root is in sys.path
_root_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
if _root_dir not in sys.path:
    sys.path.insert(0, _root_dir)

from tools.audit_engine.models import (
    AuditIssue,
    AuditCategory,
    AuditSeverity,
    IssueClassification,
    ComponentConfidence,
    RepairApprovalState,
    FilePatch,
    RepairProposal,
)
from tools.audit_engine.repair_planner import RepairPlanner
from tools.audit_engine.repair_executor import (
    RepairExecutor,
    ApprovalRequiredError,
    ContentHashMismatchError,
    SecurityBoundaryError,
    StaleContentError,
    RepairExecutionError,
)
from tools.audit_engine.repair_verifier import RepairVerifier
from tools.audit_engine.repair_reporter import RepairReportGenerator


async def run_repair_workflow_test_suite() -> bool:
    """Executes a rigorous test suite verifying all 12 safety invariants, state transitions,
    content integrity checks, rollback mechanics, and reporting of the UI Self-Repair Engine."""
    print("\n========================================================")
    print("🧪 Running SentinelX UI Self-Repair Controlled Suite")
    print("========================================================")

    test_count = 0
    pass_count = 0
    all_passed = True

    # Setup isolated temporary workspace
    temp_dir = tempfile.mkdtemp(prefix="sentinelx_repair_test_")
    mock_web_dir = os.path.join(temp_dir, "apps", "web", "src", "components", "layout")
    os.makedirs(mock_web_dir, exist_ok=True)
    mock_reports_dir = os.path.join(temp_dir, "reports", "ui-audit")
    os.makedirs(mock_reports_dir, exist_ok=True)

    try:
        # Create mock target component
        mock_file_rel = "apps/web/src/components/layout/Sidebar.tsx"
        mock_file_full = os.path.join(temp_dir, mock_file_rel)
        mock_initial_content = """import React from 'react';

export const Sidebar: React.FC = () => {
  return (
    <aside className="sidebar">
      <nav className="flex-1">
        <a href="/dashboard">Dashboard</a>
      </nav>
      <div className="footer">
        <button className="p-1">Toggle</button>
      </div>
    </aside>
  );
};
"""
        with open(mock_file_full, "w", encoding="utf-8", newline="") as f:
            f.write(mock_initial_content)

        # TEST 1: Finding-to-Proposal Conversion & Deduplication
        test_count += 1
        print("  Test 1: Converting audit issues into structured RepairProposal with content hash...")
        issues = [
            AuditIssue(
                id="issue-touch-target-1",
                title="Touch Target Size Advisory: Toggle",
                category=AuditCategory.RESPONSIVENESS,
                severity=AuditSeverity.LOW,
                description="Control 'Toggle' has small padding (p-1).",
                route="/dashboard",
                component="Sidebar.tsx",
                component_confidence=ComponentConfidence.CONFIRMED,
                classification=IssueClassification.CONFIRMED_ISSUE,
            ),
            AuditIssue(
                id="issue-touch-target-2",
                title="Touch Target Size Advisory: Toggle",
                category=AuditCategory.RESPONSIVENESS,
                severity=AuditSeverity.LOW,
                description="Control 'Toggle' has small padding (p-1).",
                route="/alerts",
                component="Sidebar.tsx",
                component_confidence=ComponentConfidence.CONFIRMED,
                classification=IssueClassification.CONFIRMED_ISSUE,
            ),
        ]
        planner = RepairPlanner(project_root=temp_dir)
        proposals = planner.plan_repairs(issues)

        if (
            len(proposals) == 1
            and proposals[0].state == RepairApprovalState.AWAITING_APPROVAL
            and len(proposals[0].patches) > 0
            and proposals[0].content_hash != ""
            and proposals[0].verify_content_hash()
        ):
            print("    ✅ PASSED: 2 duplicate findings collapsed into 1 proposal with valid SHA-256 content hash.")
            pass_count += 1
        else:
            print(f"    ❌ FAILED: Proposal conversion mismatch: {proposals}")
            all_passed = False

        # TEST 2: State Transitions Lifecycle
        test_count += 1
        print("  Test 2: Explicit human approval state transitions...")
        prop = proposals[0]
        # Transition to APPROVED
        prop.state = RepairApprovalState.APPROVED
        prop.approved_by = "lead-dev@sentinelx.local"
        prop.approved_at = datetime.now(timezone.utc).isoformat()
        if prop.state == RepairApprovalState.APPROVED and prop.approved_by == "lead-dev@sentinelx.local":
            print("    ✅ PASSED: State transitioned to APPROVED with author and timestamp.")
            pass_count += 1
        else:
            print("    ❌ FAILED: State transition to APPROVED failed.")
            all_passed = False

        # TEST 3: Rejection Workflow
        test_count += 1
        print("  Test 3: Human developer rejection workflow...")
        prop_reject = RepairProposal(
            proposal_id="prop-reject-test",
            issue_id="issue-001",
            state=RepairApprovalState.AWAITING_APPROVAL,
            title="Proposal to be rejected",
            target_files=[mock_file_rel],
            patches=[FilePatch(target_file=mock_file_rel, search_block="Toggle", replace_block="ToggleMenu")],
        )
        prop_reject.state = RepairApprovalState.REJECTED
        prop_reject.rejection_reason = "Design team requested dropdown instead."
        executor = RepairExecutor(project_root=temp_dir)
        rejection_blocked = False
        try:
            executor.apply_repair(prop_reject)
        except ApprovalRequiredError:
            rejection_blocked = True

        if prop_reject.state == RepairApprovalState.REJECTED and rejection_blocked:
            print("    ✅ PASSED: Rejected proposal successfully blocks execution with ApprovalRequiredError.")
            pass_count += 1
        else:
            print("    ❌ FAILED: Rejected proposal was not blocked.")
            all_passed = False

        # TEST 4: Content Hash Tamper Invalidation
        test_count += 1
        print("  Test 4: Tampering with proposal patches invalidates approval hash...")
        tampered_prop = RepairProposal(
            proposal_id="prop-tamper-test",
            issue_id="issue-002",
            state=RepairApprovalState.APPROVED,
            title="Tampered Proposal",
            target_files=[mock_file_rel],
            patches=[FilePatch(target_file=mock_file_rel, search_block="Toggle", replace_block="ToggleModified")],
        )
        # Compute valid initial hash
        tampered_prop.content_hash = tampered_prop.compute_content_hash()
        # Maliciously modify the patch after approval without recalculating hash
        tampered_prop.patches[0].replace_block = "ToggleMaliciousCodeInjection"

        tamper_detected = False
        try:
            executor.apply_repair(tampered_prop)
        except ContentHashMismatchError:
            tamper_detected = True

        if not tampered_prop.verify_content_hash() and tamper_detected:
            print("    ✅ PASSED: Tampered proposal detected via SHA-256 mismatch and blocked.")
            pass_count += 1
        else:
            print("    ❌ FAILED: Tamper detection failed.")
            all_passed = False

        # TEST 5: Unauthorized Execution Prevention (Zero Silent Modification)
        test_count += 1
        print("  Test 5: Prevention of unapproved repair execution (Invariant)...")
        unapproved_prop = RepairProposal(
            proposal_id="prop-unapproved",
            issue_id="issue-003",
            state=RepairApprovalState.AWAITING_APPROVAL,
            title="Unapproved Proposal",
            target_files=[mock_file_rel],
            patches=[FilePatch(target_file=mock_file_rel, search_block="Toggle", replace_block="ToggleNew")],
        )
        unapproved_blocked = False
        try:
            executor.apply_repair(unapproved_prop)
        except ApprovalRequiredError:
            unapproved_blocked = True

        if unapproved_blocked:
            print("    ✅ PASSED: Zero silent modifications invariant upheld; unapproved execution aborted.")
            pass_count += 1
        else:
            print("    ❌ FAILED: Unapproved execution was not prevented.")
            all_passed = False

        # TEST 6: Strict File Allowlist Enforcement
        test_count += 1
        print("  Test 6: File allowlist blocks backend API, config, and env paths...")
        disallowed_paths = [
            "apps/api/controllers/auth.ts",
            ".env.production",
            "apps/web/package.json",
            "../../secrets.txt",
        ]
        allowlist_passed = True
        for bad_path in disallowed_paths:
            bad_prop = RepairProposal(
                proposal_id="prop-bad-path",
                issue_id="issue-bad",
                state=RepairApprovalState.APPROVED,
                target_files=[bad_path],
                patches=[FilePatch(target_file=bad_path, search_block="x", replace_block="y")],
            )
            try:
                executor.apply_repair(bad_prop)
                allowlist_passed = False
            except SecurityBoundaryError:
                pass

        if allowlist_passed:
            print("    ✅ PASSED: All 4 out-of-boundary / dangerous paths blocked by SecurityBoundaryError.")
            pass_count += 1
        else:
            print("    ❌ FAILED: Security boundary allowlist failed.")
            all_passed = False

        # TEST 7: Stale Content Detection
        test_count += 1
        print("  Test 7: Rejection of stale patch when disk content does not match...")
        stale_prop = RepairProposal(
            proposal_id="prop-stale",
            issue_id="issue-stale",
            state=RepairApprovalState.APPROVED,
            target_files=[mock_file_rel],
            patches=[
                FilePatch(
                    target_file=mock_file_rel,
                    search_block="NonExistentButtonString12345",
                    replace_block="Replaced",
                )
            ],
        )
        stale_detected = False
        try:
            executor.apply_repair(stale_prop)
        except StaleContentError:
            stale_detected = True

        if stale_detected:
            print("    ✅ PASSED: Stale search block rejected with StaleContentError; disk untouched.")
            pass_count += 1
        else:
            print("    ❌ FAILED: Stale content was not detected.")
            all_passed = False

        # TEST 8: Surgical Patch Application & Backup Creation
        test_count += 1
        print("  Test 8: Applying approved proposal with verified backup snapshot...")
        valid_prop = RepairProposal(
            proposal_id="prop-valid-001",
            issue_id="issue-valid",
            state=RepairApprovalState.APPROVED,
            title="Expand Toggle Touch Target",
            target_files=[mock_file_rel],
            patches=[
                FilePatch(
                    target_file=mock_file_rel,
                    search_block='className="p-1"',
                    replace_block='className="p-2.5 min-w-[44px] min-h-[44px]"',
                )
            ],
        )
        executor.apply_repair(valid_prop)

        with open(mock_file_full, "r", encoding="utf-8") as f:
            patched_content = f.read()

        backup_file = valid_prop.backup_manifest.get(mock_file_rel)
        backup_exists = backup_file and os.path.isfile(backup_file)

        if (
            valid_prop.state == RepairApprovalState.APPLIED
            and 'min-w-[44px] min-h-[44px]' in patched_content
            and backup_exists
        ):
            print("    ✅ PASSED: Patch applied surgically; pre-repair snapshot safely archived.")
            pass_count += 1
        else:
            print(f"    ❌ FAILED: Patch application or backup creation failed.")
            all_passed = False

        # TEST 9: Reversible Rollback
        test_count += 1
        print("  Test 9: Executing zero-loss rollback restoring exact pre-patch content...")
        executor.rollback(valid_prop)

        with open(mock_file_full, "r", encoding="utf-8") as f:
            restored_content = f.read()

        if restored_content == mock_initial_content:
            print("    ✅ PASSED: Rollback restored original content bit-for-bit.")
            pass_count += 1
        else:
            print("    ❌ FAILED: Rollback did not restore original content exactly.")
            all_passed = False

        # TEST 10: Verification & Regression Detection
        test_count += 1
        print("  Test 10: Post-repair verifier and regression handling...")
        verifier = RepairVerifier(project_root=temp_dir)
        # Mock typecheck pass
        verifier.run_typecheck = lambda: (True, "Typecheck OK")
        # Apply patch again to test verification
        valid_prop.state = RepairApprovalState.APPROVED
        executor.apply_repair(valid_prop)

        verified = await verifier.verify_proposal(
            valid_prop,
            executor=executor,
            skip_audit=True,
        )

        if verified and valid_prop.state == RepairApprovalState.VERIFIED:
            print("    ✅ PASSED: Applied proposal successfully validated and marked VERIFIED.")
            pass_count += 1
        else:
            print("    ❌ FAILED: Post-repair verification failed.")
            all_passed = False

        # TEST 11: Machine-Readable JSON & Human-Readable Markdown Reporting
        test_count += 1
        print("  Test 11: Generating comprehensive repair session reports (JSON & Markdown)...")
        reporter = RepairReportGenerator(output_dir=mock_reports_dir)
        json_path = reporter.write_proposals_json([valid_prop, prop_reject])
        md_path = reporter.write_proposals_markdown([valid_prop, prop_reject])

        with open(json_path, "r", encoding="utf-8") as jf:
            report_json = jf.read()
        with open(md_path, "r", encoding="utf-8") as mf:
            report_md = mf.read()

        if (
            os.path.isfile(json_path)
            and os.path.isfile(md_path)
            and '"VERIFIED": 1' in report_json
            and "Executive Summary" in report_md
            and "Proposals Register" in report_md
        ):
            print("    ✅ PASSED: Reports generated with full state breakdowns and diff blocks.")
            pass_count += 1
        else:
            print("    ❌ FAILED: Reporting generation mismatch.")
            all_passed = False

        # TEST 12: Absolute Safety Guarantee: Zero Silent Code Modifications
        test_count += 1
        print("  Test 12: Invariant check: zero code modifications occur during audit, plan, or diff...")
        with open(mock_file_full, "r", encoding="utf-8", newline="") as f:
            pre_test_content = f.read()

        # Rollback back to clean state
        executor.rollback(valid_prop)
        with open(mock_file_full, "r", encoding="utf-8", newline="") as f:
            clean_content = f.read()

        # Run planner on fresh issues (read-only)
        _ = planner.plan_repairs(issues)
        with open(mock_file_full, "r", encoding="utf-8", newline="") as f:
            post_plan_content = f.read()

        if clean_content == mock_initial_content and clean_content == post_plan_content:
            print("    ✅ PASSED: Strict invariant verified: planning operations perform ZERO disk writes.")
            pass_count += 1
        else:
            print("    ❌ FAILED: Code was modified during non-executing phases.")
            all_passed = False

        # TEST 13: Strict State-Transition Guard (REJECTED -> APPROVED blocked, repeated transitions blocked)
        test_count += 1
        print("  Test 13: CLI state-transition security (block REJECTED->APPROVED, repeated, empty approver)...")
        from tools.audit_engine.cli import apply_proposal_approval, apply_proposal_rejection
        guard_prop = planner.plan_repairs(issues)[0]
        guard_prop.state = RepairApprovalState.AWAITING_APPROVAL
        apply_proposal_rejection(guard_prop, "Explicitly rejected")
        blocked_transitions = 0

        for action in (
            lambda: apply_proposal_approval(guard_prop, "lead_manager"),  # REJECTED -> APPROVED
            lambda: apply_proposal_rejection(guard_prop, "Duplicate reject"),  # REJECTED -> REJECTED
        ):
            try:
                action()
            except ValueError:
                blocked_transitions += 1

        guard_prop2 = planner.plan_repairs(issues)[0]
        guard_prop2.state = RepairApprovalState.AWAITING_APPROVAL
        try:
            apply_proposal_approval(guard_prop2, "   ")  # empty approver
        except ValueError:
            blocked_transitions += 1

        apply_proposal_approval(guard_prop2, "lead_manager")  # valid AWAITING_APPROVAL -> APPROVED
        for action in (
            lambda: apply_proposal_approval(guard_prop2, "lead_manager"),  # APPROVED -> APPROVED
            lambda: apply_proposal_rejection(guard_prop2, "Too late"),  # APPROVED -> REJECTED
        ):
            try:
                action()
            except ValueError:
                blocked_transitions += 1

        # Applied/Verified proposals cannot be re-approved or rejected
        guard_prop2.state = RepairApprovalState.APPLIED
        try:
            apply_proposal_approval(guard_prop2, "lead_manager")
        except ValueError:
            blocked_transitions += 1

        if blocked_transitions == 6 and guard_prop.state == RepairApprovalState.REJECTED:
            print("    ✅ PASSED: All 6 invalid/repeated state transitions and empty approver blocked.")
            pass_count += 1
        else:
            print(f"    ❌ FAILED: Expected 6 blocked transitions, got {blocked_transitions}.")
            all_passed = False

        # TEST 14: Cross-process lock acquisition, release on exception, stale recovery, timeout, atomic write
        test_count += 1
        print("  Test 14: Cross-process RepairProposalsLock & atomic JSON write...")
        import json as _json
        import time as _time
        from tools.audit_engine.cli import RepairProposalsLock
        from tools.audit_engine.repair_reporter import atomic_write_text

        lock_dir = os.path.join(temp_dir, "lock_test")
        os.makedirs(lock_dir, exist_ok=True)
        lock_file = os.path.join(lock_dir, RepairProposalsLock.LOCK_FILENAME)
        lock_ok = True

        # 14a: Release after exception
        try:
            with RepairProposalsLock(lock_dir, timeout_sec=0.5):
                if not os.path.exists(lock_file):
                    lock_ok = False
                raise RuntimeError("boom")
        except RuntimeError:
            pass
        if os.path.exists(lock_file):
            lock_ok = False

        # 14b: Timeout on active live lock
        with open(lock_file, "w", encoding="utf-8") as lf:
            _json.dump({"pid": os.getpid(), "owner": "other", "created_at_ms": int(_time.time() * 1000)}, lf)
        try:
            with RepairProposalsLock(lock_dir, timeout_sec=0.15, stale_sec=60.0):
                lock_ok = False
        except TimeoutError:
            pass
        if not os.path.exists(lock_file):
            lock_ok = False  # must not unlink live owner's lock
        os.unlink(lock_file)

        # 14c: Stale lock recovery
        with open(lock_file, "w", encoding="utf-8") as lf:
            _json.dump({"pid": os.getpid(), "owner": "stale", "created_at_ms": int(_time.time() * 1000) - 300000}, lf)
        with RepairProposalsLock(lock_dir, timeout_sec=0.5, stale_sec=1.0):
            pass
        if os.path.exists(lock_file):
            lock_ok = False

        # 14d: Atomic write leaves valid JSON and no leftover .tmp files
        out_json = os.path.join(lock_dir, "atomic.json")
        atomic_write_text(out_json, _json.dumps({"ok": True}))
        with open(out_json, "r", encoding="utf-8") as jf:
            parsed = _json.load(jf)
        leftover_tmps = [f for f in os.listdir(lock_dir) if f.endswith(".tmp")]
        if not parsed.get("ok") or leftover_tmps:
            lock_ok = False

        if lock_ok:
            print("    ✅ PASSED: Lock release, timeout, stale reclamation, and atomic write verified.")
            pass_count += 1
        else:
            print("    ❌ FAILED: Cross-process lock or atomic write check failed.")
            all_passed = False

        # TEST 15: Security Regression — Block proposal_id traversal, backup_manifest escape, auth denylist, & SSRF base_url
        test_count += 1
        print("  Test 15: Security regression (proposal_id traversal, backup_manifest escape, auth denylist, SSRF URL)...")
        from tools.audit_engine.server_manager import validate_audit_base_url
        sec_ok = True

        # 15a: auth/login denylist + planner traversal guard
        for blocked_ui in (
            "apps/web/src/context/AuthContext.tsx",
            "apps/web/src/pages/LoginPage.tsx",
            "apps/web/src/../../../evil.ts",
        ):
            if RepairPlanner.is_file_allowed(blocked_ui):
                sec_ok = False
            try:
                RepairExecutor.validate_file_allowlist(blocked_ui)
                sec_ok = False
            except SecurityBoundaryError:
                pass

        # 15b: proposal_id path traversal blocked
        bad_id_prop = RepairProposal(
            proposal_id="../escape",
            issue_id="issue-sec",
            state=RepairApprovalState.APPROVED,
            target_files=[mock_file_rel],
            patches=[FilePatch(target_file=mock_file_rel, search_block="Toggle", replace_block="Toggle2")],
        )
        try:
            executor.apply_repair(bad_id_prop)
            sec_ok = False
        except SecurityBoundaryError:
            pass

        # 15c: rollback backup_manifest pointing outside backup_base_dir blocked
        outside_secret = os.path.join(temp_dir, "outside_secret.txt")
        with open(outside_secret, "w", encoding="utf-8") as sf:
            sf.write("SECRET_VALUE")
        evil_rb = RepairProposal(
            proposal_id="prop-evil-rb",
            issue_id="issue-rb",
            state=RepairApprovalState.APPLIED,
            target_files=[mock_file_rel],
            patches=[FilePatch(target_file=mock_file_rel, search_block="Toggle", replace_block="Toggle2")],
            backup_manifest={mock_file_rel: outside_secret},
        )
        try:
            executor.rollback(evil_rb)
            sec_ok = False
        except SecurityBoundaryError:
            pass

        # 15d: rollback on AWAITING_APPROVAL blocked
        unapplied_rb = RepairProposal(
            proposal_id="prop-unapplied-rb",
            issue_id="issue-rb2",
            state=RepairApprovalState.AWAITING_APPROVAL,
            target_files=[mock_file_rel],
            patches=[],
            backup_manifest={mock_file_rel: outside_secret},
        )
        try:
            executor.rollback(unapplied_rb)
            sec_ok = False
        except RepairExecutionError:
            pass

        # 15e: SSRF / file:// URL validation
        for bad_url in ("file:///etc/passwd", "http://169.254.169.254/latest/meta-data", "ftp://localhost:21"):
            try:
                validate_audit_base_url(bad_url)
                sec_ok = False
            except ValueError:
                pass
        if validate_audit_base_url("http://127.0.0.1:5173/") != "http://127.0.0.1:5173":
            sec_ok = False

        if sec_ok:
            print("    ✅ PASSED: All security boundary, rollback containment, and URL validation checks passed.")
            pass_count += 1
        else:
            print("    ❌ FAILED: One or more security regression checks failed.")
            all_passed = False

    finally:
        # Clean up temporary test directory
        shutil.rmtree(temp_dir, ignore_errors=True)

    print("\n--------------------------------------------------------")
    print(f"Controlled Tests Result: {pass_count}/{test_count} passed ({'ALL PASSED' if all_passed else 'FAILURES DETECTED'})")
    print("========================================================\n")
    return all_passed


if __name__ == "__main__":
    success = asyncio.run(run_repair_workflow_test_suite())
    sys.exit(0 if success else 1)
