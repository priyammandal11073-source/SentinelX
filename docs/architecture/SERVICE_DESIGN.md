# SentinelX — Service Design & Component Specifications

## 1. Architectural Service Catalog

SentinelX decomposes operational capabilities into nine distinct services. Each service maintains clearly defined responsibilities, communication interfaces, failure-handling modes, and security perimeters.

```
+-----------------------------------------------------------------------------------+
|                            SentinelX Service Catalog                              |
+--------------------------+----------------------------+---------------------------+
| Presentation & Ingestion | Computation & Intelligence | Persistence & Real-Time   |
| - React Web Console      | - Python Detection Service | - MongoDB Persistence     |
| - Ingestion API Gateway  | - Threat Intel Service     | - Socket.IO Service       |
| - Node.js Core Backend   | - Windows Agent (Native)   | - Linux Agent (Future)    |
+--------------------------+----------------------------+---------------------------+
```

---

## 2. Detailed Service Specifications

### 2.1 Service 1: Frontend Web Application
- **Role:** Primary graphical interface for security analysts, incident responders, SOC managers, and platform administrators.
- **Technology Stack:** React 18/19, Vite, TypeScript, Tailwind CSS, shadcn/ui, Motion for React.
- **Responsibilities:**
  - Render high-density, accessible security workspaces (Dashboard, Event Explorer, Alerts, Incidents, IOCs, MITRE Matrix).
  - Handle user authentication state, token storage, and automatic session refresh via silent refresh calls.
  - Maintain active WebSocket connection via Socket.IO for real-time telemetry streaming and alerts.
  - Implement client-side filtering, table virtualization (handling > 1,000 rows at 60 FPS), and single-key keyboard triage shortcuts.
- **Inputs:** REST API responses from Node.js backend; real-time WebSocket frames via Socket.IO; user keyboard and pointer input.
- **Outputs:** REST API requests (`GET`, `POST`, `PATCH`, `DELETE`) with Bearer tokens; local UI state updates; user notifications.
- **Dependencies:** Node.js Application Backend, Socket.IO Server.
- **Communication Method:** HTTPS (Port 3000) for REST APIs; WSS (Port 3000) for WebSocket event stream.
- **Failure Handling:**
  - If the backend is unreachable, UI displays a persistent top banner indicating `Offline / Reconnecting...`.
  - TanStack Query / SWR handles exponential retry backoff on network failures.
  - LocalStorage / SessionStorage retains temporary unsaved triage drafts.
- **Security Boundaries:** Executes in the untrusted user browser sandbox. Strict Content Security Policy (CSP); all dynamic log text is HTML-escaped before DOM insertion to prevent Stored XSS; zero access tokens exposed in unauthenticated contexts.

---

### 2.2 Service 2: Node.js Application Backend
- **Role:** Central business logic orchestrator, access control enforcer, and API gateway.
- **Technology Stack:** Node.js v20+ LTS, Express.js, TypeScript, Mongoose ODM.
- **Responsibilities:**
  - Manage user identities, authentication, role verification, and password hashing (Argon2id/bcrypt).
  - Enforce server-side Role-Based Access Control (RBAC) across all protected endpoints.
  - Provide CRUD APIs for Detection Rules, Alert Management, Incident Case Workflows, and System Settings.
  - Record immutable, tamper-evident audit logs for every state-altering user or system action.
  - Receive internal alert notifications from the Detection Engine and persist them in MongoDB.
- **Inputs:** HTTPS REST requests from Frontend; internal HTTP alert webhooks from Detection Service; database documents from MongoDB.
- **Outputs:** JSON REST responses; MongoDB write/read queries; internal Socket.IO event dispatches.
- **Dependencies:** MongoDB, Socket.IO Server, Python Detection Engine.
- **Communication Method:** Inbound HTTPS from Frontend; internal HTTP from Detection Service; TCP wire protocol to MongoDB.
- **Failure Handling:**
  - Global Express error middleware captures unhandled exceptions and returns standardized error envelopes (`{ success: false, error: ... }`).
  - Database reconnection logic with exponential backoff on temporary MongoDB drops.
  - In-flight transactions are aborted cleanly on catastrophic faults.
