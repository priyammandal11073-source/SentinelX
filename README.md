<div align="center">

<a href="#monograph-directory">
  <img src="docs/assets/readme-hero.svg" alt="SentinelX — See Beyond the Signal" width="100%" />
</a>

<br />

<p>
  <img src="https://img.shields.io/badge/EDITION-v1.0.0-790B13?style=flat-square&labelColor=171416" alt="Edition v1.0.0" />
  <img src="https://img.shields.io/badge/MODE-LOCAL--FIRST-790B13?style=flat-square&labelColor=171416" alt="Local-First" />
  <img src="https://img.shields.io/badge/AGENT-WINDOWS_11_PYTHON-171416?style=flat-square&labelColor=790B13&logo=python&logoColor=FFF0DC" alt="Python Agent" />
  <img src="https://img.shields.io/badge/API-NODE.JS_%2B_EXPRESS-171416?style=flat-square&labelColor=171416&logo=nodedotjs&logoColor=FFF0DC" alt="Node.js API" />
  <img src="https://img.shields.io/badge/ENGINE-FASTAPI-171416?style=flat-square&labelColor=790B13&logo=fastapi&logoColor=FFF0DC" alt="FastAPI" />
  <img src="https://img.shields.io/badge/VAULT-MONGODB_7.0-171416?style=flat-square&labelColor=171416&logo=mongodb&logoColor=FFF0DC" alt="MongoDB 7.0" />
  <img src="https://img.shields.io/badge/UI-REACT_18_%2B_TS-171416?style=flat-square&labelColor=790B13&logo=react&logoColor=FFF0DC" alt="React 18 + TypeScript" />
  <img src="https://img.shields.io/badge/DEPLOY-DOCKER_COMPOSE-171416?style=flat-square&labelColor=171416&logo=docker&logoColor=FFF0DC" alt="Docker Compose" />
</p>

<p>
  <a href="#chapter-01--vision--platform"><strong>01 · Vision</strong></a> &nbsp;·&nbsp;
  <a href="#chapter-02--collection--trust"><strong>02 · Collection</strong></a> &nbsp;·&nbsp;
  <a href="#chapter-03--detection--architecture"><strong>03 · Architecture</strong></a> &nbsp;·&nbsp;
  <a href="#live-operations-experience"><strong>Live Console</strong></a> &nbsp;·&nbsp;
  <a href="#chapter-04--identity-quick-start--roadmap"><strong>04 · Quick-Start</strong></a> &nbsp;·&nbsp;
  <a href="#no-jargon-security-dictionary"><strong>Dictionary</strong></a>
</p>

<br />

<a href="docs/screenshots/landing-page.png">
  <img src="docs/screenshots/landing-page.png" alt="SentinelX Live Landing Page" width="960" />
</a>

<p><sub><strong>LIVE CAPTURE · DECEMBER 23, 2026</strong> — SentinelX public enclave landing page (<code>/</code>), rendered in the signature Crimson, Warm Ivory, and Obsidian design system.</sub></p>

</div>

---

## Monograph Directory

<sub>`4 CHAPTERS` · `OFFLINE-FIRST SOC & SIEM PLATFORM` · `NO CLOUD EGRESS`</sub>

**SentinelX** is an independent, local-first cybersecurity Blue Team platform that turns Windows 11 activity into verified, centralized security records — giving analysts, students, and reviewers one clear control room to monitor, detect, investigate, and respond.

