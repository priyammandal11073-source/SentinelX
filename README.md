# SentinelX

> **Security Operations & Threat Intelligence Platform (SOC/SIEM)**  
> An industry-oriented, full-stack cybersecurity platform unifying endpoint telemetry collection, rule-based threat detection, real-time alert triage, incident response, and cyber threat intelligence management into a cohesive interface.

---

## 1. Project Overview

**SentinelX** is an independently developed, long-term cybersecurity engineering portfolio project designed to model real-world Security Operations Center (SOC) and Security Information and Event Management (SIEM) workflows. 

Traditional enterprise SIEM platforms often introduce substantial infrastructure overhead, complex configuration requirements, and fragmented user experiences across detection, investigation, and case management. SentinelX is engineered to address these challenges through a modular, service-oriented architecture that emphasizes:

- **End-to-End Visibility:** Ingesting authentic security telemetry from physical operating system endpoints.
- **Deterministic Detection:** Transparent, explainable rule evaluation directly aligned with the MITRE ATT&CK framework.
- **Analyst-Centric Workflows:** Structured incident case management, chronological evidence timelines, and low-latency alert queues.
- **Engineering Rigor:** Clean separation between application business logic, high-throughput ingestion, and computational detection pipelines.

The initial development and testing environment is local, utilizing a **Windows 11** workstation as the primary monitored endpoint via a custom Python-based endpoint monitoring agent.

---

## 2. Vision and Objectives

The primary objective of SentinelX is to demonstrate practical Blue Team, detection engineering, incident response, and full-stack software development capabilities:

1. **Practical Blue Team Telemetry:** Collect and analyze genuine Windows Security Event Logs (e.g., Event IDs 4624, 4625, 4688, 4672, 7045) without relying on synthetic or simulated mock data in the operational pipeline.
2. **Standardized Normalization:** Transform vendor-specific log formats into a structured Common Event Schema aligned with Elastic Common Schema (ECS) principles.
3. **Transparent Threat Detection:** Implement deterministic detection logic and sliding-window stateful correlations that provide clear, auditable reasoning for every triggered alert.
4. **Actionable Incident Response:** Enable security analysts to triage alerts, filter false positives, correlate indicators of compromise (IOCs), reconstruct attack timelines, and manage incident lifecycles within a unified interface.
5. **Modern Design Standards:** Deliver a responsive, information-dense interface that reduces cognitive fatigue during prolonged operational shifts.

---

## 3. Key Planned Capabilities

| Capability | Status | Description |
|---|:---:|---|
| **Security Event Collection** | Planned | Native endpoint agent collecting Windows Security Event Log channels via Win32 APIs, equipped with local SQLite buffering and retry backoff. |
| **Endpoint & Agent Management** | Planned | Cryptographic agent enrollment handshakes, periodic health heartbeats, status tracking (Online/Offline/Degraded), and agent credential revocation. |
| **Event Normalization & Storage** | Planned | Ingestion gateway validating payloads against strict schemas, normalizing platform logs into common structures, and storing events in MongoDB with automated TTL retention. |
| **Rule-Based Threat Detection** | Planned | Declarative YAML/JSON detection rules, single-event pattern matching, sliding-window threshold evaluation (e.g., failed logon bursts), and MITRE ATT&CK tagging. |
| **Alert Management & Triage** | Planned | Centralized alert queue with severity ratings, status lifecycles (`NEW`, `UNDER_INVESTIGATION`, `TRUE_POSITIVE`, `FALSE_POSITIVE`, `CLOSED`), and analyst assignment. |
| **Incident Investigation & Response** | Planned | Structured incident case tracking, linking multiple correlated alerts, evidence logging, containment checklists, and remediation tracking. |
| **Threat Intelligence & IOC Management** | Planned | Structured indicator repository (IPv4/IPv6, Domains, URLs, Hashes), real-time $O(1)$ memory matching during event processing, and retrospective historical event queries. |
| **MITRE ATT&CK Mapping** | Planned | Interactive matrix visualizing detection rule coverage and historical alert distribution across enterprise adversarial tactics and techniques. |
| **Investigation Timeline** | Planned | Chronological reconstruction tool compiling alerts, system events, analyst notes, and response actions into an interactive visual timeline. |
| **Real-Time SOC Dashboard** | Planned | Live metrics view powered by Socket.IO, displaying ingestion velocity, active alert counters, agent health, and incoming alert feeds. |
| **Security Analytics & Reporting** | Planned | Operational metrics tracking (MTTD, MTTR, false-positive ratios) and exportable Post-Incident Review (PIR) reports in Markdown/HTML/PDF formats. |
| **Audit Logging & Governance** | Planned | Immutable audit trail capturing every administrative, analyst, and system action for compliance and verification. |