- **Security Boundaries:** Enforces JWT validation on all external endpoints; validates RBAC roles (`ADMIN`, `SOC_MANAGER`, `INCIDENT_RESPONDER`, `SECURITY_ANALYST`); sanitizes parameters to prevent NoSQL injection; binds to localhost in local mode.

---

### 2.3 Service 3: Event Ingestion API
- **Role:** High-throughput telemetry ingestion gateway dedicated to receiving and validating endpoint log streams.
- **Technology Stack:** Express.js router with optimized streaming middleware, Zod schema validator.
- **Responsibilities:**
  - Authenticate incoming agent requests via `X-SentinelX-Agent-ID` and `X-SentinelX-Agent-Key` headers.
  - Enforce per-agent token-bucket rate limits (maximum 100 batches/min).
  - Validate raw batch payloads against strict Zod schemas.
  - Translate platform-specific fields into the SentinelX Common Event Schema.
  - Persist normalized batches to MongoDB `security_events` using `insertMany({ ordered: false })`.
  - Forward normalized batches asynchronously to the Detection Service.
- **Inputs:** HTTPS POST batch payloads from Windows/Linux endpoint agents.
- **Outputs:** HTTP 202 Accepted acknowledgments; batch write operations to MongoDB; HTTP POST webhooks to Detection Service.
- **Dependencies:** MongoDB, Python Detection Service.
- **Communication Method:** Inbound HTTPS from endpoint agents; HTTP REST to Detection Service; TCP to MongoDB.
- **Failure Handling:**
  - If MongoDB is momentarily saturated, responds with HTTP 429 and `Retry-After: 5` header, signaling the agent to hold spooled data.
  - Duplicate key errors on unique event records are swallowed without failing the batch.
- **Security Boundaries:** External-facing gateway; enforces TLS encryption; rate limits prevent denial of service; rejects revoked agent keys immediately.

---

### 2.4 Service 4: Python Detection Engine
- **Role:** High-speed analytical rule evaluation, stateful sliding-window correlation, and IOC matching engine.
- **Technology Stack:** Python 3.11+, FastAPI, Pydantic v2, AsyncIO.
- **Responsibilities:**
  - Ingest normalized event batches from the Ingestion API.
  - Load and compile declarative YAML/JSON detection rules into efficient evaluation pipelines.
  - Maintain stateful sliding-time windows for multi-event aggregation (e.g., threshold counts over 60 seconds).
  - Execute $O(1)$ memory lookups against active IOC hash tables (IPs, domains, hashes).
  - Tag matched events with MITRE ATT&CK Tactics and Technique IDs.
  - Generate structured Alert payloads and push them to the Node.js backend.
- **Inputs:** Internal HTTP POST batches (`/internal/detect/batch`) from Ingestion API; active rules and IOCs from MongoDB.
- **Outputs:** HTTP POST requests (`/api/v1/alerts/internal`) delivering newly synthesized Alerts to Node.js backend.
- **Dependencies:** Ingestion API (caller), Node.js Application Backend (alert recipient), MongoDB.
- **Communication Method:** Internal HTTP/1.1 REST over local loopback (`http://127.0.0.1:8000`), authenticated via `X-Internal-Service-Key`.
- **Failure Handling:**
  - If the detection engine crashes or restarts, stateful windows reset gracefully.
  - On startup, the engine queries MongoDB for events processed since its last watermark, resuming detection without dropping alerts.
  - Faulty detection rules catch regex timeouts or schema errors without terminating the service process.
- **Security Boundaries:** Purely internal service; bound strictly to `127.0.0.1:8000`; never exposed to web clients or public networks; requires shared service secret for all requests.

---

### 2.5 Service 5: Windows Endpoint Monitoring Agent
- **Role:** Autonomous telemetry collection agent executing directly on monitored Windows 11 endpoints.
- **Technology Stack:** Python 3.11+, `win32evtlog` / `winevt` Windows APIs, local SQLite database.
- **Responsibilities:**
  - Subscribe to Windows Security Event Log channels using low-overhead native APIs.
  - Filter and collect critical Event IDs (4624, 4625, 4688, 4672, 7045).
  - Buffer events in a persistent local SQLite FIFO table during network disconnections.
  - Batch and transmit events over HTTPS to the Ingestion API.
  - Transmit periodic health heartbeats (CPU, RAM, queue depth) every 30 seconds.
