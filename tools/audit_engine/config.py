import os
import re
from typing import List
from .models import AuditViewport, AuditRouteConfig, ThemeMode

# Server and environment defaults
DEFAULT_BASE_URL = os.environ.get("SENTINELX_BASE_URL", "http://localhost:5173")
DEFAULT_API_URL = os.environ.get("SENTINELX_API_URL", "http://localhost:3000")
DEFAULT_OUTPUT_DIR = os.path.abspath(
    os.path.join(os.path.dirname(__file__), "..", "..", "reports", "ui-audit")
)

# Standard administrative credentials for authenticated routes
DEFAULT_ADMIN_CREDENTIALS = {
    "email": "admin@sentinelx.local",
    "password": os.environ.get("SENTINELX_ADMIN_PASSWORD", ""),
}

# The 4 Required Viewports
VIEWPORTS: List[AuditViewport] = [
    AuditViewport(name="desktop_1080p", width=1920, height=1080, is_mobile=False),
    AuditViewport(name="laptop_800p", width=1280, height=800, is_mobile=False),
    AuditViewport(name="tablet_portrait", width=768, height=1024, is_mobile=True),
    AuditViewport(name="mobile_portrait", width=390, height=844, is_mobile=True),
]

# Supported theme modes
THEMES: List[ThemeMode] = [ThemeMode.DARK, ThemeMode.LIGHT]

# The 15 Application Routes
ROUTES: List[AuditRouteConfig] = [
    AuditRouteConfig(
        path="/",
        title="SentinelX — Autonomous Defense Platform",
        requires_auth=False,
        expected_elements=["nav", "canvas", "section"],
        description="Public landing page showcasing SentinelX threat detection and 3D telemetry world.",
    ),
    AuditRouteConfig(
        path="/login",
        title="SentinelX — Analyst Authentication",
        requires_auth=False,
        expected_elements=["form", "#desktop-signin-email", "#desktop-signin-password", 'button[type="submit"]'],
        description="Analyst credentials authentication and OAuth provider redirection gateway.",
    ),
    AuditRouteConfig(
        path="/dashboard",
        title="SOC Command Dashboard",
        requires_auth=True,
        expected_elements=["aside", "header", "main", "table"],
        description="Unified security operations overview with active incidents and operational posture.",
    ),
    AuditRouteConfig(
        path="/alerts",
        title="Alerts Management",
        requires_auth=True,
        expected_elements=["aside", "header", "table"],
        description="High-velocity security alert triage with severity filters and analyst assignment.",
    ),
    AuditRouteConfig(
        path="/incidents",
        title="Incident Triage & Response",
        requires_auth=True,
        expected_elements=["aside", "header", "table"],
        description="Correlated incident cases with timeline reconstruction and containment workflows.",
    ),
    AuditRouteConfig(
        path="/endpoints",
        title="Endpoints & Telemetry",
        requires_auth=True,
        expected_elements=["aside", "header", "table"],
        description="Fleet management view showing enrolled agent health, OS metrics, and containment state.",
    ),
    AuditRouteConfig(
        path="/log-sources",
        title="Log Sources Ingestion",
        requires_auth=True,
        expected_elements=["aside", "header", "table"],
        description="Telemetry connector status, ingestion volume graphs, and stream health diagnostics.",
    ),
    AuditRouteConfig(
        path="/threat-intel",
        title="Threat Intelligence Matrix",
        requires_auth=True,
        expected_elements=["aside", "header"],
        description="Global IOC feeds, indicator enrichment, reputation scores, and campaign correlations.",
    ),
    AuditRouteConfig(
        path="/detection-rules",
        title="Detection Engineering",
        requires_auth=True,
        expected_elements=["aside", "header", "table"],
        description="SIGMA and custom detection rule management, pipeline triggers, and validation testbeds.",
    ),
    AuditRouteConfig(
        path="/events",
        title="Live SIEM Event Stream",
        requires_auth=True,
        expected_elements=["aside", "header", "table"],
        description="Real-time structured event logs with dynamic filtering, query builder, and timeline.",
    ),
    AuditRouteConfig(
        path="/mitre-attack",
        title="MITRE ATT&CK Matrix",
        requires_auth=True,
        expected_elements=["aside", "header"],
        description="Adversary tactic mapping, coverage heatmaps, and detection coverage gap analytics.",
    ),
    AuditRouteConfig(
        path="/playbooks",
        title="Automated SOAR Playbooks",
        requires_auth=True,
        expected_elements=["aside", "header"],
        description="Automated orchestration workflows, trigger rules, and incident mitigation actions.",
    ),
    AuditRouteConfig(
        path="/reports",
        title="Compliance & Audit Reports",
        requires_auth=True,
        expected_elements=["aside", "header"],
        description="Executive compliance posture, SLA tracking, regulatory export, and posture metrics.",
    ),
    AuditRouteConfig(
        path="/admin",
        title="System Administration",
        requires_auth=True,
        expected_elements=["aside", "header"],
        description="User access control, role permissions, system configuration, and cluster diagnostics.",
    ),
    AuditRouteConfig(
        path="/settings",
        title="Platform Settings & Preferences",
        requires_auth=True,
        expected_elements=["aside", "header"],
        description="Analyst profile preferences, notification subscriptions, and theme customization.",
    ),
]

# Patterns for destructive or high-risk actions to strictly avoid clicking during interaction audits
DESTRUCTIVE_INTERACTION_PATTERNS = [
    re.compile(r"(?i)\b(delete|remove|destroy|terminate|purge|kill|drop|revoke|reset|logout|sign\s*out|disable|deactivate|demote)\b"),
    re.compile(r"(?i)\b(confirm\s+delete|wipe|erase)\b"),
]

# Safe interactive elements allowed to be probed for interaction smoke tests
SAFE_INTERACTION_SELECTORS = [
    'button[aria-label="Toggle theme"]',
    'button[aria-label="Open navigation menu"]',
    'button[aria-label="Close navigation menu"]',
    'button[role="tab"]',
    'button[data-state="closed"]',
    'button[aria-expanded="false"]',
]
