# SentinelX — Software Requirements Specification (SRS)

## 1. Introduction

### 1.1 Document Purpose
This Software Requirements Specification (SRS) establishes the complete functional and non-functional requirements, data definitions, external interfaces, quality attributes, and operational workflows for **SentinelX**, a Security Operations Center (SOC) and Security Information and Event Management (SIEM) platform. It provides the definitive technical baseline for architecture, implementation, and verification throughout the project lifecycle.

### 1.2 Intended Audience
This specification is designed for software engineers, security analysts, detection engineers, and evaluators reviewing the technical rigor, security controls, and architectural completeness of the platform.

---

## 2. Purpose and Scope

### 2.1 Product Vision
SentinelX bridges the gap between raw operating system telemetry and defensive incident response. It is engineered to collect authentic security logs from endpoints, normalize polymorphic event formats into a structured Common Event Schema, execute deterministic threat detection rules, manage the lifecycle of security alerts and incidents, correlate threat intelligence indicators, and provide real-time situational awareness through an analyst-centric web console.

### 2.2 Operational Scope
- **Initial Deployment Baseline:** Single monitored Windows 11 host operating a custom Python telemetry agent transmitting authentic Windows Security Event Logs to a local Node.js ingestion gateway, evaluated by an independent Python detection service, persisted in MongoDB, and presented via a React/Vite single-page web console.
- **Future Expansion Scope:** Ingestion of Linux `auditd`/`eBPF` events, network sensor flows, automated SOAR containment capabilities, and multi-tenant telemetry streams.

---

## 3. Definitions and Terminology

| Term / Acronym | Definition |
|---|---|
| **SIEM** | Security Information and Event Management. Centralized system for aggregating and analyzing security telemetry. |
| **SOC** | Security Operations Center. Organizational unit monitoring, detecting, analyzing, and responding to cyber threats. |
| **IOC** | Indicator of Compromise. Forensic artifact (hash, IP address, domain, URL) indicating a potential intrusion. |
| **TTP** | Tactics, Techniques, and Procedures. The behavioral patterns and attack strategies employed by threat actors. |
| **MITRE ATT&CK** | Globally accessible knowledge base of adversary tactics and techniques based on real-world observations. |
| **LOLBin** | Living-off-the-Land Binary. Legitimate OS binary abused by adversaries to execute malicious actions (e.g., `certutil`, `powershell`, `wmic`). |
| **MTTD** | Mean Time to Detect. Average duration elapsed between an adversary action and system alert generation. |
| **MTTR** | Mean Time to Respond. Average duration elapsed between alert generation and incident mitigation/containment. |
| **ECS** | Elastic Common Schema. Industry-standard specification for uniform log normalization. |
| **True Positive (TP)** | A security alert triggered by genuine malicious, suspicious, or policy-violating activity. |
| **False Positive (FP)** | A security alert triggered by benign, authorized operational behavior misclassified as suspicious. |
| **Spool Buffer** | Local persistent storage mechanism on an agent used to hold events during network or backend unreachability. |

---

## 4. Product Perspective

SentinelX is structured as a decoupled, service-oriented system comprising four primary tiers:
1. **Endpoint Telemetry Tier:** Python-based native agent running on monitored hosts.
2. **Ingestion & Application Tier:** Node.js/Express server providing ingestion validation, normalization, REST APIs, and Socket.IO WebSocket broadcasting.
3. **Detection & Intelligence Tier:** Python/FastAPI microservice executing deterministic rule logic and sliding-window aggregations.
4. **Data Persistence Tier:** MongoDB 7.0+ document database supporting time-series indexing and TTL retention.

```mermaid
graph LR
    subgraph "Endpoints"
        WA["Windows 11 Agent"]
    end
    subgraph "Core Server (Node.js)"
        ING["Ingestion Gateway"]
        API["Application API"]
        SIO["Socket.IO Server"]
    end
    subgraph "Detection Service (Python)"
        DET["Detection Engine"]
    end
    subgraph "Database (MongoDB)"
        DB[("MongoDB 7.0+")]
    end
    subgraph "Analyst Console (React)"
        UI["Web SPA"]
    end

    WA -->|HTTPS / API Key| ING
    ING -->|Normalized Batch| DB
    ING -->|Webhook| DET
    DET -->|Alert Push| API
    API -->|Save Alert| DB
    API -->|Emit alert:new| SIO
    SIO -->|WebSocket Stream| UI
    UI -->|REST / JWT| API
```

---

## 5. User Classes and Permissions

The platform enforces strict Role-Based Access Control (RBAC) across four operational personas:

| User Class | Role Code | Responsibilities | Default Access Level |
|---|---|---|---|
| **Platform Administrator** | `ADMIN` | System configuration, agent enrollment tokens, user provisioning, global retention rules, audit log review. | Complete administrative read, write, update, and delete access across all modules. |
| **SOC Manager** | `SOC_MANAGER` | Shift governance, SLA tracking, compliance reporting, detection policy review, rule approval. | Read-all access; write/update access on rules, alerts, incidents, reports, and analytics. Read-only on system configuration. |
| **Incident Responder** | `INCIDENT_RESPONDER` | Lead investigative cases, reconstruct attack timelines, gather forensic evidence, record containment actions. | Read/write access on alerts, incidents, timeline, evidence, and IOCs. Read-only on agents and system settings. |
| **Security Analyst** | `SECURITY_ANALYST` | Triage incoming alerts, explore raw security logs, perform initial TP/FP disposition, query IOCs. | Read access on events, alerts, dashboard, and IOCs; triage write access on assigned alerts. No access to system admin or user management. |

---

## 6. Functional Requirements by Module

