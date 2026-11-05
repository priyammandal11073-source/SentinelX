# SentinelX — Development Roadmap & Testing Strategy

## 1. Phased Development Methodology

SentinelX will be developed incrementally using a strict **vertical-slice methodology**. Rather than writing disjointed frontend and backend layers in isolation, each phase produces a fully functional, verifiable end-to-end capability before progressing to the next.

```mermaid
graph LR
    P1["Phase 1: Foundation & Ingestion Core"] --> P2["Phase 2: Normalization & Detection Engine"]
    P2 --> P3["Phase 3: SOC Management, Alerts & Real-Time UI"]
    P3 --> P4["Phase 4: Incident Response & Threat Intel"]
    P4 --> P5["Phase 5: Hardening, Packaging & Portfolio Demo"]
```

---

## 2. Phase Breakdown & Milestones

### Phase 1: Foundation, Authentication & Telemetry Ingestion Core
**Objective:** Establish project scaffolding, database schemas, analyst authentication, agent enrollment lifecycle, Windows Event Log agent collector, and secure batch ingestion.

- **Milestone 1.1: Project Scaffolding & Shared Types**
  - Initialize monorepo or clean modular multi-package structure (`apps/web`, `apps/api`, `services/detection`, `agents/windows`).
  - Establish TypeScript strict configuration, linting, and shared schemas (Zod).
- **Milestone 1.2: Authentication & RBAC Core**
  - Implement MongoDB connection and Mongoose models for `users` and `audit_logs`.
  - Build Auth API (`/api/v1/auth/login`, `/refresh`, `/logout`, `/me`) with bcrypt/Argon2id and JWT cookies.
  - Implement RBAC middleware and audit trail logging.
- **Milestone 1.3: Agent Enrollment & Ingestion Gateway**
  - Build Agent API (`/api/v1/agents/tokens`, `/register`, `/:id/heartbeat`).
  - Build Ingestion API (`POST /api/v1/events/ingest`) with API key verification, Zod validation, and rate limiting.
- **Milestone 1.4: Native Windows 11 Endpoint Agent**
  - Develop Python background agent using `pywin32` / `winevt`.
  - Read Windows Security Event IDs 4624, 4625, 4688.
  - Implement SQLite local spool buffer, exponential backoff, and enrollment handshake.
  - Verify genuine Windows security events flowing into MongoDB `security_events`.
- **Definition of Done (DoD) for Phase 1:**
  - An analyst can log into the backend and acquire a JWT session.
  - An administrator can generate an enrollment token.
  - The Python agent enrolls successfully on the Windows 11 host.
  - Real Windows 4624/4625/4688 events are captured, transmitted, validated, and stored in MongoDB.

---

### Phase 2: Telemetry Normalization & Python Detection Engine
**Objective:** Implement the Common Event Schema normalizer, launch the independent Python/FastAPI Detection Service, and construct declarative rule evaluation.

- **Milestone 2.1: Event Normalization Pipeline**
  - Translate raw Windows XML/Dict data into the SentinelX Common Event Schema (`@timestamp`, `event.code`, `host`, `user`, `process`, `network`).
  - Establish MongoDB compound indexes and TTL retention index (14 days).
- **Milestone 2.2: Python FastAPI Detection Service**
  - Setup Python service structure, FastAPI app, and Pydantic schemas.
  - Establish internal REST contract (`POST /internal/detect/batch`).
- **Milestone 2.3: Rule-Based Detection Engine**
  - Build declarative YAML/JSON rule loader and in-memory evaluator.
  - Implement single-event pattern matching (e.g., suspicious PowerShell flags, living-off-the-land binaries).
  - Implement stateful sliding-window threshold matching (e.g., 5 failed logons within 60 seconds).
  - Map every rule to MITRE ATT&CK Tactics and Techniques.
- **Milestone 2.4: Detection Service Webhook to Node Backend**
  - Push generated alert objects from Python to Node.js `/api/v1/alerts/internal`.
  - Verify end-to-end alert creation in MongoDB upon simulated brute-force attack.
- **Definition of Done (DoD) for Phase 2:**
  - Generating 5 failed `runas` logons on Windows 11 triggers a `BRUTE_FORCE_DETECTED` alert in MongoDB within 2 seconds.
  - Normalization correctly parses usernames, IPs, and command lines into common fields.

---

### Phase 3: SOC Management, Alert Workflows & Real-Time UI
**Objective:** Deliver the React SOC frontend, Socket.IO real-time notification layer, live SOC Dashboard, Security Event Explorer, and Alert Triage Queue.

- **Milestone 3.1: React Frontend Shell & Design System**
  - Setup Vite + React + TypeScript + Tailwind CSS + shadcn/ui.
  - Implement Emil Kowalski's Design Skills: GPU-only animations, crisp easing curves, Dark/Light theme tokens.
  - Build responsive application layout (Sidebar navigation, Topbar with analyst profile, Global Command Palette).
- **Milestone 3.2: Real-Time Communication Layer**
  - Integrate Socket.IO server on Node.js and client on React.
  - Broadcast `alert:new`, `agent:heartbeat`, and metric updates to active clients.
