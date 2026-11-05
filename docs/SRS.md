# SentinelX — Software Requirements Specification (SRS)

## 1. Introduction

### 1.1 Purpose
This document specifies the software requirements for **SentinelX**, a Security Operations Center (SOC) and Threat Intelligence Platform. It outlines functional requirements, non-functional requirements, user roles, detailed use cases, and system acceptance criteria for all core components.

### 1.2 System Scope
SentinelX ingests, parses, normalizes, detects, correlates, and presents endpoint security telemetry to enable cyber defense personnel to identify and remediate security threats. The initial deployment monitors a Windows 11 host using a native Python endpoint agent.

### 1.3 Definitions and Acronyms
- **SIEM:** Security Information and Event Management
- **SOC:** Security Operations Center
- **IOC:** Indicator of Compromise (hash, IP address, domain, URL)
- **TTP:** Tactics, Techniques, and Procedures
- **MITRE ATT&CK:** Adversarial Tactics, Techniques, and Common Knowledge
- **MTTD:** Mean Time to Detect
- **MTTR:** Mean Time to Respond
- **RBAC:** Role-Based Access Control
- **True Positive (TP):** An alert that correctly identifies malicious or policy-violating activity.
- **False Positive (FP):** An alert triggered by benign activity misclassified as suspicious.

---

## 2. User Roles and Personas

The system enforces strict Role-Based Access Control (RBAC) across four standard security personas:

| Role | Identifier | Responsibilities | Permissions Summary |
|---|---|---|---|
| **Administrator** | `ADMIN` | System configuration, agent enrollment tokens, user management, audit review. | Full administrative read/write/delete across all modules. |
| **SOC Manager** | `SOC_MANAGER` | Team oversight, SLA monitoring, compliance reports, detection policy governance. | Read all, write/update alerts, incidents, rules, reports, view analytics and audit logs. No system config. |
| **Incident Responder** | `INCIDENT_RESPONDER` | Lead incident investigation, timeline reconstruction, evidence analysis, containment tracking. | Read/write alerts, incidents, evidence, IOCs. Read-only on agents and system settings. |
| **Security Analyst** | `SECURITY_ANALYST` | Triage incoming alerts, explore raw security events, perform IOC lookups, mark initial alert disposition. | Read events, alerts, IOCs. Update alert triage status (TP/FP/Under Review). Cannot delete incidents or modify detection rules. |

---

## 3. Use Cases

### UC-01: Agent Enrollment & Periodic Heartbeat
- **Actor:** Endpoint Monitoring Agent / Administrator
- **Preconditions:** Administrator generates a cryptographically signed Agent Enrollment Token via the web UI. Agent is installed with endpoint configuration pointing to the ingestion gateway.
- **Trigger:** Agent service starts or reaches its scheduled heartbeat interval (default: 30 seconds).
- **Main Flow:**
  1. Agent sends an enrollment request containing its machine metadata (Hostname, OS version, IP, MAC address, Agent Version) and enrollment token to `/api/v1/agents/register`.
  2. Ingestion gateway validates the enrollment token.
  3. Gateway issues a unique `agent_id` and an agent API key / session token.
  4. Agent securely stores the token in local configuration.
  5. Agent begins transmitting periodic heartbeats (`/api/v1/agents/:id/heartbeat`) transmitting system health metrics (CPU, memory, event queue depth).
- **Postconditions:** Agent status is reflected as `ACTIVE` on the SOC Endpoint Management interface.
- **Exceptions:** If the enrollment token is revoked or expired, the gateway returns HTTP 401 Unauthorized; agent logs the error and backs off exponentially.

### UC-02: Security Event Ingestion & Normalization
- **Actor:** Endpoint Agent -> Ingestion API
- **Preconditions:** Agent is authenticated and has acquired Windows Event Logs.
- **Trigger:** Event batch threshold reached (e.g., 50 events) or batch flush timeout (e.g., 5 seconds).
- **Main Flow:**
  1. Agent gathers raw Windows Event Log entries (e.g., Event IDs 4624, 4625, 4688).
  2. Agent constructs a standard batch payload and transmits it over HTTPS POST to `/api/v1/events/ingest`.
  3. Ingestion API validates payload schema and checks rate limits.
  4. Ingestion service applies schema normalization (translates Windows XML/dict fields to Common Event Schema: `@timestamp`, `event.code`, `host.hostname`, `user.name`, `process.command_line`, `network.source_ip`).
  5. Ingestion service persists normalized events to MongoDB `security_events` collection.
  6. Ingestion service dispatches event stream or notification to the Python Detection Engine.