<table>
  <tr>
    <td width="50%" valign="top">
      <strong>CHAPTER 01 — Vision &amp; Platform</strong><br />
      <sub>The security gap and SentinelX's local-first mission.</sub>
      <ul>
        <li><a href="#the-security-challenge">01.1 · The Security Challenge</a></li>
        <li><a href="#introducing-sentinelx">01.2 · Introducing SentinelX</a></li>
        <li><a href="#what-sentinelx-solves">01.3 · Without vs. With SentinelX</a></li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <strong>CHAPTER 02 — Collection &amp; Trust</strong><br />
      <sub>Host visibility, enrollment gates, and event shipping.</sub>
      <ul>
        <li><a href="#the-sentinelx-ecosystem">02.1 · The SentinelX Ecosystem</a></li>
        <li><a href="#endpoint-visibility--trust-gate">02.2 · Endpoint Visibility &amp; Auth Gate</a></li>
        <li><a href="#security-event-collection">02.3 · Security Event Collection</a></li>
      </ul>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <strong>CHAPTER 03 — Detection &amp; Architecture</strong><br />
      <sub>Architecture blueprint, event trace, live console, and stack.</sub>
      <ul>
        <li><a href="#system-architecture-blueprint">03.1 · System Architecture Blueprint</a></li>
        <li><a href="#a-failed-login-traced-end-to-end">03.2 · Scenario &amp; Event Anatomy (4625)</a></li>
        <li><a href="#live-operations-experience">03.3 · Live Operations Experience</a></li>
        <li><a href="#technology-stack-no-jargon">03.4 · Technology Stack (No Jargon)</a></li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <strong>CHAPTER 04 — Identity, Quick-Start &amp; Roadmap</strong><br />
      <sub>Guardian Fox identity, local setup, security, and glossary.</sub>
      <ul>
        <li><a href="#the-guardian-fox-identity">04.1 · The Guardian Fox Identity</a></li>
        <li><a href="#why-local-first-matters">04.2 · Why Local-First Matters</a></li>
        <li><a href="#the-road-ahead">04.3 · Transparent Roadmap</a></li>
        <li><a href="#local-quick-start--review">04.4 · Local Quick-Start &amp; Review</a></li>
        <li><a href="#no-jargon-security-dictionary">04.5 · No-Jargon Security Dictionary</a></li>
      </ul>
    </td>
  </tr>
</table>

---

# Chapter 01 // Vision & Platform

## The Security Challenge

<sub>`WHY SECURITY MONITORING EXISTS`</sub>

Every Windows 11 computer silently records thousands of system events every day — logins, failed passwords, program launches, and background service installations. The real challenge isn't creating data; it's **gathering, verifying, and understanding it before trouble spreads.**

> **IN PLAIN ENGLISH — THE UNREAD VISITOR LOGBOOK**
> Imagine an office building where every door keeps its own paper notebook of who walked in, but nobody ever collects those notebooks at a central security desk. If someone slips in uninvited, the clue exists — **but no one sees it in time.**

| `01 / BLIND SPOTS` | `02 / TRUST GAPS` | `03 / BLACK BOXES` |
| :--- | :--- | :--- |
| **Trapped Clues** | **Unverified Reports** | **Hidden Mechanics** |
| Without a dedicated collector agent on Windows 11, valuable security logs stay trapped inside individual computers instead of reaching a central review point. | If a monitoring server accepts data without checking who sent it, spoofed or noisy entries can pollute the records and hide genuine warnings. | Commercial security suites are expensive black boxes. Analysts, students, and engineers benefit from transparent, local-first platforms they can inspect end-to-end. |

---

## Introducing SentinelX

<sub>`MEET THE PLATFORM`</sub>

SentinelX unifies a **lightweight Python endpoint agent** on Windows 11, an **authenticated Node.js/Express ingestion gateway**, a **Python FastAPI detection engine**, **MongoDB 7.0 local storage**, and a **React 18 SOC console** — running cleanly inside local Docker with zero cloud dependency.

> **IN PLAIN ENGLISH — HOW IT WORKS IN ONE SENTENCE**
> A small helper program watches your Windows 11 computer, proves its identity with an enrolled credential, sends structured activity logs to a local inspection server, and displays live threats privately on your own hardware.

### What SentinelX Solves

<table>
  <tr>
    <td width="50%" valign="top">
      <strong>WITHOUT CENTRAL MONITORING</strong>
      <p>Windows 11 logs stay scattered inside local Event Viewer, unverified senders risk noisy records, heavy enterprise clusters demand weeks of setup, and opaque suites hide how detections operate.</p>
    </td>
    <td width="50%" valign="top">
      <strong>WITH SENTINELX LOCAL-FIRST</strong>
      <p>A Python endpoint agent ships structured Windows 11 logs with offline SQLite buffering, API keys and Zod schemas gate every payload, and FastAPI + Node.js + MongoDB run transparently inside local Docker.</p>
    </td>
  </tr>
</table>

---

# Chapter 02 // Collection & Trust

## The SentinelX Ecosystem

<sub>`THE BIG PICTURE`</sub>

Just like a well-organized security headquarters separates field officers, badge verification, analysts, and archives, SentinelX divides its work into **four clear, decoupled stages**:

