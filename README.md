<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/logo-light.svg" />
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/logo-dark.svg" />
  <img alt="SentinelX Logo" src="docs/assets/logo-light.svg" width="120" height="120" />
</picture>

# SentinelX

**See Threats. Understand Risks. Take Control.**

*An offline-first Security Operations & Threat Intelligence Platform (SOC/SIEM) that watches Windows computers for suspicious activity, spots signs of cyberattacks, and gives your team one clear screen to investigate and respond.*

<p>
  <img src="https://img.shields.io/badge/version-1.0.0-09090b?style=flat-square&labelColor=18181b&color=2563eb" alt="Version 1.0.0" />
  <img src="https://img.shields.io/badge/React-18.3-18181b?style=flat-square&logo=react&logoColor=61dafb" alt="React 18" />
  <img src="https://img.shields.io/badge/TypeScript-5.7-18181b?style=flat-square&logo=typescript&logoColor=3178c6" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Node.js-Express_4-18181b?style=flat-square&logo=nodedotjs&logoColor=339933" alt="Node.js Express" />
  <img src="https://img.shields.io/badge/Python-FastAPI-18181b?style=flat-square&logo=fastapi&logoColor=009688" alt="Python FastAPI" />
  <img src="https://img.shields.io/badge/MongoDB-7.0-18181b?style=flat-square&logo=mongodb&logoColor=47a248" alt="MongoDB 7.0" />
  <img src="https://img.shields.io/badge/Socket.IO-Real--Time-18181b?style=flat-square&logo=socketdotio&logoColor=ffffff" alt="Socket.IO" />
  <img src="https://img.shields.io/badge/Docker-Compose-18181b?style=flat-square&logo=docker&logoColor=2496ed" alt="Docker Compose" />
  <img src="https://img.shields.io/badge/License-All_Rights_Reserved-18181b?style=flat-square" alt="License: All Rights Reserved" />
</p>

<p>
  <a href="#what-is-sentinelx">What is SentinelX?</a> •
  <a href="#how-sentinelx-works">How It Works</a> •
  <a href="#features">Features</a> •
  <a href="#application-screenshots">Screenshots</a> •
  <a href="#getting-started">Getting Started</a> •
  <a href="#architecture">Architecture</a>
</p>

<br />

<a href="docs/screenshots/soc-dashboard.png">
  <img src="docs/screenshots/soc-dashboard.png" alt="SentinelX Security Operations Console" width="900" />
</a>

</div>

---

## Table of Contents