### 6.1 Authentication and Authorization (FR-AUTH)
- **Purpose:** Provide secure identity verification and cryptographically robust session management for platform users.
- **Main Capabilities:** Username/password authentication, short-lived JWT access tokens, httpOnly refresh token rotation, multi-factor token revocation, account lockout protection.
- **User Permissions:** All users (unauthenticated for login; authenticated for refresh/logout).
- **Inputs & Outputs:** Inputs: Login credentials (JSON). Outputs: Signed JWT access token (15 min), httpOnly refresh cookie (7 days), user profile metadata.
- **Dependencies:** User Management, Database Layer.
- **Expected Behaviour:** Upon 5 consecutive failed login attempts within 15 minutes, the account is temporarily locked for 15 minutes. Passwords must be hashed using Argon2id or bcrypt (work factor >= 12).
- **Requirements & Acceptance Criteria:**
  - `FR-AUTH-001`: The system shall verify user identity using email/username and password hashed via Argon2id or bcrypt.
  - `FR-AUTH-002`: The system shall issue a signed JWT access token valid for exactly 15 minutes upon successful authentication.
  - `FR-AUTH-003`: The system shall issue a cryptographically random refresh token stored in an `httpOnly`, `Secure`, `SameSite=Strict` cookie valid for 7 days.
  - `FR-AUTH-004`: The system shall enforce refresh token rotation, invalidating previous refresh tokens upon single use and detecting token reuse.
  - `FR-AUTH-005`: The system shall lock out accounts for 15 minutes after 5 consecutive failed authentication attempts within a rolling 15-minute window.

### 6.2 User and Role Management (FR-USER)
- **Purpose:** Manage analyst profiles, lifecycle states, and role assignments.
- **Main Capabilities:** Create, list, update, and deactivate user accounts; assign RBAC roles; update personal analyst profiles.
- **User Permissions:** `ADMIN` (Full CRUD); other roles (view directory, edit own profile).
- **Inputs & Outputs:** Inputs: User creation/update payloads. Outputs: User profile objects (excluding password hashes).
- **Dependencies:** FR-AUTH.
- **Expected Behaviour:** Users cannot delete their own account or modify their own role. Account deletion performs soft deactivation (`status: SUSPENDED`) to preserve historical audit references.
- **Requirements & Acceptance Criteria:**
  - `FR-USER-001`: The system shall allow an Administrator to create user accounts with unique username, email, and initial temporary password.
  - `FR-USER-002`: The system shall restrict role assignments strictly to the four valid platform roles (`ADMIN`, `SOC_MANAGER`, `INCIDENT_RESPONDER`, `SECURITY_ANALYST`).
  - `FR-USER-003`: The system shall soft-delete user accounts, ensuring foreign references in audit logs, alerts, and incidents remain intact.

### 6.3 SOC Dashboard (FR-DASH)
- **Purpose:** Provide real-time operational visibility and situational awareness across security metrics.
- **Main Capabilities:** Real-time alert counter by severity, ingestion velocity graph (events/sec), online agent status tracker, MITRE ATT&CK tactic heat summary, incoming live alert feed.
- **User Permissions:** All authenticated roles.
- **Inputs & Outputs:** Inputs: Real-time Socket.IO messages, query parameters for time windows. Outputs: Rendered metric cards, SVG/Canvas charts, animated alert feeds.
- **Dependencies:** FR-ALRT, FR-AGNT, FR-COLL, Socket.IO.
- **Expected Behaviour:** Data on the dashboard updates automatically within 1.5 seconds of a backend event without requiring a page refresh.
- **Requirements & Acceptance Criteria:**
  - `FR-DASH-001`: The dashboard shall display live counters for Active Alerts categorized by severity (Critical, High, Medium, Low, Informational).
  - `FR-DASH-002`: The dashboard shall render an ingestion velocity line chart displaying events ingested per second over selected windows (1h, 6h, 24h, 7d).
  - `FR-DASH-003`: The dashboard shall reflect endpoint agent connection status changes within 60 seconds of missed heartbeats.
  - `FR-DASH-004`: The dashboard shall animate incoming alerts using GPU-accelerated micro-interactions complying with user motion preferences.

### 6.4 Endpoint and Agent Management (FR-AGNT)
- **Purpose:** Provision, authenticate, monitor, and revoke telemetry collection agents.
- **Main Capabilities:** Generate enrollment tokens, register new agents, process periodic heartbeats, track endpoint hardware health, revoke agent access.
- **User Permissions:** `ADMIN` (Enrollment token creation, agent revocation); all roles (read agent inventory).
- **Inputs & Outputs:** Inputs: Enrollment handshake requests, heartbeat telemetry. Outputs: Agent inventory status, unique `agent_id`, hashed API keys.
- **Dependencies:** Database Layer, Ingestion API.
- **Expected Behaviour:** Agents submit heartbeats every 30 seconds. If an agent fails to send a heartbeat for 90 seconds, the system marks its status as `OFFLINE`.
- **Requirements & Acceptance Criteria:**
  - `FR-AGNT-001`: The system shall generate single-use or time-bound cryptographic enrollment tokens for agent registration.
  - `FR-AGNT-002`: The system shall assign a unique UUIDv4 `agent_id` and generate a cryptographically strong API key upon successful agent enrollment.
  - `FR-AGNT-003`: The system shall update agent health metrics (CPU %, RAM %, local spool queue depth) on every received heartbeat.
  - `FR-AGNT-004`: The system shall immediately reject telemetry from agents whose status has been set to `REVOKED`.