---

## 4. Proposed Technology Stack

The platform stack has been selected to provide production-ready capabilities while remaining maintainable for a solo developer by deliberately avoiding unnecessary infrastructure overhead (such as Kafka, Kubernetes, or multi-gigabyte Elasticsearch clusters).

```
+-----------------------------------------------------------------------------------+
|                              Proposed Technology Stack                            |
+-------------------+---------------------------------------------------------------+
| User Interface    | React 18/19, Vite, TypeScript, Tailwind CSS, shadcn/ui        |
| Motion Design     | Motion for React (formerly Framer Motion), Emil Kowalski Skills |
| Application API   | Node.js (v20+ LTS), Express.js, TypeScript                    |
| Detection Engine  | Python 3.11+, FastAPI, Pydantic                               |
| Endpoint Agent    | Python 3.11+, pywin32 / winevt, SQLite (local spool buffer)   |
| Persistence Layer | MongoDB 7.0+ Community Server, Mongoose ODM                   |
| Real-Time Comm.   | Socket.IO (TypeScript client & server)                        |
| Dev & Deployment  | Git, GitHub, Python venv, npm workspaces, Docker (Phase 5)    |
+-------------------+---------------------------------------------------------------+
```

### Architectural Role of Each Layer

- **Frontend (React + Vite + TypeScript):** Delivers a client-side Single Page Application (SPA) optimized for low latency, instantaneous Hot Module Replacement (HMR), and high-density data presentation without Server-Side Rendering (SSR) overhead.
- **Styling & Components (Tailwind CSS + shadcn/ui):** Accessible, unstyled Radix UI primitives styled with design tokens for consistent dark and light modes, dense log tables, and high-contrast alert indicators.
- **Motion (Motion for React):** Subtle, hardware-accelerated micro-interactions (alert arrival animations, drawer transitions, badge state morphs) following strict performance and accessibility standards.
- **Application Backend (Node.js + Express):** Central coordinator responsible for user authentication (JWT + httpOnly refresh tokens), Role-Based Access Control (RBAC), case management, audit logging, and Socket.IO real-time broadcasting.
- **Detection Engine (Python + FastAPI):** Isolated microservice optimized for regex pattern matching, sliding time-window aggregations, IOC memory caching, and cybersecurity library compatibility (Sigma, STIX, YARA).
- **Endpoint Agent (Python on Windows 11):** Native collector interacting directly with the Windows Event Log API (`EvtSubscribe` / `EvtQuery`), spooling records in a local SQLite FIFO queue to prevent telemetry loss during network interruptions.
- **Database (MongoDB 7.0+):** Document store designed for semi-structured security logs, utilizing compound indexes for sub-second queries and native Time-To-Live (TTL) indexes for automated data retention.
- **Real-Time Communication (Socket.IO):** Bidirectional event channel pushing incoming alerts, agent health changes, and metric updates to active analyst sessions without polling.

---

## 5. System Architecture

The following diagram illustrates the planned data flow from endpoint event generation to real-time analyst visualization:

