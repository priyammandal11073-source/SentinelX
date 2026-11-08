# SentinelX — Architecture Decision Records (ADRs)

## 1. Overview and Format

This document records the foundational architectural decisions governing SentinelX. Each record follows the standard Architecture Decision Record (ADR) structure:
- **Status:** Proposed, Accepted, Deprecated, or Superseded.
- **Context:** The technical problem, constraints, and requirements necessitating a decision.
- **Decision:** The chosen architectural or technological approach.
- **Alternatives Considered:** Other options evaluated during the discovery phase.
- **Reasons for Selection:** Concrete technical arguments supporting the choice.
- **Consequences:** Positive benefits, operational trade-offs, and mitigation strategies.

---

## 2. Architecture Decision Records

### ADR-001: Modular Service-Oriented Architecture vs. Distributed Microservices vs. Pure Monolith
- **Status:** **Accepted**
- **Context:** SentinelX requires both high-concurrency web API capabilities (handling analyst UI, WebSocket broadcasts, agent connections) and specialized cybersecurity computational capabilities (rule parsing, sliding-window correlations, IOC matching). We must choose an architecture that provides clean boundaries without overwhelming a solo developer.
- **Decision:** Adopt a **Modular Service-Oriented Architecture** composed of two decoupled core services (Node.js Application Backend and Python Detection Service) alongside autonomous endpoint agents and a shared MongoDB data layer.
- **Alternatives Considered:**
  1. *Full Distributed Microservices (10+ independent services with Kafka, gRPC, and service mesh):* Rejected due to extreme infrastructure overhead, complex deployment orchestration, and distributed transaction complexity for a solo engineer.
  2. *Single Monolithic Application (Pure Node.js or Pure Python):* Rejected because forcing all logic into one language compromises either Web/WebSocket performance (if pure Python) or cybersecurity/detection library compatibility (if pure Node.js).
- **Reasons for Selection:** Provides the optimal balance of developer agility and separation of concerns. Ingestion I/O is never blocked by complex detection rules, and the codebase remains maintainable within a single repository.
- **Consequences:**
  - *Positive:* Rapid local development; clear service ownership; low memory usage; straightforward debugging.
  - *Trade-off:* Requires running two services locally during development and maintaining an internal inter-service HTTP contract (`POST /internal/detect/batch`).

---

### ADR-002: Separation of Node.js Application Backend and Python Detection Engine
- **Status:** **Accepted**
- **Context:** The application backend must handle user sessions, RBAC, high-frequency WebSockets, and standard CRUD APIs. The detection engine must evaluate declarative detection rules, execute sliding-window threshold math, match IOC hashes, and interface with cybersecurity standards (Sigma, MITRE ATT&CK, STIX).
- **Decision:** Explicitly separate the **Node.js/Express/TypeScript Application Backend** from the **Python 3.11+/FastAPI Detection Engine**.
- **Alternatives Considered:**
  1. *Writing Detection Logic in Node.js:* Rejected because JavaScript lacks mature cybersecurity detection frameworks (like Sigma parsers, YARA wrappers, and native STIX/TAXII tooling), making long-term detection rule authoring harder to maintain.
  2. *Writing Application Backend in Python (FastAPI/Django):* Rejected because Node.js provides a more mature and performant ecosystem for Socket.IO WebSockets, shared TypeScript schemas with React, and event-driven I/O concurrency.
- **Reasons for Selection:** Capitalizes on the distinct strengths of both ecosystems: Node.js for high-concurrency client I/O and TypeScript contract sharing; Python for data manipulation, regular expression parsing, and detection engineering.
- **Consequences:**
  - *Positive:* Independent scaling and restarting; zero risk of high CPU rule evaluation blocking WebSocket connections.
  - *Trade-off:* Telemetry must cross an internal network boundary (`127.0.0.1`) from Node.js to Python. Mitigated by batching events in groups of 50–100.

---