### 6.5 Security Event Collection (FR-COLL)
- **Purpose:** Capture genuine, unadulterated operating system security events on monitored endpoints.
- **Main Capabilities:** Subscribe to Windows Security Event Log channel via native APIs (`winevt` / `win32evtlog`), extract structured fields, buffer locally in SQLite FIFO queue, transmit batches over HTTPS.
- **User Permissions:** Agent service (System / Administrator privileges on the monitored endpoint).
- **Inputs & Outputs:** Inputs: OS Event Log records. Outputs: Structured JSON batch payloads delivered to `/api/v1/events/ingest`.
- **Dependencies:** Windows 11 host operating system, local SQLite database.
- **Expected Behaviour:** During network disconnections, events are preserved in the local SQLite spool. Upon reconnection, events are transmitted in chronological order with exponential backoff and jitter.
- **Requirements & Acceptance Criteria:**
  - `FR-COLL-001`: The agent shall capture Windows Security Event IDs 4624 (Logon), 4625 (Failed Logon), 4688 (Process Creation), 4672 (Special Privileges), and 7045 (Service Installed).
  - `FR-COLL-002`: The agent shall extract process command line arguments, parent process identifiers, target usernames, workstation names, and source IP addresses.
  - `FR-COLL-003`: The agent shall store uncommitted events in a local SQLite FIFO queue with a maximum capacity of at least 50,000 events.
  - `FR-COLL-004`: The agent shall enforce exponential backoff with jitter upon receiving HTTP 429 or 5xx responses from the ingestion gateway.

### 6.6 Security Event Explorer (FR-EXPL)
- **Purpose:** Provide high-speed search, filtering, and deep forensic inspection of normalized security logs.
- **Main Capabilities:** Multi-field filtering (Time range, Hostname, Event ID, Username, Source IP, Process Name), virtualized scrolling table, raw JSON inspect drawer, one-click pivot filters.
- **User Permissions:** All authenticated roles.
- **Inputs & Outputs:** Inputs: Search query parameters, pagination tokens. Outputs: Paginated list of normalized events, raw XML/Dict viewer.
- **Dependencies:** FR-NORM, MongoDB `security_events`.
- **Expected Behaviour:** Queries across 100,000 indexed event records return initial page results within 1.0 second on local hardware.
- **Requirements & Acceptance Criteria:**
  - `FR-EXPL-001`: The explorer shall support filtering by timestamp range, event code, host, username, source IP, and process name.
  - `FR-EXPL-002`: The explorer shall render event rows in a dense, virtualized table to maintain 60 FPS performance during rapid scrolling.
  - `FR-EXPL-003`: The explorer shall provide a side drawer displaying complete normalized fields alongside the unmodified raw event JSON.
  - `FR-EXPL-004`: The explorer shall provide one-click pivot buttons to filter by a selected field value without clearing other active filters.

### 6.7 Log Source Management (FR-LSRC)
- **Purpose:** Monitor and configure active telemetry channels and event filtering policies per agent.
- **Main Capabilities:** View enabled log channels, inspect event ingestion volume per channel, configure event ID inclusion/exclusion rules.
- **User Permissions:** `ADMIN` (Full CRUD); `SOC_MANAGER` (Read/Tune); Analysts (Read-only).
- **Inputs & Outputs:** Inputs: Log channel filter configurations. Outputs: Channel status and volume statistics.
- **Dependencies:** FR-AGNT, FR-COLL.
- **Expected Behaviour:** Modifications to channel filters are transmitted to agents via configuration updates on subsequent heartbeat cycles.
- **Requirements & Acceptance Criteria:**
  - `FR-LSRC-001`: The system shall track and display ingestion throughput (events/min) broken down by log source provider and channel.
  - `FR-LSRC-002`: The system shall allow an Administrator to define event ID inclusion and exclusion filters to suppress high-volume benign noise at the collection point.

### 6.8 Event Normalization (FR-NORM)
- **Purpose:** Transform platform-specific, heterogeneous event logs into the SentinelX Common Event Schema.
- **Main Capabilities:** Parse Windows XML/Dict payloads into normalized fields (`@timestamp`, `event.code`, `event.action`, `host.hostname`, `user.name`, `process.command_line`, `network.source_ip`).
- **User Permissions:** Automated internal ingestion pipeline.
- **Inputs & Outputs:** Inputs: Raw agent batch payloads. Outputs: Normalized BSON documents inserted into `security_events`.
- **Dependencies:** Ingestion API, Database Layer.
- **Expected Behaviour:** Any field that fails validation or is absent in the source log is populated with `null` without rejecting the entire event batch; errors are logged in the normalization metrics.
- **Requirements & Acceptance Criteria:**
  - `FR-NORM-001`: The normalizer shall convert Windows logon types (e.g., Type 2 Interactive, Type 3 Network, Type 10 RemoteInteractive) into descriptive schema attributes.
  - `FR-NORM-002`: The normalizer shall parse command-line strings and extract process executable names and parameters into dedicated fields.
  - `FR-NORM-003`: The normalizer shall preserve the complete, unmodified raw event object in the `raw` sub-document for forensic defensibility.

