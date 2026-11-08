# SentinelX — System Architecture Specification

## 1. Architecture Overview

**SentinelX** is an enterprise-grade Security Operations Center (SOC) and Security Information and Event Management (SIEM) platform engineered as a modular, service-oriented system. The platform unifies endpoint telemetry collection, ingestion normalization, deterministic threat detection, alert management, incident response case management, cyber threat intelligence (CTI), and real-time situational awareness into a cohesive, analyst-centric operational environment.

The system is architected to balance **engineering rigor, operational maintainability, and high telemetry fidelity** for a solo-developed platform, deliberately omitting complex, resource-heavy enterprise middleware (e.g., Apache Kafka, Kubernetes clusters, or multi-gigabyte Elasticsearch JVM heaps) in favor of decoupled, purpose-built components with strict interface contracts.

---

## 2. Architectural Principles

SentinelX is governed by five foundational architectural principles:

1. **Decoupled Service Responsibilities:** Strict separation between operational application logic (Node.js/Express) and computational detection/correlation logic (Python/FastAPI). Neither layer blocks the execution or throughput of the other.
2. **Asynchronous, Non-Blocking Ingestion Pipeline:** Ingestion of raw security events is decoupled from computational rule processing. Events are acknowledged, validated, normalized, and written to persistent storage before asynchronous dispatch to the detection engine, preventing telemetry backpressure.
3. **Strict Interface Contracts & Type Safety:** All inter-service communications enforce validated data schemas. Payloads are typed using TypeScript/Zod on the application and ingestion side, and Python/Pydantic on the detection side. Untyped or arbitrary dictionaries are strictly disallowed at service boundaries.
4. **Zero-Trust Boundary Enforcement:** Operating system logs and threat intelligence feeds are treated as untrusted, hostile input. Every internal boundary validates authentication, enforces authorization, sanitizes fields, and logs audit events.
5. **Observable, Event-Driven Reactive State:** Security alerts and system health state changes are propagated instantly to analysts using WebSocket channels (Socket.IO), eliminating polling and ensuring sub-second notification latency.

---

## 3. High-Level System Architecture

The following diagram illustrates the structural topology of SentinelX, its component boundaries, and primary communication protocols:

```mermaid
graph TD
    subgraph "Monitored Host Tier (Endpoints)"
        WIN_HOST["Windows 11 Monitored Host"]
        WIN_AGENT["SentinelX Windows Agent<br/>(Python + Win32 EventLog + SQLite Spool)"]
        LIN_AGENT["Future Linux Agent<br/>(Python + auditd / eBPF)"]
        WIN_HOST -->|Windows Event Log API| WIN_AGENT
    end

    subgraph "Core Ingestion & Application Gateway (Node.js / TypeScript)"
        ING_GATEWAY["Secure Ingestion API Router<br/>(Auth, Rate Limit, Zod Schema Validation)"]
        NORMALIZER["Event Normalizer<br/>(Translates to Common Event Schema)"]
        APP_API["Node.js Application API<br/>(Auth, RBAC, Alerts, Incidents, CTI, Audit)"]
        SOCKET_SRV["Socket.IO Server<br/>(Namespaces: /alerts, /metrics, /agents)"]
    end

    subgraph "Detection & Correlation Service (Python / FastAPI)"
        DET_ENGINE["Detection Engine Core<br/>(Rule Evaluator & Sliding Windows)"]
        IOC_MATCHER["IOC Matcher<br/>(In-Memory O(1) Hash Cache)"]
        MITRE_TAGGER["MITRE ATT&CK Mapper<br/>(Taxonomy & Technique Tagging)"]
    end

    subgraph "Data Persistence Tier (MongoDB 7.0+)"
        DB_EVENTS[("security_events<br/>(Compound & TTL Indexed)")]
        DB_ALERTS[("alerts & incidents")]
        DB_RULES[("detection_rules")]
        DB_IOCS[("iocs & threat_intel")]
        DB_ADMIN[("users, agents, audit_logs")]
    end

    subgraph "Analyst Web Client (React + Vite SPA)"
        UI_DASH["SOC Dashboard & Metrics"]
        UI_EXPL["Security Event Explorer"]
        UI_ALRT["Alert Triage Queue"]
        UI_INCD["Incident Case Workspace"]
        UI_WS["Socket.IO Client Handler"]
    end

    %% Telemetry Ingestion Flow
    WIN_AGENT -->|HTTPS POST Batch + Agent API Key| ING_GATEWAY
    LIN_AGENT -.->|HTTPS POST Batch + Agent API Key| ING_GATEWAY
    ING_GATEWAY --> NORMALIZER
    NORMALIZER -->|insertMany Batch| DB_EVENTS
    NORMALIZER -->|POST /internal/detect/batch| DET_ENGINE

    %% Detection & Alert Pipeline
    DET_ENGINE --> IOC_MATCHER
    IOC_MATCHER --> MITRE_TAGGER
    IOC_MATCHER -.->|Sync Active Indicators| DB_IOCS
    DET_ENGINE -.->|Load Enabled Rules| DB_RULES
    DET_ENGINE -->|POST /api/v1/alerts/internal| APP_API

    %% Alert Persistence & Real-time Distribution
    APP_API -->|Save Alert| DB_ALERTS
    APP_API -->|Broadcast 'alert:new'| SOCKET_SRV
    SOCKET_SRV -->|WSS Stream| UI_WS

    %% User Interaction Flow
    UI_DASH --> APP_API
    UI_EXPL --> APP_API
    UI_ALRT --> APP_API
    UI_INCD --> APP_API
    APP_API --> DB_ADMIN
    APP_API --> DB_ALERTS
    APP_API --> DB_EVENTS
```

