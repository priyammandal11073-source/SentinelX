# SentinelX — Technology Stack & Trade-Off Analysis

## 1. Executive Summary of Proposed Stack

The SentinelX technology stack has been selected to balance **engineering rigor, security capabilities, developer velocity, and operational maintainability** for a solo-developed platform. It avoids excessive infrastructure overhead (e.g., Kafka, Kubernetes, Elasticsearch clusters) while providing production-ready patterns for real-world Security Operations.

| Layer | Chosen Technology | Primary Purpose | Key Justification |
|---|---|---|---|
| **Frontend Framework** | React 18/19 + Vite + TypeScript | SOC User Interface Single Page App | Sub-second HMR, strict type safety, zero server-side rendering complexity for real-time dashboards. |
| **Styling & Components** | Tailwind CSS + shadcn/ui | High-density design system | Accessible, customizable, copy-paste component architecture without black-box npm bloat. |
| **Interaction & Motion** | Motion for React + Emil Kowalski Skills | Purposeful micro-interactions | High-performance GPU-only animations; conforms to strict design engineering standards. |
| **Application Backend** | Node.js (v20 LTS) + Express.js + TypeScript | Core API, Auth, RBAC, Case Management | High I/O concurrency, single-process event loop, mature WebSocket ecosystem. |
| **Detection Engine** | Python 3.11+ + FastAPI + Pydantic | Rule evaluation, correlation, IOC matching | Native data analysis strengths, rich cybersecurity ecosystem (Sigma, STIX, YARA), fast prototyping. |
| **Endpoint Agent** | Python 3.11+ (`pywin32` / `winevt`) | Windows 11 telemetry collector | Direct access to native Windows Event Log APIs without third-party agent binary bloat. |
| **Database Layer** | MongoDB 7.0+ (Mongoose / Motor) | Document store for events, alerts, rules | Flexible JSON-native schema, compound and TTL indexes, zero schema migration friction. |
| **Real-Time Layer** | Socket.IO | Bidirectional alert & metric push | Automatic fallback, reconnection handling, room-based multicasting. |
| **Development & DevOps**| Git, npm, Python venv, Docker (Phase 5) | Local development environment | Minimal friction on Windows 11 host; easily containerized later. |

---

## 2. In-Depth Component Evaluation & Justification

### 2.1 Frontend: React, Vite, TypeScript, Tailwind CSS, shadcn/ui, Motion

- **React + Vite:**
  - *Justification:* Vite provides lightning-fast cold starts and near-instant Hot Module Replacement (HMR) via native ES modules. Unlike Next.js, a dedicated Vite SPA avoids the complexity of Node-based Server-Side Rendering (SSR) for an internal security tool where SEO is irrelevant and the application is inherently stateful and authenticated.
  - *Alternative Considered:* Next.js (App Router). *Why Rejected:* SSR adds unnecessary operational complexity, hydration mismatches with dynamic timestamps, and serverless edge constraints that conflict with long-lived WebSocket connections.

- **Tailwind CSS + shadcn/ui:**
  - *Justification:* shadcn/ui provides beautifully designed, fully accessible Radix UI primitives that live directly in the project codebase rather than an external dependency. Tailwind enables rapid layout iteration with design tokens for dark/light themes, dense tables, and high-contrast alert indicators.
  - *Alternative Considered:* Material UI (MUI) or Ant Design. *Why Rejected:* Heavy bundle size, difficult to customize into a modern high-density SOC aesthetic, and opinionated styling that looks generic.

- **Motion for React & Emil Kowalski's Design Skills:**
  - *Justification:* Provides physics-based animation primitives without overhead. Adhering to Emil Kowalski's Design Skills ensures animations are strictly GPU-accelerated (animating `transform` and `opacity` only), purposeful, interruptible, and respectful of `prefers-reduced-motion`.
  - *Rule:* Motion will be used strictly for functional feedback (alert arrival, modal dialogs, drawer expansions, badge transitions), never for gratuitous eye-candy.

### 2.2 Backend: Node.js, Express.js, TypeScript

- **Node.js + Express.js + TypeScript:**
  - *Justification:* Express with TypeScript provides a battle-tested, unopinionated foundation for building REST APIs. Node's non-blocking I/O is ideally suited for handling simultaneous API requests, database queries, and WebSocket connections with minimal memory footprint.
  - *Alternative Considered:* NestJS. *Why Rejected:* Heavy dependency injection abstraction, steeper learning curve, and unnecessary boilerplate for a focused microservice architecture.
  - *Alternative Considered:* Pure Python backend for everything. *Why Rejected:* While Python excels at data analysis, Node.js provides a vastly superior, cleaner ecosystem for TypeScript-shared schemas with React, mature Socket.IO integration, and high-concurrency connection handling.

### 2.3 Detection Engine: Python, FastAPI, Pydantic

