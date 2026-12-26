import os
import shutil
import subprocess
import asyncio
from typing import Optional, List, Dict, Any, Tuple
from datetime import datetime, timezone

from .models import (
    RepairApprovalState,
    RepairProposal,
    AuditRouteConfig,
    AuditViewport,
    ThemeMode,
    AuditSeverity,
)
from .config import ROUTES, VIEWPORTS, THEMES
from .repair_executor import RepairExecutor


class RepairVerifier:
    """Verifies applied UI repairs by executing frontend type checks, targeted route re-audits,
    and regression detection. Transitions verified proposals to VERIFIED or triggers safety rollback on failure."""

    def __init__(self, project_root: Optional[str] = None):
        self.project_root = os.path.abspath(
            project_root or os.path.join(os.path.dirname(__file__), "..", "..")
        )

    def run_typecheck(self) -> Tuple[bool, str]:
        """Runs the frontend TypeScript type check to confirm zero compiler errors or interface breaks."""
        try:
            npm_bin = shutil.which("npm") or ("npm.cmd" if os.name == "nt" else "npm")
            cmd = [npm_bin, "run", "typecheck:web"]
            result = subprocess.run(
                cmd,
                cwd=self.project_root,
                capture_output=True,
                text=True,
                shell=False,
                timeout=60,
            )
            success = result.returncode == 0
            output = result.stdout if success else f"{result.stdout}\n{result.stderr}"
            return success, output.strip()
        except Exception as e:
            return False, f"Typecheck execution exception: {str(e)}"

    async def run_targeted_audit(
        self, proposal: RepairProposal, engine: Any
    ) -> Tuple[bool, List[str], List[str]]:
        """Executes a targeted UI audit strictly across the proposal's affected routes and viewports."""
        affected_paths = set(proposal.affected_routes or [])
        target_routes = [r for r in ROUTES if r.path in affected_paths]
        if not target_routes:
            target_routes = [r for r in ROUTES if r.path == "/dashboard"]

        # Run targeted audit on routes
        try:
            report = await engine.run_audit(
                routes=target_routes,
                viewports=VIEWPORTS[:2],  # Desktop + Laptop for quick verification
                themes=THEMES[:1],       # Primary theme
            )
        except Exception as e:
            return False, [f"Audit execution exception: {str(e)}"], []

        # Analyze post-repair findings
        remaining_target_issues = []
        new_regressions = []

        for issue in report.issues:
            # Check if original issue is still present
            if (
                issue.id == proposal.issue_id
                or issue.title.lower() in proposal.title.lower()
                or (proposal.issue_id and proposal.issue_id in issue.id)
            ):
                remaining_target_issues.append(f"{issue.title} on {issue.route}")

            # Check for newly introduced CRITICAL or HIGH severity issues
            if issue.severity in (AuditSeverity.CRITICAL, AuditSeverity.HIGH):
                new_regressions.append(f"[{issue.severity.value}] {issue.title} on {issue.route}")

        success = len(remaining_target_issues) == 0 and len(new_regressions) == 0
        return success, remaining_target_issues, new_regressions

    async def verify_proposal(
        self,
        proposal: RepairProposal,
        engine: Optional[Any] = None,
        executor: Optional[RepairExecutor] = None,
        auto_rollback_on_failure: bool = False,
        skip_audit: bool = False,
    ) -> bool:
        """Executes the complete verification suite for an applied repair proposal."""
        now_iso = datetime.now(timezone.utc).isoformat()
        if proposal.state != RepairApprovalState.APPLIED:
            proposal.verification_log.append(
                f"[{now_iso}] Verification aborted: proposal state is '{proposal.state.value}', expected 'APPLIED'."
            )
            return False

        proposal.verification_log.append(
            f"[{now_iso}] Starting post-repair verification for '{proposal.proposal_id}'..."
        )

        # 1. Typecheck Check
        typecheck_ok, typecheck_out = self.run_typecheck()
        now_iso = datetime.now(timezone.utc).isoformat()
        if not typecheck_ok:
            error_msg = f"Typecheck failed post-repair:\n{typecheck_out[:400]}"
            proposal.verification_log.append(f"[{now_iso}] ❌ {error_msg}")
            proposal.state = RepairApprovalState.FAILED
            if auto_rollback_on_failure and executor:
                proposal.verification_log.append("Auto-rollback triggered due to typecheck failure.")
                executor.rollback(proposal, target_state=RepairApprovalState.FAILED)
            return False

        proposal.verification_log.append(f"[{now_iso}] ✅ Typecheck passed cleanly.")

        # 2. Targeted Audit Check (if engine supplied and not skipped)
        if engine and not skip_audit and proposal.affected_routes:
            audit_ok, remaining, regressions = await self.run_targeted_audit(proposal, engine)
            now_iso = datetime.now(timezone.utc).isoformat()
            if not audit_ok:
                failure_reasons = []
                if remaining:
                    failure_reasons.append(f"Target defect persists: {'; '.join(remaining)}")
                if regressions:
                    failure_reasons.append(f"Regressions introduced: {'; '.join(regressions)}")

                reason_text = " | ".join(failure_reasons)
                proposal.verification_log.append(f"[{now_iso}] ❌ {reason_text}")
                proposal.state = RepairApprovalState.FAILED
                if auto_rollback_on_failure and executor:
                    proposal.verification_log.append("Auto-rollback triggered due to audit regression.")
                    executor.rollback(proposal, target_state=RepairApprovalState.FAILED)
                return False

            proposal.verification_log.append(
                f"[{now_iso}] ✅ Targeted audit passed: defect resolved, 0 regressions."
            )

        # 3. Mark as Verified
        now_iso = datetime.now(timezone.utc).isoformat()
        proposal.state = RepairApprovalState.VERIFIED
        proposal.verified_at = now_iso
        proposal.verification_log.append(
            f"[{now_iso}] 🎉 Proposal '{proposal.proposal_id}' successfully VERIFIED."
        )
        return True