---

## 4. Component Responsibilities & Service Boundaries

SentinelX is partitioned into eight architectural components, each with strictly defined inputs, outputs, and isolation boundaries:

### 4.1 React Frontend & SOC Interface
- **Runtime:** Browser SPA (React 18/19, Vite, TypeScript, Tailwind CSS, shadcn/ui, Motion for React).
- **Core Responsibilities:**
  - Render an information-dense, distraction-free security operations console.
  - Present dedicated workspaces: Live Dashboard, Event Explorer, Alert Queue, Incident Workspace, IOC Manager, and MITRE ATT&CK Coverage Matrix.
  - Maintain active WebSocket connections via Socket.IO to receive real-time alerts and ingestion throughput metrics.
  - Provide client-side virtualized scrolling for high-volume logs and single-key keyboard shortcuts for rapid alert triage.
- **Service Boundary:** Communicates exclusively with the Node.js Application Backend via HTTPS REST (`/api/v1/*`) and WSS (`/socket.io/*`). Never communicates directly with the database or detection engine.

### 4.2 Node.js Application Backend
- **Runtime:** Node.js (v20+ LTS), Express.js, TypeScript, Mongoose ODM.
- **Core Responsibilities:**
  - Serve as the central business logic controller and security enforcement gateway.
  - Manage user identity, authentication (JWT access tokens + httpOnly refresh cookies), and Role-Based Access Control (RBAC).
  - Orchestrate CRUD operations for Users, Agents, Detection Rules, Alerts, Incidents, Threat Intelligence, and System Settings.
  - Record immutable, tamper-evident audit logs for all administrative and analyst operations.
  - Coordinate alert creation from the detection engine and broadcast them via Socket.IO.
- **Service Boundary:** Exposes authenticated endpoints to analysts and trusted internal endpoints (`/api/v1/alerts/internal`) to the Python detection engine.

### 4.3 Secure Event Ingestion API
- **Runtime:** Express.js router module with dedicated, high-throughput middleware.
- **Core Responsibilities:**
  - Authenticate incoming agent requests via per-agent API keys (`X-SentinelX-Agent-Key` and `X-SentinelX-Agent-ID`).
  - Enforce token-bucket rate limits per agent to protect against log flooding or DoS attacks.
  - Validate raw batch payloads against strict Zod schemas.
  - Transform vendor-specific log fields (Windows Event Log XML/dict) into the SentinelX Common Event Schema.
  - Persist normalized events into MongoDB in batches using `insertMany({ ordered: false })`.
  - Dispatch normalized event batches to the Python Detection Service via an asynchronous HTTP POST webhook.
- **Service Boundary:** Public/intranet-facing gateway accepting outbound HTTPS connections from registered endpoint agents.

### 4.4 Python Detection Service
- **Runtime:** Python 3.11+, FastAPI, Pydantic, AsyncIO.
- **Core Responsibilities:**
  - Evaluate incoming normalized events against declarative YAML/JSON detection rules.
  - Maintain stateful in-memory sliding-time windows for multi-event threshold matching (e.g., 5 failed logons within 60 seconds).
  - Maintain an in-memory hash cache of active IOCs (IPs, domains, hashes) for $O(1)$ real-time matching.
  - Enrich matched events with MITRE ATT&CK technique IDs, tactics, and severity ratings.
  - Synthesize structured Alert objects and push them to the Node.js backend.