### 6.9 Detection Rules Management (FR-RULE)
- **Purpose:** Author, evaluate, test, and tune deterministic threat detection rules.
- **Main Capabilities:** Declarative YAML/JSON rule schema, single-event pattern matching, multi-event sliding window aggregation, MITRE ATT&CK technique tagging, rule testing against historical events.
- **User Permissions:** `ADMIN` (Full CRUD + Deploy); `SOC_MANAGER` (Read/Tune/Approve); Analysts (Read-only).
- **Inputs & Outputs:** Inputs: Detection rule definitions (YAML/JSON). Outputs: Rule catalog, compiled detection queries, test match results.
- **Dependencies:** Detection Engine (Python), MongoDB `detection_rules`.
- **Expected Behaviour:** Modifying a rule's enabled state takes effect in the detection engine within 5 seconds without restarting the service.
- **Requirements & Acceptance Criteria:**
  - `FR-RULE-001`: The system shall support declarative rules defining match conditions on normalized fields using equality, regex, and set membership operators.
  - `FR-RULE-002`: The system shall support stateful threshold rules specifying $N$ matching events grouped by attributes (e.g., `user.name`, `host.hostname`) within a sliding window of $T$ seconds.
  - `FR-RULE-003`: Each rule must specify a severity level (`CRITICAL`, `HIGH`, `MEDIUM`, `LOW`, `INFORMATIONAL`) and at least one valid MITRE ATT&CK Tactic and Technique ID.
  - `FR-RULE-004`: The system shall validate rule logic syntax prior to persistence to prevent invalid queries or ReDoS patterns.

### 6.10 Alert Management (FR-ALRT)
- **Purpose:** Manage the centralized queue of security alerts generated by the detection engine.
- **Main Capabilities:** Filterable alert list, triage lifecycle states (`NEW`, `ACKNOWLEDGED`, `UNDER_INVESTIGATION`, `CONFIRMED_TRUE_POSITIVE`, `CLOSED_FALSE_POSITIVE`, `ESCALATED`), analyst assignment, investigative notes, escalation to incident.
- **User Permissions:** `ADMIN`, `SOC_MANAGER`, `INCIDENT_RESPONDER`, `SECURITY_ANALYST` (Triage write); Analysts cannot delete alerts.
- **Inputs & Outputs:** Inputs: Triage status updates, notes, assignment requests. Outputs: Updated alert objects, real-time Socket.IO broadcasts.
- **Dependencies:** FR-RULE, FR-NORM, Socket.IO.
- **Expected Behaviour:** Transitioning an alert to `CLOSED_FALSE_POSITIVE` requires a mandatory analyst justification note to assist future rule tuning.
- **Requirements & Acceptance Criteria:**
  - `FR-ALRT-001`: The system shall create an alert record within 1.5 seconds of a detection rule match or IOC hit.
  - `FR-ALRT-002`: The system shall broadcast new alerts to connected web clients via Socket.IO room `alerts`.
  - `FR-ALRT-003`: The system shall support assigning alerts to specific analysts and tracking assignment history.
  - `FR-ALRT-004`: The system shall mandate an explanatory rationale note when an analyst designates an alert as `CLOSED_FALSE_POSITIVE`.

### 6.11 Incident Management (FR-INCD)
- **Purpose:** Coordinate structured incident response workflows for validated, multi-stage security threats.
- **Main Capabilities:** Case creation, multi-alert aggregation, incident severity calculation, lead responder assignment, containment checklist, remediation tracking, SLA monitoring.
- **User Permissions:** `ADMIN`, `SOC_MANAGER` (Full CRUD + Close); `INCIDENT_RESPONDER` (Lead case, write notes/actions); Analysts (Read, contribute notes).
- **Inputs & Outputs:** Inputs: Incident creation requests, linked alert IDs, case notes. Outputs: Structured incident documents, post-incident case summaries.
- **Dependencies:** FR-ALRT, FR-USER, Database Layer.
- **Expected Behaviour:** When multiple alerts are escalated into an incident, the incident severity defaults to the highest severity among linked alerts unless manually overridden.
- **Requirements & Acceptance Criteria:**
  - `FR-INCD-001`: The system shall generate a unique, sequential incident identifier (e.g., `INC-2026-0001`).
  - `FR-INCD-002`: The system shall support linking multiple alerts and independent security events to a single incident case.
  - `FR-INCD-003`: The system shall support standard incident lifecycle phases: `OPEN`, `INVESTIGATING`, `CONTAINMENT`, `ERADICATION`, `RECOVERY`, `CLOSED_RESOLVED`.
  - `FR-INCD-004`: The system shall track SLA targets based on incident severity (Critical: 15 min acknowledge, 60 min containment).

### 6.12 Threat Intelligence Management (FR-TINT)
- **Purpose:** Maintain threat actor profiles, attack campaign context, and external intelligence references.
- **Main Capabilities:** Threat actor catalog, campaign documentation, associated TTP mappings, intelligence advisory repository.
- **User Permissions:** `ADMIN`, `SOC_MANAGER`, `INCIDENT_RESPONDER` (Read/Write); Analysts (Read-only).
- **Inputs & Outputs:** Inputs: Threat intelligence advisories and campaign profiles. Outputs: Enriched incident context and actor dossiers.
- **Dependencies:** FR-IOCS, FR-MITR.
- **Expected Behaviour:** Linking an incident to a known threat actor automatically associates known actor TTPs and related IOCs with the case file.
- **Requirements & Acceptance Criteria:**
  - `FR-TINT-001`: The system shall store threat actor profiles including aliases, suspected motivation, observed campaigns, and target sectors.
  - `FR-TINT-002`: The system shall map threat campaigns directly to associated MITRE ATT&CK techniques.