<div align="center">
  <img src="docs/assets/readme-ecosystem.svg" alt="The SentinelX Ecosystem — Four Connected Stages" width="100%" />
</div>

| Stage | Component | Guarantee |
| :--- | :--- | :--- |
| `01 // THE WATCHMAN` | Python Endpoint Agent (`agents/windows`) | Lightweight host telemetry with offline SQLite WAL buffering. |
| `02 // THE ID CHECK` | Node.js Ingestion Gateway (`apps/api`) | Single-use enrollment tokens, per-agent API keys, and Zod schema validation. |
| `03 // THE INSPECTOR` | FastAPI Detection Engine (`services/detection`) | Declarative YAML/JSON rules, sliding-window correlation, and in-memory IOC matching. |
| `04 // THE VAULT` | MongoDB 7.0 + Socket.IO | Indexed local storage with TTL retention and live alert pushes to the React console. |

---

## Endpoint Visibility & Trust Gate

<sub>`STAGES 01 & 02 — HOST TELEMETRY & IDENTITY`</sub>

SentinelX never trusts anonymous traffic. Every Windows 11 endpoint goes through explicit enrollment and proves its identity on every batch:

1. **Computer Enrollment (`POST /api/v1/agents/register`):** An operator generates a single-use enrollment token in the web console. The Python agent uses it once to register the host and receive dedicated credentials.
2. **DPAPI Credential Protection:** On Windows, the agent stores its API key encrypted locally using **Windows DPAPI** (`.credentials.enc`).
3. **Every-Request Verification Gate:** Incoming batches (`POST /api/v1/events/ingest`) must present valid `X-SentinelX-Agent-ID` and `X-SentinelX-Agent-Key` headers and pass strict **Zod schema validation**. Unknown or malformed requests are rejected immediately.
4. **Offline-First Resilience:** If the server is unreachable, the agent buffers events into a transactional **SQLite WAL spool** (`agent_buffer.db`) and replays them using exponential backoff with jitter once connectivity returns.

> **IN PLAIN ENGLISH — THE SEALED BADGE ANALOGY**
> Every enrolled computer carries its own unique ID badge. Before any activity report is allowed inside the headquarters, the front gate checks the badge and inspects the envelope format. Strangers and torn envelopes are turned away at the door.

---

## Security Event Collection

<sub>`STAGE 03 — THE SECURE COURIER`</sub>

Raw Windows Event Viewer logs are noisy and inconsistent. SentinelX gathers security-relevant events (`4624` Logon Success, `4625` Logon Failure, `4688` Process Creation, `7045` Service Installed), converts them into a uniform **Common Event Schema (CES v1.0.0)**, and ships them in deduplicated batches over the authenticated boundary.

| On Your Windows 11 PC (`Python Agent`) | At the Local Server (`Node.js + FastAPI`) |
| :--- | :--- |
| Reads Windows Security & System Event Logs via `pywin32`. | Receives structured JSON batches at `/api/v1/events/ingest`. |
| Buffers events safely in local SQLite WAL storage when offline. | Validates agent headers & Zod payload contracts before persisting. |
| Normalizes timestamps, hostnames, and event metadata. | Hands verified CES events to MongoDB and the FastAPI Detection Engine. |

---

# Chapter 03 // Detection & Architecture

## System Architecture Blueprint

<sub>`HOW ALL FOUR TIERS CONNECT`</sub>

SentinelX separates web presentation, ingestion/business logic, detection analysis, and persistent storage into clean, inspectable layers:

