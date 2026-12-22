<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="apps/web/public/branding/logo-icon-light.svg" />
  <source media="(prefers-color-scheme: light)" srcset="apps/web/public/branding/logo-icon.svg" />
  <img alt="SentinelX" src="apps/web/public/branding/logo-icon-light.svg" width="84" height="84" />
</picture>

# SentinelX

**Local-first SOC & SIEM platform for Windows endpoint telemetry, real-time detection, incident response, and compliance reporting.**

<p>
  <img src="https://img.shields.io/badge/v1.0.0-790B13?style=flat-square" alt="Version 1.0.0" />
  <img src="https://img.shields.io/badge/React_18-20232A?style=flat-square&logo=react&logoColor=61DAFB" alt="React 18" />
  <img src="https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Node.js-339933?style=flat-square&logo=nodedotjs&logoColor=white" alt="Node.js" />
  <img src="https://img.shields.io/badge/FastAPI-009688?style=flat-square&logo=fastapi&logoColor=white" alt="FastAPI" />
  <img src="https://img.shields.io/badge/MongoDB_7.0-47A248?style=flat-square&logo=mongodb&logoColor=white" alt="MongoDB" />
  <img src="https://img.shields.io/badge/Socket.IO-010101?style=flat-square&logo=socketdotio&logoColor=white" alt="Socket.IO" />
  <img src="https://img.shields.io/badge/Docker-2496ED?style=flat-square&logo=docker&logoColor=white" alt="Docker" />
</p>

<p>
  <a href="https://priyammandal11073-source.github.io/SentinelX/">Interactive Brochure</a> &nbsp;·&nbsp;
  <a href="#page-by-page-guide">Pages (16)</a> &nbsp;·&nbsp;
  <a href="#architecture">Architecture</a> &nbsp;·&nbsp;
  <a href="#quick-start">Quick Start</a> &nbsp;·&nbsp;
  <a href="#security">Security</a> &nbsp;·&nbsp;
  <a href="#tech-stack">Stack</a>
</p>

<br />

<a href="docs/screenshots/soc-dashboard.png">
  <img src="docs/screenshots/soc-dashboard.png" alt="SentinelX Security Operations Console" width="100%" />
</a>

<sub><strong>Security Operations Console (<code>/dashboard</code>)</strong> — Fresh capture taken December 23, 2026 from the live local app (<code>apps/web</code>).</sub>

</div>

---

## Table of Contents

