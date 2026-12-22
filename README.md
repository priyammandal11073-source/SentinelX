<div align="center">

<!-- COVER PAGE 01 // ANIMATED HERO -->
<a href="#chapter-01">
  <img src="docs/assets/readme-hero.svg" alt="SentinelX — Page 01 Cover: See Beyond the Signal" width="100%" />
</a>

<br />

<!-- ANIMATED COMMAND DECK BUTTONS -->
<p>
  <a href="#chapter-01"><img src="docs/assets/btn-architecture.svg" alt="01 Vision & Pipeline" width="212" /></a>
  &nbsp;
  <a href="#live-console"><img src="docs/assets/btn-console.svg" alt="02 Live Console" width="212" /></a>
  &nbsp;
  <a href="#quick-start"><img src="docs/assets/btn-deploy.svg" alt="03 Deploy Local" width="212" /></a>
  &nbsp;
  <a href="#dictionary"><img src="docs/assets/btn-dictionary.svg" alt="04 Dictionary" width="212" /></a>
</p>

<!-- LIVE TELEMETRY HUD WAVEFORM -->
<a href="https://priyammandal11073-source.github.io/SentinelX/">
  <img src="docs/assets/readme-telemetry-hud.svg" alt="SentinelX Live Telemetry Bus" width="100%" />
</a>

<p>
  <a href="https://priyammandal11073-source.github.io/SentinelX/">
    <img src="https://img.shields.io/badge/LAUNCH_INTERACTIVE_BROCHURE-LIVE_HTML_%2F_CSS_%2F_JS-790B13?style=for-the-badge&labelColor=171416&logo=googlechrome&logoColor=FFF0DC" alt="Launch Interactive Brochure" />
  </a>
</p>
<sub><strong>100% Selectable · Real Live Theme &amp; Motion Switches · Hover Physics · Auto-Tracing Event 4625 · Copy-Paste Launcher · Searchable Glossary</strong></sub>

<br />

<a href="docs/screenshots/landing-page.png">
  <img src="docs/screenshots/landing-page.png" alt="SentinelX Live Landing Page — Captured December 23, 2026" width="100%" />
</a>

</div>

<details>
<summary><strong>[◯ / ◉] INDEX // Open Interactive Monograph Directory &amp; Tech Badges</strong></summary>
<br />

<p align="center">
  <img src="https://img.shields.io/badge/EDITION-v1.0.0-790B13?style=flat-square&labelColor=171416" alt="Edition v1.0.0" />
  <img src="https://img.shields.io/badge/MODE-LOCAL--FIRST-790B13?style=flat-square&labelColor=171416" alt="Local-First" />
  <img src="https://img.shields.io/badge/AGENT-WINDOWS_11_PYTHON-171416?style=flat-square&labelColor=790B13&logo=python&logoColor=FFF0DC" alt="Python Agent" />
  <img src="https://img.shields.io/badge/API-NODE.JS_%2B_EXPRESS-171416?style=flat-square&labelColor=171416&logo=nodedotjs&logoColor=FFF0DC" alt="Node.js API" />
  <img src="https://img.shields.io/badge/ENGINE-FASTAPI-171416?style=flat-square&labelColor=790B13&logo=fastapi&logoColor=FFF0DC" alt="FastAPI" />
  <img src="https://img.shields.io/badge/VAULT-MONGODB_7.0-171416?style=flat-square&labelColor=171416&logo=mongodb&logoColor=FFF0DC" alt="MongoDB 7.0" />
  <img src="https://img.shields.io/badge/UI-REACT_18_%2B_TS-171416?style=flat-square&labelColor=790B13&logo=react&logoColor=FFF0DC" alt="React 18 + TypeScript" />
  <img src="https://img.shields.io/badge/DEPLOY-DOCKER_COMPOSE-171416?style=flat-square&labelColor=171416&logo=docker&logoColor=FFF0DC" alt="Docker Compose" />
</p>

