# SentinelX — System Architecture Document

## 1. Architectural Philosophy & Principles

SentinelX is designed as a **modular service-oriented architecture** engineered for high-fidelity security operations, clean separation of concerns, and low operational friction. Rather than deploying complex distributed enterprise infrastructure (e.g., Kafka, Kubernetes, Elasticsearch clusters) that introduces unnecessary overhead for a solo-developed system, SentinelX achieves high performance, resilience, and developer ergonomics through focused, purpose-built components:

1. **Clear Service Separation:** Clear decoupling between the **Node.js Application Backend** (responsible for business logic, RBAC, CRUD, and WebSockets) and the **Python Detection Engine** (optimized for rule evaluation, threat correlation, and data analytics).
2. **Asynchronous Non-Blocking Pipelines:** Event ingestion, storage, and detection are staged so that ingestion throughput is never blocked by complex detection calculations.
3. **Strict API Contracts & Schemas:** Zero untyped data passed between boundaries. All payloads are validated using TypeScript/Zod on the Node.js side and Pydantic on the Python side.
4. **Single-Source Telemetry Normalization:** All vendor-specific endpoint logs (e.g., Windows Event XML/JSON) are normalized into the **SentinelX Common Event Schema** immediately upon ingestion.
5. **Real-Time Event-Driven Observability:** Security alerts and status updates flow bidirectionally to analysts via WebSockets (Socket.IO) without polling.

---

## 2. High-Level Architecture Diagram

```mermaid
graph TD
    subgraph "Monitored Endpoints"
        WA["Windows 11 Endpoint Agent<br/>(Python Daemon + pywin32)"]
        LA["Future Linux Agent<br/>(Python Daemon + auditd)"]
    end

    subgraph "Ingestion & Application Layer (Node.js / Express)"
        ING["Secure Event Ingestion API<br/>(Rate Limiting, Auth, Schema Validation)"]
        NORM["Event Normalizer<br/>(Translates to Common Event Schema)"]
        API["Node.js Application API<br/>(RBAC, Incidents, Alerts, Rules, CTI)"]
        SIO["Socket.IO Server<br/>(Real-Time Alert Broadcasts & Metrics)"]
    end

    subgraph "Detection & Analytics Layer (Python / FastAPI)"
        DET["Python Detection Engine<br/>(Rule Evaluator & Window Aggregator)"]
        CORR["Correlation & IOC Matcher<br/>(Memory Cache + DB Lookup)"]
        MITRE["MITRE ATT&CK Mapper<br/>(TTP Tagger)"]
    end

    subgraph "Data Persistence Layer (MongoDB)"
        DB_EVENTS[("security_events<br/>(Time-Series / TTL Indexed)")]
        DB_ALERTS[("alerts & incidents")]
        DB_RULES[("detection_rules")]
        DB_IOCS[("threat_intel_iocs")]
        DB_ADMIN[("users, agents, audit_logs")]
    end

    subgraph "SOC Analyst Web Client (React + Vite)"
        UI["React SOC Single Page App<br/>(Tailwind CSS + shadcn/ui + Motion)"]
        STORE["State Management & Query Cache"]
        WS_CLIENT["Socket.IO Client Handler"]
    end

    %% Flow Connections
    WA -->|HTTPS POST Batch + HMAC/API Key| ING
    LA -.->|HTTPS POST Batch| ING
    ING --> NORM
    NORM -->|Write Batch| DB_EVENTS
    NORM -->|Dispatch Webhook / Queue| DET

    DET --> CORR
    CORR --> MITRE
    CORR -.->|Read Active Indicators| DB_IOCS
    DET -.->|Read Enabled Rules| DB_RULES

    DET -->|POST /internal/alerts| API
    API -->|Persist Alert| DB_ALERTS
    API -->|Emit alert:new| SIO
    SIO -->|WebSocket Stream| WS_CLIENT

    UI --> STORE
    WS_CLIENT --> STORE
    STORE -->|REST Queries / Auth| API
    API --> DB_ADMIN
    API --> DB_ALERTS
    API --> DB_EVENTS
```