- **Inputs:** Native Windows OS Event Log records; local configuration file (`config.json`).
- **Outputs:** HTTPS POST batch requests to `/api/v1/events/ingest`; heartbeat telemetry to `/api/v1/agents/:id/heartbeat`.
- **Dependencies:** Windows 11 OS Security Subsystem, Node.js Ingestion Gateway.
- **Communication Method:** Outbound HTTPS REST only. Never listens on local network ports.
- **Failure Handling:**
  - If backend is offline, writes events to SQLite spool up to 50,000 events (~60MB disk).
  - Retries with exponential backoff and randomized jitter upon receiving HTTP 429 or 5xx responses.
  - Resumes event reading from last persistent bookmark watermark upon host reboot.
- **Security Boundaries:** Runs with Administrative / Local System privileges required to read the `Security` event log; stores API key in a restricted configuration file (Windows ACL set to `Administrators` only).

---

### 2.6 Service 6: Linux Endpoint Monitoring Agent (Future Enhancement)
- **Role:** Autonomous telemetry collection agent executing on monitored Linux endpoints.
- **Technology Stack:** Python 3.11+, `auditd` netlink socket reader or `eBPF` tracepoint collector, local SQLite database.
- **Responsibilities:**
  - Capture process executions (`execve`), user authentications (PAM / `/var/log/auth.log`), privilege escalations (`sudo`), and network socket opens.
  - Buffer events in local SQLite FIFO spool during network partitions.
  - Transmit batches using identical JSON schema and API key headers as the Windows agent.
- **Inputs:** Linux kernel audit events (`auditd`) or eBPF probe events.
- **Outputs:** HTTPS POST batch payloads matching SentinelX Ingestion Schema.
- **Dependencies:** Linux Kernel 5.4+, Ingestion Gateway.
- **Communication Method:** Outbound HTTPS REST only.
- **Failure Handling:** Local SQLite buffering with identical backoff and checkpointing mechanisms as the Windows agent.
- **Security Boundaries:** Runs as root or with `CAP_AUDIT_READ` / `CAP_BPF` capabilities; restricted local config file permissions (`chmod 600`).

---

### 2.7 Service 7: MongoDB Data Persistence Layer
- **Role:** Centralized document database for all telemetry, analytical models, operational records, and configuration.
- **Technology Stack:** MongoDB 7.0+ Community Server.
- **Responsibilities:**
  - Persist nine collections: `users`, `agents`, `security_events`, `detection_rules`, `alerts`, `incidents`, `iocs`, `audit_logs`, `system_settings`.
  - Maintain compound B-tree indexes for multi-attribute search over millions of records.
  - Enforce automatic 14-day data retention on raw `security_events` via native Time-To-Live (TTL) indexes.
  - Support high-volume unordered batch insertions (`insertMany`).
- **Inputs:** Structured BSON write/read queries from Node.js backend and Python detection service.
- **Outputs:** Persisted BSON documents, query cursors, and aggregation results.
- **Dependencies:** Local filesystem / persistent Docker volume.
- **Communication Method:** TCP port 27017 via MongoDB Wire Protocol.
- **Failure Handling:**
  - Journaling enabled to prevent data corruption during unexpected shutdowns.
  - WiredTiger cache management prevents memory exhaustion on local developer machines.
- **Security Boundaries:** Bound strictly to `127.0.0.1` in local mode; authentication enabled (`--auth`); application connections use dedicated credentials.

---

### 2.8 Service 8: Real-Time Communication Service
- **Role:** Event-driven WebSocket distribution engine pushing live alerts and metrics to connected web sessions.
- **Technology Stack:** Socket.IO engine mounted on the Node.js Express server.
- **Responsibilities:**
  - Manage authenticated WebSocket connections using JWT handshake verification.
  - Group connections into isolated rooms: `alerts`, `metrics`, `agents`.
  - Broadcast incoming alerts instantly upon persistence (`io.of('/alerts').emit('alert:new', alert)`).
  - Stream continuous ingestion throughput metrics (events/sec) and agent status transitions.