### 6.13 IOC (Indicators of Compromise) Management (FR-IOCS)
- **Purpose:** Store, validate, correlate, and manage technical indicators of malicious activity.
- **Main Capabilities:** Manage IPv4, IPv6, Domain, URL, MD5, SHA1, SHA256 indicators; confidence scoring (0–100); bulk CSV/JSON import; real-time memory matching; retrospective historical search.
- **User Permissions:** `ADMIN`, `SOC_MANAGER`, `INCIDENT_RESPONDER` (Full CRUD); Analysts (Read/Query).
- **Inputs & Outputs:** Inputs: Indicator values, threat metadata, bulk files. Outputs: Indicator catalog, historical match reports.
- **Dependencies:** Detection Engine, FR-EXPL.
- **Expected Behaviour:** Indicators loaded into the system are synchronized into an in-memory hash set in the Python detection service for $O(1)$ lookup during event ingestion.
- **Requirements & Acceptance Criteria:**
  - `FR-IOCS-001`: The system shall validate indicator syntax strictly (e.g., regex validation for RFC IPv4/IPv6, FQDN domain formats, 64-character hex strings for SHA256).
  - `FR-IOCS-002`: The detection engine shall match incoming event IPs, domains, and hashes against active IOCs in real time.
  - `FR-IOCS-003`: The system shall support retrospective search, querying the past 7 days of normalized events for newly added indicators.
  - `FR-IOCS-004`: The system shall support bulk import of up to 10,000 indicators via CSV or JSON file uploads.

### 6.14 MITRE ATT&CK Mapping (FR-MITR)
- **Purpose:** Correlate detection capabilities and observed security events against the MITRE ATT&CK Enterprise Matrix.
- **Main Capabilities:** Matrix visualization across 14 enterprise tactics, detection rule coverage heatmaps, historical alert frequency overlays, technique drill-down.
- **User Permissions:** All authenticated roles (Read-only visualization).
- **Inputs & Outputs:** Inputs: Active detection rule tags, historical alert records. Outputs: Interactive matrix view, technique statistics.
- **Dependencies:** FR-RULE, FR-ALRT.
- **Expected Behaviour:** Clicking a technique in the matrix displays all detection rules covering that technique and any historical alerts generated by it.
- **Requirements & Acceptance Criteria:**
  - `FR-MITR-001`: The system shall maintain an accurate internal catalog of MITRE ATT&CK Enterprise Tactics (TA0001 through TA0040) and Techniques.
  - `FR-MITR-002`: The system shall render an interactive visual matrix highlighting techniques covered by enabled detection rules.
  - `FR-MITR-003`: The system shall display alert volume density overlays across tactics for selectable time windows.

### 6.15 Investigation Timeline (FR-TIME)
- **Purpose:** Reconstruct the precise chronological sequence of attack activities, analyst discoveries, and containment actions.
- **Main Capabilities:** Visual timeline combining alerts, log events, forensic evidence, analyst notes, and status updates; milestone bookmarking; exportable chronology.
- **User Permissions:** `ADMIN`, `SOC_MANAGER`, `INCIDENT_RESPONDER` (Full edit); Analysts (Read-only).
- **Inputs & Outputs:** Inputs: Linked alerts, log events, manual timeline entries. Outputs: Interactive chronological visual representation.
- **Dependencies:** FR-INCD, FR-EXPL.
- **Expected Behaviour:** Events added to an incident timeline are ordered chronologically by original `@timestamp` rather than ingestion time.
- **Requirements & Acceptance Criteria:**
  - `FR-TIME-001`: The timeline shall display multi-source entries (Alerts, Security Events, Analyst Notes, Containment Actions) in strict chronological sequence.
  - `FR-TIME-002`: The system shall allow analysts to add custom milestone annotations with Markdown formatting.
  - `FR-TIME-003`: The timeline shall support zooming and filtering by entry category.

### 6.16 Security Analytics and Reporting (FR-ANLT)
- **Purpose:** Generate operational security insights, efficiency metrics, and executive post-incident reports.
- **Main Capabilities:** Aggregate metrics (MTTD, MTTR, alert volume, top targeted hosts/users, rule false-positive ratios); export Post-Incident Review (PIR) reports in Markdown and HTML.
- **User Permissions:** `ADMIN`, `SOC_MANAGER` (Full generate/export); Responders/Analysts (View assigned metrics).
- **Inputs & Outputs:** Inputs: Aggregated alert, event, and incident records. Outputs: Chart visualizations, exportable report documents.
- **Dependencies:** FR-ALRT, FR-INCD, Database Layer.
- **Expected Behaviour:** Reports compile incident details, timeline milestones, affected assets, identified root causes, and remediation notes into a structured document.
- **Requirements & Acceptance Criteria:**
  - `FR-ANLT-001`: The system shall calculate Mean Time to Detect (MTTD) and Mean Time to Respond (MTTR) over configurable intervals.
  - `FR-ANLT-002`: The system shall identify detection rules with false-positive rates exceeding 20% to facilitate tuning.
  - `FR-ANLT-003`: The system shall generate comprehensive Post-Incident Review reports exportable in Markdown and printable HTML format.

### 6.17 Audit Logs (FR-AUDT)
- **Purpose:** Provide an immutable, tamper-evident record of all security-relevant platform operations.
- **Main Capabilities:** Record user authentication, rule modifications, alert triage actions, incident updates, user management actions, and configuration changes; filterable compliance viewer.
- **User Permissions:** `ADMIN` (Read-only viewer); no user role can edit or delete audit entries.
- **Inputs & Outputs:** Inputs: System and user actions. Outputs: Immutable audit entries in MongoDB `audit_logs`.
- **Dependencies:** All application controllers, Database Layer.
- **Expected Behaviour:** Audit log creation is executed synchronously with state modifications. If audit record creation fails, the parent transaction/action is aborted.
- **Requirements & Acceptance Criteria:**
  - `FR-AUDT-001`: The system shall record an audit log entry for every state-altering action containing timestamp, actor ID, action type, target resource, source IP, and status.
  - `FR-AUDT-002`: The system shall expose no API endpoint or mechanism allowing modification or deletion of existing audit records.
  - `FR-AUDT-003`: Non-administrative users shall have zero access to the audit log viewer interface.