---

## 3. Core Component Responsibilities

SentinelX is partitioned into eight distinct architectural components, each with strict boundaries:

### 3.1 Component 1: React Frontend & SOC Interface
- **Technology:** React, Vite, TypeScript, Tailwind CSS, shadcn/ui, Motion for React.
- **Responsibilities:**
  - Render an information-dense, distraction-free SOC interface.
  - Provide interactive modules: Live Dashboard, Event Explorer, Alert Queue, Incident Timeline, IOC Manager, and MITRE ATT&CK Matrix.
  - Maintain active WebSocket connection via Socket.IO to receive real-time alert notifications and system metrics.
  - Implement client-side filtering, virtual scrolling for high-volume logs, and keyboard shortcuts for rapid alert triage.
- **Boundary:** Talks exclusively to the Node.js Application Backend via HTTPS REST and WSS Socket.IO. Never talks directly to the database or detection service.

### 3.2 Component 2: Node.js Application Backend
- **Technology:** Node.js (v20+ LTS), Express.js, TypeScript, Mongoose.
- **Responsibilities:**
  - Serve as the central business logic controller and security enforcement gateway.
  - Handle user authentication (JWT + refresh token rotation) and Role-Based Access Control (RBAC).
  - Manage CRUD operations for Users, Agents, Detection Rules, Alerts, Incidents, Threat Intelligence, and System Settings.
  - Record immutable audit logs for all administrative and analyst operations.
  - Coordinate alert persistence and dispatch events to Socket.IO.
- **Boundary:** Serves the frontend client and acts as the trusted orchestrator. Exposes internal authenticated endpoints for the Python Detection Engine.

### 3.3 Component 3: Secure Event Ingestion API
- **Technology:** Express.js router module with isolated high-throughput middleware.
- **Responsibilities:**
  - Authenticate incoming agent requests via per-agent API keys and optional HMAC signature verification.
  - Enforce token-bucket rate limiting to protect against log flooding or DoS attacks.
  - Validate incoming raw event payloads against strict Zod schemas.
  - Translate platform-specific telemetry (e.g., Windows Event Log XML/dict fields) into the SentinelX Common Event Schema.
  - Persist normalized events into MongoDB in batches using `insertMany({ ordered: false })`.
  - Forward normalized batches to the Python Detection Engine asynchronously via HTTP POST webhook.
- **Boundary:** Public-facing or intranet-facing endpoint exposed exclusively for registered agents.

### 3.4 Component 4: Python Detection Service
- **Technology:** Python 3.11+, FastAPI, Pydantic, AsyncIO.
- **Responsibilities:**
  - Evaluate incoming normalized security events against declarative YAML/JSON detection rules.
  - Execute multi-event stateful window correlations (e.g., threshold counting, sliding time windows).
  - Query in-memory cached IOCs to detect matches on IP addresses, domain names, and file hashes.
  - Enrich matched events with MITRE ATT&CK technique IDs, tactics, and confidence ratings.
  - Synthesize structured Alert objects and transmit them to the Node.js backend.
- **Boundary:** Internal microservice. Does not expose public ports; only accessible from the Node.js backend/ingestion network.

### 3.5 Component 5: Python Endpoint Monitoring Agent
- **Technology:** Python 3.11+, `win32evtlog` (Windows Event Log API), SQLite (local spool buffer).
- **Responsibilities:**
  - Run as a resilient background process on the monitored host (Windows 11).
  - Subscribe to or poll Windows Security Event Log channels using low-overhead native APIs.
  - Extract relevant security Event IDs (4624, 4625, 4688, 4672, 7045) and extract structured fields.
  - Buffer events in a local SQLite FIFO queue when the backend is unreachable.
  - Transmit event batches over HTTPS to the Ingestion API with exponential backoff and retry logic.
  - Send periodic heartbeats reporting host health, queue depth, and agent version.