- [Overview](#overview)
- [Page-by-Page Guide](#page-by-page-guide)
  - [Public Entry: Landing & Operator Sign-In](#public-entry)
  - [Monitor: Dashboard, Alerts & Incidents](#monitor-group)
  - [Investigate: Events, Endpoints, Log Sources, Threat Intel, MITRE ATT&CK & Detection Rules](#investigate-group)
  - [Operate: Playbooks & Reports & Compliance](#operate-group)
  - [System: Administration, UI Audit & Settings](#system-group)
- [Architecture](#architecture)
- [Quick Start](#quick-start)
- [Configuration](#configuration)
- [Security](#security)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [License & Author](#license--author)

---

## Overview

**SentinelX** is a self-hosted, offline-first **Security Operations & Threat Intelligence Platform (SOC/SIEM)**. It collects security telemetry from Windows 10/11 computers using a lightweight Python agent, validates and normalizes events into a **Common Event Schema (CES v1.0.0)**, runs deterministic detection rules and IOC matching inside a Python FastAPI service, and pushes live alerts to a 16-page React web console over Socket.IO.

- **Zero cloud egress:** Runs entirely inside local Docker containers or natively on a workstation.
- **Offline resilience:** The Windows endpoint agent buffers telemetry inside a transactional SQLite WAL spool when disconnected.
- **Transparent detection:** Every alert links back to the exact rule, raw events, confidence score, and MITRE ATT&CK technique that triggered it.
- **Full SOC workflow:** Covers ingestion, triage, case management, threat hunting, fleet monitoring, IOC enrichment, playbooks, compliance reporting, and RBAC administration.

---

## Page-by-Page Guide

Every page below corresponds directly to a live route in `apps/web/src/pages/`. Fresh screenshots were captured **December 23, 2026** directly from the latest local `apps/web` dev server.

<a id="public-entry"></a>

### Public Entry

#### 1. Landing Page (`/`) — `LandingPage.tsx`

<a href="docs/screenshots/landing-page.png">
  <img src="docs/screenshots/landing-page.png" alt="SentinelX Landing Page" width="100%" />
</a>

The public entry point introducing SentinelX's local-first SOC platform before authentication.
- **Top Navigation Bar:** Smooth links to *Home*, *Platform*, *SOC Modules*, *Architecture*, and *About*, plus a live Dark/Light theme toggle and a direct **Sign in** CTA.
- **Interactive Storytelling & Preview:** Highlights the 14 operational SOC modules, 100% local-first telemetry model, and MITRE ATT&CK rule correlation.
- **Responsive Design:** Adapts cleanly across desktop, tablet, and mobile viewports with reduced-motion accessibility support.

#### 2. Operator Sign-In & Registration (`/login`) — `LoginPage.tsx`

<a href="docs/screenshots/login-page.png">
  <img src="docs/screenshots/login-page.png" alt="SentinelX Operator Sign-In" width="100%" />
</a>

Split-screen authentication gate designed for local-first enclaves.
- **Multiple Sign-In Methods:** Username/email + password (hashed with **Argon2id**), **WebAuthn Passkeys** (FIDO2 hardware/platform keys), and optional **Google** & **GitHub OAuth SSO** when configured.
- **Account Creation & Recovery:** Built-in *Create account* tab, password visibility toggle, *Keep session active* option, and password recovery modal.
- **MFA & Security Hardening:** Supports **TOTP multi-factor authentication** with recovery codes, per-route brute-force rate limiting, and signed `httpOnly` refresh cookies.
- **Theme Switcher:** Toggle between Obsidian dark mode and Warm Ivory light mode right on the sign-in screen.

---

<a id="monitor-group"></a>

### Monitor Group

#### 3. Security Operations Console (`/dashboard`) — `DashboardPage.tsx`

<a href="docs/screenshots/soc-dashboard.png" alt="SentinelX Dashboard" width="100%" />

The primary command center giving analysts an instant view of security posture and live pipeline throughput.
- **Time-Window Controls:** Switch between `1h`, `6h`, `24h`, `7d`, and `30d` windows to dynamically recalculate metrics and charts.
- **KPI Summary Cards:** Displays *Total Alerts* (with open and high-severity counts), *Active Incidents* (with active investigation count), *Monitored Endpoints* (online vs offline status), and *System Health* (live EPS and indexed event count).
- **Threat Activity & Ingestion Curve:** Dual time-series chart comparing total telemetry ingestion against critical/high-severity escalations.
- **Top Affected Endpoints:** Ranked list of hosts generating the highest alert volumes and critical severities, with one-click navigation.
- **Bottom Summary Row:** *MITRE ATT&CK Coverage* ring, *Alert Severity Breakdown* donut chart, and real-time *Recent Activity Stream* (audit & triage events).
- **Global Top Bar & Rail:** Command palette (`Ctrl+K`), live EPS indicator, UTC clock, notification drawer, user role badge, live **Alerts / Incidents** badge counts, and a `+ New Incident` quick action.

#### 4. Alerts Management & Triage (`/alerts`) — `AlertsPage.tsx`

<a href="docs/screenshots/alerts-management.png" alt="SentinelX Alerts Management" width="100%" />

The real-time detection inbox where analysts triage, investigate, and resolve suspicious activity.
- **Multi-Facet Filtering:** Search by title, rule ID, hostname, username, or IP; filter by time window (`24h`, `7d`, `30d`, `All time`), severity (`CRITICAL`, `HIGH`, `MEDIUM`, `LOW`, `INFORMATIONAL`), triage status, analyst assignee, or MITRE technique ID (e.g., `T1003`).
- **Rich Triage Table:** Sortable columns displaying severity pill, alert title, rule ID, confidence score percentage, affected host & user account, MITRE ATT&CK badge, status (`Open`, `Acknowledged`, `Investigating`, `Resolved`, `False Positive`), assignee, and timestamp.
- **Alert Details Modal:** Inspect full alert evidence, underlying matched CES events, rule context, notes, status transitions, analyst assignment, and one-click escalation into a formal Incident case.
- **Live Sync:** Updates automatically via Socket.IO as the FastAPI detection engine emits new alerts.

#### 5. Incident Management & Investigation (`/incidents`) — `IncidentsPage.tsx`

<a href="docs/screenshots/incidents-management.png" alt="SentinelX Incident Management" width="100%" />

Formal case-management workspace for multi-stage security investigations and containment.
- **Case KPIs:** Tracks *Total Incidents*, *Critical & P1 Incidents* (with SLA indicator), *Under Investigation*, and *Threats Contained*.
- **Filtering & Search:** Filter by incident ID, title, description, host, user, severity, SLA priority (`P1`–`P4`), status, and assigned responder.
- **Declare & Link:** Open new incidents directly (`Declare incident`) and associate multiple correlated alerts (`AssociateAlertsModal`) under one investigation.
- **Forensic Workspace (`IncidentDetailsModal`):** Includes tabbed forensic views — *Unified Timeline*, *Process Tree*, *Relationship Graph*, *Evidence Locker*, and *Findings & Report* — plus containment tracking and closure dispositions (`TRUE_POSITIVE`, `BENIGN_SUSPICIOUS`, `FALSE_POSITIVE`).

---

<a id="investigate-group"></a>

### Investigate Group

#### 6. Events & Threat Hunting (`/events`) — `EventsPage.tsx`

<a href="docs/screenshots/events-hunting.png" alt="SentinelX Threat Hunting Workspace" width="100%" />

Interactive log-search and threat-hunting workbench over normalized **Common Event Schema (CES)** records.
- **Visual Query Builder:** Combine structured conditions with `AND (Match All)` / `OR (Match Any)` logic across fields like `process.name`, host, user, event ID, IP address, and operators (`contains`, `equals`, etc.).
- **Time Range & Saved Hunts:** Select hunt windows, save reusable queries inside the *Saved Hunts* drawer, and clear/reset filters rapidly.
- **Hunt Metrics:** Real-time cards for *Matched Security Events*, *Affected Endpoints*, *Targeted User Accounts*, and *Query Latency* (targeting `< 100ms` indexed queries).
- **Event Details Drawer:** Click any matching event to inspect its normalized CES schema, raw Windows Event XML fields, and pivot directly into related alerts or hosts.

#### 7. Endpoint Inventory & Fleet Telemetry (`/endpoints`) — `EndpointsPage.tsx`

<a href="docs/screenshots/endpoints-inventory.png" alt="SentinelX Endpoint Inventory" width="100%" />

Live fleet directory monitoring every enrolled Windows and Linux host reporting to SentinelX.
- **Fleet Health Summary:** Instant counts for *Total Endpoints*, *Online*, *Degraded*, *Offline*, and *Disabled*.
- **Search & Filter:** Filter by hostname, endpoint ID, OS family, and connectivity status; sort by hostname, status, or last heartbeat.
- **Per-Host Telemetry Table:** Displays OS & platform details, IP/MAC network interface, agent version, live status badge, CPU/RAM usage, active alert count, and last-seen timestamp.
- **Endpoint Actions & Details:** Open `EndpointDetailsModal` for telemetry history and recent events, or trigger administrative controls (`EndpointActionDialog`) such as disabling or isolating an endpoint.

#### 8. Log Sources & Agent Enrollment (`/log-sources`) — `LogSourcesPage.tsx`

Manages telemetry channels, ingestion health, and onboarding of new endpoint agents.
- **Live Ingestion Metrics:** Tracks total sources, active/warning/inactive/error counts, `events_ingested_24h`, and average EPS.
- **Add Source Wizard (`AddSourceWizardModal`):** Step-by-step onboarding generating single-use enrollment tokens for the Windows 11 Python agent.
- **Source Management:** Filter by search query, status, OS, and activity state; inspect per-source ingestion stats via `LogSourceDetailsDrawer`, edit configurations (`EditLogSourceModal`), toggle active/paused state, or remove retired sources (`DeleteSourceModal`).

#### 9. Threat Intelligence & IOCs (`/threat-intel`) — `ThreatIntelPage.tsx`

<a href="docs/screenshots/threat-intelligence.png" alt="SentinelX Threat Intelligence" width="100%" />

Offline-first indicator management, local feed ingestion, and automated reputation enrichment.
- **Instant IOC Lookup:** Query the local database immediately for any IPv4/IPv6 address, domain, URL, filename, or MD5/SHA-256 hash.
- **Intelligence KPIs:** Shows *Active IOCs*, *IOC Matches (24h)*, *Critical/High IOCs*, and *Configured Feeds*.
- **Three Workspaces:**
  - *IOC Inventory:* Filter by indicator text, type, severity, and status (`Active`, `Revoked`); add new IOCs or export as CSV/JSON.
  - *Threat Feeds & Local Import:* Import offline feeds in **CSV**, **JSON**, and **STIX 2.1** formats.
  - *Recent Enrichments:* Inspect automatic matches linking incoming events and alerts back to known indicators.

#### 10. MITRE ATT&CK Matrix (`/mitre-attack`) — `MitreAttackPage.tsx`

<a href="docs/screenshots/mitre-attack.png" alt="SentinelX MITRE ATT&CK Matrix" width="100%" />

Bundled 100% offline enterprise matrix mapping SentinelX detection coverage and live alerts to adversary tactics.
- **Coverage KPIs:** Displays *Matrix Coverage Rate* (e.g., `24%`), *Techniques Tracked* (across 12 enterprise tactics), *Covered by Rules*, and *Active Threat Alerts*.
- **Filter Views:** Search by technique ID (e.g., `T1059.001`), name, or tactic; switch between `All`, `Active Alerts`, `Covered`, and `Uncovered` to pinpoint monitoring blind spots.
- **Technique Cards:** Each card displays technique ID, tactic, alert count badge, concise adversary description, and linked SentinelX detection rules.

#### 11. Detection Rules Engine (`/detection-rules`) — `DetectionRulesPage.tsx`

Central catalog for viewing, creating, tuning, testing, and toggling detection logic evaluated by the FastAPI engine.
- **Rule Filters & Search:** Filter by search text, severity, status (`ENABLED` / `DISABLED`), and rule type (single-event vs correlation).
- **Quick Enable/Disable Toggle:** Switch rules on or off directly from the table without leaving the page.
- **Rule Details Drawer (`RuleDetailsDrawer`):** Inspect rule logic, conditions, suppression window, tags, and mapped MITRE ATT&CK techniques.
- **Rule Editor & Live Tester:** Create or edit rules (`RuleEditorModal`) and dry-run them against sample/historical events (`RuleTestModal`) before enabling in production.

---

<a id="operate-group"></a>

### Operate Group

#### 12. Response Playbooks (`/playbooks`) — `PlaybooksPage.tsx`

Standardizes incident response workflows with structured playbooks, human-in-the-loop approvals, and execution auditing.
- **Real-Time Metrics:** Tracks total playbooks, enabled playbooks, pending approval count, and total execution runs (synced via Socket.IO).
- **Three Operational Tabs:**
  - *Playbook Inventory:* Browse, create, edit (`CreateEditPlaybookModal`), and manually trigger playbooks (`TriggerPlaybookModal`).
  - *Approval Queue:* Review and approve/reject high-impact response actions requiring analyst sign-off.
  - *Execution History:* Audit past playbook runs and inspect step-by-step logs inside `ExecutionDetailsDrawer`.

#### 13. Reports & Compliance (`/reports`) — `ReportsCompliancePage.tsx`

Executive reporting, operational metrics, and compliance posture tracking across security frameworks.
- **Four Tabs:**
  - *Report Catalog / Builder (`ReportBuilderTab`):* Generate reports across types (starting with `SOC_OVERVIEW`) and flexible time windows (`7d`, `30d`, or custom start/end dates).
  - *Report Preview (`ReportPreviewTab`):* Inspect formatted metrics, charts, and summaries before saving.
  - *Report History (`ReportHistoryTab`):* Download previously generated report artifacts or delete old snapshots.
  - *Compliance Matrix (`ComplianceMatrixTab`):* Track control coverage statuses (mapped to frameworks such as NIST CSF, CIS, and ISO 27001); `ADMIN` and `SOC_MANAGER` roles can update control states via `EditControlModal`.

---

<a id="system-group"></a>

### System Group

#### 14. System Administration (`/admin`) — `SystemAdminPage.tsx`

Role-gated (`ADMIN`) control panel for operator access management, system diagnostics, and immutable audit trails.
- **Four Management Tabs:**
  - *User Directory (`UserDirectoryTab`):* Search/filter accounts by status and role; create/edit users (`CreateEditUserModal`) and trigger password resets (`ResetPasswordModal`).
  - *Roles & Permissions (`RolesPermissionsTab`):* Inspect the permission catalog and manage custom RBAC roles (`CreateEditRoleModal`).
  - *System Health (`SystemHealthTab`):* Monitor backend API, MongoDB connectivity, detection engine health, and runtime status.
  - *Audit Log Explorer (`AuditLogExplorerTab`):* Search and filter authentication, RBAC, triage, and admin audit events; inspect full JSON metadata in `AuditMetadataDrawer`.

#### 15. UI Audit & Repair (`/ui-audit`) — `UiAuditPage.tsx`

Built-in quality assurance and automated layout/accessibility inspection console (`ADMIN` / `SOC_MANAGER`).
- **Four Diagnostic Tabs:**
  - *Overview:* High-level UI health score and issue severity summary.
  - *Issues:* Filterable list of detected layout, responsive, runtime, or accessibility issues with visual evidence modal (`UiAuditEvidenceModal`).
  - *Repair Proposals:* Review automated repair plans; **Approve**, **Reject** (with reason via `UiAuditRejectModal`), **Apply**, or **Rollback** changes safely.
  - *History:* Chronological log of past audits and applied/rolled-back repairs.

#### 16. User & Platform Settings (`/settings`) — `SettingsPage.tsx`

Comprehensive personal preferences, account security, and (`ADMIN`-only) platform configuration center organized into eight sections:
- **General & Appearance:** Theme mode (`Dark` / `Light`), Liquid Glass tint & refraction controls, density, motion preferences (`prefers-reduced-motion`), and alert chime sound controls.
- **Account Security (`AccountSecuritySection`):** Password rotation, **TOTP MFA** setup with recovery codes, **WebAuthn Passkeys** management, and active session inspection (supports `?section=account-security` deep links).
- **Platform Security, Agent & Detection (`ADMIN`):** Manage session policies, enrollment settings, detection thresholds, and suppression windows.
- **Retention & Notifications (`ADMIN`):** Configure TTL retention policies, execute manual data purges (`RetentionPurgeModal`), and tune notification preferences.

---

## Architecture

```mermaid
flowchart TD
    subgraph Endpoint["Windows 11 Endpoint"]
        WIN["Windows Event Log API<br/>(4624 / 4625 / 4688 / 7045)"]
        AGENT["Python Agent<br/>(pywin32 + SQLite WAL + DPAPI)"]
        WIN --> AGENT
    end

    subgraph Web["Presentation Tier (Port 5173 / 80)"]
        UI["React 18 + Vite + TypeScript<br/>(16 Pages · Socket.IO Client)"]
    end

    subgraph API["Application & Ingestion Tier (Port 3000)"]
        EXPRESS["Node.js + Express + Zod<br/>(Auth · RBAC · Normalization · Audit)"]
        SIO["Socket.IO Server"]
    end

    subgraph Detection["Detection Tier (Port 8000)"]
        FASTAPI["Python FastAPI<br/>(Rules · Correlation · IOC Cache)"]
    end

    subgraph DB["Persistence Tier (Port 27017)"]
        MONGO[("MongoDB 7.0<br/>events · alerts · incidents · rules<br/>iocs · users · agents · audit_logs")]
    end

    AGENT -->|"POST /api/v1/events/ingest"| EXPRESS
    AGENT -->|"30s Heartbeat"| EXPRESS
    UI <-->|"REST + WebSocket"| EXPRESS
    EXPRESS <--> SIO
    SIO -->|"Live Alerts & EPS"| UI
    EXPRESS <-->|"Mongoose ODM"| MONGO
    EXPRESS -->|"POST /internal/detect/batch"| FASTAPI
    FASTAPI -->|"Read Rules & IOCs"| MONGO
    FASTAPI -->|"POST /api/v1/alerts/internal"| EXPRESS
```

---

## Quick Start

### Option A: Docker Compose (Recommended)

```bash
git clone https://github.com/priyammandal11073-source/SentinelX.git
cd SentinelX
cp .env.example .env                    # PowerShell: Copy-Item .env.example .env

docker compose up -d --build
docker compose exec sentinelx-api npm run db:seed
docker compose exec sentinelx-api npm run db:indexes
```

Verify health:
```powershell
.\scripts\healthcheck.ps1               # Linux / macOS: ./scripts/healthcheck.sh
```

### Option B: Native Local Development

```bash
# 1. Start MongoDB & install Node workspace deps
npm run docker:db:up && npm install
npm run db:seed && npm run db:indexes

# 2. Launch API (:3000) & Web (:5173)
npm run dev
```

```powershell
# 3. Launch Python Detection Engine (:8000) in another terminal
cd services/detection
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
.\.venv\Scripts\uvicorn app.main:app --reload --port 8000
```

### Option C: Windows 11 Endpoint Agent

```powershell
# Run in Administrator PowerShell (required for the Security Event Log)
cd agents/windows
py -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt

# Enroll with a single-use token generated on /log-sources
python -m sentinelx_agent enroll --token <YOUR_TOKEN> --gateway http://127.0.0.1:3000
python -m sentinelx_agent run
python -m sentinelx_agent status
```

| Service | Docker URL | Native Dev URL |
| :--- | :--- | :--- |
| **Web SOC Console** | `http://localhost` *(or `WEB_PORT`)* | `http://localhost:5173` |
| **Core REST API** | `http://localhost:3000/api/v1` | `http://localhost:3000/api/v1` |
| **API Health Probe** | `http://localhost:3000/api/v1/health` | `http://localhost:3000/api/v1/health` |
| **Detection Engine Docs** | `http://localhost:8000/docs` | `http://localhost:8000/docs` |

> **Default dev login:** `admin` / `admin@sentinelx.local` · `AdminP@ssw0rd2026!`. Replace all secrets in `.env` and rotate the admin password before exposing SentinelX on any shared network.

---

## Configuration

All environment variables are documented in [`.env.example`](.env.example).

| Group | Key Variables | Purpose |
| :--- | :--- | :--- |
| **Ports & Runtime** | `NODE_ENV`, `API_PORT`, `WEB_PORT`, `DETECTION_PORT`, `MONGO_PORT` | Service modes and host port bindings |
| **Database** | `MONGO_INITDB_ROOT_USERNAME`, `MONGO_INITDB_ROOT_PASSWORD`, `MONGO_URI` | MongoDB authentication and connection |
| **Inter-Service** | `CORS_ORIGIN`, `INTERNAL_SERVICE_KEY`, `DETECTION_SERVICE_URL` | Secures API ↔ Detection ↔ Web traffic |
| **Auth & Crypto** | `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `COOKIE_SECRET`, `SETTINGS_ENCRYPTION_KEY` | Token signing, cookies, and AES-256-GCM encryption |
| **OAuth (Optional)** | `GOOGLE_CLIENT_ID`, `GITHUB_CLIENT_ID`, `OAUTH_FRONTEND_REDIRECT_URL` | Third-party SSO integration |
| **Detection** | `DEFAULT_SUPPRESSION_WINDOW_SEC`, `WATERMARK_POLL_INTERVAL_SEC` | Deduplication window and polling interval |

---

## Security

- **Password & Session Security:** **Argon2id** password hashing, short-lived JWT access tokens, and signed `httpOnly` refresh cookies.
- **MFA & Passwordless:** **TOTP MFA** with recovery codes, **WebAuthn Passkeys**, optional **OAuth 2.0**, and per-route rate limiting.
- **RBAC:** Least-privilege access across `ADMIN`, `SOC_MANAGER`, `INCIDENT_RESPONDER`, and `SECURITY_ANALYST`.
- **Encryption at Rest:** **AES-256-GCM** for sensitive platform settings; **Windows DPAPI** for endpoint agent credentials.
- **Input & Transport Safety:** Strict **Zod** payload validation, `mongoSanitize` NoSQL injection stripping, security headers, and `X-Powered-By` disabled.
- **Audit Trail:** Immutable logging of logins, role changes, triage updates, and admin settings changes with actor, IP, and timestamp.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS, Motion, Three.js, Lucide Icons, Socket.IO |
| **Backend API** | Node.js 20+, Express 4, TypeScript, Zod, Argon2id, JWT, `otpauth`, `@simplewebauthn` |
| **Detection Engine** | Python 3.11+, FastAPI, Uvicorn, Pydantic, PyYAML, Motor/PyMongo |
| **Endpoint Agent** | Python 3.10+, `pywin32`, `psutil`, `requests`, SQLite (WAL), Windows DPAPI |
| **Database & Ops** | MongoDB 7.0, Mongoose 8, Docker Compose, Nginx |

---

## Project Structure

```text
SentinelX/
├── apps/
│   ├── web/                 # React 18 + Vite + TypeScript SOC console (16 pages)
│   └── api/                 # Node.js + Express + Zod REST API & ingestion gateway
├── services/
│   └── detection/           # Python FastAPI detection, correlation & IOC engine
├── agents/
│   └── windows/             # Windows 10/11 Python telemetry agent
├── docker/                  # MongoDB init scripts & container assets
├── docs/                    # Architecture docs, interactive brochure & fresh screenshots
├── scripts/                 # Deploy & healthcheck scripts (.ps1 / .sh)
├── tools/                   # UI audit & capture utilities
├── docker-compose.yml       # Full-stack container orchestration
├── .env.example             # Environment variable template
└── package.json             # npm workspaces & root scripts
```

---

## License & Author

- **Author:** Priyam Mandal — [github.com/priyammandal11073-source/SentinelX](https://github.com/priyammandal11073-source/SentinelX)
- **Interactive Brochure:** [priyammandal11073-source.github.io/SentinelX](https://priyammandal11073-source.github.io/SentinelX/)
- **Extended Docs:** See [`docs/`](docs/) for architecture decisions, schemas, threat modeling, and deployment runbooks.
- **License:** **All Rights Reserved** — No open-source license has been selected yet.