```mermaid
flowchart TD
    subgraph Endpoint["LAYER 01 // Monitored Windows 11 Endpoint"]
        WIN["Windows Event Log API<br/>(4624 / 4625 / 4688 / 7045)"]
        AGENT["Python Endpoint Agent<br/>(SQLite WAL Spool + DPAPI Credentials)"]
        WIN --> AGENT
    end

    subgraph Presentation["PRESENTATION // React 18 + Vite (Port 80 / 5173 / 8088)"]
        WEB["SentinelX SOC Console<br/>(Crimson / Ivory / Obsidian UI + Socket.IO Client)"]
    end

    subgraph Application["LAYER 02 // Ingestion & API Gateway (Port 3000)"]
        API["Node.js + Express REST API<br/>(JWT + Argon2id + RBAC + Zod + Audit)"]
        SIO["Socket.IO Live Stream"]
    end

    subgraph Detection["LAYER 03 // Detection Engine (Port 8000)"]
        DET["Python FastAPI Service<br/>(Rules + Sliding-Window Correlation + IOC Cache)"]
    end

    subgraph Persistence["LAYER 04 // Local MongoDB Vault (Port 27017)"]
        MONGO[("MongoDB 7.0<br/>security_events · alerts · incidents<br/>rules · iocs · users · agents · audit_logs")]
    end

    AGENT -->|"POST /api/v1/events/ingest"| API
    AGENT -->|"30s Heartbeat"| API
    WEB <-->|"REST + WebSocket"| API
    API <--> SIO
    SIO -->|"Real-Time Alerts & EPS"| WEB
    API <-->|"Mongoose ODM"| MONGO
    API -->|"POST /internal/detect/batch"| DET
    DET -->|"Read Rules & IOCs"| MONGO
    DET -->|"POST /api/v1/alerts/internal"| API
```

<details>
<summary>Inspect inter-service authentication &amp; alert suppression details</summary>

- **Agent-to-API:** Protected via `X-SentinelX-Agent-ID` and `X-SentinelX-Agent-Key` issued from single-use enrollment tokens.
- **API-to-Detection:** Internal routes (`/internal/detect/batch`, `/internal/rules/active`, `/api/v1/alerts/internal`) require a shared `INTERNAL_SERVICE_KEY`.
- **Alert Suppression:** `DEFAULT_SUPPRESSION_WINDOW_SEC` (default `300s`) prevents identical rule firings from flooding the analyst queue.
- **Retention:** `security_events` uses compound unique indexes for deduplication and TTL indexes for automatic local retention.

</details>

---

## A Failed Login, Traced End-to-End

<sub>`SCENARIO & EVENT ANATOMY // WINDOWS EVENT ID 4625`</sub>

To see how SentinelX works without jargon, follow one everyday security event: **someone enters the wrong password repeatedly on a Windows 11 workstation.**

<table>
  <tr>
    <td width="33%" valign="top">
      <strong><code>01 // RAW WINDOWS 11 LOG</code></strong>
      <pre><code>Channel:   Security
EventID:   4625
Computer:  WIN11-LAB-01
Account:   analyst_local
LogonType: 2 (Interactive)
Time:      2026-12-23T01:12Z</code></pre>
      <sub>Trapped inside local OS Event Viewer unless an agent reads and forwards it.</sub>
    </td>
    <td width="33%" valign="top">
      <strong><code>02 // VERIFIED JSON SEND</code></strong>
      <pre><code>POST /api/v1/events/ingest
X-SentinelX-Agent-ID: ep_01
{
  "host": "WIN11-LAB-01",
  "event_id": 4625,
  "source": "windows_security",
  "ts": "2026-12-23T01:12Z"
}</code></pre>
      <sub>Validated by the gateway API key check and strict Zod schema contract.</sub>
    </td>
    <td width="33%" valign="top">
      <strong><code>03 // MONGODB &amp; ALERT</code></strong>
      <pre><code>{
  "rule_id": "WIN-BRUTE-FORCE-001",
  "mitre": "T1110",
  "severity": "HIGH",
  "host": "WIN11-LAB-01",
  "stored_local": true
}</code></pre>
      <sub>Sliding-window correlation raises a live alert in the SOC console via Socket.IO.</sub>
    </td>
  </tr>
</table>

---

## Live Operations Experience

<sub>`ACTUAL RUNNING INTERFACE // FRESHLY CAPTURED ON DECEMBER 23, 2026`</sub>

Every screenshot below was freshly captured directly from the live running SentinelX stack (`http://localhost:8088`) on **December 23, 2026** — zero old or mocked screenshots.

### 01 // Security Operations Console (`/dashboard`)

<div align="center">
  <a href="docs/screenshots/soc-dashboard.png">
    <img src="docs/screenshots/soc-dashboard.png" alt="SentinelX Security Operations Console" width="960" />
  </a>
  <p><sub><strong>Security Operations Console:</strong> Live KPIs (Total Alerts, Active Incidents, Monitored Endpoints, System Health), Threat Activity curve, Top Affected Endpoints, MITRE ATT&amp;CK summary, and Recent Activity stream.</sub></p>
