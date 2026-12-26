from dataclasses import dataclass, field, asdict
from enum import Enum
import hashlib
import hmac
import json
from typing import Optional, Any, Dict, List


class AuditSeverity(str, Enum):
    CRITICAL = "CRITICAL"
    HIGH = "HIGH"
    MEDIUM = "MEDIUM"
    LOW = "LOW"
    INFORMATIONAL = "INFORMATIONAL"


class AuditCategory(str, Enum):
    ACCESSIBILITY = "ACCESSIBILITY"
    CONTRAST = "CONTRAST"
    RESPONSIVENESS = "RESPONSIVENESS"
    LAYOUT_AND_OVERFLOW = "LAYOUT_AND_OVERFLOW"
    INTERACTION = "INTERACTION"
    NAVIGATION = "NAVIGATION"
    RUNTIME_ERRORS = "RUNTIME_ERRORS"
    PERFORMANCE = "PERFORMANCE"


class ThemeMode(str, Enum):
    LIGHT = "light"
    DARK = "dark"


class IssueClassification(str, Enum):
    CONFIRMED_ISSUE = "CONFIRMED_ISSUE"
    LIKELY_ISSUE = "LIKELY_ISSUE"
    USABILITY_RECOMMENDATION = "USABILITY_RECOMMENDATION"
    FALSE_POSITIVE = "FALSE_POSITIVE"


class ComponentConfidence(str, Enum):
    CONFIRMED = "CONFIRMED"
    INFERRED = "INFERRED"
    UNCERTAIN = "UNCERTAIN"


class WCAGLevel(str, Enum):
    A = "A"
    AA = "AA"
    AAA = "AAA"
    NA = "N/A"


class RepairApprovalState(str, Enum):
    DETECTED = "DETECTED"
    CLASSIFIED = "CLASSIFIED"
    PROPOSED = "PROPOSED"
    AWAITING_APPROVAL = "AWAITING_APPROVAL"
    APPROVED = "APPROVED"
    REJECTED = "REJECTED"
    APPLIED = "APPLIED"
    VERIFIED = "VERIFIED"
    FAILED = "FAILED"
    NEEDS_MANUAL_REVIEW = "NEEDS_MANUAL_REVIEW"


@dataclass
class AuditViewport:
    name: str
    width: int
    height: int
    is_mobile: bool = False

    def to_dict(self) -> Dict[str, Any]:
        return asdict(self)


@dataclass
class AuditEvidence:
    screenshot_path: Optional[str] = None
    selector: Optional[str] = None
    html_snippet: Optional[str] = None
    console_errors: List[str] = field(default_factory=list)
    network_failures: List[str] = field(default_factory=list)
    computed_styles: Dict[str, str] = field(default_factory=dict)
    failure_summary: Optional[str] = None
    route: Optional[str] = None
    viewport: Optional[str] = None
    theme: Optional[str] = None

    def to_dict(self) -> Dict[str, Any]:
        return {
            "screenshot_path": self.screenshot_path,
            "selector": self.selector,
            "html_snippet": self.html_snippet,
            "console_errors": self.console_errors,
            "network_failures": self.network_failures,
            "computed_styles": self.computed_styles,
            "failure_summary": self.failure_summary,
            "route": self.route,
            "viewport": self.viewport,
            "theme": self.theme,
        }


@dataclass
class AuditIssue:
    id: str
    title: str
    category: AuditCategory
    severity: AuditSeverity
    description: str
    route: str
    raw_severity: Optional[AuditSeverity] = None
    normalized_severity: Optional[AuditSeverity] = None
    page_title: str = ""
    affected_routes: List[str] = field(default_factory=list)
    affected_viewports: List[str] = field(default_factory=list)
    affected_themes: List[str] = field(default_factory=list)
    selector: Optional[str] = None
    component: Optional[str] = None
    component_confidence: Optional[ComponentConfidence] = None
    wcag_level: Optional[WCAGLevel] = None
    wcag_criterion: Optional[str] = None
    classification: IssueClassification = IssueClassification.CONFIRMED_ISSUE
    occurrence_count: int = 1
    evidence: Optional[AuditEvidence] = None
    evidence_occurrences: List[AuditEvidence] = field(default_factory=list)
    remediation: str = ""
    certainty: str = "CONFIRMED"  # CONFIRMED, SUSPECTED, REVIEW_REQUIRED
    first_detected_at: Optional[str] = None
    last_detected_at: Optional[str] = None
    verification_status: Optional[str] = None

    def __post_init__(self):
        if not self.affected_routes and self.route:
            self.affected_routes = [self.route]
        if self.raw_severity is None:
            self.raw_severity = self.severity
        if self.normalized_severity is None:
            self.normalized_severity = self.severity
        if self.evidence and not self.evidence_occurrences:
            self.evidence_occurrences = [self.evidence]

    def to_dict(self) -> Dict[str, Any]:
        raw_sev_val = self.raw_severity.value if isinstance(self.raw_severity, Enum) else self.raw_severity
        norm_sev_val = self.normalized_severity.value if isinstance(self.normalized_severity, Enum) else self.normalized_severity
        class_val = self.classification.value if isinstance(self.classification, Enum) else self.classification
        comp_conf_val = self.component_confidence.value if isinstance(self.component_confidence, Enum) else self.component_confidence
        wcag_lvl_val = self.wcag_level.value if isinstance(self.wcag_level, Enum) else self.wcag_level

        return {
            "id": self.id,
            "title": self.title,
            "category": self.category.value if isinstance(self.category, Enum) else self.category,
            "severity": self.severity.value if isinstance(self.severity, Enum) else self.severity,
            "raw_severity": raw_sev_val,
            "normalized_severity": norm_sev_val,
            "description": self.description,
            "route": self.route,
            "affected_routes": self.affected_routes or [self.route],
            "page_title": self.page_title,
            "affected_viewports": self.affected_viewports,
            "affected_themes": self.affected_themes,
            "selector": self.selector,
            "component": self.component,
            "component_confidence": comp_conf_val,
            "wcag_level": wcag_lvl_val,
            "wcag_criterion": self.wcag_criterion,
            "classification": class_val,
            "occurrence_count": self.occurrence_count,
            "evidence": self.evidence.to_dict() if self.evidence else None,
            "evidence_occurrences": [e.to_dict() for e in self.evidence_occurrences],
            "remediation": self.remediation,
            "certainty": self.certainty,
            "first_detected_at": self.first_detected_at,
            "last_detected_at": self.last_detected_at,
            "verification_status": self.verification_status,
        }


