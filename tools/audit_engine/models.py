from dataclasses import dataclass, field, asdict
from enum import Enum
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