```mermaid
graph TD
    subgraph "Monitored Endpoints"
        WA["Windows 11 Endpoint Agent<br/>(Python Daemon + pywin32 + SQLite Spool)"]
        LA["Future Linux Agent<br/>(Python Daemon + auditd)"]
    end

    subgraph "Ingestion & Application Layer (Node.js / Express)"
        ING["Secure Event Ingestion Gateway<br/>(Rate Limiting, Agent Auth, Zod Validation)"]
        NORM["Event Normalizer<br/>(Translates to Common Event Schema)"]
        API["Node.js Application API<br/>(RBAC, Incidents, Alerts, Rules, CTI)"]
        SIO["Socket.IO Server<br/>(Real-Time Alerts, Metrics & Heartbeats)"]
    end

    subgraph "Detection & Analytics Layer (Python / FastAPI)"
        DET["Python Detection Service<br/>(Rule Engine & Sliding Window Aggregator)"]
        IOC["Threat Intel & IOC Matcher<br/>(In-Memory O(1) Cache + DB Lookup)"]
    end

    subgraph "Persistence Layer (MongoDB)"
        DB_EVENTS[("security_events<br/>(Compound & TTL Indexed)")]
        DB_ALERTS[("alerts & incidents")]
        DB_RULES[("detection_rules")]
        DB_IOCS[("iocs")]
        DB_ADMIN[("users, agents, audit_logs")]
    end

    subgraph "SOC Analyst Web Client (React + Vite)"
        UI["React SOC Single Page App<br/>(Tailwind CSS + shadcn/ui + Motion)"]
    end

    %% Flow Connections
    WA -->|HTTPS POST Batch + Agent API Key| ING
    LA -.->|HTTPS POST Batch| ING
    ING --> NORM
    NORM -->|Batch Insert| DB_EVENTS
    NORM -->|POST /internal/detect/batch| DET

    DET --> IOC
    IOC -.->|Read Active IOCs| DB_IOCS
    DET -.->|Read Enabled Rules| DB_RULES

    DET -->|POST /api/v1/alerts/internal| API
    API -->|Persist Alert| DB_ALERTS
    API -->|Emit alert:new| SIO
    SIO -->|WebSocket Stream| UI

    UI -->|REST Queries / Auth| API
    API --> DB_ADMIN
    API --> DB_ALERTS
    API --> DB_EVENTS
```

---

## 6. Planned Project Structure

> **Note:** The following directory layout represents the **proposed** monorepo organization for the implementation phase. It has not yet been instantiated in the file system.

```
SentinelX/
├── apps/
│   ├── web/                         # React + Vite + TypeScript frontend
│   │   ├── src/
│   │   │   ├── components/          # Reusable UI & shadcn/ui primitives
│   │   │   ├── features/            # Domain modules (alerts, events, dashboard, etc.)
│   │   │   ├── hooks/               # Custom React & WebSocket hooks
│   │   │   ├── lib/                 # Utilities and design tokens
│   │   │   └── types/               # Frontend TypeScript definitions
│   │   ├── package.json
│   │   └── vite.config.ts
│   │
│   └── api/                         # Node.js + Express application backend
│       ├── src/
│       │   ├── config/              # Environment, DB, and server configuration
│       │   ├── controllers/         # REST API route controllers
│       │   ├── middleware/          # Auth (JWT), RBAC, validation, rate limiting
│       │   ├── models/              # Mongoose schemas (users, alerts, etc.)
│       │   ├── services/            # Business logic, normalization, audit logging
│       │   ├── sockets/             # Socket.IO connection handlers
│       │   └── index.ts             # Server entry point
│       ├── package.json
│       └── tsconfig.json
│
├── services/
│   └── detection/                   # Python + FastAPI detection engine
│       ├── app/
│       │   ├── core/                # Configuration and rule loaders
│       │   ├── engine/              # Pattern evaluation & sliding window logic
│       │   ├── models/              # Pydantic schemas (events, alerts, rules)
│       │   ├── routers/             # Internal detection REST endpoints
│       │   └── main.py              # FastAPI entry point
│       └── requirements.txt
│
├── agents/
│   └── windows/                     # Python Windows 11 endpoint agent
│       ├── agent.py                 # Main collector process
│       ├── collector/               # Win32 Event Log reader (winevt/pywin32)
│       ├── spool/                   # Local SQLite queue & backoff buffer
│       ├── config.example.json      # Agent configuration template
│       └── requirements.txt
│
├── packages/
│   └── shared/                      # Shared types, Zod schemas, and constants
│       ├── src/
│       │   ├── schemas/             # Event, Alert, and Ingestion contracts
│       │   └── constants/           # MITRE ATT&CK definitions and event codes
│       └── package.json
│
├── docs/                            # Architecture and specification documents
│   ├── PROJECT_OVERVIEW.md
│   ├── SRS.md
│   ├── SYSTEM_ARCHITECTURE.md
│   ├── TECH_STACK.md
│   ├── MODULE_BREAKDOWN.md
│   ├── DATABASE_DESIGN.md
│   ├── API_DESIGN.md
│   ├── UI_UX_GUIDELINES.md
│   ├── SECURITY_REQUIREMENTS.md
│   ├── DEVELOPMENT_ROADMAP.md
│   └── DECISIONS.md
│
├── .gitignore
└── README.md
```

---

## 7. Development Roadmap