- **Milestone 3.3: SOC Dashboard Module**
  - High-level metric summary cards (Total Events, Active Alerts, Online Endpoints).
  - Ingestion velocity chart and MITRE ATT&CK tactic distribution.
  - Live incoming alert ticker with subtle spring animations.
- **Milestone 3.4: Security Event Explorer Module**
  - High-density log table with virtualized scrolling.
  - Filter bar: Date picker, Hostname, Event ID, Username, Source IP.
  - JSON inspector side drawer for deep forensic inspection.
- **Milestone 3.5: Alert Management & Triage Queue**
  - Alert list with severity badges and status filter tabs.
  - Triage actions: Assign to analyst, update status (True Positive, False Positive), add investigative notes.
- **Definition of Done (DoD) for Phase 3:**
  - An alert triggered on Windows 11 pops up on the React SOC Dashboard in real-time without refreshing.
  - Analysts can search and filter raw logs in the Event Explorer within < 1 second.
  - Analysts can triage alerts and update their status with keyboard shortcuts and smooth micro-interactions.

---

### Phase 4: Incident Response, Threat Intel & MITRE Matrix
**Objective:** Implement structured case management, investigation timelines, IOC database, enrichment pipelines, and interactive MITRE ATT&CK matrix.

- **Milestone 4.1: Incident Case Management**
  - Incident creation workflow: Escalate single or multiple alerts into an Incident case.
  - Case metadata: Title, severity, lead responder, SLA target, containment checklist.
- **Milestone 4.2: Investigation Timeline & Evidence Locker**
  - Chronological timeline combining alerts, log events, notes, and actions.
  - Evidence attachment (hashes, IPs, screenshots, raw event payloads).
- **Milestone 4.3: Threat Intelligence & IOC Management**
  - IOC database (IPs, Domains, Hashes, URLs) with confidence scores and tags.
  - Real-time IOC matching in Python detection engine.
  - Retrospective historical event search for imported indicators.
- **Milestone 4.4: Interactive MITRE ATT&CK Matrix**
  - Visual matrix mapping active detection rules and historical detections against enterprise techniques.
- **Definition of Done (DoD) for Phase 4:**
  - Analyst can escalate an alert to an Incident, assemble an evidentiary timeline, and track containment.
  - Adding a malicious IP to the IOC manager instantly triggers an alert when that IP appears in an event.
  - The MITRE ATT&CK matrix accurately highlights covered and detected techniques.

---

### Phase 5: Hardening, Reporting, Packaging & Portfolio Demonstration
**Objective:** Add compliance reporting, performance optimization, Docker Compose packaging, and execute a comprehensive simulated attack demonstration.

- **Milestone 5.1: Security Analytics & Incident Reporting**
  - Analytical metrics: MTTD, MTTR, False Positive ratio, top targeted users/endpoints.
  - Exportable Post-Incident Review (PIR) reports in Markdown/HTML/PDF format.
- **Milestone 5.2: Platform Hardening & Audit Verification**
  - Comprehensive audit log review viewer for Administrators.
  - Security hardening: Rate limit tuning, CSP headers, OWASP audit.
- **Milestone 5.3: Containerized Deployment Packaging**
  - Author `docker-compose.yml` orchestrating MongoDB, Node.js API, Python Detection Service, and React Web build.
- **Milestone 5.4: End-to-End Cyber Attack Simulation & Portfolio Recording**
  - Run a documented attack scenario on the local Windows 11 endpoint (Credential access, PowerShell encoded command execution, privilege escalation).
  - Record the detection, real-time alert trigger, analyst triage, timeline reconstruction, and incident resolution.
- **Definition of Done (DoD) for Phase 5:**
  - The entire platform starts cleanly via local scripts or Docker Compose.
  - Attack simulation triggers expected alerts and passes end-to-end audit verification.

---

## 3. Testing Strategy

SentinelX employs a multi-tiered testing methodology:

```
+-----------------------------------------------------------------------------------+
|                            Testing Pyramid Strategy                               |
+--------------------------+--------------------------------------------------------+
| 1. Attack Simulation     | Execute atomic red-team actions (failed logons,        |
|    End-to-End Tests      | LOLBins) to verify real detection triggers.           |
+--------------------------+--------------------------------------------------------+
| 2. Integration Tests     | Test Ingestion API -> MongoDB -> Python Engine       |
|                          | -> Socket.IO -> React Client pipeline.                 |
+--------------------------+--------------------------------------------------------+
| 3. Unit Tests            | Test Zod/Pydantic schemas, normalization logic,        |
|                          | rule evaluators, and JWT/RBAC middleware.              |
+--------------------------+--------------------------------------------------------+
```

1. **Unit Testing:**
   - Backend: Vitest / Jest testing schema validation, token issuance, and RBAC controllers.
   - Python Detection: `pytest` verifying rule conditions, threshold window calculations, and IOC matcher accuracy.
   - Frontend: Vitest + React Testing Library for component rendering and state transitions.
2. **Integration Testing:**
   - Automated scripts submitting simulated event batches to `/api/v1/events/ingest` and asserting alert generation.
3. **Realistic Attack Simulation:**
   - Scripted PowerShell tests generating real Windows Event IDs (e.g., executing encoded commands, spawning processes via `cmd.exe`, failing credentials via `runas`).
   - Ensures zero reliance on mocked or synthetic data for the final demonstration.

