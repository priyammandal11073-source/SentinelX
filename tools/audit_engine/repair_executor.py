import os
import re
import shutil
import hashlib
from typing import Dict, List, Optional
from datetime import datetime, timezone

from .models import (
    RepairApprovalState,
    RepairProposal,
    FilePatch,
)


class RepairExecutionError(Exception):
    """Base exception for repair execution errors."""
    pass


class ApprovalRequiredError(RepairExecutionError):
    """Raised when an attempt is made to apply a proposal without explicit developer approval."""
    pass


class ContentHashMismatchError(RepairExecutionError):
    """Raised when proposal content has been modified after approval, invalidating integrity."""
    pass


class SecurityBoundaryError(RepairExecutionError):
    """Raised when a proposal attempts to touch files outside the approved UI allowlist."""
    pass


class StaleContentError(RepairExecutionError):
    """Raised when disk file contents do not match expected search blocks (stale proposal)."""
    pass


class RepairExecutor:
    """Safe, controlled repair executor. Applies approved code modifications with strict
    pre-flight integrity checks, file allowlisting, automatic backups, and reversible rollback."""

    ALLOWED_PREFIX = "apps/web/src/"
    ALLOWED_EXTENSIONS = {".tsx", ".ts", ".css"}
    FORBIDDEN_PATTERNS = [
        re.compile(r"apps[\\/]api", re.IGNORECASE),
        re.compile(r"\.env", re.IGNORECASE),
        re.compile(r"token", re.IGNORECASE),
        re.compile(r"secret", re.IGNORECASE),
        re.compile(r"password", re.IGNORECASE),
        re.compile(r"credential", re.IGNORECASE),
        re.compile(r"jwt", re.IGNORECASE),
        re.compile(r"node_modules", re.IGNORECASE),
        re.compile(r"package\.json", re.IGNORECASE),
        re.compile(r"tsconfig", re.IGNORECASE),
    ]

    def __init__(self, project_root: Optional[str] = None, backup_base_dir: Optional[str] = None):
        self.project_root = os.path.abspath(
            project_root or os.path.join(os.path.dirname(__file__), "..", "..")
        )
        self.backup_base_dir = os.path.abspath(
            backup_base_dir
            or os.path.join(self.project_root, "reports", "ui-audit", "backups")
        )

    @classmethod
    def validate_file_allowlist(cls, relative_path: str) -> None:
        """Verifies that a target file strictly adheres to the UI allowlist."""
        norm = relative_path.replace("\\", "/")
        if ".." in norm or os.path.isabs(norm):
            raise SecurityBoundaryError(f"Path traversal or absolute path disallowed: {relative_path}")

        if not norm.startswith(cls.ALLOWED_PREFIX):
            raise SecurityBoundaryError(
                f"File '{relative_path}' is outside allowed frontend directory '{cls.ALLOWED_PREFIX}'"
            )

        ext = os.path.splitext(norm)[1].lower()
        if ext not in cls.ALLOWED_EXTENSIONS:
            raise SecurityBoundaryError(
                f"File extension '{ext}' not in allowed set: {cls.ALLOWED_EXTENSIONS}"
            )

        for pat in cls.FORBIDDEN_PATTERNS:
            if pat.search(norm):
                raise SecurityBoundaryError(
                    f"File '{relative_path}' violates security boundary pattern: {pat.pattern}"
                )

    def validate_proposal_safety(self, proposal: RepairProposal) -> None:
        """Runs complete pre-flight validation on proposal approval, content integrity, and boundaries."""
        # 1. Approval Gate
        if proposal.state != RepairApprovalState.APPROVED:
            raise ApprovalRequiredError(
                f"Cannot apply proposal '{proposal.proposal_id}' in state '{proposal.state.value}'. "
                "Explicit human approval (state=APPROVED) is strictly required."
            )

        # 2. Content Hash Verification
        if not proposal.verify_content_hash():
            raise ContentHashMismatchError(
                f"Content hash verification failed for proposal '{proposal.proposal_id}'. "
                "Proposal patch contents have been altered since creation or approval."
            )

        # 3. File Allowlist on Target Files
        if not proposal.target_files:
            raise SecurityBoundaryError("Proposal specifies no target files.")

        for fpath in proposal.target_files:
            self.validate_file_allowlist(fpath)

        for patch in proposal.patches:
            self.validate_file_allowlist(patch.target_file)

    def apply_repair(self, proposal: RepairProposal) -> bool:
        """Safely applies an approved repair proposal after creating verified backups."""
        # Step 1: Pre-flight safety validation
        self.validate_proposal_safety(proposal)

        # Step 2: Pre-patch content verification on disk
        file_contents: Dict[str, str] = {}
        for patch in proposal.patches:
            full_path = os.path.join(self.project_root, patch.target_file)
            if not os.path.isfile(full_path):
                raise StaleContentError(f"Target file does not exist: {patch.target_file}")

            with open(full_path, "r", encoding="utf-8", newline="") as f:
                content = f.read()

            file_contents[patch.target_file] = content

            # Verify search block exists exactly once
            occurrences = content.count(patch.search_block)
            if occurrences == 0:
                raise StaleContentError(
                    f"Target search block not found in '{patch.target_file}'. "
                    "File on disk may have changed since proposal generation."
                )
            elif occurrences > 1:
                raise StaleContentError(
                    f"Ambiguous match: search block appears {occurrences} times in '{patch.target_file}'."
                )

            # Record pre-patch checksum
            patch.file_sha256_before = hashlib.sha256(content.encode("utf-8")).hexdigest()

        # Step 3: Create pre-repair backups
        backup_dir = os.path.join(self.backup_base_dir, proposal.proposal_id)
        os.makedirs(backup_dir, exist_ok=True)

        for target_file, content in file_contents.items():
            backup_rel = target_file.replace("/", "_").replace("\\", "_")
            backup_file = os.path.join(backup_dir, backup_rel)
            with open(backup_file, "w", encoding="utf-8", newline="") as f:
                f.write(content)
            proposal.backup_manifest[target_file] = backup_file

        # Step 4: Apply patches surgically
        for patch in proposal.patches:
            full_path = os.path.join(self.project_root, patch.target_file)
            content = file_contents[patch.target_file]
            new_content = content.replace(patch.search_block, patch.replace_block, 1)

            with open(full_path, "w", encoding="utf-8", newline="") as f:
                f.write(new_content)

            file_contents[patch.target_file] = new_content
            patch.applied = True

        # Step 5: Update proposal state
        now_iso = datetime.now(timezone.utc).isoformat()
        proposal.state = RepairApprovalState.APPLIED
        proposal.applied_at = now_iso
        proposal.verification_log.append(
            f"[{now_iso}] Applied {len(proposal.patches)} patch(es) successfully. "
            f"Backups stored in: {backup_dir}"
        )
        return True

    def rollback(self, proposal: RepairProposal, target_state: Optional[RepairApprovalState] = None) -> bool:
        """Restores original file contents from backup manifest."""
        if not proposal.backup_manifest:
            raise RepairExecutionError(
                f"No backup manifest available for proposal '{proposal.proposal_id}'. Cannot rollback."
            )

        restored_files = []
        for target_file, backup_path in proposal.backup_manifest.items():
            if not os.path.isfile(backup_path):
                raise RepairExecutionError(
                    f"Backup file missing at '{backup_path}'. Rollback aborted."
                )

            full_target = os.path.join(self.project_root, target_file)
            with open(backup_path, "r", encoding="utf-8", newline="") as bf:
                original_content = bf.read()

            with open(full_target, "w", encoding="utf-8", newline="") as tf:
                tf.write(original_content)

            restored_files.append(target_file)

        for patch in proposal.patches:
            patch.applied = False

        new_state = target_state or RepairApprovalState.APPROVED
        proposal.state = new_state
        now_iso = datetime.now(timezone.utc).isoformat()
        proposal.verification_log.append(
            f"[{now_iso}] Rolled back {len(restored_files)} file(s) to original state: "
            f"{', '.join(restored_files)}. State set to {new_state.value}."
        )
        return True
