# SentinelX — Application Layout & Navigation Architecture

## 1. Global Application Shell Architecture

SentinelX uses a persistent multi-tier layout shell designed to maximize situational awareness while providing instantaneous access to security workflows:

```
+-----------------------------------------------------------------------------------+
|                               Top Navigation Bar                                  |
| [Logo: SentinelX] | Breadcrumbs: SOC / Alerts / alt_84b1f | [Search Cmd+K] | [🔔] [👤] |
+-----------+-----------------------------------------------------------------------+
|  Sidebar  |                           Main Content View                           |
| (240px /  |                                                                       |
|  64px)    |  +-----------------------------------------------------------------+  |
|           |  | View Header: Title, Live Status Badge, Contextual Actions Bar   |  |
| Dashboard |  +-----------------------------------------------------------------+  |
| Events    |  |                                                                 |  |
| Endpoints |  |  Module Workspace                                               |  |
| Log Srcs  |  |  (High-Density Data Grid / Metric Cards / Split Panes)          |  |
| Rules     |  |                                                                 |  |
| Alerts    |  |                                                                 |  |
| Incidents |  |                                                                 |  |
| Threat CTI|  +-----------------------------------------------------------------+  |
| MITRE     |                                                                       |
| Reports   |                                                                       |
| Admin     |                                                                       |
| Settings  |                                                                       |
+-----------+-----------------------------------------------------------------------+
| [Collapse]| Status: Ingestion 14.5 EPS | Socket: Connected | Target: Windows 11   |
+-----------+-----------------------------------------------------------------------+
```

---

## 2. Shell Components Specification

### 2.1 Collapsible Sidebar Navigation
- **Expanded Width:** `240px` (Full module titles, badges, and collapse toggle).
- **Collapsed Width:** `64px` (Icon-only rail with tooltips on hover).
- **Storage:** Persists collapsed state in `localStorage('sentinelx_sidebar_collapsed')`.
- **Navigation Groups:**
  1. **Operations:** Dashboard, Alerts (with live counter badge), Incidents (with active counter badge).
  2. **Investigation & Telemetry:** Event Explorer, Endpoints, Log Sources.
  3. **Intelligence & Detection:** Detection Rules, Threat Intelligence (IOCs), MITRE ATT&CK Matrix.
  4. **Governance:** Reports, Administration, System Settings.

### 2.2 Top Navigation Bar (`h-14`)
- **Left Region:**
  - Sidebar toggle button (hamburger/chevron icon).
  - Dynamic Breadcrumbs (e.g., `Home / Incidents / INC-2026-0001 / Evidence`).
- **Center Region:**
  - Global Command Search trigger button (`Cmd/Ctrl + K`) displaying `"Search events, IOCs, incidents, IP addresses..."`.
- **Right Region:**
  - Live Ingestion Indicator: Pulsing green status dot with current velocity (`14.5 EPS`).
  - Notification Popover: Real-time alert bell showing unacknowledged critical/high alerts count.
  - Theme Switcher: Clean toggle between Dark and Light mode.
  - User Profile Menu: Avatar with role badge, profile settings link, and logout button.

### 2.3 Global Command Palette (`<CommandMenu />`)
- **Trigger:** Global shortcut `Cmd+K` (macOS) or `Ctrl+K` (Windows/Linux) or clicking the top bar search box.
- **Capabilities:**
  - **Quick Jump:** Navigate directly to any module (`Go to Incidents`, `Go to Detection Rules`).
  - **Entity Lookup:** Search IP addresses, MD5/SHA256 hashes, usernames, and hostnames across historical data.
  - **Action Execution:** `"Toggle Dark/Light Mode"`, `"Export Active Triage Queue"`, `"Pause Ingestion Stream"`.

---

## 3. Detailed Specifications for the 12 Core Modules

### 3.1 Module 1: Dashboard (`/dashboard`)
- **Purpose:** Central mission control providing macro-level operational posture.
- **Layout:**
  - Top Row: 4 Metric Summary Cards (Active Alerts, Online Agents, Ingestion EPS, Open Incidents).
  - Middle Row (2/3 + 1/3 split): Ingestion velocity timeline chart (left) and Real-time incoming alert ticker (right).
  - Bottom Row: MITRE ATT&CK top tactics horizontal bar chart and Top Targeted Endpoints table.
- **RBAC:** Visible to all authenticated roles.

