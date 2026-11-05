# SentinelX — Architectural Decision Records (ADR) & Unresolved Decisions

## 1. Architectural Decision Records (ADRs)

### ADR-01: Decoupling Node.js Application Backend and Python Detection Engine
- **Status:** **Accepted**
- **Context:** SentinelX requires robust web application capabilities (authentication, RBAC, REST APIs, Socket.IO WebSockets) alongside specialized cybersecurity capabilities (rule evaluation, sliding-time windows, IOC correlation, MITRE ATT&CK mapping).
- **Decision:** Architect the platform as two decoupled services: a **Node.js/TypeScript** application server and an independent **Python/FastAPI** detection engine.
- **Consequences:**
  - *Positive:* Maximizes strengths of both ecosystems—Node.js excels at high-concurrency I/O and WebSocket broadcasting; Python provides superior data parsing, regex handling, and cybersecurity library compatibility (Sigma, STIX, YARA). Prevents CPU-intensive detection rules from blocking web API requests.
  - *Trade-off:* Requires running two services locally and maintaining an internal inter-service communication contract (`POST /internal/detect/batch` and `POST /api/v1/alerts/internal`).

---

### ADR-02: Adopting MongoDB as Primary Document & Event Store
- **Status:** **Accepted**
- **Context:** Security telemetry is polymorphic (Windows 4624 logon events have different fields than 4688 process creation events). Traditional SIEMs rely on Elasticsearch or relational SQL databases.
- **Decision:** Use MongoDB 7.0+ for all data storage (events, alerts, cases, rules, users, audit logs), leveraging compound indexes and TTL indexes for automatic log expiration.
- **Consequences:**
  - *Positive:* Native JSON document storage; zero schema migration headaches when ingesting diverse log sources; low RAM overhead (< 300MB) compared to Elasticsearch (4GB–8GB JVM); native TTL indexes automate data retention without external cron jobs.
  - *Trade-off:* Lacks full-text inverted index capabilities for petabyte-scale arbitrary keyword search across trillions of events. However, for a local Windows 11 endpoint generating ~20,000 events/day, MongoDB with compound indexes yields sub-second search times.

---

### ADR-03: Rule-Based Declarative Detection Engine over Machine Learning
- **Status:** **Accepted**
- **Context:** Many modern platforms claim "AI/ML threat detection", which frequently suffers from black-box unexplainability, high false-positive rates, and excessive computational overhead.
- **Decision:** Build a deterministic, transparent, rule-based detection engine inspired by the **Sigma** philosophy, mapping every rule directly to MITRE ATT&CK tactics and techniques.
- **Consequences:**
  - *Positive:* Every alert provides exact explainability ("Alert fired because Event 4688 command-line contained '-enc' and parent was 'winword.exe'"). SOC analysts can immediately verify the logic, tune false positives, and adjust thresholds.
  - *Trade-off:* Does not automatically catch unknown zero-day anomalies without an authored rule or matching threat intelligence indicator.

---

### ADR-04: Custom Native Python Windows Agent over Third-Party Collectors
- **Status:** **Accepted**
- **Context:** We need to collect authentic Windows Security Event Logs on Windows 11. We could use third-party tools like Winlogbeat, Fluentbit, or Wazuh Agent, or develop a custom agent.
- **Decision:** Develop a custom Python endpoint monitoring agent utilizing native Windows Event Log APIs (`win32evtlog` / `winevt`) with a local SQLite spool buffer.
- **Consequences:**
  - *Positive:* Demonstrates deep systems-level security engineering; enables tailored enrollment token handshakes, custom batching, health heartbeats, and local queue resilience. Eliminates external agent dependencies.
  - *Trade-off:* Requires implementing buffer management, retry logic, and Windows API subscriptions from scratch in Python.

---

### ADR-05: Real-Time Communication via Socket.IO over Server-Sent Events (SSE)
- **Status:** **Accepted**
- **Context:** SOC dashboards require sub-second alert notifications and dynamic status updates.
- **Decision:** Utilize **Socket.IO** (TypeScript client and server) for all real-time events.
- **Consequences:**
  - *Positive:* Provides robust bidirectional WebSocket channels, automatic reconnection, room-based multicasting, and presence tracking (e.g., seeing which analyst is currently viewing an incident).
  - *Trade-off:* Slightly more complex protocol than raw SSE, but standard and well-supported across Node and React.

---