- **Inputs:** Internal event dispatches from Node.js Application Backend controllers.
- **Outputs:** Real-time WebSocket frames delivered to active React browser clients.
- **Dependencies:** Node.js Application Backend, React Frontend Client.
- **Communication Method:** WebSocket (WSS) with automatic HTTP long-polling fallback.
- **Failure Handling:**
  - Automatic client reconnection with exponential backoff.
  - Heartbeat ping/pong intervals (25s ping, 20s timeout) to prune dead connections.
- **Security Boundaries:** Handshake middleware validates Bearer JWT before allowing connection establishment; clients cannot publish arbitrary messages to other clients.

---

### 2.9 Service 9: Threat Intelligence Integration Service
- **Role:** Curates, validates, synchronizes, and correlates technical threat indicators (IOCs).
- **Technology Stack:** Node.js service module (curation, import, and retrospective scan) + Python in-memory lookup cache.
- **Responsibilities:**
  - Store and validate structured indicators (IPv4/IPv6, Domain, URL, MD5, SHA1, SHA256).
  - Manage confidence ratings (0–100), threat categories, and expiration dates.
  - Provide bulk import capabilities via CSV/JSON parsing.
  - Synchronize active indicators to the Python Detection Engine's in-memory hash set.
  - Execute retrospective MongoDB queries across historical events when new indicators are added.
- **Inputs:** Analyst manual entries; bulk CSV/JSON indicator files.
- **Outputs:** Validated IOC records; detection engine synchronization calls; retrospective match alerts.
- **Dependencies:** Node.js Backend, MongoDB `iocs`, Python Detection Engine.
- **Communication Method:** Internal Node.js service calls; HTTP POST synchronization to Detection Engine.
- **Failure Handling:**
  - Malformed indicator rows in bulk imports are skipped and reported in error summaries without aborting valid rows.
  - In-memory cache in detection engine rebuilds automatically from MongoDB on service startup.
- **Security Boundaries:** Indicator values are sanitized to prevent regex or query injection; bulk uploads enforce 5MB file limits.

---

### 2.10 Service 10: Endpoint Management & Lifecycle Architecture (Stage 8)
- **Role:** Centralized asset directory, agent lifecycle management, health monitoring, and administrative enforcement.
- **Technology Stack:** Node.js Express backend, Mongoose ODM, Socket.IO real-time streaming, React 19 Frontend.
- **Responsibilities:**
  - Asset inventory discovery and tracking across OS families (Windows, Linux, macOS).
  - Telemetry metric aggregation (CPU utilization, RAM consumption, spool queue depth, batch counts).
  - Server-side heartbeat timeout evaluation (`HEARTBEAT_TIMEOUT_MS = 90,000ms` / 90 seconds) with background stale sweeper.
  - Health state transitions (`ONLINE`, `OFFLINE`, `DEGRADED`, `DISABLED`, `REVOKED`).
  - Administrative lifecycle operations:
    - **Endpoint Enable/Disable:** Toggles ingestion permission without revoking or deleting agent credentials (`is_disabled = true`). Ingestion gateway returns 403 `ENDPOINT_DISABLED`.
    - **API Key Rotation:** Generates high-entropy HMAC keys (`agk_live_*`), updates SHA-256 hash in database, and presents new key once to administrator.
    - **Agent Revocation:** Permanently bars the agent from authentication or ingestion (returns 401 `AGENT_REVOKED`).
  - Event correlation: Correlates CES events and security alerts directly to the host.
  - Real-time Socket.IO dispatching: Broadcasts `endpoint:status` and `endpoint:telemetry` to `endpoints` and `dashboard` rooms.
  - Audit logging: Records `ENDPOINT_ENABLED`, `ENDPOINT_DISABLED`, `AGENT_KEY_ROTATED`, and `AGENT_REVOKED` in `AuditLog`.
- **Inputs:** Agent heartbeats with health metrics; user administrative actions from React console.
- **Outputs:** Paginated asset directories; real-time Socket.IO broadcasts; updated endpoint/agent states.
- **Security Boundaries:**
  - Strict RBAC: Read operations require `endpoints:READ` (Analysts, Responders, Managers, Admins); Administrative updates require `endpoints:UPDATE` (SOC Managers and Admins only).
  - Cryptographic key hashes only stored in database; plaintext keys are never stored and displayed only once during rotation.
  - Zero external cloud dependencies; 100% offline-first LAN and loopback operation.