### 3.2 Module 2: Security Event Explorer (`/events`)
- **Purpose:** Interactive search and deep forensic exploration of normalized telemetry.
- **Layout:**
  - Top Toolbar: Comprehensive filter bar (Time Presets, Host, Event ID, Username, Source IP, Process Name) + Free-text search input + Live Stream toggle.
  - Main Panel: High-density virtualized data table (32px row height) displaying Timestamp, Host, Event ID, User, Process, Source IP.
  - Slide-out Sheet: Clicking an event row opens the Right Inspection Drawer (`w-[560px]`) containing formatted key-value pairs and the raw JSON/XML payload.
- **RBAC:** Visible to all roles.

### 3.3 Module 3: Endpoints (`/endpoints`)
- **Purpose:** Asset inventory management and endpoint health monitoring.
- **Layout:**
  - Top: Endpoint summary cards (Total Endpoints, Windows Hosts, Linux Hosts, Offline Count).
  - Main Panel: Table with Hostname, OS Platform, Primary IP, Agent Status (Online/Offline), Last Seen.
  - Detail View (`/endpoints/:id`): Hardware specification breakdown, network interfaces list, recent telemetry events, and installed agent details.
- **RBAC:** Visible to all roles; isolation action requires `ADMIN` or `INCIDENT_RESPONDER`.

### 3.4 Module 4: Log Sources (`/log-sources`)
- **Purpose:** Configuration and volume tracking for telemetry channels.
- **Layout:**
  - Table of active log channels per agent (Provider, Channel, Status, Events/Min, Filter Policy).
  - Modal: Edit inclusion/exclusion event IDs (e.g., include 4624/4625/4688, suppress noisy IDs).
- **RBAC:** Read for all roles; edit requires `ADMIN` or `SOC_MANAGER`.

### 3.5 Module 5: Detection Rules (`/rules`)
- **Purpose:** Authoring, testing, and tuning deterministic threat detection rules.
- **Layout:**
  - Top: Rule statistics (Active Rules count, Testing Rules, Disabled Rules, MITRE Coverage %).
  - Main Panel: Rule list with Rule ID, Name, Severity Badge, Rule Type (Single / Threshold), MITRE Tag, Enabled Switch toggle.
  - Rule Editor (`/rules/new` or `/rules/:id`): Split editor with YAML/JSON rule definition on left and live schema validation / historical test runner on right.
- **RBAC:** Read for all roles; CRUD requires `ADMIN` or `SOC_MANAGER`.

### 3.6 Module 6: Alerts & Triage Queue (`/alerts`)
- **Purpose:** Real-time triage center for incoming security alerts.
- **Layout:**
  - Status Filter Tabs: `NEW (12)`, `UNDER_INVESTIGATION (4)`, `TRUE_POSITIVE (2)`, `FALSE_POSITIVE (15)`, `CLOSED (120)`.
  - Severity Quick-Filter Chips: Critical, High, Medium, Low.
  - Triage Data Grid: Alert Title, Severity Badge, Hostname, Trigger Timestamp, Assigned Analyst, Quick Triage Actions.
  - Detail Drawer (`w-[540px]`): Appears on selection with Triggering Events list, forensic context, triage note editor, and "Escalate to Incident" button.
- **Keyboard Shortcuts:** `J`/`K` navigation, `Enter` to open sheet, `E` to escalate, `F` for false positive.
- **RBAC:** All roles can view and triage; deletion is disabled for analysts.

### 3.7 Module 7: Incidents & Case Management (`/incidents`)
- **Purpose:** Collaborative investigation workspace for verified security threats.
- **Layout:**
  - Incident List View: Active cases table with Incident ID (`INC-2026-0001`), Title, Severity, Status (`OPEN`, `CONTAINMENT`, `CLOSED_RESOLVED`), Lead Responder, SLA Countdown Timer.
  - Incident Workspace (`/incidents/:id`):
    - Left Header: Title, severity badge, status lifecycle dropdown.
    - Tab 1 - Chronological Timeline: Combined visual timeline of alerts, notes, evidence, and actions.
    - Tab 2 - Evidence Locker: Artifacts (IPs, hashes, event snapshots, screenshots).
    - Tab 3 - Containment & Checklist: Remediation tracking and task assignments.
    - Tab 4 - Post-Incident Review: Root cause analysis and lessons learned.
- **RBAC:** Read for all roles; Lead Responder assignment and case closure requires `INCIDENT_RESPONDER`, `SOC_MANAGER`, or `ADMIN`.

