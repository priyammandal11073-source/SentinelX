import os
import json
import uuid
from typing import List, Dict, Any, Optional
from datetime import datetime, timezone

from .models import (
    RepairApprovalState,
    RepairProposal,
    RepairSessionReport,
)


def atomic_write_text(filepath: str, content: str) -> None:
    """
    Atomically writes UTF-8 text to filepath using a same-directory temp file,
    fsync, and os.replace() so readers never observe partially written or corrupted files.
    """
    directory = os.path.dirname(os.path.abspath(filepath))
    os.makedirs(directory, exist_ok=True)
    tmp_path = os.path.join(
        directory,
        f".{os.path.basename(filepath)}.{os.getpid()}.{uuid.uuid4().hex[:8]}.tmp",
    )
    try:
        with open(tmp_path, "w", encoding="utf-8", newline="") as f:
            f.write(content)
            f.flush()
            os.fsync(f.fileno())
        os.replace(tmp_path, filepath)
    except Exception:
        try:
            if os.path.exists(tmp_path):
                os.unlink(tmp_path)
        except OSError:
            pass
        raise


class RepairReportGenerator:
    """Generates machine-readable JSON and human-readable Markdown reports for UI self-repair proposals,
    approvals, patch diffs, execution logs, and post-repair verification."""

    STATE_BADGES = {
        RepairApprovalState.DETECTED: "🔍 DETECTED",
        RepairApprovalState.CLASSIFIED: "📋 CLASSIFIED",
        RepairApprovalState.PROPOSED: "💡 PROPOSED",
        RepairApprovalState.AWAITING_APPROVAL: "⏳ AWAITING APPROVAL",
        RepairApprovalState.APPROVED: "✅ APPROVED",
        RepairApprovalState.REJECTED: "❌ REJECTED",
        RepairApprovalState.APPLIED: "🔧 APPLIED",
        RepairApprovalState.VERIFIED: "🎉 VERIFIED",
        RepairApprovalState.FAILED: "💥 FAILED",
        RepairApprovalState.NEEDS_MANUAL_REVIEW: "⚠️ MANUAL REVIEW",
    }

    def __init__(self, output_dir: Optional[str] = None):
        self.output_dir = os.path.abspath(
            output_dir
            or os.path.join(os.path.dirname(__file__), "..", "..", "reports", "ui-audit")
        )
        os.makedirs(self.output_dir, exist_ok=True)

    def write_proposals_json(
        self, proposals: List[RepairProposal], filename: str = "repair-proposals.json"
    ) -> str:
        """Writes proposals list to JSON file and updates latest-repairs.json."""
        filepath = os.path.join(self.output_dir, filename)
        latest_path = os.path.join(self.output_dir, "latest-repairs.json")

        payload = {
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "total_proposals": len(proposals),
            "state_counts": self._count_states(proposals),
            "proposals": [p.to_dict() for p in proposals],
        }

        serialized = json.dumps(payload, indent=2)
        atomic_write_text(filepath, serialized)
        atomic_write_text(latest_path, serialized)

        return filepath

    def write_proposals_markdown(
        self,
        proposals: List[RepairProposal],
        filename: str = "repair-proposals.md",
        title: str = "SentinelX UI Self-Repair Proposals & Verification",
    ) -> str:
        """Writes detailed human-readable Markdown report with diff previews and safety records."""
        filepath = os.path.join(self.output_dir, filename)
        latest_path = os.path.join(self.output_dir, "latest-repairs.md")

        content = self._render_markdown(proposals, title)

        atomic_write_text(filepath, content)
        atomic_write_text(latest_path, content)

        return filepath

    def _count_states(self, proposals: List[RepairProposal]) -> Dict[str, int]:
        counts: Dict[str, int] = {}
        for p in proposals:
            state_val = p.state.value if hasattr(p.state, "value") else str(p.state)
            counts[state_val] = counts.get(state_val, 0) + 1
        return counts

    def _render_markdown(self, proposals: List[RepairProposal], title: str) -> str:
        state_counts = self._count_states(proposals)
        timestamp = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")

        verified_cnt = state_counts.get(RepairApprovalState.VERIFIED.value, 0)
        applied_cnt = state_counts.get(RepairApprovalState.APPLIED.value, 0)
        approved_cnt = state_counts.get(RepairApprovalState.APPROVED.value, 0)
        awaiting_cnt = state_counts.get(RepairApprovalState.AWAITING_APPROVAL.value, 0)
        manual_cnt = state_counts.get(RepairApprovalState.NEEDS_MANUAL_REVIEW.value, 0)
        failed_cnt = state_counts.get(RepairApprovalState.FAILED.value, 0)
        rejected_cnt = state_counts.get(RepairApprovalState.REJECTED.value, 0)

        lines = [
            f"# 🛠️ {title}",
            "",
            f"**Generated:** `{timestamp}` | **Total Proposals:** `{len(proposals)}`",
            "",
            "---",
            "",
            "## 1. Executive Summary & Safety Gates",
            "",
            "The SentinelX UI Self-Repair Engine enforces an explicit human-in-the-loop state machine. "
            "**Source code is never modified silently or automatically.** Every candidate patch requires "
            "cryptographic content hashing, file allowlist validation, and explicit developer sign-off.",
            "",
            "| Approval State | Count | Description |",
            "| :--- | :---: | :--- |",
            f"| 🎉 **VERIFIED** | `{verified_cnt}` | Applied and validated via TypeScript typecheck & targeted re-audit |",
            f"| 🔧 **APPLIED** | `{applied_cnt}` | Safely applied to disk with active backup snapshot |",
            f"| ✅ **APPROVED** | `{approved_cnt}` | Signed off by developer, queued for safe application |",
            f"| ⏳ **AWAITING APPROVAL** | `{awaiting_cnt}` | Candidate patch generated, awaiting explicit developer approval |",
            f"| ⚠️ **NEEDS MANUAL REVIEW** | `{manual_cnt}` | Complex or uncertain root cause requiring manual investigation |",
            f"| ❌ **REJECTED** | `{rejected_cnt}` | Rejected by developer with recorded rationale |",
            f"| 💥 **FAILED** | `{failed_cnt}` | Application or verification failed (rolled back) |",
            "",
            "### Safety & Guardrails Enforcement",
            "- **Allowlist Scope:** Strictly restricted to `apps/web/src/**/*.{tsx,ts,css}`.",
            "- **Denylist Enforcement:** Rejects `apps/api/**`, `.env*`, `auth`, `token`, `secret`, `jwt`, `tsconfig`, and `package.json`.",
            "- **Content Integrity:** SHA-256 cryptographic hash computed per proposal. Any modification invalidates approval.",
            "- **Automatic Backups:** Pre-patch copies stored in `reports/ui-audit/backups/<proposal_id>/` for instant zero-loss rollback.",
            "",
            "---",
            "",
            "## 2. Proposals Register",
            "",
            "| ID | State | Title | Target File | Routes |",
            "| :--- | :--- | :--- | :--- | :--- |",
        ]

        for p in proposals:
            badge = self.STATE_BADGES.get(p.state, str(p.state))
            target = p.target_files[0] if p.target_files else "N/A"
            route = p.affected_routes[0] if p.affected_routes else "N/A"
            lines.append(f"| `{p.proposal_id}` | {badge} | {p.title} | `{target}` | `{route}` |")

        lines.extend([
            "",
            "---",
            "",
            "## 3. Proposal Details, Diffs & Verification Logs",
            "",
        ])

        for p in proposals:
            badge = self.STATE_BADGES.get(p.state, str(p.state))
            lines.extend([
                f"### `{p.proposal_id}` — {p.title}",
                "",
                f"- **Current State:** **{badge}**",
                f"- **Linked Audit Issue:** `{p.issue_id or 'N/A'}`",
                f"- **Target Files:** {', '.join(f'`{f}`' for f in p.target_files) if p.target_files else 'None'}",
                f"- **Affected Routes:** {', '.join(f'`{r}`' for r in p.affected_routes) if p.affected_routes else 'None'}",
                f"- **Content Hash (SHA-256):** `{p.content_hash or 'N/A'}`",
            ])

            if p.approved_by:
                lines.append(f"- **Approved By:** `{p.approved_by}` at `{p.approved_at}`")
            if p.rejection_reason:
                lines.append(f"- **Rejection Reason:** {p.rejection_reason}")
            if p.applied_at:
                lines.append(f"- **Applied At:** `{p.applied_at}`")
            if p.verified_at:
                lines.append(f"- **Verified At:** `{p.verified_at}`")

            lines.extend([
                "",
                f"**Problem Statement:**  \n{p.problem_statement}",
                "",
                f"**Root Cause:**  \n{p.root_cause}",
                "",
                f"**Proposed Solution:**  \n{p.proposed_solution}",
                "",
                f"**Expected Behavior:**  \n{p.expected_behavior}",
                "",
                f"**Risks & Side Effects:**  \n{p.risks_and_side_effects}",
                "",
            ])

            if p.diff_preview:
                lines.extend([
                    "**Proposed Unified Diff:**",
                    "```diff",
                    p.diff_preview.strip(),
                    "```",
                    "",
                ])

            if p.verification_log:
                lines.extend([
                    "**Verification Audit Trail:**",
                    "```text",
                    "\n".join(p.verification_log),
                    "```",
                    "",
                ])

            lines.append("---")
            lines.append("")

        return "\n".join(lines)