### ADR-003: MongoDB Document Store with Compound and TTL Indexes vs. Elasticsearch / Relational SQL
- **Status:** **Accepted**
- **Context:** Security telemetry is inherently polymorphic: a Windows 4624 logon event has completely different fields (LogonType, WorkstationName, IpAddress) compared to a 4688 process creation event (CommandLine, ParentProcessName, Hashes). In addition, high-volume event data requires automated lifecycle expiration.
- **Decision:** Utilize **MongoDB 7.0+** as the primary persistence layer for events, alerts, incidents, rules, and configuration, leveraging compound B-tree indexes for multi-field filtering and native Time-To-Live (TTL) indexes for automated event expiration with a configurable proposed default of 14 days.
- **Alternatives Considered:**
  1. *Elasticsearch / OpenSearch:* Rejected for initial local development due to prohibitive resource consumption (minimum 4GB–8GB JVM heap), complex index lifecycle management (ILM), and high configuration overhead.
  2. *PostgreSQL with JSONB:* While viable, relational databases require complex schema migrations for evolving security models, and PostgreSQL lacks native document TTL expiration, requiring external cron jobs (`pg_cron`) or table partitioning maintenance.
- **Reasons for Selection:** MongoDB handles semi-structured BSON documents natively without schema-locking; compound indexes support sub-second filtering across millions of records; native TTL indexes automate data retention with zero code overhead; provides a low baseline operational memory footprint on developer workstations (with actual working set memory subject to empirical benchmarking under active WiredTiger cache constraints).
- **Consequences:**
  - *Positive:* Instant local setup; zero schema migration friction; native TTL purging; excellent Mongoose/TypeScript and Motor/Python integration.
  - *Trade-off:* Does not provide inverted-index full-text relevance scoring across billions of records. However, for a single Windows 11 host generating ~20,000 events/day, compound indexed searches execute in < 200ms.

---

### ADR-004: REST API Batching with JSON Payloads for Agent Telemetry Ingestion
- **Status:** **Accepted**
- **Context:** Endpoint agents must reliably transmit security logs to the Ingestion Gateway over local and remote networks without losing telemetry during intermittent network drops.
- **Decision:** Standardize on **REST API Batching** (`POST /api/v1/events/ingest`) using structured JSON payloads and per-agent API key authentication headers, utilizing HTTP on local loopback (`127.0.0.1`) during initial development and mandating TLS 1.3 / HTTPS for remote network deployments.
- **Alternatives Considered:**
  1. *gRPC / Protobuf:* Rejected because binary Protobuf requires protocol compiler tooling, makes raw log inspection difficult in standard HTTP proxies/Wireshark, and introduces build complexity for a local portfolio project.
  2. *Persistent WebSockets (Agent to Backend):* Rejected because maintaining long-lived TCP sockets from endpoints creates stateful connection bottlenecks and complex reconnection choreography during server restarts.
- **Reasons for Selection:** REST batching is stateless, universally firewall-friendly, easily inspected with standard tools, and simple to authenticate via HTTP headers. Batching up to 100 events per request minimizes per-event HTTP overhead.
- **Consequences:**
  - *Positive:* Resilient, debuggable, stateless, and compatible with standard token-bucket rate limiting middleware.
  - *Trade-off:* JSON payloads have slightly higher serialization overhead than binary formats. Mitigated by compression and batching.

---

### ADR-005: Socket.IO for Real-Time Alert & Metric Streaming over Server-Sent Events (SSE)
- **Status:** **Accepted**
- **Context:** The SOC Dashboard requires sub-second alert notifications, live ingestion velocity counters, and dynamic agent status updates without requiring analyst page refreshes.
- **Decision:** Implement **Socket.IO** (TypeScript client and server) for all real-time communication between the Node.js backend and the React web console.
- **Alternatives Considered:**
  1. *Server-Sent Events (SSE):* Rejected because SSE is strictly unidirectional (server-to-client), lacks built-in room clustering, and requires custom reconnection/heartbeat management.
  2. *Raw WebSockets (`ws` library):* Rejected because raw WebSockets require writing custom room management, reconnection backoff, and fallback transport mechanisms from scratch.
- **Reasons for Selection:** Socket.IO provides battle-tested room/namespace isolation (`/alerts`, `/metrics`, `/agents`), automatic reconnection, client heartbeat monitoring, and automatic fallback to HTTP long-polling if WebSockets are restricted.
- **Consequences:**
  - *Positive:* Out-of-the-box presence tracking, room multicasting, and resilient client reconnection.
  - *Trade-off:* Requires Socket.IO client library in the React frontend, but bundle impact is minimal (~10KB gzipped).