- **Boundary:** Autonomous client software running on monitored endpoints. Never accepts incoming connections; initiates outbound HTTPS only.

### 3.6 Component 6: MongoDB Data Layer
- **Technology:** MongoDB 7.0+, Mongoose ODM (Node.js), Motor / PyMongo (Python).
- **Responsibilities:**
  - Provide high-throughput schema-flexible document storage for events, alerts, cases, and rules.
  - Maintain optimized compound indexes on (`@timestamp`, `event.code`, `host.hostname`, `user.name`) for sub-second query performance in the Event Explorer.
  - Implement Time-To-Live (TTL) indexes on raw `security_events` to manage local storage retention automatically.
  - Persist operational collections: `users`, `agents`, `detection_rules`, `alerts`, `incidents`, `iocs`, `audit_logs`.
- **Boundary:** Database layer accessible only by the Node.js backend and Python detection service.

### 3.7 Component 7: Socket.IO Real-Time Communication Layer
- **Technology:** Socket.IO (Server on Node.js, Client on React).
- **Responsibilities:**
  - Maintain persistent WebSocket connections with authenticated analyst sessions.
  - Broadcast real-time security alerts immediately upon generation (`alert:new`).
  - Stream live ingestion metrics (events/sec) and agent heartbeat status updates (`agent:status_change`).
  - Broadcast collaborative incident updates (e.g., when an analyst assigns or resolves a case).
- **Boundary:** Mediates push communications from the backend to connected browser sessions.

### 3.8 Component 8: Threat Intelligence Integration Layer
- **Technology:** Node.js service module + Python matcher.
- **Responsibilities:**
  - Manage a repository of Indicators of Compromise (IOCs) including IPs, hashes, URLs, and domains.
  - Support manual indicator curation and structured bulk import (JSON/CSV).
  - Maintain an in-memory hash index in the Python detection engine for O(1) matching during real-time event processing.
  - Support ad-hoc and retrospective threat hunting across historical events.
- **Boundary:** Internal module within Node.js and Python services.

---

## 4. End-to-End Event Ingestion & Detection Flow

The following sequence diagram illustrates the lifecycle of a security event from occurrence on Windows 11 to visualization on the SOC Dashboard:

```mermaid
sequenceDiagram
    autonumber
    actor Attacker as Threat / User Action
    participant WinHost as Windows 11 OS (Security Log)
    participant Agent as SentinelX Python Agent
    participant Ingest as Node Ingestion API
    participant DB as MongoDB
    participant DetEng as Python Detection Engine
    participant AppBack as Node Application API
    participant SIO as Socket.IO Server
    participant UI as React SOC Dashboard

    Attacker->>WinHost: Trigger Security Event (e.g. 5 Failed Logons)
    WinHost->>Agent: Event Log Created (Event ID 4625)
    Note over Agent: Read via Win32 API,<br/>Format JSON & Enqueue
    Agent->>Ingest: POST /api/v1/events/ingest (Batch, Auth Token)
    Ingest->>Ingest: Authenticate Agent, Validate Schema & Normalize
    Ingest->>DB: insertMany(security_events)
    Ingest-->>Agent: HTTP 202 Accepted (Batch Ack)

    par Asynchronous Detection Flow
        Ingest->>DetEng: POST /internal/detect/batch (Normalized Events)
        DetEng->>DetEng: Evaluate Detection Rules & Sliding Windows
        DetEng->>DetEng: Check extracted IP/Hash against IOC Cache
        Note over DetEng: Rule Match: "BRUTE_FORCE_DETECTED"<br/>MITRE T1110 (High Severity)
        DetEng->>AppBack: POST /api/v1/alerts/internal (Alert Payload)
        AppBack->>DB: save(Alert)
        AppBack->>SIO: emit("alert:new", Alert)
        SIO-->>UI: WebSocket Push: Alert Received
        UI->>UI: Animate Alert Card, Update Counters & Notification
    end
```

---

