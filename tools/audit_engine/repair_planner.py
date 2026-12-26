import os
import re
import json
import difflib
import hashlib
from typing import List, Dict, Optional, Tuple, Any
from datetime import datetime, timezone

from .models import (
    AuditIssue,
    AuditCategory,
    AuditSeverity,
    IssueClassification,
    ComponentConfidence,
    RepairApprovalState,
    FilePatch,
    RepairProposal,
)

# Relative component mapping to repository source files
COMPONENT_FILE_MAP: Dict[str, str] = {
    "Sidebar.tsx": "apps/web/src/components/layout/Sidebar.tsx",
    "TopBar.tsx": "apps/web/src/components/layout/TopBar.tsx",
    "AppShell.tsx": "apps/web/src/components/layout/AppShell.tsx",
    "TableScrollContainer.tsx": "apps/web/src/components/common/TableScrollContainer.tsx",
    "TimeFilter.tsx": "apps/web/src/components/common/TimeFilter.tsx",
    "LoginPage.tsx": "apps/web/src/pages/LoginPage.tsx",
    "DashboardPage.tsx": "apps/web/src/pages/DashboardPage.tsx",
    "AlertsPage.tsx": "apps/web/src/pages/AlertsPage.tsx",
    "IncidentsPage.tsx": "apps/web/src/pages/IncidentsPage.tsx",
    "EndpointsPage.tsx": "apps/web/src/pages/EndpointsPage.tsx",
    "LogSourcesPage.tsx": "apps/web/src/pages/LogSourcesPage.tsx",
    "ThreatIntelPage.tsx": "apps/web/src/pages/ThreatIntelPage.tsx",
    "DetectionRulesPage.tsx": "apps/web/src/pages/DetectionRulesPage.tsx",
    "EventsPage.tsx": "apps/web/src/pages/EventsPage.tsx",
    "PlaybooksPage.tsx": "apps/web/src/pages/PlaybooksPage.tsx",
    "ReportsPage.tsx": "apps/web/src/pages/ReportsCompliancePage.tsx",
    "ReportsCompliancePage.tsx": "apps/web/src/pages/ReportsCompliancePage.tsx",
    "SystemAdminPage.tsx": "apps/web/src/pages/SystemAdminPage.tsx",
    "SettingsPage.tsx": "apps/web/src/pages/SettingsPage.tsx",
    "MitreAttackPage.tsx": "apps/web/src/pages/MitreAttackPage.tsx",
}

# Strict file safety rules
ALLOWED_PREFIX = "apps/web/src/"
ALLOWED_EXTENSIONS = {".tsx", ".ts", ".css"}
FORBIDDEN_PATTERNS = [
    re.compile(r"apps[\\/]api", re.IGNORECASE),
    re.compile(r"\.env", re.IGNORECASE),
    re.compile(r"(?:^|[\\/._-])auth", re.IGNORECASE),
    re.compile(r"(?:^|[\\/._-])login", re.IGNORECASE),
    re.compile(r"token", re.IGNORECASE),
    re.compile(r"secret", re.IGNORECASE),
    re.compile(r"password", re.IGNORECASE),
    re.compile(r"credential", re.IGNORECASE),
    re.compile(r"jwt", re.IGNORECASE),
    re.compile(r"node_modules", re.IGNORECASE),
    re.compile(r"package\.json", re.IGNORECASE),
    re.compile(r"tsconfig", re.IGNORECASE),
]


