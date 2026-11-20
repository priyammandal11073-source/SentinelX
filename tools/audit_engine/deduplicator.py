import re
import hashlib
from typing import List, Dict, Tuple, Optional
from .models import (
    AuditIssue,
    AuditSeverity,
    AuditCategory,
    IssueClassification,
    ComponentConfidence,
    WCAGLevel,
    AuditEvidence,
)


class IssueDeduplicator:
    """Intelligent, component-aware issue deduplicator.
    Groups shared-component findings across routes, collapses redundant display-mode
    variations, suppresses duplicate accessibility reports, and preserves complete evidence."""

    SEVERITY_ORDER = {
        AuditSeverity.CRITICAL: 5,
        AuditSeverity.HIGH: 4,
        AuditSeverity.MEDIUM: 3,
        AuditSeverity.LOW: 2,
        AuditSeverity.INFORMATIONAL: 1,
    }

    SHARED_COMPONENTS = {
        "Sidebar.tsx",
        "TopBar.tsx",
        "AppShell.tsx",
        "TimeFilter.tsx",
        "TableScrollContainer.tsx",
    }

    @classmethod
    def infer_component(cls, issue: AuditIssue) -> Tuple[Optional[str], ComponentConfidence]:
        """Infers the source component or file from selector, route, title, and evidence."""
        # If component was already confirmed during DOM inspection, preserve it
        if issue.component in cls.SHARED_COMPONENTS and issue.component_confidence == ComponentConfidence.CONFIRMED:
            return issue.component, ComponentConfidence.CONFIRMED

        selector = (issue.selector or "").lower()
        title = (issue.title or "").lower()
        desc = (issue.description or "").lower()
        html = (issue.evidence.html_snippet or "").lower() if issue.evidence else ""

        # 1. SHARED COMPONENT: Sidebar.tsx
        if (
            "aside" in selector
            or "sidebar" in selector
            or "sidebar" in desc
            or "expand sidebar" in title
            or "expand sidebar" in desc
            or "expand sidebar" in html
            or "collapse sidebar" in title
            or "collapse sidebar" in desc
            or "collapse sidebar" in html
            or "administration" in selector
            or ("administration" in desc and "sidebar" in desc)
            or ("administration" in desc and "collapse" in desc)
            or "nav[aria-label*='sidebar' i]" in selector
        ):
            return "Sidebar.tsx", ComponentConfidence.CONFIRMED

        # 2. SHARED COMPONENT: TopBar.tsx
        if (
            "header" in selector
            or "topbar" in selector
            or "topbar" in desc
            or "toggle theme" in selector
            or "toggle theme" in desc
            or "toggle theme" in title
            or "ctrl+k" in selector
            or "ctrl+k" in desc
            or "command palette" in title
            or "command palette" in desc
            or "notifications" in selector
            or "notifications" in desc
            or "nav[aria-label*='topbar' i]" in selector
            or ("button" in selector and "header" in desc)
        ):
            return "TopBar.tsx", ComponentConfidence.CONFIRMED

        # 3. SHARED COMPONENT: TimeFilter.tsx
        if (
            "time-filter" in selector
            or "timefilter" in selector
            or "time filter" in desc
            or "24h" in selector
            or "7d" in selector
            or "30d" in selector
            or "6h" in selector
            or "1h" in selector
            or "live" in selector
        ):
            return "TimeFilter.tsx", ComponentConfidence.CONFIRMED

        # 4. SHARED COMPONENT: TableScrollContainer.tsx
        if (
            "data-table-scroll" in selector
            or "tablescrollcontainer" in selector
            or "table-scroll" in selector
            or "tablescroll" in desc
        ):
            return "TableScrollContainer.tsx", ComponentConfidence.CONFIRMED

        # 5. SHARED COMPONENT: AppShell / Root Layout
        if (
            selector in ("#root", "main", "body", "html", "document.documentelement")
            or "app-shell" in selector
            or "blank screen" in title
            or "mounting failure" in title
        ):
            return "AppShell.tsx", ComponentConfidence.INFERRED

        # 6. Route-specific page components
        if "/admin" in issue.route:
            return "SystemAdminPage.tsx", ComponentConfidence.INFERRED
        if "/mitre-attack" in issue.route:
            return "MitreAttackPage.tsx", ComponentConfidence.INFERRED
        if "/reports" in issue.route:
            return "ReportsPage.tsx", ComponentConfidence.INFERRED
        if "/endpoints" in issue.route:
            return "EndpointsPage.tsx", ComponentConfidence.INFERRED
        if "/alerts" in issue.route:
            return "AlertsPage.tsx", ComponentConfidence.INFERRED
        if "/incidents" in issue.route:
            return "IncidentsPage.tsx", ComponentConfidence.INFERRED
        if "/dashboard" in issue.route:
            return "DashboardPage.tsx", ComponentConfidence.INFERRED
        if "/login" in issue.route:
            return "LoginPage.tsx", ComponentConfidence.CONFIRMED
        if "/log-sources" in issue.route:
            return "LogSourcesPage.tsx", ComponentConfidence.INFERRED
        if "/detection-rules" in issue.route:
            return "DetectionRulesPage.tsx", ComponentConfidence.INFERRED
        if "/events" in issue.route:
            return "EventsPage.tsx", ComponentConfidence.INFERRED
        if "/threat-intel" in issue.route:
            return "ThreatIntelPage.tsx", ComponentConfidence.INFERRED
        if "/playbooks" in issue.route:
            return "PlaybooksPage.tsx", ComponentConfidence.INFERRED
        if "/settings" in issue.route:
            return "SettingsPage.tsx", ComponentConfidence.INFERRED

        return None, ComponentConfidence.UNCERTAIN

    @classmethod
    def _normalize_selector(cls, selector: Optional[str], component: Optional[str]) -> str:
        """Normalizes dynamic classes or minor differences in selectors for stable grouping."""
        if not selector:
            return ""
        s = selector.strip()

        # If it's the Sidebar Administration collision
        if component == "Sidebar.tsx" and ("administration" in s.lower() or "collapse" in s.lower()):
            return "aside nav a[href*='/admin']"

        # If it's Command Palette in TopBar
        if component == "TopBar.tsx" and ("command" in s.lower() or "relative" in s.lower()):
            return "header button.command-palette"

        return s

    @classmethod
    def _normalize_title(cls, title: str) -> str:
        """Normalizes titles by stripping variable pixel measurements or minor runtime counts."""
        # Strip trailing dimension measurements e.g. " (48x38px)"
        t = re.sub(r"\s*\(\d+x\d+px\)", "", title)
        # Strip trailing width/height e.g. " (<44px)"
        t = re.sub(r"\s*\(<\d+px\)", "", t)
        return t.strip()

    @classmethod
    def generate_stable_id(cls, component: Optional[str], category: str, selector: str, title: str, index: int) -> str:
        """Generates a stable, human-readable ID with deterministic hash."""
        seed = f"{component or 'generic'}:{category}:{selector}:{title}".encode("utf-8")
        short_hash = hashlib.sha256(seed).hexdigest()[:6].upper()
        return f"SX-UI-{index:03d}-{short_hash}"

    @classmethod
    def deduplicate(cls, raw_issues: List[AuditIssue]) -> List[AuditIssue]:
        """Performs multi-stage deduplication:
        1. Component tagging and inference
        2. Duplicate accessibility suppression (axe-core vs interaction rule)
        3. Shared-component cross-route grouping
        4. Route-level viewport/theme collapsing
        5. Evidence and severity aggregation
        """
        # Step 1: Pre-process each issue with component inference
        processed_issues: List[AuditIssue] = []
        for issue in raw_issues:
            comp, conf = cls.infer_component(issue)
            issue.component = comp
            issue.component_confidence = conf

            if not issue.affected_routes and issue.route:
                issue.affected_routes = [issue.route]

            if issue.evidence and not issue.evidence_occurrences:
                if not issue.evidence.route:
                    issue.evidence.route = issue.route
                if not issue.evidence.viewport and issue.affected_viewports:
                    issue.evidence.viewport = issue.affected_viewports[0]
                if not issue.evidence.theme and issue.affected_themes:
                    issue.evidence.theme = issue.affected_themes[0]
                issue.evidence_occurrences = [issue.evidence]

            processed_issues.append(issue)

        # Step 2: Suppress redundant interaction accessible-name issues if axe-core already flagged them
        axe_name_selectors = set()
        for iss in processed_issues:
            if iss.category == AuditCategory.ACCESSIBILITY and ("button-name" in iss.title or "link-name" in iss.title):
                if iss.selector:
                    axe_name_selectors.add((iss.route, iss.selector.lower()))
                    # Also normalize class variants like .p-1.5.rounded-md
                    norm = re.sub(r"\\\.", ".", iss.selector.lower())
                    axe_name_selectors.add((iss.route, norm))

        filtered_issues: List[AuditIssue] = []
        for iss in processed_issues:
            if iss.category == AuditCategory.INTERACTION and "accessible name" in iss.title.lower():
                if iss.selector:
                    s_lower = iss.selector.lower()
                    if (iss.route, s_lower) in axe_name_selectors or any(
                        r == iss.route and ("p-1.5" in s or "disabled" in s) for (r, s) in axe_name_selectors
                    ):
                        # Suppress duplicate warning in favor of axe-core's authoritative violation
                        continue
            filtered_issues.append(iss)

        # Step 3: Group issues by component-aware key
        grouped_map: Dict[Tuple, AuditIssue] = {}
        ordered_keys: List[Tuple] = []

        for issue in filtered_issues:
            cat_val = str(issue.category.value if hasattr(issue.category, "value") else issue.category)
            comp = issue.component
            norm_sel = cls._normalize_selector(issue.selector, comp)
            norm_title = cls._normalize_title(issue.title)

            if comp in cls.SHARED_COMPONENTS:
                # Group across all routes for shared components!
                group_key = (
                    cat_val,
                    comp,
                    norm_sel,
                    norm_title,
                )
            else:
                # Group across viewports and themes on that specific route for route-specific components
                group_key = (
                    cat_val,
                    issue.route,
                    norm_sel,
                    norm_title,
                )

            if group_key not in grouped_map:
                consolidated = AuditIssue(
                    id=issue.id,
                    title=norm_title if norm_title else issue.title,
                    category=issue.category,
                    severity=issue.severity,
                    raw_severity=issue.raw_severity or issue.severity,
                    normalized_severity=issue.normalized_severity or issue.severity,
                    description=issue.description,
                    route=issue.route,
                    affected_routes=list(issue.affected_routes or [issue.route]),
                    page_title=issue.page_title,
                    affected_viewports=list(issue.affected_viewports),
                    affected_themes=list(issue.affected_themes),
                    selector=issue.selector,
                    component=comp,
                    component_confidence=issue.component_confidence,
                    wcag_level=issue.wcag_level,
                    wcag_criterion=issue.wcag_criterion,
                    classification=issue.classification,
                    occurrence_count=issue.occurrence_count or 1,
                    evidence=issue.evidence,
                    evidence_occurrences=list(issue.evidence_occurrences or ([issue.evidence] if issue.evidence else [])),
                    remediation=issue.remediation,
                    certainty=issue.certainty,
                )
                grouped_map[group_key] = consolidated
                ordered_keys.append(group_key)
            else:
                existing = grouped_map[group_key]
                existing.occurrence_count += (issue.occurrence_count or 1)

                # Merge affected routes
                for r in (issue.affected_routes or [issue.route]):
                    if r not in existing.affected_routes:
                        existing.affected_routes.append(r)

                # Merge affected viewports
                for vp in issue.affected_viewports:
                    if vp not in existing.affected_viewports:
                        existing.affected_viewports.append(vp)

                # Merge affected themes
                for th in issue.affected_themes:
                    if th not in existing.affected_themes:
                        existing.affected_themes.append(th)

                # Elevate severity if incoming is higher
                existing_rank = cls.SEVERITY_ORDER.get(existing.severity, 0)
                new_rank = cls.SEVERITY_ORDER.get(issue.severity, 0)
                if new_rank > existing_rank:
                    existing.severity = issue.severity
                    existing.normalized_severity = issue.normalized_severity or issue.severity

                # Keep higher certainty or classification
                if issue.classification == IssueClassification.CONFIRMED_ISSUE:
                    existing.classification = IssueClassification.CONFIRMED_ISSUE
                elif existing.classification == IssueClassification.FALSE_POSITIVE:
                    existing.classification = issue.classification

                # Append evidence occurrence
                if issue.evidence:
                    if not issue.evidence.route:
                        issue.evidence.route = issue.route
                    existing.evidence_occurrences.append(issue.evidence)
                    if (not existing.evidence or not existing.evidence.screenshot_path) and issue.evidence.screenshot_path:
                        existing.evidence = issue.evidence

        # Step 4: Final pass to sort and assign stable IDs
        final_issues: List[AuditIssue] = []
        for idx, key in enumerate(ordered_keys, 1):
            iss = grouped_map[key]
            cat_val = str(iss.category.value if hasattr(iss.category, "value") else iss.category)
            iss.id = cls.generate_stable_id(iss.component, cat_val, iss.selector or "", iss.title, idx)
            iss.affected_routes.sort()
            iss.affected_viewports.sort()
            iss.affected_themes.sort()
            final_issues.append(iss)

        # Sort by severity descending
        final_issues.sort(key=lambda x: cls.SEVERITY_ORDER.get(x.severity, 0), reverse=True)
        return final_issues