- **Python 3.11+ + FastAPI:**
  - *Justification:* Python is the lingua franca of cybersecurity and detection engineering. Fast validation via Pydantic v2 (Rust-backed) offers near C-level parsing speeds for JSON payloads. Python allows future integration with libraries like `sigma`, `stix2`, `yara-python`, or machine learning toolkits without rewriting the detection pipeline.
  - *Detection Paradigm:* Rule-based detection using declarative YAML/JSON rules. Deterministic, transparent, and auditable—essential for SOC analysts to understand detection logic.
  - *Alternative Considered:* Writing the detection engine in Node.js. *Why Rejected:* Javascript lacks mature detection engineering ecosystems (like Sigma parsers, deep numerical processing, and native threat intel tooling). Decoupling detection into Python preserves future extensibility.

### 2.4 Endpoint Agent: Python-Based Windows Agent

- **Python Native Windows Agent:**
  - *Justification:* Leveraging Python with `pywin32` / `winevt` allows direct access to the Windows Event Log API (`EvtSubscribe` / `EvtQuery`). This provides authentic, unadulterated Windows Security Events (4624, 4625, 4688) on the host machine.
  - *Alternative Considered:* Third-party agents like Winlogbeat or Wazuh Agent. *Why Rejected:* Utilizing external agents hides the telemetry collection and agent-to-server protocol from the portfolio demonstration. Building a custom agent demonstrates low-level systems programming, secure token enrollment, local buffering, and heartbeat mechanics.
  - *Alternative Considered:* Go or Rust agent. *Why Rejected for Phase 1:* While Go/Rust produce single static binaries, developing the initial agent in Python maximizes rapid iteration alongside the Python detection service on a Windows 11 host. Go/Rust agents can be explored in a future enhancement phase.

### 2.5 Database: MongoDB & Mongoose

- **MongoDB 7.0+:**
  - *Justification:* Security event telemetry is inherently semi-structured JSON. A Windows 4688 event has completely different fields (ProcessName, CommandLine, ParentProcess) compared to a 4624 event (LogonType, WorkstationName, IpAddress). MongoDB stores these polymorphic documents naturally without complex SQL relational joins or column explosions.
  - *Features Leveraged:*
    - Compound indexes for multi-field filtering (`@timestamp`, `event.code`, `host.hostname`).
    - TTL indexes for automatic log expiration and data retention.
    - Change streams / capped collections for real-time reactivity if needed.
  - *Alternative Considered:* Elasticsearch / OpenSearch. *Why Rejected:* Elasticsearch requires significant RAM (minimum 4GB–8GB heap), complex cluster configuration, index lifecycle management, and high maintenance for a local development setup. MongoDB handles millions of indexed documents efficiently with minimal resources.
  - *Alternative Considered:* PostgreSQL with JSONB. *Why Rejected:* While Postgres JSONB is capable, MongoDB offers faster prototyping for deeply nested log structures, native TTL indexes, and seamless alignment with Mongoose schemas in TypeScript.

### 2.6 Real-Time Communication: Socket.IO

- **Socket.IO:**
  - *Justification:* Socket.IO provides robust bidirectional WebSocket communication with automatic reconnection, heartbeat pinging, room-based pub/sub, and fallback mechanisms. Essential for pushing instant alerts to SOC analysts without polling.
  - *Alternative Considered:* Server-Sent Events (SSE). *Why Rejected:* SSE is strictly unidirectional (server-to-client) and lacks native connection state management and room clustering. Socket.IO enables bidirectional analyst interactions (e.g., active analyst presence on an incident).

---

## 3. Deliberately Avoided Technologies & Justifications

To ensure this project remains high-quality, maintainable, and completed by a solo engineer, specific complex enterprise technologies are intentionally avoided:

| Avoided Technology | Reason for Omission | Chosen Alternative |
|---|---|---|
| **Apache Kafka / RabbitMQ** | Extreme operational complexity, ZooKeeper/KRaft overhead, difficult local maintenance. | Direct HTTP batching with SQLite agent-side buffering and in-memory queueing. |
| **Kubernetes (K8s)** | Excessive manifest overhead, resource consumption, and networking complexity. | Local execution during development; lightweight Docker Compose in Phase 5. |
| **Elasticsearch / Opensearch** | High memory consumption (4-8GB+ RAM), JVM tuning overhead, cluster shards. | MongoDB with compound B-tree indexes and TTL data retention. |
| **Machine Learning / AI Anomaly Detection** | "Black box" unexplainable detections, high false-positive rate, requires massive labeled training datasets. | Deterministic, transparent rule-based detection mapped to MITRE ATT&CK. |
| **Micro-frontend Architecture** | High build orchestration overhead, fragmented state management. | Clean modular Single Page Application (SPA) with feature-based directory structure. |

---

## 4. Environment & Dependency Summary

```
Development Environment:
- Host OS: Windows 11 Pro / Home (x64)
- Node.js: v20.x or v22.x LTS
- Python: 3.11.x or 3.12.x (Virtual Environments)
- Package Manager: npm (Node) / pip (Python)
- Database: MongoDB Community Server 7.0+ (Local service or Docker container)
```