### ADR-06: Single Page Application Architecture (Vite + React) over Full-Stack SSR
- **Status:** **Accepted**
- **Context:** Selecting between a client-rendered SPA (Vite + React) and a server-rendered framework (Next.js App Router).
- **Decision:** Adopt a **Vite + React SPA**.
- **Consequences:**
  - *Positive:* Instant development server start (< 300ms) and HMR; avoids hydration errors common in SSR when rendering live timestamps and real-time event tables; keeps frontend purely static and decoupled from backend API hosting.
  - *Trade-off:* No SEO optimization (which is completely irrelevant for an internal, authenticated security operations platform).

---

### ADR-07: Design System Foundation (shadcn/ui + Tailwind + Motion + Emil Kowalski Skills)
- **Status:** **Accepted**
- **Context:** The UI must be professional, accessible, and information-dense, avoiding generic AI-generated dashboard appearances.
- **Decision:** Combine **shadcn/ui** (Radix primitives) with **Tailwind CSS**, enhanced by **Motion for React** governed by **Emil Kowalski's Design Skills** guidelines.
- **Consequences:**
  - *Positive:* Ensures zero bundle bloat; strictly enforces GPU-accelerated animations (`transform`, `opacity`), precise easing curves (`cubic-bezier(0.16, 1, 0.3, 1)`), and full `prefers-reduced-motion` compliance.
  - *Trade-off:* Requires disciplined component authoring rather than dropping in pre-styled all-in-one template packs.

---

### ADR-08: Ingestion Communication Protocol (HTTPS REST Batching)
- **Status:** **Accepted**
- **Context:** Selecting the transport protocol between endpoint agents and the Ingestion Gateway (HTTPS REST vs. gRPC vs. raw WebSockets).
- **Decision:** Use **HTTPS POST batching** (`/api/v1/events/ingest`) with JSON payloads.
- **Consequences:**
  - *Positive:* Universally firewall-friendly; simple inspection and debugging using standard tooling; easily rate-limited and authenticated using standard HTTP headers and middleware.
  - *Trade-off:* Higher per-message byte overhead than binary protobuf/gRPC, mitigated by batching up to 100 events per HTTP request.

---

## 2. Unresolved Decisions & Open Questions Requiring User Approval

Before beginning implementation in Phase 1, the following architectural and project organization decisions require your explicit approval:

### Decision Item 1: Monorepo vs. Multi-Folder Project Structure
- **Option A (Recommended):** Monorepo using npm/pnpm workspaces:
  - `apps/web` (React + Vite)
  - `apps/api` (Node.js + Express)
  - `services/detection` (Python + FastAPI)
  - `agents/windows` (Python Agent)
  - `packages/shared` (Shared TypeScript types / schemas)
  - *Rationale:* Single Git repository, shared types between API and Web, unified script orchestration.
- **Option B:** Flatter directory structure (`client/`, `server/`, `detection/`, `agent/`) with independent package managers.

### Decision Item 2: Windows Agent Execution Mode in Phase 1
- **Option A (Recommended for Initial Development):** Run the Python agent as a standard background console script in a dedicated virtualenv (`python agent.py`).
  - *Rationale:* Easiest to debug, inspect stdout, restart during active development, and simulate failures on Windows 11.
- **Option B:** Package the Python agent immediately as a native Windows Service using `pywin32.win32serviceutil`.
  - *Rationale:* Closer to enterprise deployment, but significantly harder to debug, log, and reload during rapid prototyping.

### Decision Item 3: Initial Administrative Seed Data
- **Option A (Recommended):** Provide a deterministic database seed script (`npm run db:seed`) that initializes:
  - Default Admin account (`admin@sentinelx.local`)
  - Initial core detection rules (Windows Brute Force T1110, Encoded PowerShell T1059.001, Privilege Escalation T1078)
  - Standard MITRE ATT&CK tactic/technique definitions
  - *Rationale:* Allows instant testing of detection and login immediately after starting services.
- **Option B:** Require first-run setup wizard in the browser UI to create the initial admin account and import rules manually.

### Decision Item 4: Database Provisioning Method
- **Option A (Recommended):** Docker Compose running a lightweight local MongoDB 7.0 container with persistent volume mounting.
  - *Rationale:* Completely isolated, zero system registry pollution on Windows 11, identical configuration across machines.
- **Option B:** Native Windows MongoDB Community Server installed directly as a local Windows service.
  - *Rationale:* No Docker dependency required initially, but requires local MSI installation on Windows 11.

