from typing import List, Dict, Tuple
from .models import AuditIssue, AuditSeverity, AuditCategory


class IssueDeduplicator:
    """Deduplicates identical issues observed across multiple viewports and themes,
    preserving full context of affected display modes."""

    SEVERITY_ORDER = {
        AuditSeverity.CRITICAL: 5,
        AuditSeverity.HIGH: 4,
        AuditSeverity.MEDIUM: 3,
        AuditSeverity.LOW: 2,
        AuditSeverity.INFORMATIONAL: 1,
    }

    @classmethod
    def deduplicate(cls, raw_issues: List[AuditIssue]) -> List[AuditIssue]:
        deduped_map: Dict[Tuple[str, str, str, str], AuditIssue] = {}

        for issue in raw_issues:
            # Group key based on category, route, selector, and title
            key = (
                str(issue.category.value if hasattr(issue.category, "value") else issue.category),
                issue.route,
                issue.selector or "",
                issue.title,
            )

            if key not in deduped_map:
                # First time seeing this issue
                deduped_map[key] = AuditIssue(
                    id=issue.id,
                    title=issue.title,
                    category=issue.category,
                    severity=issue.severity,
                    description=issue.description,
                    route=issue.route,
                    page_title=issue.page_title,
                    affected_viewports=list(issue.affected_viewports),
                    affected_themes=list(issue.affected_themes),
                    selector=issue.selector,
                    evidence=issue.evidence,
                    remediation=issue.remediation,
                    certainty=issue.certainty,
                )
            else:
                existing = deduped_map[key]

                # Merge affected viewports
                for vp in issue.affected_viewports:
                    if vp not in existing.affected_viewports:
                        existing.affected_viewports.append(vp)

                # Merge affected themes
                for th in issue.affected_themes:
                    if th not in existing.affected_themes:
                        existing.affected_themes.append(th)

                # Elevate severity if higher
                existing_rank = cls.SEVERITY_ORDER.get(existing.severity, 0)
                new_rank = cls.SEVERITY_ORDER.get(issue.severity, 0)
                if new_rank > existing_rank:
                    existing.severity = issue.severity

                # Keep evidence if existing lacked screenshot or details
                if (not existing.evidence or not existing.evidence.screenshot_path) and issue.evidence:
                    existing.evidence = issue.evidence

        return list(deduped_map.values())