### 6.18 System Administration (FR-SYSA)
- **Purpose:** Govern platform-wide operational configurations, data retention policies, and ingestion parameters.
- **Main Capabilities:** Configure event retention periods (TTL), manage ingestion rate limits, view system service health, manage ingestion API keys.
- **User Permissions:** `ADMIN` (Full CRUD).
- **Inputs & Outputs:** Inputs: System configuration values. Outputs: Active configuration settings.
- **Dependencies:** Database Layer, Ingestion API.
- **Expected Behaviour:** Retention policy modifications update MongoDB TTL index parameters dynamically.
- **Requirements & Acceptance Criteria:**
  - `FR-SYSA-001`: The system shall allow an Administrator to configure raw event data retention periods (default: 14 days).
  - `FR-SYSA-002`: The system shall allow setting per-agent rate limits (default: 100 batches per minute).
  - `FR-SYSA-003`: The system shall provide a health endpoint (`/health`) reporting status of MongoDB, Node.js server, and Python detection service.

---

## 7. Non-Functional Requirements (Quality Attributes)

> **Validation Note:** Performance, latency, and scalability metrics marked below represent **proposed engineering targets** based on local development benchmarks and will be formally verified during Phase 5 testing.

### 7.1 Performance (NFR-PERF)
- `NFR-PERF-001` *(Proposed Target)*: Ingestion API response time for a batch of up to 100 events shall be $\le 150\text{ ms}$ on local developer hardware.
- `NFR-PERF-002` *(Proposed Target)*: Detection engine rule evaluation per 100-event batch shall complete in $\le 500\text{ ms}$.
- `NFR-PERF-003` *(Proposed Target)*: End-to-end latency from event ingestion to Socket.IO alert delivery at the browser client shall be $\le 1.5\text{ seconds}$.
- `NFR-PERF-004` *(Proposed Target)*: Event Explorer queries across 100,000 indexed records with compound filters shall return within $\le 1.0\text{ second}$.

### 7.2 Scalability (NFR-SCAL)
- `NFR-SCAL-001`: The ingestion architecture shall support continuous ingestion of at least 200 events/second on a single local development instance.
- `NFR-SCAL-002`: The MongoDB data layer shall accommodate at least 2,000,000 normalized events under active compound indexes without database crash.

### 7.3 Reliability (NFR-REL)
- `NFR-REL-001`: The endpoint agent shall buffer events in local SQLite storage during network or backend unreachability, guaranteeing zero telemetry loss for outages lasting up to 50,000 spooled events.
- `NFR-REL-002`: A crash or restart of the Python detection engine shall not halt or drop event ingestion on the Node.js backend.

### 7.4 Availability (NFR-AVAL)
- `NFR-AVAL-001`: The application backend and ingestion gateway shall maintain 99.5% uptime during standard local operational testing.
- `NFR-AVAL-002`: Graceful shutdown handlers shall ensure in-flight ingestion batches are committed to MongoDB before process termination.

### 7.5 Security (NFR-SEC)
- `NFR-SEC-001`: All inter-service and client communications shall occur over TLS (HTTPS / WSS).
- `NFR-SEC-002`: User passwords shall be hashed using Argon2id or bcrypt (work factor $\ge 12$).
- `NFR-SEC-003`: Agent authentication shall enforce 256-bit entropy API keys validated via SHA-256 database hashes.
- `NFR-SEC-004`: Telemetry logs rendered in the UI shall be strictly treated as untrusted input and HTML-encoded to prevent Stored XSS.
- `NFR-SEC-005`: All database queries shall use parameterized object selectors to eliminate NoSQL injection vulnerabilities.

### 7.6 Maintainability (NFR-MAINT)
- `NFR-MAINT-001`: All TypeScript code across web and API modules shall be compiled with strict mode (`"strict": true`) with zero allowed implicit `any`.
- `NFR-MAINT-002`: All Python services and agents shall pass static type checking via `mypy` and linting via `ruff`.
- `NFR-MAINT-003`: Architecture shall enforce separation of concerns: controllers, business services, and database access layers shall be strictly isolated.

### 7.7 Usability (NFR-USE)
- `NFR-USE-001`: The UI shall adhere to a high-density operational layout allowing at least 15 log rows visible on a 1080p display above the fold.
- `NFR-USE-002`: The UI shall provide a Global Command Palette (`Ctrl/Cmd + K`) for instant navigation and action execution.
- `NFR-USE-003`: Common alert triage actions shall be executable via dedicated single-key shortcuts (`J`/`K` navigation, `E` escalate, `F` false positive).

### 7.8 Accessibility (NFR-ACC)
- `NFR-ACC-001`: The UI shall support both dark and light themes conforming to WCAG 2.1 AA contrast ratios ($\ge 4.5:1$ for normal text).
- `NFR-ACC-002`: All UI animations shall strictly respect `@media (prefers-reduced-motion: reduce)`, disabling motion when requested.
- `NFR-ACC-003`: All interactive elements shall be fully navigable via keyboard with visible focus indicators.

### 7.9 Data Integrity (NFR-DATA)
- `NFR-DATA-001`: Every normalized event document shall contain an immutable ISO-8601 `@timestamp` reflecting the original operating system occurrence time.
- `NFR-DATA-002`: Unmodified raw log payloads shall be permanently preserved in the event record to maintain forensic chain of custody.

### 7.10 Error Handling (NFR-ERR)
- `NFR-ERR-001`: All API error responses shall follow a standardized envelope (`{ success: false, error: { code, message, details } }`).
- `NFR-ERR-002`: API error messages returned to clients shall never disclose database schema details, SQL/NoSQL syntax, or server stack traces.

---

## 8. SOC Operational Workflows