### 3.8 Module 8: Threat Intelligence & IOCs (`/threat-intel`)
- **Purpose:** Threat actor profiling, advisory catalog, and IOC database.
- **Layout:**
  - Top Toolbar: Search indicator, Bulk CSV/JSON Import button, "Add Indicator" button.
  - Filter Facets: Type (IPv4, Domain, Hash, URL), Threat Type (C2, Malware, Phishing), Confidence Slider.
  - Indicator Table: Value, Type, Confidence Score Bar (0–100), Severity, Source, Actions ("Run Retrospective Search").
- **RBAC:** Read for all roles; add/import requires `INCIDENT_RESPONDER`, `SOC_MANAGER`, or `ADMIN`.

### 3.9 Module 9: MITRE ATT&CK Matrix (`/mitre`)
- **Purpose:** Strategic visualization of organizational detection coverage and attack tactics.
- **Layout:**
  - Full-width interactive MITRE ATT&CK Matrix grid spanning 14 enterprise tactics (Reconnaissance to Impact).
  - Cells represent techniques: Color-coded heat saturation indicates the number of active detection rules covering each technique.
  - Cell Click Popover: Displays covering rule names, severity, and recent alerts.
- **RBAC:** Visible to all authenticated roles.

### 3.10 Module 10: Reports (`/reports`)
- **Purpose:** Executive and compliance report generation and export.
- **Layout:**
  - Catalog of generated reports with title, type (`INCIDENT_PIR`, `WEEKLY_SOC_SUMMARY`), generation date, and download actions (Markdown, HTML, PDF).
  - Generator Wizard: Select incident case or time window to compile metrics into an executive summary.
- **RBAC:** View for all roles; generation/export requires `SOC_MANAGER` or `ADMIN`.

### 3.11 Module 11: Administration (`/admin`)
- **Purpose:** User management, agent enrollment token provisioning, and compliance audit trail review.
- **Layout:**
  - Sub-Navigation Tabs:
    - **User Accounts:** User list, role assignment, password reset triggers, suspension toggles.
    - **Agent Management:** Registered agents table, API key revocation, enrollment token generator dialog.
    - **Audit Log Viewer:** Read-only immutable log viewer with actor filters, action filters, and change-delta inspect drawer.
- **RBAC:** Strictly restricted to `ADMIN`. Non-admins receive a 403 Forbidden page.

### 3.12 Module 12: System Settings (`/settings`)
- **Purpose:** Global platform configuration and operational parameter controls.
- **Layout:**
  - **Retention Settings:** Configurable proposed default event retention slider (e.g., 14 days) and archival export path.
  - **Ingestion Settings:** Per-agent batch size limit and token-bucket rate limits.
  - **Heartbeat Policy:** Agent offline timeout threshold (default: 90 seconds).
  - **System Health:** MongoDB connection status, Node.js memory footprint, and Python detection service status.
- **RBAC:** Strictly restricted to `ADMIN`.

---

## 4. Role-Based Navigation Visibility Matrix

The navigation sidebar dynamically filters visible menu items based on the active user's role:

| Module | Route | Administrator (`ADMIN`) | SOC Manager (`SOC_MANAGER`) | Incident Responder (`INCIDENT_RESPONDER`) | Security Analyst (`SECURITY_ANALYST`) |
|---|---|:---:|:---:|:---:|:---:|
| **Dashboard** | `/dashboard` | Visible | Visible | Visible | Visible |
| **Events** | `/events` | Visible | Visible | Visible | Visible |
| **Endpoints** | `/endpoints` | Visible | Visible | Visible | Visible |
| **Log Sources** | `/log-sources` | Visible | Visible | Visible | Visible |
| **Detection Rules** | `/rules` | Visible | Visible | Visible | Visible (Read-only) |
| **Alerts** | `/alerts` | Visible | Visible | Visible | Visible |
| **Incidents** | `/incidents` | Visible | Visible | Visible | Visible |
| **Threat Intel** | `/threat-intel` | Visible | Visible | Visible | Visible (Read-only) |
| **MITRE ATT&CK** | `/mitre` | Visible | Visible | Visible | Visible |
| **Reports** | `/reports` | Visible | Visible | Visible | Hidden |
| **Administration** | `/admin/*` | Visible | Hidden | Hidden | Hidden |
| **Settings** | `/settings` | Visible | Hidden | Hidden | Hidden |

