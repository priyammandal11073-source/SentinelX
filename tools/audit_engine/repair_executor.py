import os
import re
import time
import shutil
import hashlib
import tempfile
from contextlib import contextmanager
from typing import Dict, Iterator, List, Optional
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
    SAFE_PROPOSAL_ID_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$")
    SHA256_HEX_RE = re.compile(r"^[0-9a-f]{64}$")
    LOCK_TIMEOUT_SEC = 10.0
    LOCK_STALE_SEC = 120.0
    ROLLBACK_ALLOWED_STATES = {
        RepairApprovalState.APPLIED,
        RepairApprovalState.VERIFIED,
        RepairApprovalState.FAILED,
    }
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

    @classmethod
    def validate_proposal_id(cls, proposal_id: str) -> None:
        """Validates proposal_id to prevent path traversal or absolute path injection."""
        if not isinstance(proposal_id, str) or not cls.SAFE_PROPOSAL_ID_RE.match(proposal_id):
            raise SecurityBoundaryError(f"Invalid proposal_id format: '{proposal_id}'")

    def _resolve_safe_backup_path(self, backup_path: str) -> str:
        """Resolves backup path and enforces containment inside self.backup_base_dir without symlinks."""
        if os.path.islink(backup_path):
            raise SecurityBoundaryError(f"Symlink disallowed for backup path: {backup_path}")
        backup_root = os.path.realpath(self.backup_base_dir)
        candidate = os.path.realpath(backup_path)
        try:
            common = os.path.commonpath([backup_root, candidate])
        except ValueError:
            raise SecurityBoundaryError(f"Backup path escapes backup directory: {backup_path}")
        if common != backup_root or candidate == backup_root:
            raise SecurityBoundaryError(f"Backup path escapes backup directory: {backup_path}")
        return candidate

    @contextmanager
    def _acquire_proposal_lock(
        self,
        proposal_id: str,
        timeout_sec: Optional[float] = None,
        stale_sec: Optional[float] = None,
    ) -> Iterator[str]:
        """Cross-process exclusive lock for proposal apply/rollback transitions."""
        self.validate_proposal_id(proposal_id)
        os.makedirs(self.backup_base_dir, exist_ok=True)
        lock_path = self._resolve_safe_backup_path(
            os.path.join(self.backup_base_dir, f".{proposal_id}.lock")
        )
        timeout = self.LOCK_TIMEOUT_SEC if timeout_sec is None else timeout_sec
        stale = self.LOCK_STALE_SEC if stale_sec is None else stale_sec
        deadline = time.monotonic() + timeout
        acquired = False
        while True:
            try:
                fd = os.open(lock_path, os.O_CREAT | os.O_EXCL | os.O_RDWR)
                try:
                    os.write(fd, f"{os.getpid()}:{time.time()}\n".encode("utf-8"))
                finally:
                    os.close(fd)
                acquired = True
                break
            except FileExistsError:
                try:
                    age = time.time() - os.path.getmtime(lock_path)
                    if age > stale:
                        os.unlink(lock_path)
                        continue
                except FileNotFoundError:
                    continue
                if time.monotonic() >= deadline:
                    raise RepairExecutionError(
                        f"Timed out waiting for exclusive lock on proposal '{proposal_id}'."
                    )
                time.sleep(0.05)
        try:
            yield lock_path
        finally:
            if acquired:
                try:
                    os.unlink(lock_path)
                except FileNotFoundError:
                    pass

    def validate_proposal_safety(self, proposal: RepairProposal) -> None:
        """Runs complete pre-flight validation on proposal approval, content integrity, and boundaries."""
        # 0. Proposal ID format validation
        self.validate_proposal_id(proposal.proposal_id)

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

    def _resolve_safe_path(self, relative_path: str) -> str:
        """Resolves target path and verifies realpath containment inside ALLOWED_PREFIX without symlinks."""
        self.validate_file_allowlist(relative_path)
        raw_path = os.path.join(self.project_root, relative_path)
        if os.path.islink(raw_path):
            raise SecurityBoundaryError(f"Symlink target disallowed: {relative_path}")
        allowed_root = os.path.realpath(os.path.join(self.project_root, self.ALLOWED_PREFIX))
        candidate = os.path.realpath(raw_path)
        if os.path.commonpath([allowed_root, candidate]) != allowed_root:
            raise SecurityBoundaryError(f"Resolved path escapes allowed directory: {relative_path}")
        if os.path.islink(candidate):
            raise SecurityBoundaryError(f"Resolved symlink target disallowed: {relative_path}")
        return candidate

    @staticmethod
    def _atomic_write(target_path: str, content: str) -> None:
        """Writes file atomically via temp file + os.replace to prevent partial writes and symlink races."""
        if os.path.islink(target_path):
            raise SecurityBoundaryError(f"Refusing atomic write to symlink: {target_path}")
        parent_dir = os.path.dirname(target_path)
        fd, tmp_path = tempfile.mkstemp(prefix=".sx_repair_", dir=parent_dir)
        try:
            with os.fdopen(fd, "w", encoding="utf-8", newline="") as tmp_file:
                tmp_file.write(content)
            if os.path.islink(target_path):
                raise SecurityBoundaryError(f"Refusing atomic replace over symlink: {target_path}")
            os.replace(tmp_path, target_path)
        except Exception:
            if os.path.exists(tmp_path):
                os.unlink(tmp_path)
            raise

    def apply_repair(self, proposal: RepairProposal) -> bool:
        """Safely applies an approved repair proposal after creating verified backups."""
        # Step 1: Pre-flight safety validation
        self.validate_proposal_safety(proposal)

        with self._acquire_proposal_lock(proposal.proposal_id):
            # Re-check approval state inside lock to prevent concurrent double-apply
            if proposal.state != RepairApprovalState.APPROVED:
                raise ApprovalRequiredError(
                    f"Cannot apply proposal '{proposal.proposal_id}' in state '{proposal.state.value}'."
                )
            return self._apply_repair_locked(proposal)

    def _apply_repair_locked(self, proposal: RepairProposal) -> bool:
        # Step 2: Pre-patch content verification on disk (simulating sequential multi-patch edits)
        original_contents: Dict[str, str] = {}
        simulated_contents: Dict[str, str] = {}
        for patch in proposal.patches:
            full_path = self._resolve_safe_path(patch.target_file)
            if not os.path.isfile(full_path):
                raise StaleContentError(f"Target file does not exist: {patch.target_file}")

            if patch.target_file not in original_contents:
                with open(full_path, "r", encoding="utf-8", newline="") as f:
                    orig = f.read()
                original_contents[patch.target_file] = orig
                simulated_contents[patch.target_file] = orig

            content = simulated_contents[patch.target_file]

            # Verify search block exists exactly once against current simulated content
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

            # Record pre-patch checksum of original on-disk file
            patch.file_sha256_before = hashlib.sha256(original_contents[patch.target_file].encode("utf-8")).hexdigest()
            simulated_contents[patch.target_file] = content.replace(patch.search_block, patch.replace_block, 1)

        # Step 3: Create pre-repair backups inside strictly bounded backup directory
        backup_dir = os.path.join(self.backup_base_dir, proposal.proposal_id)
        os.makedirs(self.backup_base_dir, exist_ok=True)
        resolved_backup_dir = self._resolve_safe_backup_path(backup_dir)
        os.makedirs(resolved_backup_dir, exist_ok=True)

        for target_file, content in original_contents.items():
            backup_rel = target_file.replace("/", "_").replace("\\", "_")
            backup_file = self._resolve_safe_backup_path(os.path.join(resolved_backup_dir, backup_rel))
            with open(backup_file, "w", encoding="utf-8", newline="") as f:
                f.write(content)
            proposal.backup_manifest[target_file] = backup_file

        # Step 4: Apply patches surgically with atomic replacement & automatic rollback on partial failure
        written_files: List[str] = []
        try:
            for target_file, new_content in simulated_contents.items():
                full_path = self._resolve_safe_path(target_file)
                self._atomic_write(full_path, new_content)
                written_files.append(target_file)
            for patch in proposal.patches:
                patch.applied = True
        except Exception as write_err:
            # Restore any already-written files from original_contents
            for wf in written_files:
                try:
                    self._atomic_write(self._resolve_safe_path(wf), original_contents[wf])
                except Exception:
                    pass
            for patch in proposal.patches:
                patch.applied = False
            raise RepairExecutionError(f"Atomic patch application failed; restored original files: {write_err}") from write_err

        # Step 5: Update proposal state
        now_iso = datetime.now(timezone.utc).isoformat()
        proposal.state = RepairApprovalState.APPLIED
        proposal.applied_at = now_iso
        proposal.verification_log.append(
            f"[{now_iso}] Applied {len(proposal.patches)} patch(es) successfully. "
            f"Backups stored in: {resolved_backup_dir}"
        )
        return True

    def rollback(self, proposal: RepairProposal, target_state: Optional[RepairApprovalState] = None) -> bool:
        """Restores original file contents from verified backup manifest with fail-closed SHA-256 checks."""
        self.validate_proposal_id(proposal.proposal_id)

        with self._acquire_proposal_lock(proposal.proposal_id):
            if proposal.state not in self.ROLLBACK_ALLOWED_STATES:
                raise RepairExecutionError(
                    f"Cannot rollback proposal '{proposal.proposal_id}' in state '{proposal.state.value}'. "
                    "Only APPLIED, VERIFIED, or FAILED proposals can be rolled back."
                )

            if not proposal.backup_manifest:
                raise RepairExecutionError(
                    f"No backup manifest available for proposal '{proposal.proposal_id}'. Cannot rollback."
                )

            expected_hashes: Dict[str, str] = {}
            for patch in proposal.patches:
                if patch.file_sha256_before and patch.target_file not in expected_hashes:
                    expected_hashes[patch.target_file] = patch.file_sha256_before

            # Phase 1: Verify ALL backups & SHA-256 hashes before modifying any file (no partial restores)
            verified_restorations: List[tuple[str, str, str]] = []
            for target_file, backup_path in proposal.backup_manifest.items():
                safe_backup = self._resolve_safe_backup_path(backup_path)
                if not os.path.isfile(safe_backup):
                    raise RepairExecutionError(
                        f"Backup file missing at '{backup_path}'. Rollback aborted."
                    )

                full_target = self._resolve_safe_path(target_file)

                expected_sha = expected_hashes.get(target_file)
                if not isinstance(expected_sha, str) or not self.SHA256_HEX_RE.match(expected_sha.lower()):
                    raise ContentHashMismatchError(
                        f"Missing or malformed expected SHA-256 hash for '{target_file}'. Rollback aborted."
                    )

                with open(safe_backup, "r", encoding="utf-8", newline="") as bf:
                    original_content = bf.read()

                actual_sha = hashlib.sha256(original_content.encode("utf-8")).hexdigest()
                if actual_sha != expected_sha.lower():
                    raise ContentHashMismatchError(
                        f"Backup file integrity check failed for '{target_file}': SHA-256 mismatch."
                    )

                verified_restorations.append((target_file, full_target, original_content))

            # Phase 2: Atomically restore all verified files
            restored_files = []
            for target_file, full_target, original_content in verified_restorations:
                self._atomic_write(full_target, original_content)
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