### 8.1 Workflow 1: Monitored Endpoint Registration
```mermaid
sequenceDiagram
    autonumber
    actor Admin as Administrator
    participant UI as SentinelX Web Console
    participant API as Ingestion / App API
    participant DB as MongoDB
    participant Agent as Windows 11 Agent

    Admin->>UI: Request Enrollment Token
    UI->>API: POST /api/v1/agents/tokens
    API->>DB: Save Token (TTL: 1 hour)
    API-->>UI: Return Enrollment Token
    Admin->>Agent: Configure Token in Agent Config
    Agent->>API: POST /api/v1/agents/register (Token, Host Metadata)
    API->>API: Validate Token
    API->>DB: Create Agent Record (Generate agent_id, hash API Key)
    API-->>Agent: Return agent_id & Plaintext API Key
    Agent->>Agent: Store API Key Securely & Start Heartbeat Loop
    Agent->>API: POST /api/v1/agents/:id/heartbeat
    API->>DB: Update last_heartbeat_at & Status = ONLINE
    API-->>UI: Socket.IO emit("agent:status_change")
```

### 8.2 Workflow 2: Windows Security Event Collection & Normalization
```mermaid
sequenceDiagram
    autonumber
    participant WinOS as Windows 11 OS (Security Channel)
    participant Agent as Python Agent (Win32 API)
    participant Spool as Local SQLite Spool
    participant Ingest as Ingestion API
    participant DB as MongoDB

    WinOS->>Agent: Event Published (e.g., 4688 Process Creation)
    Agent->>Agent: Extract Event XML, Format JSON
    Agent->>Spool: Enqueue Event Record
    Agent->>Spool: Dequeue Batch (up to 100 events)
    Agent->>Ingest: POST /api/v1/events/ingest (Batch, API Key)
    Ingest->>Ingest: Authenticate Agent, Validate Schema
    Ingest->>Ingest: Normalize to Common Event Schema
    Ingest->>DB: insertMany(security_events)
    Ingest-->>Agent: HTTP 202 Accepted (Batch Ack)
    Agent->>Spool: Commit Transaction (Delete Spooled Batch)
```

### 8.3 Workflow 3: Suspicious Login Detection & Real-Time Alert Generation
```mermaid
sequenceDiagram
    autonumber
    participant Ingest as Ingestion API
    participant DetEng as Python Detection Engine
    participant AppAPI as Application API
    participant DB as MongoDB
    participant SIO as Socket.IO Server
    participant UI as SOC Dashboard

    Ingest->>DetEng: POST /internal/detect/batch (Normalized Events)
    DetEng->>DetEng: Evaluate Event: Code 4625 (Logon Failed)
    DetEng->>DetEng: Update Sliding Window Counter (user: Administrator)
    Note over DetEng: Condition Met: 5 Failed Logons in 60s<br/>Rule: BRUTE_FORCE_DETECTED (T1110)
    DetEng->>AppAPI: POST /api/v1/alerts/internal (Alert Payload)
    AppAPI->>DB: save(Alert)
    AppAPI->>SIO: emit("alert:new", Alert)
    SIO-->>UI: WebSocket Broadcast
    UI->>UI: Animate Alert Card & Play Notification
```

### 8.4 Workflow 4: Alert Triage & Incident Escalation
```mermaid
sequenceDiagram
    autonumber
    actor Analyst as Security Analyst
    participant UI as SOC Console
    participant API as Application API
    participant DB as MongoDB

    Analyst->>UI: Select Alert (Status: NEW)
    UI->>Analyst: Render Alert Drawer (Rule, Host, Triggering Events)
    Analyst->>UI: Click "Pivot to Event Explorer"
    UI->>API: GET /api/v1/events?host=DESKTOP-WIN11PRO&time=window
    API-->>UI: Return Surrounding Events (+/- 15 min)
    Analyst->>Analyst: Confirm Malicious Activity (True Positive)
    Analyst->>UI: Click "Escalate to Incident"
    UI->>API: POST /api/v1/alerts/:id/escalate (Title, Severity, Notes)
    API->>DB: Create Incident Record (INC-2026-0001)
    API->>DB: Update Alert Status = ESCALATED
    API-->>UI: Return New Incident Object
    UI->>Analyst: Redirect to Incident Workspace
```

### 8.5 Workflow 5: Threat Intelligence & IOC Correlation
```mermaid
sequenceDiagram
    autonumber
    actor Analyst as Threat Analyst
    participant UI as IOC Manager
    participant API as Application API
    participant DetEng as Detection Engine
    participant DB as MongoDB

    Analyst->>UI: Input C2 IP Indicator (198.51.100.25, Type: IPV4)
    UI->>API: POST /api/v1/iocs (Indicator Payload)
    API->>DB: Insert IOC Document
    API->>DetEng: POST /internal/iocs/sync
    DetEng->>DetEng: Update In-Memory O(1) Hash Cache
    API->>DB: Run Retrospective Query (Past 7 Days events)
    DB-->>API: Found 2 Historical Event Matches
    API-->>UI: Return Success + Historical Match Count
```

### 8.6 Workflow 6: Incident Closure with Complete Audit Trail
```mermaid
sequenceDiagram
    autonumber
    actor Responder as Incident Responder
    participant UI as Incident Workspace
    participant API as Application API
    participant DB as MongoDB

    Responder->>UI: Mark Remediation Complete & Click "Close Incident"
    UI->>Responder: Prompt Mandatory Post-Incident Summary & Root Cause
    Responder->>UI: Submit Closure Form (Disposition: RESOLVED)
    UI->>API: PATCH /api/v1/incidents/:id (Status: CLOSED_RESOLVED, Summary)
    API->>DB: Update Incident Record
    API->>DB: Insert Audit Log Entry (Actor, Action: INCIDENT_CLOSE, Details)
    API-->>UI: Confirmation Response
    UI->>Responder: Render Incident Summary & Export PIR Button
```