- **Service Boundary:** Purely internal microservice bound to `127.0.0.1:8000`. Does not accept public connections; accessible only from the Node.js backend/ingestion network.

### 4.5 Python Endpoint Monitoring Agent
- **Runtime:** Python 3.11+, `win32evtlog` / `winevt` Windows APIs, local SQLite database.
- **Core Responsibilities:**
  - Run as a resilient background daemon on the monitored Windows 11 host.
  - Subscribe to native Windows Security Event Log channels (Event IDs 4624, 4625, 4688, 4672, 7045).
  - Extract structured fields (Usernames, Command Lines, Source IPs, Logon Types, Parent PIDs).
  - Buffer events in a local SQLite FIFO queue to prevent telemetry loss during network disconnections.
  - Transmit event batches over REST (HTTP loopback locally, TLS 1.3 remotely) to the Ingestion API with exponential backoff and jitter.
  - Transmit periodic heartbeats containing host health metrics (CPU %, RAM %, spool depth).
- **Service Boundary:** Autonomous client process executing on monitored endpoints. Never opens listening ports; initiates outbound HTTP/HTTPS requests only.

### 4.6 MongoDB Data Persistence Layer
- **Runtime:** MongoDB 7.0+ Community Server (running locally via Docker Compose `docker-compose.db.yml`).
- **Core Responsibilities:**
  - Provide high-throughput schema-flexible document storage for events, alerts, incidents, rules, and users.
  - Maintain optimized compound B-tree indexes for sub-second event exploration.
  - Enforce automated data retention on raw security events via native Time-To-Live (TTL) indexes (configurable proposed default of 14 days).
  - Ensure evidentiary integrity by preserving events linked to active incidents.
- **Service Boundary:** Bound to `127.0.0.1:27017` with authentication enabled. Accessible only by Node.js and Python services.

### 4.7 Socket.IO Real-Time Communication Layer
- **Runtime:** Socket.IO engine integrated with Express.js HTTP server.
- **Core Responsibilities:**
  - Maintain persistent WebSocket connections with authenticated analyst sessions.
  - Route real-time messages across isolated rooms (`alerts`, `metrics`, `agents`).
  - Broadcast incoming alerts instantly (`alert:new`).
  - Stream live ingestion velocity counters and agent heartbeat transitions.
- **Service Boundary:** Internal push communication pipeline from backend to connected browser sessions.

### 4.8 Threat Intelligence Integration Layer
- **Runtime:** Node.js management service + Python in-memory lookup cache.
- **Core Responsibilities:**
  - Manage a curated repository of Indicators of Compromise (IOCs: IPs, domains, URLs, hashes).
  - Support manual indicator curation and bulk CSV/JSON indicator imports.
  - Synchronize active indicators to the Python detection engine.
  - Execute retrospective queries across historical events in MongoDB when new indicators are added.
- **Service Boundary:** Internal domain module spanning Node.js and Python services.

---

## 5. Component Interaction & Communication Patterns

The following sequence diagram details the runtime communication patterns across all architectural tiers:

```mermaid
sequenceDiagram
    autonumber
    actor Attacker as Threat / System Activity
    participant WinOS as Windows 11 Event Subsystem
    participant Agent as Python Windows Agent
    participant Spool as Local SQLite Buffer
    participant Ingest as Node.js Ingestion Gateway
    participant DB as MongoDB 7.0+
    participant DetEng as Python Detection Service
    participant AppAPI as Node.js Application API
    participant SIO as Socket.IO Server
    participant UI as React SOC Web Console

    Attacker->>WinOS: Malicious Action (e.g. 5 Failed Logons)
    WinOS->>Agent: Event Published (Event ID 4625)
    Agent->>Spool: Enqueue Event Record
    Agent->>Spool: Dequeue Batch (up to 100 events)
    Agent->>Ingest: HTTPS POST /api/v1/events/ingest (Batch, API Key)
    Ingest->>Ingest: Validate Agent Auth & Zod Payload Schema
    Ingest->>Ingest: Normalize to Common Event Schema
    Ingest->>DB: insertMany(security_events)
    Ingest-->>Agent: HTTP 202 Accepted (Batch Ack)
    Agent->>Spool: Commit Transaction (Delete Batch from Spool)

    par Asynchronous Detection & Real-time Flow
        Ingest->>DetEng: POST /internal/detect/batch (Normalized Events)
        DetEng->>DetEng: Evaluate Rules & Sliding Window Counters
        DetEng->>DetEng: Check Extracted Artifacts against IOC Cache
        Note over DetEng: Rule Match: "BRUTE_FORCE_DETECTED"<br/>MITRE T1110 (High Severity)
        DetEng->>AppAPI: POST /api/v1/alerts/internal (Alert Payload)
        AppAPI->>DB: save(Alert)
        AppAPI->>SIO: emit("alert:new", Alert)
        SIO-->>UI: WebSocket Push: New Alert
        UI->>UI: Animate Alert Entry, Increment Counter & Notify
    end
```