---

### ADR-006: Custom Native Python Endpoint Agent over Third-Party Telemetry Collectors
- **Status:** **Accepted**
- **Context:** To monitor the local Windows 11 host, we must collect genuine Windows Security Event Logs. We can either deploy established third-party forwarders (e.g., Winlogbeat, Wazuh Agent, Fluentbit) or engineer a custom agent.
- **Decision:** Build a **Custom Native Python Endpoint Agent** utilizing native Windows APIs (`win32evtlog` / `winevt`) with a local SQLite spool buffer.
- **Alternatives Considered:**
  1. *Winlogbeat / Elastic Agent:* Rejected because using third-party collectors hides the collection architecture, agent-server protocol, and spooling logic from the portfolio demonstration.
  2. *Compiled Go / Rust Agent:* Deferred to a future release. While Go/Rust produce single static binaries, developing the initial agent in Python maximizes rapid iteration alongside the Python detection service on Windows 11.
- **Reasons for Selection:** Demonstrates systems-level cybersecurity engineering, native OS event subscription, cryptographic enrollment handshakes, and local queue resilience directly in the codebase.
- **Consequences:**
  - *Positive:* Complete architectural control over payload formatting, heartbeat telemetry, and local spool durability.
  - *Trade-off:* Requires Python runtime on the monitored Windows 11 host and manual implementation of retry/backoff logic.

---

### ADR-007: Local-First Development on Windows 11 with Direct Process Execution
- **Status:** **Accepted**
- **Context:** The platform must be developed, tested, and demonstrated initially on a single Windows 11 workstation. We need an execution strategy that minimizes developer friction while capturing real host telemetry.
- **Decision:** Adopt a **Local-First Architecture** where services run directly as native processes (React via Vite, Node.js API, Python Detection Service, Python Agent) connecting to a local MongoDB instance managed through Docker Compose (`docker-compose.db.yml`) with a persistent Docker named volume.
- **Alternatives Considered:**
  1. *Containerizing Everything in Phase 1 (Docker Desktop for Windows):* Rejected for early development because containerizing the Windows Agent inside a Linux Docker container would isolate it from the host's Windows Security Event Log subsystem, preventing genuine event collection. Running MongoDB in Docker Compose while keeping application processes native provides isolation for the database without container overhead for active debugging.
- **Reasons for Selection:** Running the agent natively on Windows 11 allows direct, authentic access to `Microsoft-Windows-Security-Auditing` event logs. Running the API and detection services locally enables instantaneous Hot Module Replacement (HMR) and rapid interactive debugging, while Docker Compose keeps MongoDB isolated with persistent named volume storage.
- **Consequences:**
  - *Positive:* Zero virtualization overhead for application code; direct access to host event logs; clean database lifecycle management via Docker; sub-second debugging loops.
  - *Trade-off:* Requires Docker Desktop for MongoDB and local installation of Node.js and Python runtimes on the development host.

---

### ADR-008: Phased Containerization via Docker Compose (Phase 5) vs. Kubernetes
- **Status:** **Accepted**
- **Context:** Following local development and validation, the platform needs a clean deployment packaging mechanism for multi-endpoint demonstrations and portfolio evaluation.
- **Decision:** Package the server-side platform (MongoDB, Node.js API, Python Detection Service, React Web Client) using **Docker Compose** in **Phase 5**, while keeping endpoint agents as standalone deployable processes on monitored hosts.
- **Alternatives Considered:**
  1. *Kubernetes (Helm / Kustomize):* Rejected because Kubernetes introduces massive operational complexity, manifest bloat, and resource demands that provide no value for a single-tenant portfolio project.
- **Reasons for Selection:** Docker Compose provides a single command (`docker compose up`) to spin up the entire server-side platform with isolated networking, persistent volumes, and environment injection, while remaining completely reproducible across any operating system.
- **Consequences:**
  - *Positive:* Clean production-like demonstration; zero host software dependencies beyond Docker; maintainable by a solo developer.
  - *Trade-off:* Endpoint agents must still be installed on target monitored hosts outside the Docker container network.