## 5. Distinction: Application Backend vs. Detection Engine

A critical architectural decision in SentinelX is the strict separation between the **Node.js Application Backend** and the **Python Detection Engine**.

| Criterion | Node.js Application Backend | Python Detection Engine |
|---|---|---|
| **Core Purpose** | Business logic, CRUD operations, RBAC, API gateway, WebSocket broadcasting. | Computational detection, pattern matching, time-window aggregations, IOC correlation. |
| **Runtime & Language** | Node.js v20+ / TypeScript | Python 3.11+ / FastAPI |
| **Data Access** | Full read/write across all collections (Agents, Users, Incidents, Alerts, Rules). | Read access to Rules & IOCs; write access strictly via publishing Alerts to Node.js backend. |
| **State Management** | Stateless REST API + Socket.IO connection manager. | Stateful in-memory sliding windows (e.g., tracking failed logins over 60-second intervals). |
| **Concurrency Model** | Single-threaded Event Loop optimized for high I/O and concurrent web clients. | Multi-worker AsyncIO / Celery-ready structure optimized for data structures and regex parsing. |
| **Security Surface** | Exposed to external analysts (authenticated) and agents. | Purely internal; not exposed to web clients or public networks. |

---

## 6. Service Communication & Network Boundaries

```
[ Monitored Host ]               [ SentinelX Core Platform ]
+-------------------+           +-----------------------------------------------+
|  Python Agent     |           |                                               |
|                   |  HTTPS    |  +--------------------+   Internal    +-------+ |
|  - Win32 Evt Log  |---------->|  | Node.js Ingestion  |--- REST ----->| Python| |
|  - SQLite Spool   |           |  | & App API (3000)   |<-- Alert Web--| DetEng| |
+-------------------+           |  +---------+----------+    hook       | (8000)| |
                                |            |                          +-------+ |
                                |            | Mongoose                           |
                                |            v                                    |
[ Analyst Workstation ]         |  +--------------------+                         |
+-------------------+           |  | MongoDB (27017)    |                         |
|  React SPA        |<--WSS/REST|  | (Events, Alerts)   |                         |
|  (Port 5173/Prod) |           |  +--------------------+                         |
+-------------------+           +-----------------------------------------------+
```

### 6.1 Protocols and Ports
- **Agent -> Ingestion Gateway:** HTTPS (Port 3000 / Ingestion route). Payload: JSON batch.
- **Node Backend -> Python Detection Engine:** Internal HTTP REST (Port 8000). Loopback / internal network.
- **Python Detection Engine -> Node Backend:** Internal HTTP POST webhook for alert creation.
- **Browser Client -> Node Backend:** HTTPS REST (Port 3000) + WSS (Port 3000 Socket.IO).
- **Backend/Detection -> MongoDB:** TCP Port 27017 with MongoDB Wire Protocol.

---

## 7. Error Handling, Resilience & Backpressure

### 7.1 Agent-Side Resilience
- If the Ingestion API returns a 5xx error, network timeout, or drops connection:
  - Events remain safely in the agent's local SQLite database.
  - The agent employs exponential backoff with jitter: $T_{backoff} = \min(60, 2^n + \text{random}(0, 2))$.
  - Max spool capacity: 50,000 events. If the spool limit is reached, oldest non-critical events are trimmed to prevent disk exhaustion, and an administrative event is logged.

### 7.2 Ingestion Backpressure & Rate Limiting
- The Ingestion API enforces per-agent token-bucket rate limits (100 batches/min).
- If the batch queue or database write queue exceeds safety thresholds, the API returns HTTP 429 Too Many Requests with a `Retry-After: 5` header, signaling the agent to delay.

### 7.3 Detection Engine Decoupling
- Normalization and event persistence in MongoDB occur independently of the detection engine.
- If the Python detection service crashes or restarts:
  - Event ingestion and raw log searching in the UI continue uninterrupted.
  - Detection service resumes processing where it left off by querying events created since the last processed timestamp watermark.