---

## 6. Architecture Trade-Offs & Decisions

| Architectural Choice | Selected Approach | Evaluated Alternatives | Rationale & Trade-Off Analysis |
|---|---|---|---|
| **Architecture Paradigm** | **Modular Service-Oriented Monolith** | Microservices, Monolith | Microservices introduce excessive operational overhead (service meshes, distributed tracing) for a solo developer. A single monolith would force detection logic into Node.js where Python's cybersecurity libraries are unavailable. Decoupling into two focused services maximizes developer velocity while preserving clear boundaries. |
| **Detection Engine Runtime** | **Python 3.11+ / FastAPI** | Pure Node.js, Go | Python is the industry standard for detection engineering, offering seamless integration with Sigma, STIX/TAXII, and regex libraries. Node.js handles I/O while Python handles computational pattern matching. |
| **Telemetry Storage** | **MongoDB 7.0+** | Elasticsearch, PostgreSQL | Elasticsearch requires 4GB–8GB JVM heap, complex shard management, and high operational maintenance. Relational SQL struggles with polymorphic log schemas. MongoDB provides native JSON document storage, compound B-tree indexes, and automated TTL retention with a low operational memory footprint (subject to empirical benchmarking under WiredTiger cache configurations). |
| **Agent-to-Backend Protocol** | **REST API Batching** | gRPC / Protobuf, WebSockets | REST API batching (HTTP loopback locally, TLS 1.3 remotely) is simple, debuggable, firewall-friendly, and stateless. Batching 50-100 events per request amortizes HTTP overhead without the complexity of persistent bidirectional sockets on endpoints. |
| **Real-Time Push** | **Socket.IO** | Server-Sent Events (SSE), Polling | SSE is strictly unidirectional and lacks native room/namespace clustering and reconnection state management. Socket.IO provides robust WebSocket fallback, room multicasting, and bidirectional heartbeat management. |
| **Endpoint Agent** | **Custom Python Agent** | Winlogbeat, Wazuh Agent | Third-party agents obscure the ingestion protocol and telemetry pipeline. A custom Python agent using native Win32 APIs showcases systems engineering, local SQLite buffering, and custom cryptographic enrollment handshakes. |

---

## 7. UI/UX Architecture Considerations

The frontend architecture is structured to implement the analyst-centric design standards defined in the project requirements and aligned with **Emil Kowalski's Design Skills** (`https://github.com/emilkowalski/skills.git`):

1. **Shared Design Tokens & Theming:**
   - Theme variables are centralized using Tailwind CSS custom properties supporting Dark Mode (neutral slate/zinc `#09090b` default) and Light Mode (`#ffffff` / `#f8fafc`).
   - High-contrast, WCAG AA-compliant semantic severity colors: Critical (Red), High (Orange), Medium (Amber), Low (Blue), Informational (Zinc).
2. **GPU-Accelerated Motion Architecture:**
   - All interactive animations powered by **Motion for React** strictly animate compositor-only properties: `transform: translate3d(...)`, `transform: scale(...)`, and `opacity`.
   - Layout-triggering properties (`width`, `height`, `top`, `margin`) are never animated to preserve 60 FPS performance on data-heavy tables.
   - Micro-interactions use snappy easing curves: `cubic-bezier(0.16, 1, 0.3, 1)` with durations between 100ms and 200ms.
3. **Accessibility & Reduced Motion:**
   - Centralized `useReducedMotion()` hook disables spring physics and transitions when `prefers-reduced-motion: reduce` is detected.
   - Comprehensive keyboard navigation traps for modal sheets and global quick-action command palette (`Cmd/Ctrl + K`).