---

## 9. External Interface Requirements

### 9.1 User Interface Interface
- Web Single Page Application (React + Vite) accessible via standard modern desktop browsers (Chrome, Edge, Firefox).
- Viewport target: 1920x1080 (Primary); minimum supported resolution: 1366x768.

### 9.2 Hardware / Operating System Interfaces
- **Monitored Endpoint:** Microsoft Windows 11 (64-bit) with Advanced Audit Policies enabled (Logon/Logoff, Detailed Process Tracking).
- Direct integration with Windows Event Log subsystem via `winevt` and `win32evtlog`.

### 9.3 Software & Service Interfaces
- **Node.js Ingestion Gateway -> Python Detection Service:** HTTP/1.1 REST interface over local loopback (`http://127.0.0.1:8000/internal`), authenticated via `X-Internal-Service-Key`.
- **Node.js Server -> MongoDB:** MongoDB Wire Protocol via Mongoose driver over TCP port 27017.
- **Node.js Server -> Web Client:** HTTP REST on port 3000; WebSockets over port 3000 via Socket.IO engine.

---

## 10. Security Requirements

1. **Defense in Depth:** Multiple layers of validation: transport encryption, token verification, schema validation, rate limiting, and output encoding.
2. **Untrusted Telemetry Handling:** All raw strings originating from endpoints (process names, command lines, usernames) must be strictly HTML-escaped before display in the DOM.
3. **Zero Secrets in Source:** All JWT signing keys, agent pre-shared secrets, database credentials, and service tokens must be sourced from `.env` files.
4. **Least Privilege Principle:** Application processes must execute under dedicated, unprivileged service accounts wherever possible.

---

## 11. Data Requirements

### 11.1 Schemas & Collections
The platform data layer persists 9 primary collections in MongoDB:
1. `users`: Credentials, roles, and analyst profiles.
2. `agents`: Hardware metadata, health metrics, and API key hashes.
3. `security_events`: Normalized security telemetry with TTL expiration.
4. `detection_rules`: Declarative detection criteria and MITRE tags.
5. `alerts`: Synthesized threat alerts linked to triggering events.
6. `incidents`: Multi-alert security cases, containment checklists, and evidence.
7. `iocs`: Threat indicators (IP, domain, hash, URL) with confidence ratings.
8. `audit_logs`: Immutable, append-only operational audit entries.
9. `system_settings`: Global configuration, retention parameters, and thresholds.

### 11.2 Retention and Archival
- Raw `security_events` are automatically purged after 14 days via MongoDB TTL indexes.
- Security events linked to active or historical `incidents` are cloned into the incident evidence locker, preserving forensic integrity indefinitely regardless of raw event TTL.

---

## 12. Constraints and Assumptions

### 12.1 Technical Constraints
- The project is developed and maintained independently by a solo software engineer.
- Heavyweight distributed streaming platforms (Kafka) and cluster search engines (Elasticsearch) are excluded from the initial release to maintain developer agility and local hardware viability.
- The initial endpoint agent is restricted to Windows 11 using native Python APIs.

### 12.2 Operational Assumptions
- The Windows 11 host has proper OS security auditing policies enabled (Process Creation Auditing with Command-Line arguments via Group Policy `auditpol.exe`).
- Node.js (v20+ LTS), Python (3.11+), and MongoDB (7.0+) are installed and accessible on the local development environment.

---

## 13. Traceable Acceptance Criteria Matrix

| Module | Requirement ID | Verification Method | Acceptance Pass Criteria |
|---|---|---|---|
| **Auth** | `FR-AUTH-001` to `005` | Automated Unit & Integration Tests | Valid credentials issue 15-min JWT; 5 failed logins lock account for 15 min; refresh token rotates on use. |
| **Agent** | `FR-AGNT-001` to `004` | Integration Test with Python Agent | Agent presents valid enrollment token, receives credentials, appears `ONLINE` on dashboard, and transitions to `OFFLINE` after 90s without heartbeats. |
| **Collection** | `FR-COLL-001` to `004` | Windows Host Execution Test | Agent captures real Event 4625 generated by failed `runas` command; offline agent spools to SQLite and flushes upon reconnection. |
| **Normalization**| `FR-NORM-001` to `003` | Schema Validation Test | Raw Windows XML is converted to ECS-aligned JSON with parsed username, process, IP, and ISO-8601 timestamp. |
| **Detection** | `FR-RULE-001` to `004` | Detection Pipeline Test | 5 failed logon events within 60 seconds trigger `BRUTE_FORCE_DETECTED` alert with MITRE `T1110` within $\le 2\text{ seconds}$. |
| **Alerts** | `FR-ALRT-001` to `004` | Real-Time UI Broadcast Test | Alert appears dynamically in web console via Socket.IO; status update to `CLOSED_FALSE_POSITIVE` requires a mandatory note. |
| **Incidents** | `FR-INCD-001` to `004` | Case Management Test | Multiple alerts can be escalated into a new Incident case (`INC-2026-0001`) with timeline tracking and SLA timers. |
| **IOCs** | `FR-IOCS-001` to `004` | Detection Correlation Test | Ingestion of an event containing an active IOC IP immediately triggers an alert and links to threat intelligence metadata. |
| **Audit Logs** | `FR-AUDT-001` to `003` | Tamper Verification Test | Every alert triage, incident modification, and login event is immutably logged; non-admins receive HTTP 403 on audit queries. |