</div>

### 02 // Zero-Trust Operator Access & Fleet Telemetry

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/screenshots/login-page.png">
        <img src="docs/screenshots/login-page.png" alt="SentinelX Operator Sign In" />
      </a>
      <br />
      <sub><strong><code>02.1</code> Operator Sign-In (<code>/login</code>):</strong> Split-screen enclave IAM supporting Argon2id credentials, TOTP MFA, WebAuthn Passkeys, and optional OAuth SSO.</sub>
    </td>
    <td width="50%" valign="top">
      <a href="docs/screenshots/endpoints-inventory.png">
        <img src="docs/screenshots/endpoints-inventory.png" alt="SentinelX Endpoint Inventory" />
      </a>
      <br />
      <sub><strong><code>02.2</code> Endpoint Inventory (<code>/endpoints</code>):</strong> Fleet health overview with OS filtering, live connectivity status, CPU/RAM metrics, and per-host alert counts.</sub>
    </td>
  </tr>
</table>

### 03 // Detection Triage & Incident Case Management

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/screenshots/alerts-management.png">
        <img src="docs/screenshots/alerts-management.png" alt="SentinelX Alerts Management" />
      </a>
      <br />
      <sub><strong><code>03.1</code> Alerts Management (<code>/alerts</code>):</strong> Filterable detection queue ranked by severity (Critical to Informational), rule ID, confidence score, and MITRE mapping.</sub>
    </td>
    <td width="50%" valign="top">
      <a href="docs/screenshots/incidents-management.png">
        <img src="docs/screenshots/incidents-management.png" alt="SentinelX Incident Management" />
      </a>
      <br />
      <sub><strong><code>03.2</code> Incident Management (<code>/incidents</code>):</strong> Formal case tracker grouping correlated alerts with SLA priorities (P1–P4), owners, and containment tracking.</sub>
    </td>
  </tr>
</table>

### 04 // Threat Hunting, Intelligence & MITRE ATT&CK Coverage

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/screenshots/events-hunting.png">
        <img src="docs/screenshots/events-hunting.png" alt="SentinelX Threat Hunting Workspace" />
      </a>
      <br />
      <sub><strong><code>04.1</code> Threat Hunting (<code>/events</code>):</strong> Structured multi-field query builder across normalized Common Event Schema (CES) logs with sub-100ms target latency.</sub>
    </td>
    <td width="50%" valign="top">
      <a href="docs/screenshots/threat-intelligence.png">
        <img src="docs/screenshots/threat-intelligence.png" alt="SentinelX Threat Intelligence" />
      </a>
      <br />
      <sub><strong><code>04.2</code> Threat Intelligence (<code>/threat-intel</code>):</strong> Offline-first IOC inventory for malicious IPs, domains, filenames, and hashes with instant lookup and local feed imports.</sub>
    </td>
  </tr>
  <tr>
    <td colspan="2" align="center">
      <a href="docs/screenshots/mitre-attack.png">
        <img src="docs/screenshots/mitre-attack.png" alt="SentinelX MITRE ATT&CK Matrix" width="760" />
      </a>
      <br />
      <sub><strong><code>04.3</code> MITRE ATT&amp;CK Matrix (<code>/mitre-attack</code>):</strong> Offline enterprise technique matrix cross-referenced with active detection rules and live alert hits.</sub>
    </td>
  </tr>
</table>

> [!NOTE]
> Additional implemented modules — **Log Sources**, **Detection Rules**, **Playbooks**, **Reports & Compliance**, **Administration**, **UI Audit & Repair**, and **Settings** — are live inside the web console under `apps/web/src/pages/`.

---

## Technology Stack (No Jargon)

<sub>`CONFIRMED TECHNOLOGIES — EXPLAINED SIMPLY`</sub>

