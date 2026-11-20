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

    def to_dict(self) -> Dict[str, Any]:
        return {
            "screenshot_path": self.screenshot_path,
            "selector": self.selector,
            "html_snippet": self.html_snippet,
            "console_errors": self.console_errors,
            "network_failures": self.network_failures,
            "computed_styles": self.computed_styles,
            "failure_summary": self.failure_summary,
        }


@dataclass
class AuditIssue:
    id: str
    title: str
    category: AuditCategory
    severity: AuditSeverity
    description: str
    route: str
    page_title: str = ""
    affected_viewports: List[str] = field(default_factory=list)
    affected_themes: List[str] = field(default_factory=list)
    selector: Optional[str] = None
    evidence: Optional[AuditEvidence] = None
    remediation: str = ""
    certainty: str = "CONFIRMED"  # CONFIRMED, SUSPECTED, REVIEW_REQUIRED

    def to_dict(self) -> Dict[str, Any]:
        return {
            "id": self.id,
            "title": self.title,
            "category": self.category.value if isinstance(self.category, Enum) else self.category,
            "severity": self.severity.value if isinstance(self.severity, Enum) else self.severity,
            "description": self.description,
            "route": self.route,
            "page_title": self.page_title,
            "affected_viewports": self.affected_viewports,
            "affected_themes": self.affected_themes,
            "selector": self.selector,
            "evidence": self.evidence.to_dict() if self.evidence else None,
            "remediation": self.remediation,
            "certainty": self.certainty,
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
    severity_breakdown: Dict[str, int] = field(default_factory=dict)
    category_breakdown: Dict[str, int] = field(default_factory=dict)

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
