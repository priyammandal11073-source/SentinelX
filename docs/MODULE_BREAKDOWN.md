# SentinelX — Functional Module Breakdown & RBAC Model

## 1. Module Architecture Overview

SentinelX is partitioned into 17 cohesive functional modules. Each module encapsulates a specific domain of Security Operations, Incident Response, or Platform Administration.

```
+-----------------------------------------------------------------------------------+
|                            SentinelX Core Platform                                |
+-----------------------+-------------------------+---------------------------------+
|  Telemetry & Assets   |   Detection & Intel     |      Response & Operations      |
|  - Ingestion & Agents |   - Detection Rules     |      - Alert Management         |
|  - Log Sources        |   - Threat Intel & IOCs |      - Incident Response        |
|  - Event Explorer     |   - MITRE ATT&CK Engine |      - Investigation Timeline   |
+-----------------------+-------------------------+---------------------------------+
|                         Analytics & Intelligence                                  |
|  - Real-time SOC Dashboard       - Security Analytics & Reporting                 |
+-----------------------------------------------------------------------------------+
|                         Administration & Governance                               |
|  - Auth & RBAC        - User Management         - System Config   - Audit Trail   |
+-----------------------------------------------------------------------------------+
```

---

## 2. Comprehensive Module Catalog

### 2.1 Module 1: Authentication & Authorization
- **Purpose:** Secure identity verification and access management for platform users.
- **Key Features:**
  - Email/username + password authentication with bcrypt/Argon2id hashing.
  - Short-lived JSON Web Tokens (15 min access token) with secure httpOnly refresh tokens.
  - Session revocation and multi-tab synchronization.
  - Password complexity enforcement and brute-force lockout protection.
- **Dependencies:** User Management, Database Layer.
- **Priority:** **P0 (Critical Foundation)** | **Phase 1**

### 2.2 Module 2: User & Role Management
- **Purpose:** Manage analyst identities, account states, and role assignments.
- **Key Features:**
  - Create, view, update, deactivate user accounts.
  - Assign roles (`ADMIN`, `SOC_MANAGER`, `INCIDENT_RESPONDER`, `SECURITY_ANALYST`).
  - Analyst profiles and avatar display.
- **Dependencies:** Authentication & Authorization.
- **Priority:** **P0 (Critical Foundation)** | **Phase 1**

### 2.3 Module 3: SOC Dashboard
- **Purpose:** Real-time mission control center providing top-level situational awareness.
- **Key Features:**
  - High-level metric cards: Total Events Ingested, Open Alerts by Severity, Active Incidents, Agent Status.
  - Live alert ticker powered by Socket.IO with subtle incoming animation.
  - Ingestion velocity chart (events per second over time).
  - MITRE ATT&CK top tactics bar chart.
  - Time range selector (Last 1 hour, 6 hours, 24 hours, 7 days).
- **Dependencies:** Alert Management, Event Explorer, Endpoint Management, Socket.IO.
- **Priority:** **P1 (Core SOC)** | **Phase 3**

### 2.4 Module 4: Security Event Explorer
- **Purpose:** Interactive search, filtering, and deep inspection of normalized security telemetry.
- **Key Features:**
  - High-density log table with virtualized scrolling.
  - Multi-attribute filter bar: Timestamp range, Hostname, Event ID, Username, Source IP, Process Name.
  - JSON drawer inspection with syntax highlighting and field copy.
  - Fast context pivot buttons ("Find related events for this process/user").
- **Dependencies:** Event Ingestion API, MongoDB `security_events`.
- **Priority:** **P1 (Core SOC)** | **Phase 2**

### 2.5 Module 5: Endpoint & Agent Management
- **Purpose:** Track, provision, and monitor endpoint monitoring agents.
- **Key Features:**
  - Agent inventory table (Hostname, OS, IP, Agent Version, Status, Last Heartbeat).
  - Cryptographic Enrollment Token generation and revocation.
  - Real-time online/offline indicator based on heartbeat timeout (60 seconds).
  - Endpoint health telemetry inspection (CPU %, RAM %, Queue Depth).
- **Dependencies:** Ingestion API, Database Layer.
- **Priority:** **P0 (Critical Foundation)** | **Phase 1**

### 2.6 Module 6: Log Source Management
- **Purpose:** Configure and monitor specific telemetry streams within agents.
- **Key Features:**
  - View enabled log channels per agent (e.g., Windows Security, System, Sysmon).
  - Event ID filter configurations (e.g., include 4624, 4625, 4688; exclude high-volume benign noise).
  - Ingestion volume per channel monitoring.
- **Dependencies:** Endpoint & Agent Management.
- **Priority:** **P2 (Enhancement)** | **Phase 2**