@dataclass
class AuditRouteConfig:
    path: str
    title: str
    requires_auth: bool
    expected_elements: List[str] = field(default_factory=list)
    description: str = ""

    def to_dict(self) -> Dict[str, Any]:
        return asdict(self)


@dataclass
class AuditCheckResult:
    route: str
    viewport: str
    theme: str
    category: AuditCategory
    check_name: str
    passed: bool
    issue: Optional[AuditIssue] = None
    error_message: Optional[str] = None

    def to_dict(self) -> Dict[str, Any]:
        return {
            "route": self.route,
            "viewport": self.viewport,
            "theme": self.theme,
            "category": self.category.value if isinstance(self.category, Enum) else self.category,
            "check_name": self.check_name,
            "passed": self.passed,
            "issue": self.issue.to_dict() if self.issue else None,
            "error_message": self.error_message,
        }


@dataclass
class AuditRouteStatus:
    path: str
    title: str
    requires_auth: bool
    status: str  # PASS, WARN, FAIL, SKIPPED
    issues_count: int
    checks_performed: int

    def to_dict(self) -> Dict[str, Any]:
        return asdict(self)


@dataclass
class AuditSummary:
    timestamp: str
    duration_ms: int
    total_routes: int
    total_viewports: int
    total_themes: int
    total_checks: int
    total_passed: int
    total_failed: int
    total_issues: int
    deduplicated_issues: int
    unique_component_issues: int = 0
    total_occurrences: int = 0
    severity_breakdown: Dict[str, int] = field(default_factory=dict)
    category_breakdown: Dict[str, int] = field(default_factory=dict)
    classification_breakdown: Dict[str, int] = field(default_factory=dict)

    def to_dict(self) -> Dict[str, Any]:
        return asdict(self)


@dataclass
class AuditReport:
    id: str
    metadata: Dict[str, Any]
    summary: AuditSummary
    routes_tested: List[AuditRouteStatus]
    issues: List[AuditIssue]
    skipped_or_failed_checks: List[Dict[str, Any]] = field(default_factory=list)

    def to_dict(self) -> Dict[str, Any]:
        return {
            "id": self.id,
            "metadata": self.metadata,
            "summary": self.summary.to_dict(),
            "routes_tested": [r.to_dict() for r in self.routes_tested],
            "issues": [i.to_dict() for i in self.issues],
            "skipped_or_failed_checks": self.skipped_or_failed_checks,
        }


@dataclass
class FilePatch:
    target_file: str
    search_block: str
    replace_block: str
    file_sha256_before: Optional[str] = None
    applied: bool = False

    def to_dict(self) -> Dict[str, Any]:
        return asdict(self)

    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> "FilePatch":
        return cls(
            target_file=data["target_file"],
            search_block=data["search_block"],
            replace_block=data["replace_block"],
            file_sha256_before=data.get("file_sha256_before"),
            applied=data.get("applied", False),
        )