| Technology | Role in SentinelX | In Everyday Terms (No Jargon) |
| :--- | :--- | :--- |
| **Python + `pywin32`** | Windows 11 endpoint agent (`agents/windows`) | A clean, readable helper that watches Windows' built-in security diary and buffers offline safely. |
| **Node.js + Express + Zod** | Core REST API & ingestion gateway (`apps/api`) | The front desk that checks every ID badge, validates every envelope, and handles analyst logins. |
| **Python FastAPI** | Detection & correlation engine (`services/detection`) | A fast digital inspector that checks events against rules and known-bad indicators. |
| **MongoDB 7.0** | Local document vault | A flexible digital filing cabinet storing events, alerts, incidents, rules, and audit logs privately. |
| **React 18 + TypeScript + Vite** | SOC web console (`apps/web`) | The mission-control screen where analysts investigate threats, hunt logs, and manage cases. |
| **Socket.IO** | Real-time push channel | Pushes new alerts and live metrics to the screen instantly without refreshing the page. |
| **Docker Compose** | Local-first container stack | Self-contained software boxes so the entire platform boots reproducibly on one machine. |

---

# Chapter 04 // Identity, Quick-Start & Roadmap

## The Guardian Fox Identity

<sub>`BRAND IDENTITY & VISUAL SYSTEM`</sub>

Cybersecurity defense isn't about brute force — it's about **sharp observation, quiet alertness, and spotting subtle anomalies early.** The **Guardian Fox** embodies SentinelX's watchful Blue Team character in Deep Crimson, Warm Ivory, Charcoal, and Graphite:

<div align="center">
  <img src="docs/assets/readme-palette.svg" alt="The Guardian Fox — SentinelX Brand Palette" width="100%" />
</div>

---

## Why Local-First Matters

<sub>`FOUR ENGINEERING PRINCIPLES`</sub>

| `01 / LOCAL-FIRST PRIVACY` | `02 / CLEAN SEPARATION` | `03 / TRUST BY DESIGN` | `04 / PRACTICAL PROOF` |
| :--- | :--- | :--- | :--- |
| **Zero Cloud Lock-In** | **Modular Building Blocks** | **Verify Before Listening** | **Working Software Over Hype** |
| Runs locally via Docker so logs never leave your hardware or touch a third-party cloud. | Agent, ingestion API, detection engine, and MongoDB evolve independently without breaking each other. | Explicit enrollment, API keys, Zod validation, Argon2id, MFA, and RBAC protect every boundary. | Every module demonstrates real Blue Team engineering transparently — inspectable line by line. |

---

## The Road Ahead

<sub>`IMPLEMENTED VS. PLANNED`</sub>

| Phase | Status | Scope |
| :--- | :--- | :--- |
| **PHASE 01 — Verified Core** | **Implemented** | End-to-end Windows 11 Python agent with SQLite WAL spool, Node.js/Express ingestion gateway with Zod validation, FastAPI detection & correlation engine, MongoDB 7.0 vault, and Socket.IO live streaming. |
| **PHASE 02 — Full SOC Console** | **Implemented** | 14 operational web modules (Dashboard, Alerts, Incidents, Events, Endpoints, Log Sources, Threat Intel, MITRE ATT&CK, Detection Rules, Playbooks, Reports, Admin, UI Audit, Settings) with Argon2id, MFA, Passkeys, and Docker Compose packaging. |
| **PHASE 03 — Future Horizon** | **Planned** | Linux endpoint agent (`auditd`), multi-endpoint lab scenarios, and formal open-source license selection. |

---

## Local Quick-Start & Review

<sub>`THREE-STEP LOCAL EVALUATION WORKFLOW`</sub>

### Option A — Docker Compose (Fastest)

```bash
# 01 // Clone & prepare environment
git clone https://github.com/priyammandal11073-source/SentinelX.git
cd SentinelX
cp .env.example .env          # PowerShell: Copy-Item .env.example .env

# 02 // Launch full containerized stack (mongo, api, detection, web)
docker compose up -d --build

# 03 // Seed roles, settings & database indexes (first run only)
docker compose exec sentinelx-api npm run db:seed
docker compose exec sentinelx-api npm run db:indexes
```

Verify health anytime:
```powershell
.\scripts\healthcheck.ps1     # Linux / macOS: ./scripts/healthcheck.sh
```

### Option B — Native Local Development

```bash
# 01 // Start MongoDB container & install Node workspace deps
npm run docker:db:up
npm install

# 02 // Seed database & build indexes
npm run db:seed && npm run db:indexes

# 03 // Launch API (3000) & Web (5173)
npm run dev
```

Run the Python Detection Engine in a separate terminal:
```powershell
cd services/detection
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
.\.venv\Scripts\uvicorn app.main:app --reload --port 8000
```