### 2.7 Module 7: Detection Rules Management
- **Purpose:** Author, test, enable, and tune security detection rules.
- **Key Features:**
  - Declarative rule definition (YAML/JSON format with Sigma-style conditions).
  - Severity classification (Critical, High, Medium, Low, Informational).
  - MITRE ATT&CK technique tagging.
  - Single-event matching vs. multi-event threshold windows (e.g., $N$ events within $T$ seconds).
  - Rule enable/disable toggle and inline validation.
- **Dependencies:** Python Detection Service, Database Layer.
- **Priority:** **P0 (Critical Foundation)** | **Phase 2**

### 2.8 Module 8: Alert Management
- **Purpose:** Centralized queue for triaging, investigating, and resolving security alerts.
- **Key Features:**
  - Filterable alert queue with severity badges and status tabs.
  - Alert detail drawer: Triggering event summary, matched rule logic, host/user context.
  - Triage actions: Assign analyst, add triage notes, update status (`NEW`, `UNDER_REVIEW`, `TRUE_POSITIVE`, `FALSE_POSITIVE`, `CLOSED`).
  - One-click escalation to Incident.
- **Dependencies:** Detection Rules, Security Event Explorer, Socket.IO.
- **Priority:** **P1 (Core SOC)** | **Phase 3**

### 2.9 Module 9: Incident Management
- **Purpose:** Coordinate structured incident response workflows for confirmed security threats.
- **Key Features:**
  - Case creation with title, severity, lead responder, and summary.
  - Link multiple related alerts and raw security events as evidence.
  - Incident status workflow (`OPEN`, `CONTAINMENT`, `ERADICATION`, `RECOVERY`, `CLOSED_RESOLVED`).
  - Incident response notes, hypothesis documentation, and task checklist.
- **Dependencies:** Alert Management, User Management.
- **Priority:** **P1 (Core SOC)** | **Phase 4**

### 2.10 Module 10: Threat Intelligence Feeds
- **Purpose:** Ingest and manage external and internal cyber threat intelligence context.
- **Key Features:**
  - Threat actor profiling and threat advisory catalog.
  - Campaign tracking and threat group TTP descriptions.
  - Manual and structured threat intelligence entry.
- **Dependencies:** IOC Management, MITRE ATT&CK Mapping.
- **Priority:** **P2 (Enhancement)** | **Phase 4**

### 2.11 Module 11: IOC (Indicators of Compromise) Management
- **Purpose:** Maintain actionable database of malicious indicators for automated correlation.
- **Key Features:**
  - Structured storage of IPs, Domains, URLs, MD5, SHA1, SHA256 hashes.
  - Confidence scoring (0–100) and expiration dates.
  - Bulk CSV/JSON import of indicator lists.
  - Retrospective historical search ("Find where this IP appeared in past events").
- **Dependencies:** Security Event Explorer, Detection Engine.
- **Priority:** **P1 (Core SOC)** | **Phase 4**

### 2.12 Module 12: MITRE ATT&CK Mapping & Matrix
- **Purpose:** Visualize organizational detection coverage and correlate alerts to adversarial techniques.
- **Key Features:**
  - Interactive MITRE ATT&CK Matrix navigation (Reconnaissance through Impact).
  - Color-coded heatmap showing detection rule density per technique.
  - Drill-down from technique to active detection rules and historical alerts.
- **Dependencies:** Detection Rules, Alert Management.
- **Priority:** **P2 (Enhancement)** | **Phase 4**

### 2.13 Module 13: Investigation Timeline
- **Purpose:** Reconstruct chronological sequence of attacker and defender actions during an incident.
- **Key Features:**
  - Interactive visual timeline combining alerts, log events, analyst notes, and containment actions.
  - Time-scrubbing and milestone bookmarking.
  - Export timeline for post-incident review (PIR).
- **Dependencies:** Incident Management, Security Event Explorer.
- **Priority:** **P2 (Enhancement)** | **Phase 4**

### 2.14 Module 14: Security Analytics & Trends
- **Purpose:** Provide statistical insights into security posture, alert frequencies, and false positive ratios.
- **Key Features:**
  - Top attacked endpoints and most targeted user accounts.
  - Alert-to-Incident conversion ratio.
  - Mean Time to Acknowledge (MTTA) and Mean Time to Resolve (MTTR) trends.
  - Rule efficacy metrics (identifying noisy rules with high false-positive rates).
- **Dependencies:** Alert Management, Incident Management, MongoDB aggregation.
- **Priority:** **P2 (Enhancement)** | **Phase 5**