SentinelX is developed using an incremental vertical-slice strategy. Each phase delivers a complete, verifiable capability:

```
[Phase 1] Foundation & Core Ingestion
    ├── Project scaffolding & shared TypeScript schemas
    ├── MongoDB connection, User model & Audit logging
    ├── Analyst authentication (JWT cookies) & RBAC middleware
    ├── Agent enrollment API & Ingestion gateway (POST /api/v1/events/ingest)
    └── Native Windows 11 Python agent collecting Event IDs 4624, 4625, 4688

[Phase 2] Normalization & Detection Engine
    ├── Event normalization to Common Event Schema
    ├── Python FastAPI detection microservice setup
    ├── Declarative rule evaluator (Sigma-inspired YAML/JSON)
    ├── Sliding-window threshold correlation (e.g., 5 failed logons / 60s)
    └── Automated alert generation webhook to application backend

[Phase 3] SOC Management, Alert Workflows & Real-Time UI
    ├── React + Vite shell with Tailwind CSS & shadcn/ui
    ├── Socket.IO real-time alert and metrics streaming
    ├── High-density Security Event Explorer with virtual scrolling
    ├── Live SOC Dashboard with ingestion velocity and tactic distribution
    └── Alert triage queue with keyboard shortcuts and analyst disposition

[Phase 4] Threat Intelligence, Incident Response & MITRE Matrix
    ├── Incident case management workflows and SLA tracking
    ├── Chronological investigation timeline & evidence management
    ├── IOC repository with real-time memory matching & historical queries
    └── Interactive MITRE ATT&CK coverage heatmap matrix

[Phase 5] Hardening, Reporting, Packaging & Demonstration
    ├── Security analytics (MTTD, MTTR, rule efficacy metrics)
    ├── Post-Incident Review (PIR) report export
    ├── Docker Compose multi-service deployment packaging
    └── End-to-end simulated cyber attack demonstration on Windows 11
```

For comprehensive milestone breakdowns, testing strategies, and definitions of done, refer to [`docs/DEVELOPMENT_ROADMAP.md`](docs/DEVELOPMENT_ROADMAP.md).

---

## 8. Local Development Prerequisites

When implementation begins, the local development environment will require:

- **Operating System:** Windows 11 (64-bit) recommended for local endpoint agent testing.
- **Runtime Environments:**
  - **Node.js:** v20.x or v22.x LTS
  - **Python:** 3.11.x or 3.12.x
- **Database:** MongoDB 7.0+ Community Server (running natively as a service or via Docker).
- **Package Managers:** `npm` (v10+) and `pip` / Python virtual environments (`venv`).
- **Permissions:** Administrative privileges on the Windows host to read the `Security` event log channel (`winevt`).

---

## 9. Installation and Setup

> **Status: Forthcoming**  
> Application source code, dependency configurations, and setup scripts are currently in the planning stage and will be instantiated starting with Phase 1. Complete environment setup, database initialization, and agent installation instructions will be documented here as implementation progresses.

---

## 10. Security Considerations

Operating as a security monitoring system requires defending the platform itself against targeted adversarial manipulation:

- **Logs & Threat Intel as Untrusted Input:** Security logs and external indicators frequently contain adversarial payloads (e.g., XSS script tags in user agents, SQL/NoSQL injection sequences in filenames, or terminal escape codes). Telemetry strings are strictly sanitized and HTML-encoded before rendering.
- **Zero Trust Authentication:** All web sessions enforce short-lived JSON Web Tokens paired with `httpOnly`, `Secure`, `SameSite=Strict` refresh token rotation.
- **Cryptographic Agent Enrollment:** Agents must complete an enrollment handshake using a signed token to obtain a unique `agent_id` and hashed API key. Unauthenticated or revoked agents are rejected at the ingestion boundary.
- **Immutable Audit Trails:** State changes (rule edits, alert status updates, incident assignments, authentication events) are immutably recorded with actor identity, source IP, and timestamp.
- **Secrets Management:** Passwords are encrypted using Argon2id or bcrypt. API keys and secrets are loaded exclusively via environment variables and never committed to source control.

Detailed security specifications and STRIDE threat models are available in [`docs/SECURITY_REQUIREMENTS.md`](docs/SECURITY_REQUIREMENTS.md).

---

## 11. Design Philosophy

The SentinelX user interface adheres to strict design engineering standards tailored for high-tempo security operations:

- **Information Density:** Prioritizes usable screen space, high row counts, and compact typography (`py-1.5 px-3` table grids) over gratuitous whitespace.
- **Dark-First Contrast:** Balanced dark theme built on neutral slate/zinc tones (`#09090b`) to reduce visual fatigue during 12-hour analyst shifts, complemented by a fully accessible light theme.
- **No Generic AI Tropes:** Rejects non-functional decorative glassmorphism, heavy gradient cards, and artificial visual clutter that distract from triage operations.

### Emil Kowalski's Design Skills Alignment

The animation and motion system adheres to guidelines established in [Emil Kowalski's Design Skills](https://github.com/emilkowalski/skills.git):

- **Compositor-Only Transforms:** Animations strictly modify `transform` and `opacity`. Layout-triggering properties (`width`, `height`, `top`, `margin`) are never animated to prevent layout thrashing and maintain 60 FPS on large log tables.
- **Physics & Easing:** Micro-interactions (100ms–150ms) utilize crisp ease-out curves (`cubic-bezier(0.16, 1, 0.3, 1)`), while dialogs and sheets utilize damped spring transitions.
- **Purposeful Restraint:** Motion is applied exclusively to communicate functional state changes (incoming alert arrival, triage drawer slide-ins, status badge transitions).
- **Reduced Motion Support:** All transitions strictly observe `@media (prefers-reduced-motion: reduce)`.

Complete design specifications are available in [`docs/ui-ux/DESIGN_SYSTEM.md`](docs/ui-ux/DESIGN_SYSTEM.md) and [`docs/ui-ux/UI_UX_SPECIFICATION.md`](docs/ui-ux/UI_UX_SPECIFICATION.md).

---

## 12. Local Development & Workspace Architecture

SentinelX is organized as a unified monorepo managed via npm workspaces and Python virtual environments:

| Path | Technology | Responsibility | Status |
|---|---|---|:---:|
| `apps/web/` | React 18, Vite, TypeScript, Tailwind CSS | SOC Analyst UI, Navigation Shell, Dashboard | **Scaffolded** |
| `apps/api/` | Node.js, Express, TypeScript, Mongoose | Ingestion Gateway, Management API, Health Probes | **Scaffolded** |
| `services/detection/` | Python 3.11+, FastAPI, Pydantic | Threat Detection & Correlation Engine | **Scaffolded** |
| `docker-compose.db.yml` | MongoDB 7.0 Community | Containerized Event Store (WiredTiger 0.5 GB, Auth) | **Configured** |
| `agents/windows/` | Python 3.11+, pywin32, SQLite | Endpoint Telemetry Collector | *Reserved* |

For complete prerequisites, environment variable templates, and local execution guides, refer to:
**[`docs/development/LOCAL_SETUP.md`](docs/development/LOCAL_SETUP.md)**

### Quick Verification

```bash
# Install Node workspace dependencies
npm install

# Typecheck Web and API packages
npm run typecheck

# Build Web and API packages
npm run build
```

---

## 13. Project Status

- **Current Stage:** Stage 1 — Application Scaffolding & Foundation (Completed).
- **Next Stage:** Stage 2 — Authentication, Authorization & Event Ingestion Gateway.
- **Status Dashboard:**

| Module / Milestone | Specification | Implementation |
|---|:---:|:---:|
| Project Architecture & SRS | Completed | N/A |
| Database & API Contracts | Completed | N/A |
| UI/UX Design System | Completed | N/A |
| Monorepo & Application Scaffolding | Completed | Completed |
| Core Ingestion & Agent | Completed | Pending |
| Python Detection Service | Completed | Scaffolded |
| React SOC Interface & Shell | Completed | Scaffolded |
| Threat Intelligence & Incidents | Completed | Pending |

---

## 14. Contribution and Development Workflow

This is currently an independently developed portfolio project. The development workflow strictly follows these rules:

1. **Architecture-First:** All structural changes, API modifications, and schema adjustments must be documented in the [`docs/`](docs/) directory prior to implementation.
2. **Modular Vertical Slices:** Features are developed one module at a time with end-to-end testing (unit, integration, and simulated attack verification).
3. **Branching Strategy:** Feature branches branch off `develop` and require passing builds and typechecks before merging.

---

## 15. License

**License: Not Yet Selected**  
All rights are currently reserved. An open-source or source-available license will be selected and applied in a future release prior to public distribution.