<details>
<summary>Optional: Enroll &amp; run the Windows 11 Endpoint Agent</summary>

Open an **Administrator PowerShell** (required for the Windows `Security` event log):

```powershell
cd agents/windows
py -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt

# Enroll with a single-use token generated in the Web UI (Log Sources / Endpoints)
python -m sentinelx_agent enroll --token <YOUR_ENROLLMENT_TOKEN> --gateway http://127.0.0.1:3000

# Start collecting live Windows events & check status
python -m sentinelx_agent run
python -m sentinelx_agent status
```

</details>

### Service Endpoints & Default Dev Login

| Service | Docker URL | Native Dev URL |
| :--- | :--- | :--- |
| **Web SOC Console** | `http://localhost` *(or configured `WEB_PORT`)* | `http://localhost:5173` |
| **Core REST API** | `http://localhost:3000/api/v1` | `http://localhost:3000/api/v1` |
| **API Health Probe** | `http://localhost:3000/api/v1/health` | `http://localhost:3000/api/v1/health` |
| **Detection Engine Docs** | `http://localhost:8000/docs` | `http://localhost:8000/docs` |

> [!IMPORTANT]
> **Security Hygiene:** Default development credentials seeded from `.env.example` are `admin` / `admin@sentinelx.local` with password `AdminP@ssw0rd2026!`. Replace all secret keys (`JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `COOKIE_SECRET`, `SETTINGS_ENCRYPTION_KEY`, `INTERNAL_SERVICE_KEY`, `MONGO_INITDB_ROOT_PASSWORD`) and rotate the admin password before exposing SentinelX on any shared network.

---

## Project Structure

```text
SentinelX/
├── apps/
│   ├── web/              # React 18 + Vite + TypeScript SOC web console
│   └── api/              # Node.js + Express + Zod REST API & ingestion gateway
├── services/
│   └── detection/        # Python FastAPI detection, correlation & IOC engine
├── agents/
│   └── windows/          # Windows 11 Python telemetry agent (pywin32, SQLite WAL, DPAPI)
├── docker/               # MongoDB init scripts & container configs
├── docs/
│   ├── assets/           # Ligne Claire SVG visuals & brand marks
│   └── screenshots/      # Fresh live application captures (Dec 23, 2026)
├── scripts/              # Deployment & healthcheck scripts (.ps1 / .sh)
├── docker-compose.yml    # Full-stack multi-container orchestration
└── .env.example          # Environment variable template
```

---

## No-Jargon Security Dictionary

| Term | Plain-English Meaning |
| :--- | :--- |
| **SOC & SIEM** | A security control room (**SOC**) and the software (**SIEM**) that collects computer logs into one central place to spot trouble. |
| **Endpoint & Agent** | An **endpoint** is an everyday computer (like a Windows 11 PC); an **agent** is the small helper program that reads its security diary. |
| **Security Event** | A single recorded action on a computer — e.g., *"User admin signed in"* or *"PowerShell launched at 02:14 AM."* |
| **Alert & Incident** | An **alert** is an automatic warning when activity matches a suspicious pattern; an **incident** is a formal investigation case. |
| **IOC** *(Indicator of Compromise)* | A known-bad artifact — malicious IP, domain, URL, or file hash — checked automatically against incoming activity. |
| **MITRE ATT&CK** | A public catalog naming the tactics and techniques attackers use so teams can spot blind spots in their coverage. |
| **Local-First** | Running privately on your own hardware instead of a third-party cloud — giving you full data ownership and transparency. |

---

## Creator, Contributing & License

- **Creator & Lead Developer:** Priyam Mandal — [github.com/priyammandal11073-source/SentinelX](https://github.com/priyammandal11073-source/SentinelX)
- **Extended Documentation:** Architecture decisions, database schemas, threat model, and deployment guides live under [`docs/`](docs/).
- **Contributing:** Fork the repo, create a branch (`git checkout -b feat/your-feature`), verify with `npm run typecheck` and `npm run test:api`, and open a Pull Request.
- **License:** **All Rights Reserved** — No open-source license has been selected yet.

<div align="center">
  <br />
  <img src="docs/assets/readme-footer.svg" alt="SentinelX — Vigilance Engineered from the Ground Up" width="100%" />
</div>
