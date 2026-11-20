import os
import json
from typing import Dict, Any, List
from .models import AuditReport, AuditSeverity, AuditCategory


class ReportGenerator:
    """Generates machine-readable JSON and human-readable Markdown reports from audit results."""

    def __init__(self, output_dir: str):
        self.output_dir = os.path.abspath(output_dir)
        os.makedirs(self.output_dir, exist_ok=True)

    def write_json_report(self, report: AuditReport, filename_prefix: str = "audit-report") -> str:
        """Writes structured JSON report to timestamped file and latest.json symlink/copy."""
        timestamp_slug = report.summary.timestamp.replace(":", "-").replace(".", "-")
        filepath = os.path.join(self.output_dir, f"{filename_prefix}-{timestamp_slug}.json")
        latest_path = os.path.join(self.output_dir, "latest.json")

        report_dict = report.to_dict()

        with open(filepath, "w", encoding="utf-8") as f:
            json.dump(report_dict, f, indent=2)

        with open(latest_path, "w", encoding="utf-8") as f:
            json.dump(report_dict, f, indent=2)

        return filepath

    def write_markdown_report(self, report: AuditReport, filename_prefix: str = "audit-report") -> str:
        """Writes comprehensive human-readable Markdown report with executive summary and route findings."""
        timestamp_slug = report.summary.timestamp.replace(":", "-").replace(".", "-")
        filepath = os.path.join(self.output_dir, f"{filename_prefix}-{timestamp_slug}.md")
        latest_path = os.path.join(self.output_dir, "latest.md")

        md_content = self._render_markdown(report)

        with open(filepath, "w", encoding="utf-8") as f:
            f.write(md_content)

        with open(latest_path, "w", encoding="utf-8") as f:
            f.write(md_content)

        return filepath

    def _render_markdown(self, report: AuditReport) -> str:
        s = report.summary
        m = report.metadata

        # Status badge calculation
        has_critical = s.severity_breakdown.get(AuditSeverity.CRITICAL.value, 0) > 0
        has_high = s.severity_breakdown.get(AuditSeverity.HIGH.value, 0) > 0
        overall_status = "CRITICAL FAILURES DETECTED" if has_critical else ("HIGH RISK ISSUES" if has_high else "PASSED")
        status_color = "🔴" if has_critical else ("🟡" if has_high else "🟢")

        lines = [
            f"# {status_color} SentinelX UI Self-Audit Report",
            "",
            f"**Execution Timestamp:** `{s.timestamp}`  ",
            f"**Engine Version:** `{m.get('engine_version', '1.0.0')}` | **Target Environment:** `{m.get('base_url', 'http://localhost:5173')}` | **Execution Duration:** `{s.duration_ms / 1000:.2f}s`",
            "",
            "---",
            "",
            "## 1. Executive Summary",
            "",
            f"The SentinelX UI Self-Audit Engine (Phase 1) completed automated inspection across **{s.total_routes} routes**, **{s.total_viewports} viewports**, and **{s.total_themes} themes**, executing **{s.total_checks} individual checks**.",
            "",
            f"- **Overall Evaluation:** **{overall_status}**",
            f"- **Total Checks Executed:** `{s.total_checks}`",
            f"- **Checks Passed:** `{s.total_passed}` ({((s.total_passed / s.total_checks) * 100) if s.total_checks > 0 else 0:.1f}%)",
            f"- **Checks Failed:** `{s.total_failed}`",
            f"- **Total Raw Anomalies:** `{s.total_issues}`",
            f"- **Deduplicated Actionable Issues:** `{s.deduplicated_issues}`",
            "",
            "### Severity Breakdown",
            "",
            "| Severity Level | Count | Action Required |",
            "| :--- | :--- | :--- |",
            f"| **CRITICAL** | `{s.severity_breakdown.get(AuditSeverity.CRITICAL.value, 0)}` | Immediate blocker — blank screen, crash, or fatal navigation trap |",
            f"| **HIGH** | `{s.severity_breakdown.get(AuditSeverity.HIGH.value, 0)}` | Urgent — horizontal overflow, major accessibility failure, or broken control |",
            f"| **MEDIUM** | `{s.severity_breakdown.get(AuditSeverity.MEDIUM.value, 0)}` | Moderate — mobile touch target <44px or moderate contrast ratio |",
            f"| **LOW** | `{s.severity_breakdown.get(AuditSeverity.LOW.value, 0)}` | Minor — minor styling anomaly or subtle decorative contrast |",
            f"| **INFORMATIONAL** | `{s.severity_breakdown.get(AuditSeverity.INFORMATIONAL.value, 0)}` | Observational telemetry or design improvement hint |",
            "",
            "### Category Breakdown",
            "",
            "| Category | Issues Detected | Scope Covered |",
            "| :--- | :--- | :--- |",
        ]

        for cat in AuditCategory:
            cat_val = cat.value
            cnt = s.category_breakdown.get(cat_val, 0)
            lines.append(f"| **{cat_val.replace('_', ' ').title()}** | `{cnt}` | Automated rule detection |")

        lines.extend([
            "",
            "---",
            "",
            "## 2. Route-by-Route Scorecard",
            "",
            "| Route | Page Title | Auth Scope | Checks | Issues | Route Status |",
            "| :--- | :--- | :--- | :--- | :--- | :--- |",
        ])

        for r in report.routes_tested:
            status_icon = "🟢 PASS" if r.status == "PASS" else ("🟡 WARN" if r.status == "WARN" else "🔴 FAIL")
            auth_badge = "`Authenticated`" if r.requires_auth else "`Public`"
            lines.append(
                f"| `{r.path}` | {r.title} | {auth_badge} | {r.checks_performed} | {r.issues_count} | {status_icon} |"
            )

        lines.extend([
            "",
            "---",
            "",
            "## 3. Actionable Findings & Evidence Collection",
            "",
        ])

        if not report.issues:
            lines.append("> [!NOTE]\n> Zero actionable UI issues detected! All tested routes satisfy WCAG 2.2 AA accessibility, layout containment, responsive geometry, and theme contrast standards.")
        else:
            for idx, issue in enumerate(report.issues, 1):
                sev_icon = "🔴" if issue.severity == AuditSeverity.CRITICAL else ("🟠" if issue.severity == AuditSeverity.HIGH else "🟡")
                lines.extend([
                    f"### {idx}. [{issue.id}] {sev_icon} {issue.title}",
                    "",
                    f"- **Category:** `{issue.category.value if hasattr(issue.category, 'value') else issue.category}`",
                    f"- **Severity:** `{issue.severity.value if hasattr(issue.severity, 'value') else issue.severity}`",
                    f"- **Route:** `{issue.route}` ({issue.page_title or 'Untitled'})",
                    f"- **Affected Viewports:** {', '.join(f'`{v}`' for v in issue.affected_viewports)}",
                    f"- **Affected Themes:** {', '.join(f'`{t}`' for t in issue.affected_themes)}",
                ])

                if issue.selector:
                    lines.append(f"- **Selector / DOM Location:** `{issue.selector}`")

                lines.extend([
                    "",
                    f"**Description:**  ",
                    f"{issue.description}",
                    "",
                ])

                if issue.evidence:
                    lines.append("**Collected Evidence:**")
                    if issue.evidence.screenshot_path:
                        lines.append(f"- Visual Screenshot: `[{issue.evidence.screenshot_path}]({issue.evidence.screenshot_path})`")
                    if issue.evidence.failure_summary:
                        lines.append(f"- Summary: `{issue.evidence.failure_summary}`")
                    if issue.evidence.html_snippet:
                        lines.append(f"- Snippet: `{issue.evidence.html_snippet[:180]}`")
                    if issue.evidence.console_errors:
                        lines.append(f"- Console Errors: `{issue.evidence.console_errors[:2]}`")
                    lines.append("")

                if issue.remediation:
                    lines.extend([
                        f"> [!TIP]",
                        f"> **Recommended Fix:** {issue.remediation}",
                        "",
                    ])

        if report.skipped_or_failed_checks:
            lines.extend([
                "---",
                "",
                "## 4. Skipped or Unavailable Service Checks",
                "",
                "| Target Route | Viewport | Theme | Reason / Diagnosis |",
                "| :--- | :--- | :--- | :--- |",
            ])
            for sk in report.skipped_or_failed_checks:
                lines.append(f"| `{sk.get('route')}` | `{sk.get('viewport', 'all')}` | `{sk.get('theme', 'all')}` | {sk.get('reason')} |")
            lines.append("")

        lines.extend([
            "---",
            "",
            "## 5. Architectural Readiness & Future Integration",
            "",
            "- **Phase 1 Deliverable:** Detection, evidence capture, deduplication, and structured report export.",
            "- **Phase 2 Roadmap:** Directly mountable as an administrative view (`SystemAdminPage` / `AuditDashboard`) consuming `@sentinelx/web/src/types/audit.ts`.",
            "- **Safety Constraint:** Non-destructive testing enforced; administrative data manipulation avoided.",
        ])

        return "\n".join(lines)
