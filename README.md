<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="apps/web/public/branding/logo-icon-light.svg" />
  <source media="(prefers-color-scheme: light)" srcset="apps/web/public/branding/logo-icon.svg" />
  <img alt="SentinelX" src="apps/web/public/branding/logo-icon-light.svg" width="84" height="84" />
</picture>

# SentinelX

**Local-first SOC & SIEM platform for Windows endpoint telemetry, real-time detection, and incident response.**

<p>
  <img src="https://img.shields.io/badge/v1.0.0-790B13?style=flat-square" alt="Version 1.0.0" />
  <img src="https://img.shields.io/badge/React_18-20232A?style=flat-square&logo=react&logoColor=61DAFB" alt="React 18" />
  <img src="https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Node.js-339933?style=flat-square&logo=nodedotjs&logoColor=white" alt="Node.js" />
  <img src="https://img.shields.io/badge/FastAPI-009688?style=flat-square&logo=fastapi&logoColor=white" alt="FastAPI" />
  <img src="https://img.shields.io/badge/MongoDB_7.0-47A248?style=flat-square&logo=mongodb&logoColor=white" alt="MongoDB" />
  <img src="https://img.shields.io/badge/Docker-2496ED?style=flat-square&logo=docker&logoColor=white" alt="Docker" />
</p>

<p>
  <a href="https://priyammandal11073-source.github.io/SentinelX/">Interactive Brochure</a> &nbsp;·&nbsp;
  <a href="#showcase">Showcase</a> &nbsp;·&nbsp;
  <a href="#architecture">Architecture</a> &nbsp;·&nbsp;
  <a href="#quick-start">Quick Start</a> &nbsp;·&nbsp;
  <a href="#tech-stack">Stack</a>
</p>

<br />

<a href="docs/screenshots/soc-dashboard.png">
  <img src="docs/screenshots/soc-dashboard.png" alt="SentinelX Security Operations Console" width="100%" />
</a>

<sub><strong>Security Operations Console (<code>/dashboard</code>)</strong> — Live alerts, active incidents, monitored endpoints, threat curve, and MITRE ATT&amp;CK summary.</sub>

</div>

---

## Showcase

Fresh captures from the live app (`apps/web`), taken **December 23, 2026**.

### Landing & Operator Access

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/screenshots/landing-page.png">
        <img src="docs/screenshots/landing-page.png" alt="SentinelX Landing Page" />
      </a>
      <br />
      <strong>Landing Page</strong> (<code>/</code>)<br />
      <sub>Local-first overview and quick entry into the SOC console.</sub>
    </td>
    <td width="50%" valign="top">
      <a href="docs/screenshots/login-page.png">
        <img src="docs/screenshots/login-page.png" alt="SentinelX Operator Sign In" />
      </a>
      <br />
      <strong>Operator Sign-In</strong> (<code>/login</code>)<br />
      <sub>Argon2id credentials, WebAuthn Passkeys, Google, and GitHub SSO.</sub>
    </td>
  </tr>
</table>

### Detection & Response

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/screenshots/alerts-management.png">
        <img src="docs/screenshots/alerts-management.png" alt="SentinelX Alerts Management" />
      </a>
      <br />
      <strong>Alerts Management</strong> (<code>/alerts</code>)<br />
      <sub>Severity-ranked detection queue with confidence scores and MITRE IDs.</sub>
    </td>
    <td width="50%" valign="top">
      <a href="docs/screenshots/incidents-management.png">
        <img src="docs/screenshots/incidents-management.png" alt="SentinelX Incident Management" />
      </a>
      <br />
      <strong>Incident Management</strong> (<code>/incidents</code>)<br />
      <sub>P1–P4 case tracking, linked alerts, ownership, and containment.</sub>
    </td>
  </tr>
</table>

### Investigation, Fleet & Intelligence

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/screenshots/endpoints-inventory.png">
        <img src="docs/screenshots/endpoints-inventory.png" alt="SentinelX Endpoint Inventory" />
      </a>
      <br />
      <strong>Endpoint Inventory</strong> (<code>/endpoints</code>)<br />
      <sub>Enrolled Windows hosts, connectivity state, CPU/RAM, and alert counts.</sub>
    </td>
    <td width="50%" valign="top">
      <a href="docs/screenshots/events-hunting.png">
        <img src="docs/screenshots/events-hunting.png" alt="SentinelX Threat Hunting" />
      </a>
      <br />
      <strong>Threat Hunting</strong> (<code>/events</code>)<br />
      <sub>Multi-field query builder over normalized Common Event Schema logs.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/screenshots/threat-intelligence.png">
        <img src="docs/screenshots/threat-intelligence.png" alt="SentinelX Threat Intelligence" />
      </a>
      <br />
      <strong>Threat Intelligence</strong> (<code>/threat-intel</code>)<br />
      <sub>Offline-first IOC lookup and local feed imports (CSV, JSON, STIX 2.1).</sub>
    </td>
    <td width="50%" valign="top">
      <a href="docs/screenshots/mitre-attack.png">
        <img src="docs/screenshots/mitre-attack.png" alt="SentinelX MITRE ATT&CK Matrix" />
      </a>
      <br />
      <strong>MITRE ATT&amp;CK Matrix</strong> (<code>/mitre-attack</code>)<br />
      <sub>Bundled offline technique matrix mapped to rules and live alert hits.</sub>
    </td>
  </tr>