@dataclass
class RepairProposal:
    proposal_id: str
    issue_id: str
    state: RepairApprovalState = RepairApprovalState.AWAITING_APPROVAL
    title: str = ""
    problem_statement: str = ""
    root_cause: str = ""
    proposed_solution: str = ""
    target_files: List[str] = field(default_factory=list)
    patches: List[FilePatch] = field(default_factory=list)
    content_hash: str = ""
    diff_preview: str = ""
    expected_behavior: str = ""
    risks_and_side_effects: str = ""
    validation_commands: List[str] = field(default_factory=list)
    affected_routes: List[str] = field(default_factory=list)
    affected_viewports: List[str] = field(default_factory=list)
    approved_by: Optional[str] = None
    approved_at: Optional[str] = None
    applied_at: Optional[str] = None
    verified_at: Optional[str] = None
    backup_manifest: Dict[str, str] = field(default_factory=dict)
    verification_log: List[str] = field(default_factory=list)
    rejection_reason: Optional[str] = None

    def __post_init__(self):
        if not self.content_hash and self.patches:
            self.content_hash = self.compute_content_hash()

    def compute_content_hash(self) -> str:
        """Computes a cryptographic SHA-256 hash of the proposal's patch payload and target files."""
        payload = {
            "proposal_id": self.proposal_id,
            "target_files": sorted(self.target_files),
            "patches": [
                {
                    "target_file": p.target_file,
                    "search_block": p.search_block,
                    "replace_block": p.replace_block,
                }
                for p in self.patches
            ],
        }
        encoded = json.dumps(payload, sort_keys=True).encode("utf-8")
        return hashlib.sha256(encoded).hexdigest()

    def verify_content_hash(self) -> bool:
        """Verifies that the stored content hash matches the computed hash of the current patches."""
        if not self.content_hash:
            return False
        return hmac.compare_digest(self.compute_content_hash(), self.content_hash)

    def to_dict(self) -> Dict[str, Any]:
        state_val = self.state.value if isinstance(self.state, Enum) else self.state
        return {
            "proposal_id": self.proposal_id,
            "issue_id": self.issue_id,
            "state": state_val,
            "title": self.title,
            "problem_statement": self.problem_statement,
            "root_cause": self.root_cause,
            "proposed_solution": self.proposed_solution,
            "target_files": self.target_files,
            "patches": [p.to_dict() for p in self.patches],
            "content_hash": self.content_hash,
            "diff_preview": self.diff_preview,
            "expected_behavior": self.expected_behavior,
            "risks_and_side_effects": self.risks_and_side_effects,
            "validation_commands": self.validation_commands,
            "affected_routes": self.affected_routes,
            "affected_viewports": self.affected_viewports,
            "approved_by": self.approved_by,
            "approved_at": self.approved_at,
            "applied_at": self.applied_at,
            "verified_at": self.verified_at,
            "backup_manifest": self.backup_manifest,
            "verification_log": self.verification_log,
            "rejection_reason": self.rejection_reason,
        }

    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> "RepairProposal":
        patches = [FilePatch.from_dict(p) for p in data.get("patches", [])]
        raw_state = data.get("state", RepairApprovalState.AWAITING_APPROVAL.value)
        try:
            state = RepairApprovalState(raw_state)
        except ValueError:
            state = RepairApprovalState.AWAITING_APPROVAL

        return cls(
            proposal_id=data["proposal_id"],
            issue_id=data.get("issue_id", ""),
            state=state,
            title=data.get("title", ""),
            problem_statement=data.get("problem_statement", ""),
            root_cause=data.get("root_cause", ""),
            proposed_solution=data.get("proposed_solution", ""),
            target_files=data.get("target_files", []),
            patches=patches,
            content_hash=data.get("content_hash", ""),
            diff_preview=data.get("diff_preview", ""),
            expected_behavior=data.get("expected_behavior", ""),
            risks_and_side_effects=data.get("risks_and_side_effects", ""),
            validation_commands=data.get("validation_commands", []),
            affected_routes=data.get("affected_routes", []),
            affected_viewports=data.get("affected_viewports", []),
            approved_by=data.get("approved_by"),
            approved_at=data.get("approved_at"),
            applied_at=data.get("applied_at"),
            verified_at=data.get("verified_at"),
            backup_manifest=data.get("backup_manifest", {}),
            verification_log=data.get("verification_log", []),
            rejection_reason=data.get("rejection_reason"),
        )


@dataclass
class RepairSessionReport:
    session_id: str
    timestamp: str
    total_proposals: int
    proposals_by_state: Dict[str, int] = field(default_factory=dict)
    proposals: List[RepairProposal] = field(default_factory=list)
    validation_results: Dict[str, Any] = field(default_factory=dict)

    def to_dict(self) -> Dict[str, Any]:
        return {
            "session_id": self.session_id,
            "timestamp": self.timestamp,
            "total_proposals": self.total_proposals,
            "proposals_by_state": self.proposals_by_state,
            "proposals": [p.to_dict() for p in self.proposals],
            "validation_results": self.validation_results,
        }

    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> "RepairSessionReport":
        proposals = [RepairProposal.from_dict(p) for p in data.get("proposals", [])]
        return cls(
            session_id=data.get("session_id", ""),
            timestamp=data.get("timestamp", ""),
            total_proposals=data.get("total_proposals", len(proposals)),
            proposals_by_state=data.get("proposals_by_state", {}),
            proposals=proposals,
            validation_results=data.get("validation_results", {}),
        )