- **Postconditions:** Events are searchable in the Security Event Explorer and queued for detection analysis.

### UC-03: Real-Time Rule Matching & Alert Generation
- **Actor:** Detection Service -> Application Backend -> SOC Analyst
- **Preconditions:** Detection engine is running with active detection rules loaded.
- **Trigger:** Ingested events arrive at the detection engine.
- **Main Flow:**
  1. Detection engine evaluates each incoming event against enabled rules (e.g., "Failed Logon Threshold Exceeded" or "Suspicious Process Spawned by Word/Excel").
  2. Detection engine checks extracted artifacts (hashes, domains, IPs) against the internal IOC collection.
  3. If rule condition matches, detection engine compiles an alert payload (rule metadata, MITRE technique ID, severity, trigger event ID, host, user).
  4. Detection engine posts the alert to `/api/v1/alerts/internal` on the application backend.
  5. Application backend saves the alert to MongoDB `alerts` collection.
  6. Socket.IO broadcasts a real-time `alert:new` message to all connected SOC Analyst UI clients.
- **Postconditions:** Alert card appears with high priority on the SOC Dashboard with an auditory/visual cue.

### UC-04: Alert Triage & Incident Escalation
- **Actor:** Security Analyst / Incident Responder
- **Preconditions:** An alert is present in the Alert Queue with status `NEW`.
- **Trigger:** Analyst selects the alert to review.
- **Main Flow:**
  1. Analyst inspects alert details: rule name, severity, MITRE ATT&CK technique, triggering event fields, and endpoint context.
  2. Analyst initiates pivoting to view surrounding events within a +/- 15-minute time window in the Event Explorer.
  3. Analyst validates whether the activity is legitimate business behavior or malicious:
     - If benign: Analyst updates status to `CLOSED_FALSE_POSITIVE` and enters mandatory rationale.
     - If malicious: Analyst marks status as `CONFIRMED_TRUE_POSITIVE` and clicks "Escalate to Incident".
  4. System opens a new Incident record, links the triggering alert and associated events, assigns an Incident ID, and sets severity.
  5. System sends notification to Incident Responders.
- **Postconditions:** Alert status is updated; new Incident record is created; audit trail records analyst actions.

### UC-05: Threat Intelligence & IOC Correlation
- **Actor:** Security Analyst / Administrator
- **Preconditions:** Known malicious indicators (e.g., malware hash, command-and-control IP) obtained from threat advisories.
- **Trigger:** Analyst adds a new IOC or imports an indicator list.
- **Main Flow:**
  1. User navigates to IOC Management and submits an indicator (type, value, threat description, confidence score, source).
  2. System validates format (valid IPv4/IPv6, MD5/SHA256, domain FQDN).
  3. System saves IOC to the database.
  4. System runs a retrospective scan against historical events (last 7 days) to discover past occurrences.
  5. If historical matches are found, system flags them and suggests alert generation.
- **Postconditions:** Active IOC is registered for all future event matching; historical hits are surfaced.

---

## 4. Functional Requirements

### 4.1 Endpoint Agent Subsystem (FR-AGT)
- **FR-AGT-01:** The agent MUST run as a background service/process on Windows 11 using native Python APIs (Windows Event Log reader via `win32evtlog`/`winevt`).
- **FR-AGT-02:** The agent MUST collect Windows Security Event Log channels, with primary focus on:
  - Event ID 4624 (Successful Logon)
  - Event ID 4625 (Failed Logon)
  - Event ID 4688 (Process Creation with command-line auditing)
  - Event ID 4672 (Special Privileges Assigned)
  - Event ID 7045 (Service Installed)
- **FR-AGT-03:** The agent MUST maintain a local SQLite or disk-backed FIFO queue to buffer events if the backend is unreachable.
- **FR-AGT-04:** The agent MUST authenticate with the backend using a pre-shared token or per-agent API key over TLS.
- **FR-AGT-05:** The agent MUST transmit periodic heartbeats containing host metrics (CPU, RAM, queue depth, uptime).