</table>

---

## Architecture

SentinelX runs end-to-end on your own hardware with no cloud dependency:

```mermaid
flowchart LR
    A["Windows 11<br/>Event Logs"] --> B["Python Agent<br/>SQLite WAL + DPAPI"]
    B -->|"API Key + JSON"| C["Node.js / Express<br/>Zod Validation"]
    C --> D[("MongoDB 7.0<br/>Local Vault")]
    C --> E["FastAPI Engine<br/>Rules + IOCs"]
    E -->|"Socket.IO"| F["React 18<br/>SOC Console"]
```

- **Endpoint Agent (`agents/windows`):** Collects Windows events (`4624`, `4625`, `4688`, `7045`), buffers offline in SQLite WAL, and protects credentials with Windows DPAPI.
- **Ingestion API (`apps/api`):** Validates agent keys and Zod schemas, normalizes logs into CES v1.0.0, and handles RBAC, Argon2id auth, MFA, Passkeys, and audit logs.
- **Detection Engine (`services/detection`):** Evaluates YAML/JSON rules, sliding-window correlations, and in-memory IOC matches with alert suppression.
- **SOC Console (`apps/web`):** 14 modules covering Dashboard, Alerts, Incidents, Events, Endpoints, Log Sources, Threat Intel, MITRE ATT&CK, Detection Rules, Playbooks, Reports, Admin, UI Audit, and Settings.

---

## Quick Start

### Docker Compose (Recommended)

```bash
git clone https://github.com/priyammandal11073-source/SentinelX.git
cd SentinelX
cp .env.example .env                    # PowerShell: Copy-Item .env.example .env

docker compose up -d --build
docker compose exec sentinelx-api npm run db:seed
docker compose exec sentinelx-api npm run db:indexes
```

<details>
<summary>Native local development &amp; Windows agent setup</summary>

```bash
# 1. Start MongoDB & install dependencies
npm run docker:db:up && npm install
npm run db:seed && npm run db:indexes

# 2. Run API (:3000) and Web (:5173)
npm run dev
```

```powershell
# 3. Run Detection Engine (:8000)
cd services/detection
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
.\.venv\Scripts\uvicorn app.main:app --reload --port 8000
```

```powershell
# 4. (Optional) Enroll Windows 11 Agent in Administrator PowerShell
cd agents/windows
py -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python -m sentinelx_agent enroll --token <YOUR_TOKEN> --gateway http://127.0.0.1:3000
python -m sentinelx_agent run
```

</details>

| Service | Docker URL | Dev URL |
| :--- | :--- | :--- |
| **Web Console** | `http://localhost` *(or `WEB_PORT`)* | `http://localhost:5173` |
| **REST API** | `http://localhost:3000/api/v1` | `http://localhost:3000/api/v1` |
| **Detection Docs** | `http://localhost:8000/docs` | `http://localhost:8000/docs` |

> **Default dev login:** `admin` / `admin@sentinelx.local` · `AdminP@ssw0rd2026!`. Replace all secrets in `.env` and rotate the admin password before exposing SentinelX on a shared network.

---

## Tech Stack

| Layer | Stack |
| :--- | :--- |
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS, Motion, Three.js, Socket.IO |
| **Backend API** | Node.js, Express 4, TypeScript, Zod, Argon2id, JWT, WebAuthn, TOTP |
| **Detection** | Python 3.11+, FastAPI, Pydantic, PyYAML, Motor/PyMongo |
| **Agent** | Python, `pywin32`, `psutil`, SQLite (WAL), Windows DPAPI |
| **Database & Ops** | MongoDB 7.0, Mongoose 8, Docker Compose, Nginx |

---

## Project Structure

```text
SentinelX/
├── apps/web/              # React 18 + Vite + TypeScript SOC console
├── apps/api/              # Node.js + Express + Zod API & ingestion gateway
├── services/detection/    # Python FastAPI detection & correlation engine
├── agents/windows/        # Windows 11 Python telemetry agent
├── docker/                # MongoDB init scripts & container assets
├── docs/                  # Architecture docs, interactive brochure & screenshots
└── docker-compose.yml     # Full-stack container orchestration
```

---

## License & Author

- **Author:** Priyam Mandal — [github.com/priyammandal11073-source/SentinelX](https://github.com/priyammandal11073-source/SentinelX)
- **Interactive Brochure:** [priyammandal11073-source.github.io/SentinelX](https://priyammandal11073-source.github.io/SentinelX/)
- **License:** All Rights Reserved (no open-source license selected yet).