### 2.15 Module 15: Reports & Export
- **Purpose:** Generate executive summaries and operational audit reports.
- **Key Features:**
  - Incident post-mortem report generation (PDF/Markdown/HTML preview).
  - Executive weekly/monthly SOC summary.
  - Raw event and alert data export in CSV and JSON formats.
- **Dependencies:** Security Analytics, Incident Management.
- **Priority:** **P3 (Nice to Have)** | **Phase 5**

### 2.16 Module 16: System Administration & Configuration
- **Purpose:** Global platform configuration and operational parameter controls.
- **Key Features:**
  - Event retention policies (TTL configuration).
  - Ingestion rate limits and agent heartbeat timeout settings.
  - Ingestion API key management.
- **Dependencies:** Database Layer, Ingestion API.
- **Priority:** **P1 (Core Operations)** | **Phase 1 & 5**

### 2.17 Module 17: Audit Logs & Compliance
- **Purpose:** Comprehensive, tamper-evident recording of all administrative and analyst activities.
- **Key Features:**
  - Immutable audit trail recording Actor, Action, Target, IP Address, Timestamp, and State Diffs.
  - Filterable audit viewer for compliance review.
  - Inability for non-admins to view and any user to delete audit entries.
- **Dependencies:** Authentication & Authorization, Database Layer.
- **Priority:** **P1 (Core Governance)** | **Phase 1**

---

## 3. Role-Based Access Control (RBAC) Matrix

The following matrix defines the exact operational permissions across each module for the four platform roles:

| Module | Administrator (`ADMIN`) | SOC Manager (`SOC_MANAGER`) | Incident Responder (`INCIDENT_RESPONDER`) | Security Analyst (`SECURITY_ANALYST`) |
|---|:---:|:---:|:---:|:---:|
| **Auth & Profiles** | Read / Write / Self | Read / Write / Self | Read / Self | Read / Self |
| **User Management** | Full CRUD | Read-only | No Access | No Access |
| **SOC Dashboard** | Full Access | Full Access | Full Access | Full Access |
| **Event Explorer** | Full Access | Full Access | Full Access | Read / Query |
| **Agent Management** | Full CRUD + Token Revoke | Read-only | Read-only | Read-only |
| **Log Source Config** | Full CRUD | Read / Suggest | Read-only | Read-only |
| **Detection Rules** | Full CRUD + Deploy | Read / Tune / Approve | Read / Suggest | Read-only |
| **Alert Management** | Full Access | Full Access + Override | Read / Triage / Escalate | Read / Triage / Escalate |
| **Incident Management**| Full Access | Full Access + Close | Lead Case / Full Write | Read / Contribute Notes |
| **Threat Intelligence**| Full CRUD | Read / Write | Read / Write | Read-only |
| **IOC Management** | Full CRUD | Read / Write | Read / Write / Query | Read / Query |
| **MITRE ATT&CK** | Full View | Full View | Full View | Full View |
| **Investigation Timeline**| Full Access | Full Access | Full Write / Edit | Read-only |
| **Security Analytics** | Full Access | Full Access | Read-only | Read-only |
| **Reports & Export** | Full Access | Full Generate / Export | Export Case Reports | Export Assigned Alerts |
| **System Admin Config**| Full CRUD | Read-only | No Access | No Access |
| **Audit Logs** | Full Read (Immutable) | Read-only | No Access | No Access |

---

## 4. Module Implementation Priority & Phasing

To ensure steady, systematic development, modules are mapped across 5 implementation phases:

```
Phase 1: Foundation & Core Ingestion
  ├── Module 1: Authentication & Authorization (P0)
  ├── Module 2: User & Role Management (P0)
  ├── Module 5: Endpoint & Agent Management (P0)
  ├── Module 16: System Administration & Configuration (P1)
  └── Module 17: Audit Logs & Compliance (P1)

Phase 2: Normalization, Storage & Detection
  ├── Module 4: Security Event Explorer (P1)
  ├── Module 6: Log Source Management (P2)
  └── Module 7: Detection Rules Management (P0)

Phase 3: Real-Time Monitoring & Alert Operations
  ├── Module 3: SOC Dashboard (P1)
  └── Module 8: Alert Management (P1)

Phase 4: Threat Intelligence & Incident Response
  ├── Module 9: Incident Management (P1)
  ├── Module 10: Threat Intelligence Feeds (P2)
  ├── Module 11: IOC Management (P1)
  ├── Module 12: MITRE ATT&CK Mapping (P2)
  └── Module 13: Investigation Timeline (P2)

Phase 5: Analytics, Reporting & Hardening
  ├── Module 14: Security Analytics & Trends (P2)
  └── Module 15: Reports & Export (P3)
```