### 4.2 Event Ingestion Subsystem (FR-ING)
- **FR-ING-01:** The ingestion API MUST expose an authenticated endpoint (`POST /api/v1/events/ingest`) accepting event batches up to 100 events per request.
- **FR-ING-02:** The ingestion API MUST validate each incoming event against a strict Zod schema before processing.
- **FR-ING-03:** The ingestion API MUST normalize platform-specific log entries into the SentinelX Common Event Schema.
- **FR-ING-04:** The ingestion API MUST enforce rate limiting per agent (e.g., max 100 requests per minute).
- **FR-ING-05:** The ingestion API MUST respond with HTTP 202 Accepted and return batch processing statistics (accepted, rejected, errors).

### 4.3 Detection Engine Subsystem (FR-DET)
- **FR-DET-01:** The detection service MUST be an independent Python/FastAPI service capable of processing incoming normalized events.
- **FR-DET-02:** The detection engine MUST evaluate events against declarative YAML/JSON rules defining single-event criteria and multi-event thresholds (e.g., 5 failed logons within 60 seconds).
- **FR-DET-03:** The detection engine MUST check network, hash, and domain artifacts against active IOCs in real-time.
- **FR-DET-04:** Each detection rule MUST be mapped to at least one MITRE ATT&CK Tactic and Technique ID.
- **FR-DET-05:** Upon rule match, the engine MUST generate a structured Alert and push it to the Node.js backend.

### 4.4 Alert & Incident Management Subsystem (FR-AIM)
- **FR-AIM-01:** The platform MUST support alert lifecycle states: `NEW`, `ACKNOWLEDGED`, `UNDER_INVESTIGATION`, `ESCALATED`, `CLOSED_RESOLVED`, `CLOSED_FALSE_POSITIVE`.
- **FR-AIM-02:** The platform MUST support grouping multiple correlated alerts into a single Incident.
- **FR-AIM-03:** Incidents MUST maintain an investigation timeline documenting timestamps, evidence items, analyst notes, and status changes.
- **FR-AIM-04:** The platform MUST calculate and display SLA timers based on incident severity (Critical, High, Medium, Low).

### 4.5 Security Event Explorer Subsystem (FR-EXP)
- **FR-EXP-01:** The system MUST provide a high-performance event search interface with filters for Time Range, Event ID, Hostname, Username, Source IP, Process Name, and free-text search.
- **FR-EXP-02:** The explorer MUST render events in a dense, tabular format with expandable rows displaying raw JSON and formatted key-value pairs.
- **FR-EXP-03:** The explorer MUST allow one-click pivoting from an event attribute (e.g., "Filter by this IP" or "Find all processes by this user").

### 4.6 Threat Intelligence & IOC Subsystem (FR-IOC)
- **FR-IOC-01:** The system MUST store and manage indicators of compromise with types: IPv4, IPv6, Domain, URL, MD5, SHA1, SHA256.
- **FR-IOC-02:** Each IOC MUST include metadata: confidence score (0-100), severity, threat actor/campaign, source, and expiration date.
- **FR-IOC-03:** The system MUST support manual entry and bulk CSV/JSON import of IOCs.

### 4.7 SOC Dashboard & Visualization Subsystem (FR-DSH)
- **FR-DSH-01:** The dashboard MUST provide real-time updates via WebSockets for:
  - Active alert counter categorized by severity.
  - Event ingestion velocity (events/second).
  - Agent status summary (Online, Offline, Degraded).
  - MITRE ATT&CK tactic heat distribution.
  - Recent critical alerts feed.
- **FR-DSH-02:** The dashboard MUST allow time range switching (Last 1 Hour, Last 24 Hours, Last 7 Days).

### 4.8 Administration & Audit Subsystem (FR-ADM)
- **FR-ADM-01:** The system MUST record an immutable audit log for all user actions (login, logout, rule edit, alert status change, incident creation, user management).
- **FR-ADM-02:** The system MUST provide agent management capabilities (view registered agents, revoke tokens, view heartbeat logs).
- **FR-ADM-03:** The system MUST provide detection rule management (enable, disable, edit criteria, tune thresholds).