- [What is SentinelX?](#what-is-sentinelx)
- [The Problem It Solves](#the-problem-it-solves)
- [How SentinelX Works](#how-sentinelx-works)
- [Features](#features)
- [Application Screenshots](#application-screenshots)
- [Understanding the Dashboard](#understanding-the-dashboard)
- [Architecture](#architecture)
- [Technology Stack](#technology-stack)
- [Getting Started](#getting-started)
- [Configuration](#configuration)
- [Project Structure](#project-structure)
- [Security](#security)
- [Roadmap](#roadmap)
- [Contributing](#contributing)
- [License](#license)
- [Acknowledgements and Contact](#acknowledgements-and-contact)

---

## What is SentinelX?

**SentinelX** is a self-hosted cybersecurity monitoring and incident response platform. In simple terms, it **watches computers for suspicious activity, spots signs of cyberattacks, and gives your team one clear screen to investigate and respond**.

Think of SentinelX like a **smart security system for a building—except for your computers**:

- **Door & Window Sensors → Endpoint Agents:** A small background program on each Windows computer quietly records important events (such as logins, failed password attempts, new programs starting, or new background services being installed).
- **Security Alarm Brain → Detection Engine:** SentinelX automatically checks those records against known attack patterns and dangerous internet addresses.
- **Guard's Control Room → SOC Console:** When something looks wrong, SentinelX raises a live **alert** on the web dashboard so a person can see *which* computer was affected, *what* happened, and *how* to handle it.

> **Why "offline-first"?** Many security tools send your private computer logs to outside cloud servers. SentinelX runs entirely on your own computer or private network—no outside internet connection or cloud account required.

<details>
<summary>New to cybersecurity? Plain-English glossary of terms used in this project</summary>

| Term | Plain-English Meaning |
|---|---|
| **SIEM** *(Security Information and Event Management)* | A central system that collects activity logs from computers and networks, organizes them, and looks for signs of trouble. |
| **SOC** *(Security Operations Center)* | The team (and workspace) responsible for watching security alerts, investigating suspicious activity, and stopping attacks. |
| **Endpoint Agent** | A small background program installed on a laptop, desktop, or server that quietly records security activity and sends it to SentinelX. |
| **Security Event** | A single recorded action on a computer—for example, *"User admin signed in"* or *"PowerShell launched at 02:14 AM."* |
| **Alert** | A warning created automatically when one or more security events match a suspicious pattern (for example, five failed logins in one minute). |
| **Incident** | A formal investigation case opened when an alert (or group of alerts) looks like a real security problem that needs tracking and cleanup. |
| **IOC** *(Indicator of Compromise)* | A known bad artifact—such as a malicious IP address, website domain, URL, or file hash—used to spot threats immediately. |
| **MITRE ATT&CK** | A widely used public catalog that names and organizes the tactics and techniques attackers use (e.g., *Credential Access*, *Execution*, *Persistence*). |

</details>

---

## The Problem It Solves

Organizations and security learners face three common problems when monitoring computers for cyber threats:

1. **Scattered, unreadable logs:** Windows computers generate thousands of raw technical log entries every hour. Without a central tool, spotting a real attack buried inside normal activity is like finding a needle in a haystack.
2. **Heavy enterprise complexity:** Traditional SIEM platforms often require complex multi-node clusters (like Kafka or Elasticsearch), high memory usage, and weeks of setup before you can see your first alert.
3. **Black-box alerts:** Many tools trigger vague warnings without explaining *why* an alert fired or *which* steps an analyst should take next.

**How SentinelX addresses this:**

- **Lightweight & Local-First:** Runs cleanly on a single workstation or local network using Docker Compose or native Node.js, Python, and MongoDB—no cloud dependency required.
- **Transparent Detection:** Every alert links directly to the exact rule, matching events, and MITRE ATT&CK technique that triggered it.
- **One Unified Workspace:** Brings together live monitoring, alert triage, incident case management, threat intelligence, and compliance reporting in a single web interface.

---

## How SentinelX Works

From the moment an action happens on a Windows computer to the moment an analyst investigates it on screen, data flows through seven clear steps:

```mermaid
flowchart LR
    A["1. Windows Endpoint<br/>(Login, Process, Service)"] --> B["2. Python Agent<br/>(Reads Event Log + SQLite Spool)"]
    B -->|"HTTPS Batch + API Key"| C["3. Ingestion Gateway<br/>(Node.js / Express + Zod)"]
    C --> D["4. Event Normalizer<br/>(Common Event Schema)"]
    D --> E[("5. MongoDB<br/>security_events")]
    D -->|"Internal Batch"| F["6. Detection Engine<br/>(Python FastAPI + Rules + IOCs)"]
    F -->|"Alert Webhook"| G["7. Live SOC Console<br/>(Socket.IO + React Dashboard)"]
```

### Step-by-Step Walkthrough

1. **Activity occurs on a computer:** Someone logs in, fails a password, runs a program, or installs a Windows service.
2. **The Endpoint Agent captures it safely:** The Python agent reads the Windows Event Log (`4624`, `4625`, `4688`, `7045`) and saves events into a local SQLite buffer so nothing is lost if the network drops.
3. **The Ingestion Gateway validates it:** The Node.js backend checks the agent's API key and validates every incoming batch against strict Zod schemas.
4. **The Normalizer standardizes it:** Vendor-specific Windows XML/EventData fields are converted into SentinelX's **Common Event Schema (CES v1.0.0)**.
5. **MongoDB stores it:** Events are persisted in indexed collections with automatic Time-To-Live (TTL) retention.
6. **The Detection Engine analyzes it:** The Python FastAPI service evaluates single-event rules, sliding time-window correlations (e.g., repeated failed logins), and in-memory Threat Intelligence (IOC) matches.
7. **Analysts see it live:** New alerts are pushed immediately via **Socket.IO** to the React web portal, updating KPIs, alert queues, and active incident counters without page refreshes.

> **Everyday Example — Catching a Password-Guessing Attack:**
> Suppose someone tries the wrong password on a company laptop 5 times in under a minute. The Windows agent records those failed logins (`Event ID 4625`) and sends them to SentinelX. The Detection Engine notices the burst of failures, creates a **High** severity alert, and pops it onto the **Alerts Management** screen in real time—so a responder can lock the account or open an **Incident** case before an attacker breaks in.

<details>
<summary>How does threat detection work under the hood?</summary>

SentinelX's Python Detection Service (`services/detection`) evaluates incoming normalized events in three ways:

1. **Single-Event Rules:** Checks individual events against declarative YAML/JSON rules (inspired by Sigma)—for example, flagging suspicious process launches or new service installations.
2. **Sliding-Window Correlation:** Tracks patterns over time—for example, counting multiple failed logons (`4625`) on the same host or user within a configured time window.
3. **IOC Matching:** Compares IP addresses, domains, URLs, and file hashes in events against an in-memory cache of active Threat Intelligence indicators.

To prevent alert fatigue, a **suppression window** (`DEFAULT_SUPPRESSION_WINDOW_SEC`, default `300s`) prevents identical alerts from flooding the queue.

</details>

<details>
<summary>What happens if the network connection to the server drops?</summary>

The Windows Endpoint Agent (`agents/windows`) uses a local transactional **SQLite WAL-mode spool** (`agent_buffer.db`). If the SentinelX API is unreachable:

- Events continue to be recorded locally on disk with backpressure control.
- The agent retries delivery using **exponential backoff with jitter**.
- Once connectivity returns, queued batches are flushed in order and deduplicated on the server using a MongoDB compound unique index.

</details>

---

## Features

SentinelX organizes its web console into four operational groups (**Monitor**, **Investigate**, **Operate**, **System**), backed by a dedicated Windows endpoint agent.

### Platform Capabilities Overview

| Module / Capability | Group | What It Does | Why It Matters | Status |
|---|---|---|---|---|
| **SOC Dashboard** | Monitor | Live KPIs, ingestion velocity, threat activity curve, top affected endpoints, and MITRE summary | Gives teams an instant pulse on organizational security health | **Implemented** |
| **Alert Management & Triage** | Monitor | Filterable alert queue with severity levels, status workflows, assignment, and detail modals | Helps analysts separate real threats from false alarms quickly | **Implemented** |
| **Incident Case Management** | Monitor | Links correlated alerts into tracked cases with evidence, notes, and containment checklists | Keeps multi-step investigations organized and accountable | **Implemented** |
| **Events & Threat Hunting** | Investigate | Structured query builder and searchable view of normalized Common Event Schema logs | Lets analysts inspect raw computer activity behind any alert | **Implemented** |
| **Endpoint Management** | Investigate | Live inventory of enrolled computers, OS info, online/offline/degraded status, and heartbeats | Shows which machines are protected and reporting properly | **Implemented** |
| **Log Sources Workspace** | Investigate | Tracks telemetry channels, subscriptions, and 1-click agent enrollment tokens | Simplifies onboarding new computers and verifying data feeds | **Implemented** |
| **Threat Intelligence (IOCs)** | Investigate | Repository of malicious IPs, domains, URLs, and hashes with real-time and historical matching | Catches known bad actors the moment they appear | **Implemented** |
| **MITRE ATT&CK Matrix** | Investigate | Interactive heatmap of detection rule coverage and alert hits across attack tactics | Reveals blind spots in your monitoring coverage | **Implemented** |
| **Detection Rules** | Investigate | View, manage, and tune declarative detection rules and severity/MITRE mappings | Keeps detection logic transparent and adaptable | **Implemented** |
| **Response Playbooks** | Operate | Structured response workflows and containment procedures for common alert types | Standardizes how responders react under pressure | **Implemented** |
| **Reports & Compliance** | Operate | Operational metrics (MTTD, MTTR), compliance mappings (NIST CSF, CIS, ISO 27001), and exports | Demonstrates security posture and audit readiness | **Implemented** |
| **System Administration** | System | User management, RBAC role assignment, audit logs, and platform settings (`ADMIN`) | Controls who can access sensitive security data and actions | **Implemented** |
| **UI Audit & Repair** | System | Built-in UI quality and layout audit console (`ADMIN` / `SOC_MANAGER`) | Supports ongoing interface verification | **Implemented** |
| **User & Security Settings** | System | Password rotation, TOTP MFA, WebAuthn Passkeys, active sessions, and theme preferences | Protects analyst accounts with modern authentication | **Implemented** |
| **Windows 11 Endpoint Agent** | Agent | Native Python collector (`pywin32`), SQLite spool, 30s heartbeats, DPAPI credential storage | Captures authentic Windows Security & System logs reliably | **Implemented** |
| **Linux Endpoint Agent** | Agent | Planned Python daemon using `auditd` for Linux hosts | Expands monitoring beyond Windows infrastructure | **Planned** |

---

## Application Screenshots

All screenshots below were captured directly from the **SentinelX** web application using demo data.

### 1. Public Landing & Analyst Sign-In

<table>
  <tr>
    <td width="50%">
      <a href="docs/screenshots/landing-page.png">
        <img src="docs/screenshots/landing-page.png" alt="SentinelX Landing Page" />
      </a>
      <br />
      <sub><strong>Landing Page (<code>/</code>):</strong> Introduces SentinelX's offline-first architecture, 3D threat topology preview, and direct navigation to the SOC console.</sub>
    </td>
    <td width="50%">
      <a href="docs/screenshots/login-page.png">
        <img src="docs/screenshots/login-page.png" alt="SentinelX Analyst Sign In Page" />
      </a>
      <br />
      <sub><strong>Analyst Sign-In (<code>/login</code>):</strong> Role-protected authentication supporting operator credentials (Argon2id), WebAuthn Passkeys, and optional OAuth SSO.</sub>
    </td>
  </tr>
</table>

### 2. Core SOC Operations Console

<div align="center">
  <a href="docs/screenshots/soc-dashboard.png">
    <img src="docs/screenshots/soc-dashboard.png" alt="SentinelX Security Operations Console" width="900" />
  </a>
  <br />
  <sub><strong>Security Operations Console (<code>/dashboard</code>):</strong> The main control room—shows live alerts, active incidents, monitored computers, system health, and activity trends over time.</sub>
</div>

<br />

<table>
  <tr>
    <td width="50%">
      <a href="docs/screenshots/alerts-management.png">
        <img src="docs/screenshots/alerts-management.png" alt="SentinelX Alerts Management" />
      </a>
      <br />
      <sub><strong>Alerts Management (<code>/alerts</code>):</strong> The warning inbox—lists suspicious activity ranked by urgency (Critical to Low) so analysts can acknowledge and investigate threats.</sub>
    </td>
    <td width="50%">
      <a href="docs/screenshots/incidents-management.png">
        <img src="docs/screenshots/incidents-management.png" alt="SentinelX Incident Management" />
      </a>
      <br />
      <sub><strong>Incident Management (<code>/incidents</code>):</strong> The case tracker—groups related alerts into formal investigations with priority levels (P1/P2), owners, and containment tracking.</sub>
    </td>
  </tr>
</table>

### 3. Investigation, Fleet & Threat Intelligence

<table>
  <tr>
    <td width="50%">
      <a href="docs/screenshots/events-hunting.png">
        <img src="docs/screenshots/events-hunting.png" alt="SentinelX Threat Hunting Workspace" />
      </a>
      <br />
      <sub><strong>Events &amp; Threat Hunting (<code>/events</code>):</strong> Searchable activity log—lets analysts ask specific questions (e.g., <em>"which computers ran PowerShell today?"</em>) across all collected records.</sub>
    </td>
    <td width="50%">
      <a href="docs/screenshots/endpoints-inventory.png">
        <img src="docs/screenshots/endpoints-inventory.png" alt="SentinelX Endpoint Inventory" />
      </a>
      <br />
      <sub><strong>Endpoint Inventory (<code>/endpoints</code>):</strong> Computer health list—shows every monitored Windows machine, whether it is online or offline, and how many alerts it has.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <a href="docs/screenshots/threat-intelligence.png">
        <img src="docs/screenshots/threat-intelligence.png" alt="SentinelX Threat Intelligence" />
      </a>
      <br />
      <sub><strong>Threat Intelligence (<code>/threat-intel</code>):</strong> Known-bad watchlist—stores dangerous IP addresses, domains, and file hashes and checks incoming activity against them automatically.</sub>
    </td>
    <td width="50%">
      <a href="docs/screenshots/mitre-attack.png">
        <img src="docs/screenshots/mitre-attack.png" alt="SentinelX MITRE ATT&CK Matrix" />
      </a>
      <br />
      <sub><strong>MITRE ATT&amp;CK Matrix (<code>/mitre-attack</code>):</strong> Coverage map—shows which common attacker techniques SentinelX is currently watching for and where alerts have fired.</sub>
    </td>
  </tr>
</table>

> [!NOTE]
> Additional implemented modules—**Log Sources**, **Detection Rules**, **Playbooks**, **Reports & Compliance**, **Administration**, **UI Audit**, and **Settings**—are also available in the web application under `apps/web/src/pages/`.

---

## Understanding the Dashboard

If you are opening the **Security Operations Console** (`/dashboard`) for the first time, here is what each part of the screen tells you:

| Screen Area | What You See | What It Means in Plain English |
|---|---|---|
| **Top Status Bar** | `Search or jump to... (Ctrl+K)`, `14.5 EPS`, Notifications, User role badge, `Logout` | Shows how many events per second (EPS) SentinelX is currently processing, lets you jump to any module with `Ctrl+K`, and displays your signed-in role. |
| **Left Navigation Rail** | Grouped into **MONITOR**, **INVESTIGATE**, **OPERATE**, plus **Administration / Settings** and live **SOC Engine** status | Live badges next to **Alerts** and **Incidents** show how many items currently need attention. |
| **Time Range & Quick Action** | `1h` / `6h` / `24h` / `7d` / `30d` + `+ New Incident` | Changes the time window for all dashboard charts and lets analysts open an incident case immediately. |
| **KPI Summary Cards** | 4 cards: *Total Alerts*, *Active Incidents*, *Monitored Endpoints*, *System Health* | A quick health check: open alerts, active investigations, reachable endpoints, and live ingestion throughput. |
| **Threat Activity & Ingestion Curve** | Dual time-series chart (*Total* vs *Crit/High*) | Compares overall computer activity against critical and high-severity threat escalations over time. |
| **Top Affected Endpoints** | Ranked list of computers by alert volume and severity | Highlights which machines (e.g., `WIN-SRV-DC01`) have the most severe detections so you can prioritize them first. |
| **Bottom Summary Row** | *MITRE ATT&CK Coverage*, *Alert Severity Breakdown*, *Recent Activity Stream* | Quick-jump cards for rule coverage, risk-tier distribution, and the live audit/triage event stream. |

---

## Architecture

SentinelX uses a **four-tier, service-oriented architecture** designed to separate web presentation, business logic, computationally heavy detection, and persistent storage:

```mermaid
graph TD
    subgraph Endpoint["Monitored Windows Endpoint"]
        WIN["Windows Event Log API<br/>(Security 4624/4625/4688, System 7045)"]
        AGENT["Python Endpoint Agent<br/>(SQLite WAL Spool + DPAPI Credentials)"]
        WIN --> AGENT
    end

    subgraph Presentation["Presentation Tier (Port 80 / 5173)"]
        WEB["React 18 + Vite SPA<br/>(Tailwind CSS, Motion, Three.js, Nginx)"]
    end

    subgraph Application["Application & Ingestion Tier (Port 3000)"]
        API["Node.js + Express REST API<br/>(JWT Auth, RBAC, Zod Validation, Audit)"]
        SIO["Socket.IO Server<br/>(Real-Time Alerts & Metrics)"]
    end

    subgraph Detection["Detection & Analytics Tier (Port 8000)"]
        DET["Python FastAPI Detection Engine<br/>(Rules, Sliding-Window Correlation, IOC Cache)"]
    end

    subgraph Persistence["Persistence Tier (Port 27017)"]
        MONGO[("MongoDB 7.0 Community<br/>events, alerts, incidents, rules, iocs, users, agents")]
    end

    AGENT -->|"HTTPS POST /api/v1/events/ingest"| API
    AGENT -->|"30s Heartbeat"| API
    WEB <-->|"REST API + WebSocket"| API
    API <-->|"Socket.IO Stream"| SIO
    SIO <-->|"Live Events"| WEB
    API <-->|"Mongoose ODM"| MONGO
    API -->|"POST /internal/detect/batch"| DET
    DET -->|"Read Rules & IOCs"| MONGO
    DET -->|"POST /api/v1/alerts/internal"| API
```

<details>
<summary>How services authenticate with each other & what MongoDB stores</summary>

- **Agent-to-API:** Uses dedicated headers (`X-SentinelX-Agent-ID` and `X-SentinelX-Agent-Key`) issued via a single-use enrollment token (`POST /api/v1/agents/register`).
- **API-to-Detection:** Internal endpoints (`/internal/detect/batch`, `/internal/rules/active`, `/internal/config`, `/api/v1/alerts/internal`) are protected by a shared `INTERNAL_SERVICE_KEY` header.
- **MongoDB Collections:** Stores `security_events` (with compound and TTL indexes for retention), `alerts`, `incidents`, `detection_rules`, `iocs`, `users`, `agents`, `audit_logs`, `playbooks`, and platform settings.

</details>

---

## Technology Stack

| Layer | Technologies | Role in SentinelX |
|---|---|---|
| **Frontend UI** | React 18, TypeScript, Vite, Tailwind CSS, Lucide Icons | Fast Single Page Application (SPA) with dark/light themes, dense data tables, and keyboard-friendly triage |
| **Motion & 3D** | Motion (`motion/react`), Three.js | Purposeful micro-interactions, reduced-motion accessibility support, and interactive 3D visuals |
| **Authentication** | JWT, Argon2id, `otpauth` (TOTP), `@simplewebauthn` (Passkeys), OAuth 2.0 | Multi-layered operator sign-in, MFA, passkey support, and encrypted session cookies |
| **Backend API** | Node.js (v20+), Express 4, TypeScript, Zod | REST API gateway, ingestion validation, RBAC enforcement, case management, and audit logging |
| **Real-Time** | Socket.IO (Client & Server) | Live push notifications for new alerts, endpoint status changes, and pipeline EPS metrics |
| **Detection Engine** | Python 3.11+, FastAPI, Uvicorn, Pydantic, PyYAML, Motor/PyMongo | Evaluates declarative rules, sliding-window correlations, and in-memory IOC matching |
| **Endpoint Agent** | Python 3.10+, `pywin32`, `psutil`, `requests`, SQLite (WAL) | Collects Windows Event Logs, buffers offline telemetry, and encrypts keys via Windows DPAPI |
| **Database** | MongoDB 7.0 Community, Mongoose 8 | Stores semi-structured security events, alerts, incidents, rules, IOCs, and audit logs |
| **Deployment** | Docker, Docker Compose, Nginx | Multi-container orchestration with health checks and reverse-proxy routing |

---

## Getting Started

You can run SentinelX in two ways: **Docker Compose** (easiest, runs everything in containers) or **Native Local Development** (best for modifying code).

### Prerequisites

- **Git**
- **For Docker Compose:** Docker Desktop 24+ (with Docker Compose v2)
- **For Native Development:**
  - **Node.js** v20.x or v22.x LTS and **npm** v10+
  - **Python** 3.11+
  - **Docker** (for running MongoDB via `docker-compose.db.yml`) or a local MongoDB 7.0+ instance

### 1. Clone and Configure

```bash
git clone https://github.com/priyammandal11073-source/SentinelX.git
cd SentinelX
```

Copy the example environment file:

```bash
# Linux / macOS / Git Bash
cp .env.example .env
```

```powershell
# Windows PowerShell
Copy-Item .env.example .env
```

> [!IMPORTANT]
> The `.env.example` file contains default development values. Before exposing SentinelX on any shared network, replace `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `COOKIE_SECRET`, `SETTINGS_ENCRYPTION_KEY`, `INTERNAL_SERVICE_KEY`, and `MONGO_INITDB_ROOT_PASSWORD` with strong random values (for example, `openssl rand -hex 32`).

---

### Option A: Fast-Track with Docker Compose (Recommended)

1. **Build and start all containers** (`mongo`, `api`, `detection`, `web`):

   ```bash
   docker compose up -d --build
   ```

2. **Initialize database roles, settings, and indexes** (first run only):

   ```bash
   docker compose exec sentinelx-api npm run db:seed
   docker compose exec sentinelx-api npm run db:indexes
   ```

3. **Verify all services are healthy:**

   ```powershell
   # Windows PowerShell
   .\scripts\healthcheck.ps1
   ```

   ```bash
   # Linux / macOS
   ./scripts/healthcheck.sh
   ```

---

### Option B: Native Local Development

1. **Start the MongoDB container:**

   ```bash
   npm run docker:db:up
   ```

2. **Install Node.js workspace dependencies:**

   ```bash
   npm install
   ```

3. **Set up the Python Detection Service virtual environment:**

   ```powershell
   # Windows PowerShell
   cd services/detection
   python -m venv .venv
   .\.venv\Scripts\Activate.ps1
   pip install -r requirements.txt
   cd ../..
   ```

4. **Seed the database and create indexes:**

   ```bash
   npm run db:seed
   npm run db:indexes
   ```

5. **Launch the three services in separate terminals:**

   - **Terminal 1 — Core API (`http://localhost:3000`):**
     ```bash
     npm run dev:api
     ```
   - **Terminal 2 — Detection Engine (`http://localhost:8000`):**
     ```powershell
     cd services/detection
     .\.venv\Scripts\uvicorn app.main:app --reload --port 8000
     ```
   - **Terminal 3 — Web Portal (`http://localhost:5173`):**
     ```bash
     npm run dev:web
     ```

<details>
<summary>Optional: Enroll and run the Windows 11 Endpoint Agent</summary>

1. Open an **Administrator PowerShell** (required to read the Windows `Security` event log) and set up the agent environment:
   ```powershell
   cd agents/windows
   py -m venv .venv
   .\.venv\Scripts\Activate.ps1
   pip install -r requirements.txt
   ```
2. Generate a single-use enrollment token in the SentinelX Web UI (**Log Sources** / **Endpoints**) or via `POST /api/v1/agents/tokens`.
3. Enroll the agent (stores credentials encrypted with Windows DPAPI):
   ```powershell
   python -m sentinelx_agent enroll --token <YOUR_ENROLLMENT_TOKEN> --gateway http://127.0.0.1:3000
   ```
4. Start collecting live Windows events:
   ```powershell
   python -m sentinelx_agent run
   ```
5. Check agent health and buffer depth anytime:
   ```powershell
   python -m sentinelx_agent status
   ```

See [`agents/windows/README.md`](agents/windows/README.md) for full agent options and Windows service installation.

</details>

---

### Accessing the Application

| Service | Docker URL | Native Dev URL |
|---|---|---|
| **Web SOC Portal** | `http://localhost` | `http://localhost:5173` |
| **Core REST API** | `http://localhost:3000/api/v1` | `http://localhost:3000/api/v1` |
| **API Health Probe** | `http://localhost:3000/api/v1/health` | `http://localhost:3000/api/v1/health` |
| **Detection Engine (Swagger Docs)** | `http://localhost:8000/docs` | `http://localhost:8000/docs` |

**Default Demo Login (seeded from `.env.example`):**
- **Username / Email:** `admin` or `admin@sentinelx.local`
- **Password:** `AdminP@ssw0rd2026!` *(rotate immediately after first login)*

---

## Configuration

All environment variables are documented in [`.env.example`](.env.example). Key groups include:

| Group | Variables | Purpose |
|---|---|---|
| **Runtime & Ports** | `NODE_ENV`, `PORT`, `API_PORT`, `WEB_PORT`, `DETECTION_PORT`, `MONGO_PORT` | Controls service modes and host port bindings |
| **Database** | `MONGO_INITDB_ROOT_USERNAME`, `MONGO_INITDB_ROOT_PASSWORD`, `MONGO_INITDB_DATABASE`, `MONGO_URI` | MongoDB credentials and connection string |
| **Inter-Service** | `CORS_ORIGIN`, `INTERNAL_SERVICE_KEY`, `DETECTION_SERVICE_URL` | Secures communication between `sentinelx-api`, `sentinelx-detection`, and `sentinelx-web` |
| **Auth & Encryption** | `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `COOKIE_SECRET`, `SETTINGS_ENCRYPTION_KEY`, `ALLOW_INSECURE_DEV_SECRETS` | Token signing, cookie integrity, and AES-256-GCM settings encryption at rest |
| **Password Hashing** | `ARGON2_MEMORY_COST`, `ARGON2_TIME_COST`, `ARGON2_PARALLELISM` | Argon2id tuning parameters |
| **Initial Admin** | `ADMIN_INITIAL_EMAIL`, `ADMIN_INITIAL_USERNAME`, `ADMIN_INITIAL_PASSWORD` | Used by `npm run db:seed` to create the first administrator account |
| **OAuth SSO (Optional)** | `GOOGLE_CLIENT_ID`, `GITHUB_CLIENT_ID`, `APPLE_CLIENT_ID`, `OAUTH_FRONTEND_REDIRECT_URL` | Enables optional third-party sign-in when configured |
| **Detection Tuning** | `DETECTION_HOST`, `DETECTION_LOG_LEVEL`, `DEFAULT_SUPPRESSION_WINDOW_SEC`, `WATERMARK_POLL_INTERVAL_SEC` | Controls rule engine logging and alert deduplication |
| **Web Build** | `VITE_API_URL`, `VITE_DETECTION_SERVICE_URL`, `VITE_APP_NAME` | Frontend API endpoints and display title |

For detailed configuration instructions, see [`docs/deployment/CONFIGURATION.md`](docs/deployment/CONFIGURATION.md).

---

## Project Structure

```text
SentinelX/
├── apps/
│   ├── web/                    # React 18 + Vite + TypeScript SOC web portal
│   │   ├── public/branding/    # SentinelX logos, icons, and OpenGraph assets
│   │   └── src/
│   │       ├── components/     # UI components (dashboard, alerts, topology, layout, glass)
│   │       ├── context/        # Auth, Socket.IO, Theme, Preferences, Router providers
│   │       ├── pages/          # Landing, Login, Dashboard, Alerts, Incidents, Events, etc.
│   │       └── services/       # Typed REST API client functions
│   │
│   └── api/                    # Node.js + Express + TypeScript backend & ingestion gateway
│       └── src/
│           ├── config/         # Zod-validated environment & MongoDB connection
│           ├── controllers/    # Route handlers for all SOC modules
│           ├── middleware/     # JWT auth, RBAC, rate limiting, mongoSanitize, headers
│           ├── models/         # Mongoose schemas (events, alerts, incidents, rules, etc.)
│           ├── routes/         # Express REST endpoints (/api/v1/*)
│           ├── scripts/        # Database seed & index initialization scripts
│           └── services/       # Business logic, normalization, Socket.IO, audit logging
│
├── services/
│   └── detection/              # Python + FastAPI detection & correlation engine
│       └── app/
│           ├── api/            # Internal detection, rules, alerts & health routers
│           ├── core/           # Settings, logging, MongoDB Motor client
│           ├── engine/         # Rule catalog, evaluator, correlation & suppression
│           └── models/         # Pydantic event & alert schemas
│
├── agents/
│   └── windows/                # Python Windows 10/11 endpoint telemetry agent
│       ├── sentinelx_agent/    # Collector (pywin32), SQLite WAL spool, DPAPI credentials, CLI
│       └── tests/              # Pytest suite for agent modules
│
├── docker/                     # MongoDB init scripts & container assets
├── docs/                       # Architecture, database, security, UI/UX & deployment docs
│   ├── assets/                 # README branding logos (light/dark SVG)
│   └── screenshots/            # Application screenshots used in documentation
├── scripts/                    # Cross-platform deploy & healthcheck scripts (.ps1 / .sh)
├── tools/                      # UI audit & capture utilities
├── docker-compose.yml          # Full-stack multi-container orchestration
├── docker-compose.db.yml       # Standalone MongoDB container for native development
├── .env.example                # Environment variable template
└── package.json                # npm workspaces & root helper scripts
```

---

## Security

SentinelX is built to defend itself as well as the endpoints it monitors:

- **Password & Session Hardening:** Passwords are hashed with **Argon2id**. Web sessions use short-lived JWT access tokens (`15m` default) paired with `httpOnly`, signed refresh cookies.
- **Multi-Factor & Passwordless Auth:** Supports **TOTP MFA** with recovery codes, **WebAuthn Passkeys**, and optional **OAuth 2.0** providers, protected by per-route brute-force rate limiters.
- **Role-Based Access Control (RBAC):** Enforces least-privilege access across four roles: `ADMIN`, `SOC_MANAGER`, `INCIDENT_RESPONDER`, and `SECURITY_ANALYST`.
- **Encryption at Rest:** Sensitive platform settings are encrypted symmetrically using **AES-256-GCM** (`SETTINGS_ENCRYPTION_KEY`), and Windows agent API keys are encrypted using **Windows DPAPI** (`.credentials.enc`).
- **Input & Transport Defense:** Validates all ingestion payloads with **Zod**, strips NoSQL operators via `mongoSanitize`, applies security response headers, and disables `X-Powered-By`.
- **Immutable Audit Trail:** Records authentication events, role changes, alert triage updates, and administrative actions with actor, IP, and timestamp.

For full threat modeling and security verification details, see [`docs/security/THREAT_MODEL.md`](docs/security/THREAT_MODEL.md) and [`docs/SECURITY_REQUIREMENTS.md`](docs/SECURITY_REQUIREMENTS.md).

---

## Roadmap

### Implemented (`v1.0.0`)

- [x] **Core Backend & Ingestion:** Express REST API, Zod payload validation, Common Event Schema normalization, MongoDB TTL indexing, and Socket.IO streaming.
- [x] **Windows Endpoint Agent:** Native `pywin32` Event Log collector (`4624`, `4625`, `4688`, `7045`), SQLite WAL spooling, 30s heartbeats, and DPAPI credential protection.
- [x] **Python Detection Engine:** FastAPI microservice with YAML/JSON rule evaluation, sliding-window correlation, alert suppression, and in-memory IOC matching.
- [x] **Full SOC Web Portal:** Landing, Login (Credentials + MFA + Passkeys + OAuth), Dashboard, Alerts, Incidents, Events, Endpoints, Log Sources, Threat Intelligence, MITRE ATT&CK, Detection Rules, Playbooks, Reports & Compliance, Administration, UI Audit, and Settings.
- [x] **Deployment Packaging:** Multi-container Docker Compose stack, Nginx reverse proxy, and PowerShell/Bash healthcheck and deployment scripts.

### Planned / Future

- [ ] **Linux Endpoint Agent:** Python daemon integrating with Linux `auditd` for cross-platform host telemetry.
- [ ] **Open-Source License Selection:** Evaluate and apply a formal license prior to public distribution.

---

## Contributing

Contributions, bug reports, and documentation improvements are welcome.

1. Fork the repository and create a feature branch off `develop` (or `main`):
   ```bash
   git checkout -b feat/your-feature-name
   ```
2. Keep changes focused and verify builds, typechecks, and tests before opening a pull request:
   ```bash
   # Typecheck frontend and backend
   npm run typecheck

   # Run backend API tests
   npm run test:api

   # Run Windows agent tests (inside agents/windows/.venv)
   pytest
   ```
3. Document any architectural or API changes in the corresponding [`docs/`](docs/) files.
4. Open a Pull Request describing what changed, why, and how you verified it.

---

## License

**License: Not Yet Selected (All Rights Reserved)**

No open-source license has been applied to this repository yet. All rights are currently reserved by the author until a formal license is chosen and added.

---

## Acknowledgements and Contact

- **Repository:** [github.com/priyammandal11073-source/SentinelX](https://github.com/priyammandal11073-source/SentinelX)
- **Extended Documentation:** See the [`docs/`](docs/) directory for architecture decisions, database schemas, API specifications, and deployment runbooks.
- **Design & Motion References:** UI motion patterns align with [Emil Kowalski's Design Skills](https://github.com/emilkowalski/skills.git), prioritizing compositor-only transforms (`transform`, `opacity`) and `prefers-reduced-motion` accessibility.