class RepairPlanner:
    """Ingests deduplicated audit issues, inspects root causes, verifies safety boundaries,
    and produces structured, human-approvable repair proposals with exact diff previews."""

    def __init__(self, project_root: Optional[str] = None):
        self.project_root = os.path.abspath(
            project_root or os.path.join(os.path.dirname(__file__), "..", "..")
        )

    @classmethod
    def is_file_allowed(cls, relative_path: str) -> bool:
        """Enforces that a target file is strictly inside the approved frontend UI allowlist."""
        norm = relative_path.replace("\\", "/")
        if ".." in norm or os.path.isabs(norm):
            return False
        if not norm.startswith(ALLOWED_PREFIX):
            return False
        ext = os.path.splitext(norm)[1].lower()
        if ext not in ALLOWED_EXTENSIONS:
            return False
        for pattern in FORBIDDEN_PATTERNS:
            if pattern.search(norm):
                return False
        return True

    def resolve_component_path(self, component_name: Optional[str]) -> Optional[str]:
        """Resolves component name to repository relative path if mapped."""
        if not component_name:
            return None
        return COMPONENT_FILE_MAP.get(component_name)

    def plan_repairs(self, issues: List[AuditIssue]) -> List[RepairProposal]:
        """Processes audit issues and generates concrete, deduplicated repair proposals."""
        proposals: List[RepairProposal] = []
        seen_proposals: Dict[str, RepairProposal] = {}

        for issue in issues:
            # 1. Skip false positives entirely
            if issue.classification == IssueClassification.FALSE_POSITIVE:
                continue

            proposal = self._generate_proposal_for_issue(issue)
            if not proposal:
                continue

            # Deduplication key based on root cause / target files / patches
            patch_keys = tuple((p.target_file, p.search_block) for p in proposal.patches)
            dedup_key = f"{proposal.title}_{sorted(proposal.target_files)}_{patch_keys}"
            if dedup_key in seen_proposals:
                existing = seen_proposals[dedup_key]
                for r in proposal.affected_routes:
                    if r not in existing.affected_routes:
                        existing.affected_routes.append(r)
                for vp in proposal.affected_viewports:
                    if vp not in existing.affected_viewports:
                        existing.affected_viewports.append(vp)
                continue

            seen_proposals[dedup_key] = proposal
            proposals.append(proposal)

        return proposals

    def _generate_proposal_for_issue(self, issue: AuditIssue) -> Optional[RepairProposal]:
        """Evaluates an individual issue and synthesizes a structured RepairProposal."""
        rel_file = self.resolve_component_path(issue.component)

        # Generate a deterministic proposal ID using SHA-256 (independent of PYTHONHASHSEED)
        id_slug = re.sub(r"[^a-zA-Z0-9]+", "-", issue.title.lower()).strip("-")[:32]
        comp_slug = (issue.component or "unknown").replace(".tsx", "").replace(".ts", "").lower()
        stable_hash = hashlib.sha256((issue.id or "").encode("utf-8")).hexdigest()[:6]
        proposal_id = f"prop-{comp_slug}-{id_slug}-{stable_hash}"

        # If file is unknown or outside allowlist, propose as manual review
        if not rel_file or not self.is_file_allowed(rel_file):
            return RepairProposal(
                proposal_id=proposal_id,
                issue_id=issue.id,
                state=RepairApprovalState.NEEDS_MANUAL_REVIEW,
                title=f"Manual Investigation Required: {issue.title}",
                problem_statement=issue.description,
                root_cause=(
                    f"Component '{issue.component}' could not be definitively mapped to an allowed "
                    "UI source file under apps/web/src/."
                ),
                proposed_solution=(
                    "Developer should manually inspect the affected routes and locate the offending DOM elements."
                ),
                target_files=[rel_file] if rel_file else [],
                patches=[],
                expected_behavior="Target element conforms to UI guidelines after manual review.",
                risks_and_side_effects="Manual code modification required; verify via typecheck.",
                validation_commands=["npm run typecheck:web"],
                affected_routes=issue.affected_routes or [issue.route],
                affected_viewports=issue.affected_viewports or [],
            )

        full_path = os.path.join(self.project_root, rel_file)
        if not os.path.exists(full_path):
            return RepairProposal(
                proposal_id=proposal_id,
                issue_id=issue.id,
                state=RepairApprovalState.NEEDS_MANUAL_REVIEW,
                title=f"Target File Missing: {issue.title}",
                problem_statement=issue.description,
                root_cause=f"File {rel_file} does not exist on disk.",
                proposed_solution="Verify component file existence and path mapping.",
                target_files=[rel_file],
                patches=[],
                affected_routes=issue.affected_routes or [issue.route],
                affected_viewports=issue.affected_viewports or [],
            )

        # Attempt to synthesize mechanical patch candidates based on issue type
        patches: List[FilePatch] = []
        problem_statement = issue.description
        root_cause = ""
        proposed_solution = ""
        expected_behavior = ""
        risks = ""

        try:
            with open(full_path, "r", encoding="utf-8") as f:
                content = f.read()
        except Exception as e:
            content = ""

        # PATTERN 1: Missing Accessible Control Name (A11y / WCAG 4.1.2)
        if (
            "button-name" in issue.id.lower()
            or "accessible name" in issue.title.lower()
            or "aria-label" in issue.remediation.lower()
        ):
            root_cause = "Interactive button or icon link lacks accessible text label for screen readers."
            proposed_solution = f"Add descriptive aria-label to interactive control in {os.path.basename(rel_file)}."
            expected_behavior = "Screen readers announce the purpose of the control clearly."
            risks = "None; pure accessibility attribute addition with no layout impact."

            # Find matching button pattern in file
            match = self._find_accessible_name_patch(content, rel_file, issue)
            if match:
                patches.append(match)

        # PATTERN 2: Undersized Touch Target (<24px or <44px)
        elif "touch target" in issue.title.lower() or "target size" in issue.title.lower():
            root_cause = f"Control dimensions fail touch target minimums ({issue.wcag_criterion or 'WCAG 2.5.8/2.5.5'})."
            proposed_solution = (
                f"Expand control dimensions in {os.path.basename(rel_file)} with min-w-[44px] min-h-[44px] "
                "or appropriate touch padding."
            )
            expected_behavior = "Target meets touch guidelines without causing layout displacement."
            risks = "Verify surrounding flex container does not clip or reflow unexpectedly."

            match = self._find_touch_target_patch(content, rel_file, issue)
            if match:
                patches.append(match)

        # PATTERN 3: Missing Table Scroll Wrapper
        elif "table" in issue.title.lower() and "overflow" in issue.title.lower():
            root_cause = "Raw <table> element rendered without responsive horizontal scroll container."
            proposed_solution = "Wrap table in <TableScrollContainer> component."
            expected_behavior = "Table scrolls smoothly on narrow viewports with visual indicators."
            risks = "Ensure TableScrollContainer is imported correctly."

            match = self._find_table_scroll_patch(content, rel_file)
            if match:
                patches.append(match)

        # PATTERN 4: Sidebar collision / layout overlap
        elif "overlapping" in issue.title.lower() and "sidebar" in rel_file.lower():
            root_cause = "Sidebar footer element collides with lower navigation item on constrained heights."
            proposed_solution = "Refactor sidebar navigation to use flex-1 min-h-0 overflow-y-auto."
            expected_behavior = "Sidebar navigation scrolls independently and never overlaps footer."
            risks = "Check desktop collapse/expand animation smoothness."

            # If already resolved in code, no patch is needed or mark resolved
            if "overflow-y-auto" in content and "flex-1" in content:
                # Already implemented in Sprint 7
                root_cause = "Previously verified and remediated in Sprint 7."

        # If no mechanical patch could be safely constructed, mark for manual review
        if not patches:
            return RepairProposal(
                proposal_id=proposal_id,
                issue_id=issue.id,
                state=RepairApprovalState.NEEDS_MANUAL_REVIEW,
                title=f"Manual Fix Required: {issue.title}",
                problem_statement=problem_statement,
                root_cause=root_cause or f"Complex or contextual defect in {rel_file}.",
                proposed_solution=proposed_solution or issue.remediation or "Manual developer intervention required.",
                target_files=[rel_file],
                patches=[],
                diff_preview="No automated patch generated. Manual developer review required.",
                expected_behavior=expected_behavior or "Defect resolved according to design guidelines.",
                risks_and_side_effects=risks or "Requires manual testing and review.",
                validation_commands=["npm run typecheck:web"],
                affected_routes=issue.affected_routes or [issue.route],
                affected_viewports=issue.affected_viewports or [],
            )

        # Generate unified diff preview
        diff_lines = self._generate_diff_preview(content, rel_file, patches)

        proposal = RepairProposal(
            proposal_id=proposal_id,
            issue_id=issue.id,
            state=RepairApprovalState.AWAITING_APPROVAL,
            title=f"Repair Proposal: {issue.title}",
            problem_statement=problem_statement,
            root_cause=root_cause,
            proposed_solution=proposed_solution,
            target_files=[rel_file],
            patches=patches,
            diff_preview=diff_lines,
            expected_behavior=expected_behavior,
            risks_and_side_effects=risks,
            validation_commands=[
                "npm run typecheck:web",
                f"python tools/audit_engine/cli.py --route {issue.route}",
            ],
            affected_routes=issue.affected_routes or [issue.route],
            affected_viewports=issue.affected_viewports or [],
        )

        # Calculate and store cryptographic content hash
        proposal.content_hash = proposal.compute_content_hash()
        return proposal

    def _find_accessible_name_patch(
        self, content: str, rel_file: str, issue: AuditIssue
    ) -> Optional[FilePatch]:
        """Surgically finds an unlabelled button in content and drafts an aria-label addition."""
        # Find buttons without aria-label or title
        button_pattern = re.compile(r"(<button\b(?![^>]*\b(aria-label|title)=)[^>]*>)", re.MULTILINE)
        for match in button_pattern.finditer(content):
            original_tag = match.group(1)
            # Derive sensible label from issue or component
            label = "Action"
            if "expand" in issue.description.lower():
                label = "Expand Sidebar"
            elif "collapse" in issue.description.lower():
                label = "Collapse Sidebar"
            elif "notification" in issue.description.lower():
                label = "Notifications"
            elif "theme" in issue.description.lower():
                label = "Toggle theme"
            elif "filter" in issue.description.lower():
                label = "Filter selection"

            # Insert aria-label into tag
            replacement_tag = original_tag.replace("<button", f'<button aria-label="{label}"', 1)
            return FilePatch(
                target_file=rel_file,
                search_block=original_tag,
                replace_block=replacement_tag,
            )
        return None

    def _find_touch_target_patch(
        self, content: str, rel_file: str, issue: AuditIssue
    ) -> Optional[FilePatch]:
        """Surgically adjusts small dimension classes on buttons/links to ensure compliant touch target."""
        # Search specifically within <button ...> or <a ...> tags
        tag_pattern = re.compile(r"(<(?:button|a)\b[^>]*className=\"([^\"]*)\"[^>]*>)", re.MULTILINE)
        for tag_match in tag_pattern.finditer(content):
            full_tag = tag_match.group(1)
            class_str = tag_match.group(2)
            # Check for undersized classes on this specific interactive tag
            for pat, repl in [
                (r"(^|\s)p-1(\s|$)", r"\1p-2.5 min-w-[44px] min-h-[44px]\2"),
                (r"(^|\s)w-6 h-6(\s|$)", r"\1w-6 h-6 p-2.5 min-w-[44px] min-h-[44px]\2"),
                (r"(^|\s)w-7 h-7(\s|$)", r"\1w-7 h-7 p-2 min-w-[44px] min-h-[44px]\2"),
                (r"(^|\s)w-8 h-8(\s|$)", r"\1w-8 h-8 min-w-[44px] min-h-[44px]\2"),
            ]:
                if re.search(pat, class_str):
                    new_classes = re.sub(pat, repl, class_str)
                    new_tag = full_tag.replace(f'className="{class_str}"', f'className="{new_classes}"')
                    return FilePatch(
                        target_file=rel_file,
                        search_block=full_tag,
                        replace_block=new_tag,
                    )
        return None

    def _find_table_scroll_patch(self, content: str, rel_file: str) -> Optional[FilePatch]:
        """Wraps an unwrapped table in TableScrollContainer when already imported."""
        if "<TableScrollContainer" in content:
            return None
        if "TableScrollContainer" not in content:
            # Avoid generating a patch that fails TypeScript compilation due to missing import
            return None
        table_pattern = re.compile(r"(\s*)(<table\b[^>]*>[\s\S]*?</table>)", re.MULTILINE)
        match = table_pattern.search(content)
        if match:
            indent = match.group(1)
            raw_table = match.group(2)
            wrapped = f"{indent}<TableScrollContainer>\n{indent}  {raw_table}\n{indent}</TableScrollContainer>"
            return FilePatch(
                target_file=rel_file,
                search_block=raw_table,
                replace_block=wrapped,
            )
        return None

    def _generate_diff_preview(
        self, original_content: str, rel_file: str, patches: List[FilePatch]
    ) -> str:
        """Simulates patch application on original content and generates a standard unified diff."""
        modified_content = original_content
        for patch in patches:
            if patch.search_block in modified_content:
                modified_content = modified_content.replace(
                    patch.search_block, patch.replace_block, 1
                )

        orig_lines = original_content.splitlines(keepends=True)
        mod_lines = modified_content.splitlines(keepends=True)

        diff = difflib.unified_diff(
            orig_lines,
            mod_lines,
            fromfile=f"a/{rel_file}",
            tofile=f"b/{rel_file}",
            n=3,
        )
        return "".join(diff)