---

## 5. Non-Functional Requirements (NFR)

### 5.1 Performance & Latency (NFR-PERF)
- **NFR-PERF-01:** Ingestion API response time for a batch of 50 events MUST be under 150ms on standard local hardware.
- **NFR-PERF-02:** Detection engine rule evaluation latency per event batch MUST be under 500ms.
- **NFR-PERF-03:** Real-time alert push from detection engine to analyst UI via Socket.IO MUST have an end-to-end latency of < 1.5 seconds.
- **NFR-PERF-04:** Event Explorer search queries over a 100,000-event dataset with compound indexed filters MUST return results within < 1.0 second.

### 5.2 Reliability & Fault Tolerance (NFR-REL)
- **NFR-REL-01:** The endpoint agent MUST not crash or terminate if the backend server is offline; it MUST buffer events locally and resume delivery automatically upon reconnection.
- **NFR-REL-02:** Ingestion service MUST fail gracefully if the database becomes momentarily unavailable, returning standard HTTP 503 Service Unavailable with a Retry-After header.

### 5.3 Security & Privacy (NFR-SEC)
- **NFR-SEC-01:** All passwords MUST be hashed using Argon2id or bcrypt (work factor >= 12).
- **NFR-SEC-02:** Web sessions MUST use cryptographically secure JWTs with short expiration (15 minutes) and refresh token rotation.
- **NFR-SEC-03:** All API endpoints MUST validate and sanitize input against strict schemas to prevent NoSQL injection, command injection, and Cross-Site Scripting (XSS).
- **NFR-SEC-04:** Raw event logs rendered in the UI MUST be strictly sanitized and HTML-encoded to prevent stored XSS attacks via malicious log strings.

### 5.4 Usability & Accessibility (NFR-USA)
- **NFR-USA-01:** The UI MUST support both Dark Mode (default) and Light Mode with high contrast (WCAG 2.1 AA compliant).
- **NFR-USA-02:** The interface MUST support complete keyboard navigation for core triage actions (e.g., arrow key navigation through alert queues).
- **NFR-USA-03:** The UI MUST respect `prefers-reduced-motion` media queries by disabling non-essential transitions and spring animations.

### 5.5 Maintainability & Code Quality (NFR-MNT)
- **NFR-MNT-01:** All frontend and backend code MUST be strictly typed using TypeScript with zero implicit `any`.
- **NFR-MNT-02:** All Python services MUST enforce type annotations and pass `mypy` / `ruff` verification.
- **NFR-MNT-03:** Database queries and schema definitions MUST reside in dedicated repository/data-access layers.

---

## 6. Acceptance Criteria

| ID | Capability | Acceptance Verification Criteria |
|---|---|---|
| **AC-01** | Agent Enrollment | An unregistered Windows agent executes, presents a valid token, and appears as `Online` in the dashboard within 10 seconds. |
| **AC-02** | Real Windows Telemetry | Agent captures real Windows Security Event 4625 (Failed Logon) generated by a failed `runas` command and delivers it to the ingestion API. |
| **AC-03** | Normalization Verification | Ingested Windows Event 4625 is saved in MongoDB with parsed `user.name`, `host.hostname`, `event.code=4625`, and ISO-8601 `@timestamp`. |
| **AC-04** | Detection Trigger | Triggering 5 consecutive failed logons within 60 seconds generates an alert: `BRUTE_FORCE_DETECTED` with severity `HIGH` and MITRE ID `T1110`. |
| **AC-05** | Real-Time UI Broadcast | The generated alert appears in the active web UI alert queue within 1.5 seconds without a page refresh. |
| **AC-06** | Alert Triage Workflow | Analyst can assign the alert, add an investigative note, change status to `CONFIRMED_TRUE_POSITIVE`, and escalate to a new Incident. |
| **AC-07** | IOC Matching | Injecting a known malicious IP into a simulated event immediately triggers an `IOC_HIT` alert linked to the intelligence entry. |
| **AC-08** | Audit Trail Verification | Every status change, login attempt, and rule edit is immutably recorded in the `audit_logs` collection with user ID, IP, and timestamp. |