| Chapter | Pages | Jump Link |
| :--- | :--- | :--- |
| **CHAPTER 01** · Vision &amp; Platform | `P.01–04` | [The Security Challenge](#chapter-01) |
| **CHAPTER 02** · Collection &amp; Trust | `P.05–08` | [Live Telemetry Pipeline](#chapter-02) |
| **CHAPTER 03** · Detection &amp; Architecture | `P.09–14` | [Blueprint](#chapter-03) · [Event 4625 Trace](#event-trace) · [Live Console](#live-console) · [Stack](#tech-stack) |
| **CHAPTER 04** · Identity, Setup &amp; Glossary | `P.15–20` | [Guardian Fox](#chapter-04) · [Roadmap](#roadmap) · [Quick-Start](#quick-start) · [Dictionary](#dictionary) |

</details>

<a id="chapter-01"></a>
<p align="center"><img src="docs/assets/readme-divider.svg" alt="" width="100%" /></p>

<!-- PAGE 03 // CHAPTER 01: THE SECURITY CHALLENGE -->
<div align="center">
  <a href="#chapter-02">
    <img src="docs/assets/page-01-challenge.svg" alt="Page 03 — Why Security Blind Spots Happen" width="100%" />
  </a>
</div>

<details>
<summary><strong>[◯ / ◉] P.03 // Copyable Text &amp; Plain-English Summary (Chapter 01)</strong></summary>

- **01 / Blind Spots — Trapped Clues:** Without a dedicated collector agent on Windows 11, valuable security logs stay trapped inside individual computers instead of reaching a central review point.
- **02 / Trust Gaps — Unverified Reports:** Without checking who sent each report, spoofed or noisy entries pollute the records and hide real warnings.
- **03 / Black Boxes — Hidden Mechanics:** SentinelX is an open, local-first SOC/SIEM platform you can inspect end-to-end — zero cloud upload.
- **One-Sentence Summary:** A small Python helper watches your Windows 11 computer, proves its identity with an enrolled API key, sends structured logs to a local inspection server, and displays live threats privately on your own hardware.

</details>

<a id="chapter-02"></a>
<p align="center"><img src="docs/assets/readme-divider.svg" alt="" width="100%" /></p>

<!-- PAGE 05 // CHAPTER 02: ANIMATED ECOSYSTEM PIPELINE -->
<div align="center">
  <a href="#chapter-03">
    <img src="docs/assets/readme-ecosystem.svg" alt="Page 05 — The SentinelX Ecosystem Live Pipeline" width="100%" />
  </a>
</div>

<details>
<summary><strong>[◯ / ◉] P.05 // Interactive Stage Switchboard — Inspect Code Paths &amp; Contracts</strong></summary>

| Switch | Stage | Source Path | Key Contract |
| :--- | :--- | :--- | :--- |
| `01` | **THE WATCHMAN** | `agents/windows/` | Reads Windows Event Logs (`4624`, `4625`, `4688`, `7045`) via `pywin32`, buffers in SQLite WAL (`agent_buffer.db`), encrypts keys with **Windows DPAPI**. |
| `02` | **THE ID CHECK** | `apps/api/` | Single-use enrollment tokens (`POST /api/v1/agents/tokens`), verifies `X-SentinelX-Agent-ID` / `X-SentinelX-Agent-Key`, validates via **Zod** into **CES v1.0.0**. |
| `03` | **THE INSPECTOR** | `services/detection/` | FastAPI service running YAML/JSON rules, sliding-window correlations, in-memory **IOC matching**, and suppression windows (`DEFAULT_SUPPRESSION_WINDOW_SEC=300`). |
| `04` | **THE VAULT** | MongoDB 7.0 + Socket.IO | Indexed local collections with TTL retention + real-time push alerts &amp; EPS metrics to the React 18 console. |

</details>

<a id="chapter-03"></a>
<p align="center"><img src="docs/assets/readme-divider.svg" alt="" width="100%" /></p>

<!-- PAGE 10 // INTERACTIVE MERMAID SYSTEM ARCHITECTURE -->
<details open>
<summary><strong>[◉ / ◯] P.10 // INTERACTIVE BLUEPRINT — System Architecture Diagram (Zoom / Pan / Fullscreen)</strong></summary>

```mermaid
flowchart TD
    subgraph Endpoint["LAYER 01 // Monitored Windows 11 Endpoint"]
        WIN["Windows Event Log API<br/>(4624 / 4625 / 4688 / 7045)"]
        AGENT["Python Endpoint Agent<br/>(SQLite WAL Spool + DPAPI Credentials)"]
        WIN --> AGENT
    end

    subgraph Presentation["PRESENTATION // React 18 + Vite (Port 5173 / 80 / 8088)"]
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

</details>

<a id="event-trace"></a>

<!-- PAGE 12 // FAILED LOGIN END-TO-END TRACE -->
<div align="center">
  <a href="#live-console">
    <img src="docs/assets/page-02-trace.svg" alt="Page 12 — A Failed Login, Traced End-to-End (Event ID 4625)" width="100%" />
  </a>
</div>

<details>
<summary><strong>[◯ / ◉] P.12 // Copyable JSON Payloads — Event ID 4625 Trace</strong></summary>

```json
// POST /api/v1/events/ingest  (Headers: X-SentinelX-Agent-ID, X-SentinelX-Agent-Key)
{
  "host": "WIN11-LAB-01",
  "event_id": 4625,
  "source": "windows_security",
  "account": "analyst_local",
  "schema": "CES-1.0.0",
  "ts": "2026-12-23T01:17Z"
}
```

```json
// Resulting Detection Alert (stored in local MongoDB + pushed via Socket.IO)
{
  "rule_id": "WIN-BRUTE-FORCE-001",
  "mitre": "T1110",
  "severity": "HIGH",
  "host": "WIN11-LAB-01",
  "stored_local": true
}
```

</details>

<a id="live-console"></a>
<p align="center"><img src="docs/assets/readme-divider.svg" alt="" width="100%" /></p>

<!-- PAGE 13 // LIVE OPERATIONS EXPERIENCE (FRESH CAPTURES: DEC 23, 2026 01:17 IST) -->
<details open>
<summary><strong>[◉ / ◯] P.13 // LIVE OPERATIONS CONSOLE — Fresh App Captures (Dec 23, 2026 · 01:17 IST · Zero PDF Images)</strong></summary>
<br />
<div align="center">
  <a href="docs/screenshots/soc-dashboard.png">
    <img src="docs/screenshots/soc-dashboard.png" alt="SentinelX Security Operations Console" width="100%" />
  </a>
</div>
<br />
<table>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/screenshots/login-page.png"><img src="docs/screenshots/login-page.png" alt="Operator Sign-In" /></a>
      <br /><sub><strong><code>/login</code></strong> — Argon2id · WebAuthn Passkeys · Google · GitHub SSO</sub>
    </td>
    <td width="50%" valign="top">
      <a href="docs/screenshots/endpoints-inventory.png"><img src="docs/screenshots/endpoints-inventory.png" alt="Endpoint Inventory" /></a>
      <br /><sub><strong><code>/endpoints</code></strong> — Enrolled Fleet Telemetry &amp; Health</sub>
    </td>
  </tr>
</table>
</details>

<details>
<summary><strong>[◯ / ◉] P.13B // Toggle More Live Views — Alerts · Incidents · Hunting · Threat Intel · MITRE</strong></summary>
<br />
<table>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/screenshots/alerts-management.png"><img src="docs/screenshots/alerts-management.png" alt="Alerts Management" /></a>
      <br /><sub><strong><code>/alerts</code></strong> — Triaged Detection Queue &amp; MITRE Mapping</sub>
    </td>
    <td width="50%" valign="top">
      <a href="docs/screenshots/incidents-management.png"><img src="docs/screenshots/incidents-management.png" alt="Incident Management" /></a>
      <br /><sub><strong><code>/incidents</code></strong> — P1–P4 Case Management &amp; Containment</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/screenshots/events-hunting.png"><img src="docs/screenshots/events-hunting.png" alt="Threat Hunting" /></a>
      <br /><sub><strong><code>/events</code></strong> — Multi-Field CES Threat Hunting Query Builder</sub>
    </td>
    <td width="50%" valign="top">
      <a href="docs/screenshots/threat-intelligence.png"><img src="docs/screenshots/threat-intelligence.png" alt="Threat Intelligence" /></a>
      <br /><sub><strong><code>/threat-intel</code></strong> — Offline-First IOC Lookup &amp; Local Feeds</sub>
    </td>
  </tr>
  <tr>
    <td colspan="2" align="center">
      <a href="docs/screenshots/mitre-attack.png"><img src="docs/screenshots/mitre-attack.png" alt="MITRE ATT&CK Matrix" width="80%" /></a>
      <br /><sub><strong><code>/mitre-attack</code></strong> — Bundled Offline Enterprise Matrix &amp; Coverage</sub>
    </td>
  </tr>
</table>
</details>

<a id="tech-stack"></a>
<p align="center"><img src="docs/assets/readme-divider.svg" alt="" width="100%" /></p>

<!-- PAGE 14 // TECHNOLOGY STACK (NO JARGON) -->
<div align="center">
  <a href="#chapter-04">
    <img src="docs/assets/page-03-stack.svg" alt="Page 14 — Six Tools, Zero Bloat" width="100%" />
  </a>
</div>

<a id="chapter-04"></a>
<p align="center"><img src="docs/assets/readme-divider.svg" alt="" width="100%" /></p>

<!-- PAGE 15 // THE GUARDIAN FOX IDENTITY -->
<div align="center">
  <a href="#roadmap">
    <img src="docs/assets/readme-palette.svg" alt="Page 15 — The Guardian Fox Brand Palette" width="100%" />
  </a>
</div>

<a id="roadmap"></a>

<!-- PAGE 16-17 // PHILOSOPHY & ROADMAP -->
<div align="center">
  <a href="#quick-start">
    <img src="docs/assets/page-04-principles.svg" alt="Page 17 — Why Local-First Matters & Transparent Roadmap" width="100%" />
  </a>
</div>

<a id="quick-start"></a>
<p align="center"><img src="docs/assets/readme-divider.svg" alt="" width="100%" /></p>

<!-- PAGE 18 // INTERACTIVE QUICK-START LAUNCHER -->
<details open>
<summary><strong>[◉ / ◯] P.18 // LAUNCHER · MODE A — Docker Compose (Full Stack in 3 Commands)</strong></summary>

```bash
git clone https://github.com/priyammandal11073-source/SentinelX.git
cd SentinelX
cp .env.example .env                                   # PowerShell: Copy-Item .env.example .env
docker compose up -d --build
docker compose exec sentinelx-api npm run db:seed
docker compose exec sentinelx-api npm run db:indexes
```

<sub>Verify health: <code>.\scripts\healthcheck.ps1</code> (Windows) · <code>./scripts/healthcheck.sh</code> (Linux/macOS)</sub>
</details>

<details>
<summary><strong>[◯ / ◉] P.18 // LAUNCHER · MODE B — Native Local Development</strong></summary>

```bash
npm run docker:db:up && npm install
npm run db:seed && npm run db:indexes
npm run dev                                            # API (:3000) + Web (:5173)
```

```powershell
# Separate terminal — Python Detection Engine (:8000)
cd services/detection && python -m venv .venv && .\.venv\Scripts\Activate.ps1
pip install -r requirements.txt && .\.venv\Scripts\uvicorn app.main:app --reload --port 8000
```
</details>

<details>
<summary><strong>[◯ / ◉] P.18 // LAUNCHER · MODE C — Windows 11 Endpoint Agent</strong></summary>

```powershell
# Run in Administrator PowerShell
cd agents/windows && py -m venv .venv && .\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python -m sentinelx_agent enroll --token <YOUR_ENROLLMENT_TOKEN> --gateway http://127.0.0.1:3000
python -m sentinelx_agent run
```
</details>

<details>
<summary><strong>[◯ / ◉] P.18 // Service URLs, Default Dev Login &amp; Security Hygiene</strong></summary>

| Service | Docker URL | Native Dev URL |
| :--- | :--- | :--- |
| **Web SOC Console** | `http://localhost` *(or configured `WEB_PORT`)* | `http://localhost:5173` |
| **Core REST API** | `http://localhost:3000/api/v1` | `http://localhost:3000/api/v1` |
| **Detection Engine Docs** | `http://localhost:8000/docs` | `http://localhost:8000/docs` |

> Default seeded dev login: `admin` / `admin@sentinelx.local` · `AdminP@ssw0rd2026!`. Replace all secrets in `.env` (`JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `COOKIE_SECRET`, `SETTINGS_ENCRYPTION_KEY`, `INTERNAL_SERVICE_KEY`, `MONGO_INITDB_ROOT_PASSWORD`) before exposing on any shared network.
</details>

<a id="dictionary"></a>
<details>
<summary><strong>[◯ / ◉] P.19 // No-Jargon Security Dictionary &amp; Repository Tree</strong></summary>

| Term | Plain-English Meaning |
| :--- | :--- |
| **SOC &amp; SIEM** | A security control room (**SOC**) and the software (**SIEM**) that collects computer logs into one central place. |
| **Endpoint &amp; Agent** | An **endpoint** is an everyday computer; an **agent** is the small helper program that reads its security diary. |
| **Security Event / Alert / Incident** | An **event** is one recorded action; an **alert** is a suspicious-pattern warning; an **incident** is a formal case. |
| **IOC &amp; MITRE ATT&amp;CK** | **IOCs** are known-bad IPs/domains/hashes; **MITRE ATT&amp;CK** catalogs common attacker techniques. |
| **Local-First** | Running privately on your own hardware instead of a third-party cloud. |

```text
SentinelX/
├── apps/web/              # React 18 + Vite + TypeScript SOC console
├── apps/api/              # Node.js + Express + Zod REST API & ingestion gateway
├── services/detection/    # Python FastAPI detection, correlation & IOC engine
├── agents/windows/        # Windows 11 Python agent (pywin32, SQLite WAL, DPAPI)
├── docs/assets/           # Animated Ligne Claire PDF-spread SVGs & buttons
└── docs/screenshots/      # Fresh live app captures (Dec 23, 2026 · 01:17 IST)
```

- **Creator:** Priyam Mandal · [github.com/priyammandal11073-source/SentinelX](https://github.com/priyammandal11073-source/SentinelX)
- **License:** All Rights Reserved (no open-source license selected yet).

</details>

<!-- PAGE 20 // BACK COVER FOOTER -->
<div align="center">
  <br />
  <a href="#chapter-01">
    <img src="docs/assets/readme-footer.svg" alt="Page 20 — Vigilance Engineered from the Ground Up" width="100%" />
  </a>
</div>
