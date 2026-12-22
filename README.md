<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="apps/web/public/branding/logo-icon-light.svg" />
  <source media="(prefers-color-scheme: light)" srcset="apps/web/public/branding/logo-icon.svg" />
  <img alt="SentinelX" src="apps/web/public/branding/logo-icon-light.svg" width="84" height="84" />
</picture>

# SentinelX

**Think of SentinelX as a smart home-security system — except for computers.**

*It watches Windows laptops and desktops in the background, spots suspicious behavior early, and gives your team one clear control room to check what happened and fix it — all privately on your own hardware.*

<p>
  <img src="https://img.shields.io/badge/v1.0.0-790B13?style=flat-square" alt="Version 1.0.0" />
  <img src="https://img.shields.io/badge/16_Pages-Dark_%26_Light-171416?style=flat-square" alt="16 Pages in Dark and Light Mode" />
  <img src="https://img.shields.io/badge/Local--First-Zero_Cloud-22C55E?style=flat-square" alt="Local First" />
  <img src="https://img.shields.io/badge/React_18-20232A?style=flat-square&logo=react&logoColor=61DAFB" alt="React 18" />
  <img src="https://img.shields.io/badge/Node.js-339933?style=flat-square&logo=nodedotjs&logoColor=white" alt="Node.js" />
  <img src="https://img.shields.io/badge/FastAPI-009688?style=flat-square&logo=fastapi&logoColor=white" alt="FastAPI" />
  <img src="https://img.shields.io/badge/MongoDB_7.0-47A248?style=flat-square&logo=mongodb&logoColor=white" alt="MongoDB" />
  <img src="https://img.shields.io/badge/Docker-2496ED?style=flat-square&logo=docker&logoColor=white" alt="Docker" />
</p>

<p>
  <a href="https://priyammandal11073-source.github.io/SentinelX/">Interactive Brochure</a> &nbsp;·&nbsp;
  <a href="#explore-every-page-dark--light">All 16 Pages</a> &nbsp;·&nbsp;
  <a href="#how-it-all-fits-together">How It Works</a> &nbsp;·&nbsp;
  <a href="#quick-start">Quick Start</a> &nbsp;·&nbsp;
  <a href="#plain-english-glossary">Glossary</a>
</p>

</div>

---

## Table of Contents

- [What Does SentinelX Do? (In Plain English)](#what-does-sentinelx-do-in-plain-english)
- [Explore Every Page (Dark & Light)](#explore-every-page-dark--light)
  - [1. Landing Page (`/`)](#1-landing-page)
  - [2. Sign-In & Registration Page (`/login`)](#2-sign-in--registration-page)
  - [3. Security Operations Console / Dashboard (`/dashboard`)](#3-security-operations-console-dashboard)
  - [4. Alerts Management (`/alerts`)](#4-alerts-management)
  - [5. Incident Management (`/incidents`)](#5-incident-management)
  - [6. Events & Threat Hunting (`/events`)](#6-events--threat-hunting)
  - [7. Endpoint Inventory (`/endpoints`)](#7-endpoint-inventory)
  - [8. Log Sources & Agent Setup (`/log-sources`)](#8-log-sources--agent-setup)
  - [9. Threat Intelligence (`/threat-intel`)](#9-threat-intelligence)
  - [10. MITRE ATT&CK Matrix (`/mitre-attack`)](#10-mitre-attck-matrix)
  - [11. Detection Rules (`/detection-rules`)](#11-detection-rules)
  - [12. Response Playbooks (`/playbooks`)](#12-response-playbooks)
  - [13. Reports & Compliance (`/reports`)](#13-reports--compliance)
  - [14. System Administration (`/admin`)](#14-system-administration)
  - [15. UI Audit & Repair (`/ui-audit`)](#15-ui-audit--repair)
  - [16. Settings & Account Security (`/settings`)](#16-settings--account-security)
- [How It All Fits Together](#how-it-all-fits-together)
- [Quick Start](#quick-start)
- [Plain-English Glossary](#plain-english-glossary)
- [Tech Stack & Project Structure](#tech-stack--project-structure)
- [License & Author](#license--author)

---

## What Does SentinelX Do? (In Plain English)

Every computer quietly keeps a diary of what happens on it — *who logged in, who typed the wrong password, what apps opened, and what background services started.* Normally, those diaries stay hidden inside each individual computer. If someone breaks into a laptop, nobody notices until it's too late.

**SentinelX solves that in three simple steps:**
1. **A quiet helper program** sits on each Windows computer and sends copies of important diary entries to your private SentinelX server.
2. **A smart checker** automatically spots patterns that look like trouble (like someone guessing a password 5 times in a row, or a computer talking to a known-bad website).
3. **One clean web app** shows everything in **both Dark Mode (Obsidian)** and **Light Mode (Warm Ivory)** — so anyone on the team can see what happened and take action without digging through confusing text logs.

> **Why "local-first"?** Unlike cloud security tools that upload your private data to another company's servers, SentinelX runs entirely on your own computer or private network. Nothing leaves your machine.

---

## Explore Every Page (Dark & Light)

Every screenshot below is a **fresh full-page long capture** taken **December 23, 2026** directly from the live latest application (`apps/web`). Click any image to open it full-size!

---

### 1. Landing Page

**Route:** `/` &nbsp;·&nbsp; **Source:** `apps/web/src/pages/LandingPage.tsx`

**In plain English:** This is the front door of SentinelX — the welcome page anyone sees before logging in. It explains what SentinelX does in friendly language, lets visitors preview the security console, switch between Dark and Light themes, and jump straight to the Sign-In screen.

**What you can do here:**
- Browse an overview of the platform, its 14 security modules, and how it keeps data private.
- Toggle between **Dark Mode** and **Light Mode** right from the top navigation bar.
- Click **Sign in** to enter the working control room.

<table>
  <tr>
    <th width="50%">Dark Mode (Obsidian)</th>
    <th width="50%">Light Mode (Warm Ivory)</th>
  </tr>
  <tr>
    <td valign="top"><a href="docs/screenshots/dark/landing.png"><img src="docs/screenshots/dark/landing.png" alt="Landing Page — Dark Mode" /></a></td>
    <td valign="top"><a href="docs/screenshots/light/landing.png"><img src="docs/screenshots/light/landing.png" alt="Landing Page — Light Mode" /></a></td>
  </tr>
</table>

---

### 2. Sign-In & Registration Page

**Route:** `/login` &nbsp;·&nbsp; **Source:** `apps/web/src/pages/LoginPage.tsx`

**In plain English:** This is the locked reception desk that makes sure only authorized people can view your security data. Just like a bank app, it lets you log in with a password, a fingerprint/face passkey, or a connected Google/GitHub account.

**What you can do here:**
- Switch between **Sign in** and **Create account**.
- Log in with email/username & password, a **Passkey** (like Windows Hello or a security key), **Google**, or **GitHub** (when enabled).
- Recover a forgotten password, toggle **Keep session active**, or switch Dark/Light mode at the top.

<table>
  <tr>
    <th width="50%">Dark Mode (Obsidian)</th>
    <th width="50%">Light Mode (Warm Ivory)</th>
  </tr>
  <tr>
    <td valign="top"><a href="docs/screenshots/dark/login.png"><img src="docs/screenshots/dark/login.png" alt="Sign-In Page — Dark Mode" /></a></td>
    <td valign="top"><a href="docs/screenshots/light/login.png"><img src="docs/screenshots/light/login.png" alt="Sign-In Page — Light Mode" /></a></td>
  </tr>
</table>

---

### 3. Security Operations Console (Dashboard)

**Route:** `/dashboard` &nbsp;·&nbsp; **Source:** `apps/web/src/pages/DashboardPage.tsx`

**In plain English:** This is the main **security guard's TV wall**. Instead of clicking through ten different menus, one glance tells you: *Are my computers healthy? How many warnings popped up today? Which laptop needs attention first?*

**What you can do here:**
- Change the time window (`1h`, `6h`, `24h`, `7d`, `30d`) to zoom into recent or monthly activity.
- Read the 4 big summary cards: **Total Alerts** (warnings), **Active Incidents** (open investigations), **Monitored Endpoints** (computers watched), and **System Health** (how smoothly logs are flowing).
- Check the **Top Affected Endpoints** list to immediately spot the computer with the most trouble.
- Review the **MITRE ATT&CK Coverage** ring, **Alert Severity Breakdown** chart, **Recent Activity Stream**, and **Active Incidents & Triage Queue**.
- Press `Ctrl + K` anytime to jump quickly to any page, or click **`+ New Incident`** to open a new case right away.

<table>
  <tr>
    <th width="50%">Dark Mode (Obsidian)</th>
    <th width="50%">Light Mode (Warm Ivory)</th>
  </tr>
  <tr>
    <td valign="top"><a href="docs/screenshots/dark/dashboard.png"><img src="docs/screenshots/dark/dashboard.png" alt="Dashboard — Dark Mode" /></a></td>
    <td valign="top"><a href="docs/screenshots/light/dashboard.png"><img src="docs/screenshots/light/dashboard.png" alt="Dashboard — Light Mode" /></a></td>
  </tr>
</table>

---

### 4. Alerts Management

**Route:** `/alerts` &nbsp;·&nbsp; **Source:** `apps/web/src/pages/AlertsPage.tsx`

**In plain English:** Think of this page as your **security warning inbox**. Whenever SentinelX notices something fishy (like repeated wrong passwords or a strange program running), it drops a warning here sorted by how urgent it is — just like urgent emails at the top of your inbox.

**What you can do here:**
- Search warnings by keyword, computer name, user account, or IP address.
- Filter by urgency (**Critical**, **High**, **Medium**, **Low**, **Informational**), status, person handling it, or attack technique.
- Click any warning to read *why* it fired, see how confident SentinelX is, mark it as **Investigating**, **Resolved**, or **False Positive** (harmless alarm), or escalate it into a formal **Incident**.

<table>
  <tr>
    <th width="50%">Dark Mode (Obsidian)</th>
    <th width="50%">Light Mode (Warm Ivory)</th>
  </tr>
  <tr>
    <td valign="top"><a href="docs/screenshots/dark/alerts.png"><img src="docs/screenshots/dark/alerts.png" alt="Alerts Management — Dark Mode" /></a></td>
    <td valign="top"><a href="docs/screenshots/light/alerts.png"><img src="docs/screenshots/light/alerts.png" alt="Alerts Management — Light Mode" /></a></td>
  </tr>
</table>

---

### 5. Incident Management

**Route:** `/incidents` &nbsp;·&nbsp; **Source:** `apps/web/src/pages/IncidentsPage.tsx`

**In plain English:** If **Alerts** are single smoke alarms going off, **Incidents** are the full **detective case folders**. When several warnings belong to the same real problem, you group them into one case so the whole team can track what happened, who's fixing it, and whether the threat is contained.

**What you can do here:**
- See summary counts for **Total Incidents**, **Critical & P1 Incidents** (emergencies), **Under Investigation**, and **Threats Contained**.
- Click **Declare incident** to open a new case folder and attach related alerts to it.
- Inside a case folder, explore the **Unified Timeline**, **Process Tree**, **Relationship Graph**, **Evidence Locker**, and **Findings Report**.
- Close a case cleanly with a clear outcome (*True Positive*, *Benign Suspicious*, or *False Positive*).

<table>
  <tr>
    <th width="50%">Dark Mode (Obsidian)</th>
    <th width="50%">Light Mode (Warm Ivory)</th>
  </tr>
  <tr>
    <td valign="top"><a href="docs/screenshots/dark/incidents.png"><img src="docs/screenshots/dark/incidents.png" alt="Incident Management — Dark Mode" /></a></td>
    <td valign="top"><a href="docs/screenshots/light/incidents.png"><img src="docs/screenshots/light/incidents.png" alt="Incident Management — Light Mode" /></a></td>
  </tr>
</table>

---

### 6. Events & Threat Hunting

**Route:** `/events` &nbsp;·&nbsp; **Source:** `apps/web/src/pages/EventsPage.tsx`

**In plain English:** This is a **super-fast search engine for everything your computers have been doing**. Instead of waiting for an alarm to go off, a security investigator can ask questions like: *"Show me every computer that ran PowerShell in the last 24 hours."*

**What you can do here:**
- Build plain-English search filters with **AND (Match All)** or **OR (Match Any)** rules — no coding required.
- Pick a time window and click **Run Hunt Query** to get matching records in milliseconds.
- Save your favorite searches under **Saved Hunts** so you can re-run them anytime.
- Click any result to inspect the full details of that single computer action.

<table>
  <tr>
    <th width="50%">Dark Mode (Obsidian)</th>
    <th width="50%">Light Mode (Warm Ivory)</th>
  </tr>
  <tr>
    <td valign="top"><a href="docs/screenshots/dark/events.png"><img src="docs/screenshots/dark/events.png" alt="Events & Threat Hunting — Dark Mode" /></a></td>
    <td valign="top"><a href="docs/screenshots/light/events.png"><img src="docs/screenshots/light/events.png" alt="Events & Threat Hunting — Light Mode" /></a></td>
  </tr>
</table>

---

### 7. Endpoint Inventory

**Route:** `/endpoints` &nbsp;·&nbsp; **Source:** `apps/web/src/pages/EndpointsPage.tsx`

**In plain English:** This is the **attendance sheet for all your computers**. At a glance, you can see every laptop, desktop, and server connected to SentinelX — whether it's online or offline, how hard its CPU/memory is working, and how many warnings it has triggered.

**What you can do here:**
- Check how many computers are **Online**, **Degraded** (slow/having trouble), **Offline**, or **Disabled**.
- Filter by computer name, operating system (Windows / Linux), or online status.
- Click any computer to view its full health details and recent activity, or pause/manage it when needed.

<table>
  <tr>
    <th width="50%">Dark Mode (Obsidian)</th>
    <th width="50%">Light Mode (Warm Ivory)</th>
  </tr>
  <tr>
    <td valign="top"><a href="docs/screenshots/dark/endpoints.png"><img src="docs/screenshots/dark/endpoints.png" alt="Endpoint Inventory — Dark Mode" /></a></td>
    <td valign="top"><a href="docs/screenshots/light/endpoints.png"><img src="docs/screenshots/light/endpoints.png" alt="Endpoint Inventory — Light Mode" /></a></td>
  </tr>
</table>

---

### 8. Log Sources & Agent Setup

**Route:** `/log-sources` &nbsp;·&nbsp; **Source:** `apps/web/src/pages/LogSourcesPage.tsx`

**In plain English:** This is the **doorbell & camera pairing screen**. Whenever you want SentinelX to start watching a brand-new computer, you come here to create a safe one-time setup code and check that data feeds are flowing smoothly.

**What you can do here:**
- Click **Add Source** to open a guided wizard that generates a secure, single-use enrollment token for a new Windows computer.
- Check how many messages per second (EPS) are arriving and how many events were collected in the last 24 hours.
- Pause, edit, inspect, or remove any data feed that's no longer needed.

<table>
  <tr>
    <th width="50%">Dark Mode (Obsidian)</th>
    <th width="50%">Light Mode (Warm Ivory)</th>
  </tr>
  <tr>
    <td valign="top"><a href="docs/screenshots/dark/log-sources.png"><img src="docs/screenshots/dark/log-sources.png" alt="Log Sources — Dark Mode" /></a></td>
    <td valign="top"><a href="docs/screenshots/light/log-sources.png"><img src="docs/screenshots/light/log-sources.png" alt="Log Sources — Light Mode" /></a></td>
  </tr>
</table>

---

### 9. Threat Intelligence

**Route:** `/threat-intel` &nbsp;·&nbsp; **Source:** `apps/web/src/pages/ThreatIntelPage.tsx`

**In plain English:** Think of this as SentinelX's **wanted poster board**. It keeps a list of known-bad internet addresses, suspicious websites, and dangerous file fingerprints so SentinelX can immediately spot if any of your computers touches something dangerous.

**What you can do here:**
- Type or paste any IP address, website name, filename, or file hash into the **Instant Lookup** bar to check if it's already known to be bad.
- Add your own indicators or import offline threat lists (**CSV**, **JSON**, or **STIX 2.1**).
- Export your list or view **Recent Enrichments** to see where known threats matched your computer activity.

<table>
  <tr>
    <th width="50%">Dark Mode (Obsidian)</th>
    <th width="50%">Light Mode (Warm Ivory)</th>
  </tr>
  <tr>
    <td valign="top"><a href="docs/screenshots/dark/threat-intel.png"><img src="docs/screenshots/dark/threat-intel.png" alt="Threat Intelligence — Dark Mode" /></a></td>
    <td valign="top"><a href="docs/screenshots/light/threat-intel.png"><img src="docs/screenshots/light/threat-intel.png" alt="Threat Intelligence — Light Mode" /></a></td>
  </tr>
</table>

---

### 10. MITRE ATT&CK Matrix

**Route:** `/mitre-attack` &nbsp;·&nbsp; **Source:** `apps/web/src/pages/MitreAttackPage.tsx`

**In plain English:** Imagine a **checklist of every trick burglars like to use** (picking locks, sneaking through a window, cutting the alarm). Security experts worldwide use a shared list called **MITRE ATT&CK**. This page colors in which attacker tricks SentinelX is already watching for, which ones triggered warnings, and where your blind spots are.

**What you can do here:**
- Check your overall **Matrix Coverage Rate** percentage at a glance.
- Filter by **All**, **Active Alerts**, **Covered**, or **Uncovered** to see what's protected and what needs more rules.
- Click any technique card (like *PowerShell* or *Valid Accounts*) to read what it means in plain English and see which rules guard against it.

<table>
  <tr>
    <th width="50%">Dark Mode (Obsidian)</th>
    <th width="50%">Light Mode (Warm Ivory)</th>
  </tr>
  <tr>
    <td valign="top"><a href="docs/screenshots/dark/mitre-attack.png"><img src="docs/screenshots/dark/mitre-attack.png" alt="MITRE ATT&CK Matrix — Dark Mode" /></a></td>
    <td valign="top"><a href="docs/screenshots/light/mitre-attack.png"><img src="docs/screenshots/light/mitre-attack.png" alt="MITRE ATT&CK Matrix — Light Mode" /></a></td>
  </tr>
</table>

---

### 11. Detection Rules

**Route:** `/detection-rules` &nbsp;·&nbsp; **Source:** `apps/web/src/pages/DetectionRulesPage.tsx`

**In plain English:** These are the **actual recipes SentinelX uses to spot trouble** (for example: *"If someone fails a password 5 times in 1 minute, raise a High alert"*). Nothing is a secret black box — you can read, turn on/off, test, or write your own rules right here.

**What you can do here:**
- Filter rules by severity, on/off status, or type (single event vs pattern over time).
- Toggle any rule **Enabled** or **Disabled** with one click.
- Edit a rule or run a safe **Test** against sample data before letting it alert your team.

<table>
  <tr>
    <th width="50%">Dark Mode (Obsidian)</th>
    <th width="50%">Light Mode (Warm Ivory)</th>
  </tr>
  <tr>
    <td valign="top"><a href="docs/screenshots/dark/detection-rules.png"><img src="docs/screenshots/dark/detection-rules.png" alt="Detection Rules — Dark Mode" /></a></td>
    <td valign="top"><a href="docs/screenshots/light/detection-rules.png"><img src="docs/screenshots/light/detection-rules.png" alt="Detection Rules — Light Mode" /></a></td>
  </tr>
</table>

---

### 12. Response Playbooks

**Route:** `/playbooks` &nbsp;·&nbsp; **Source:** `apps/web/src/pages/PlaybooksPage.tsx`

**In plain English:** A playbook is an **emergency checklist** — just like a fire-drill binder on the wall. Instead of panicking when an attack happens, responders follow clear, repeatable steps, with an optional approval step before taking big actions.

**What you can do here:**
- Browse, create, edit, and trigger playbooks from the **Playbook Inventory** tab.
- Review sensitive actions waiting for human sign-off in the **Approval Queue**.
- Check **Execution History** to see every step that ran, when it ran, and whether it succeeded.

<table>
  <tr>
    <th width="50%">Dark Mode (Obsidian)</th>
    <th width="50%">Light Mode (Warm Ivory)</th>
  </tr>
  <tr>
    <td valign="top"><a href="docs/screenshots/dark/playbooks.png"><img src="docs/screenshots/dark/playbooks.png" alt="Response Playbooks — Dark Mode" /></a></td>
    <td valign="top"><a href="docs/screenshots/light/playbooks.png"><img src="docs/screenshots/light/playbooks.png" alt="Response Playbooks — Light Mode" /></a></td>
  </tr>
</table>

---

### 13. Reports & Compliance

**Route:** `/reports` &nbsp;·&nbsp; **Source:** `apps/web/src/pages/ReportsCompliancePage.tsx`

**In plain English:** This is the **report card & safety-inspection binder** you hand to a manager, client, or auditor. It summarizes how well your security setup is doing and tracks whether you meet well-known safety checklists (like NIST, CIS, and ISO 27001).

**What you can do here:**
- Build custom security summary reports for the last 7 days, 30 days, or any date range.
- Preview reports before saving, then download past reports from **Report History**.
- Track and update security control statuses inside the **Compliance Matrix** (managers & admins can edit statuses).

<table>
  <tr>
    <th width="50%">Dark Mode (Obsidian)</th>
    <th width="50%">Light Mode (Warm Ivory)</th>
  </tr>
  <tr>
    <td valign="top"><a href="docs/screenshots/dark/reports.png"><img src="docs/screenshots/dark/reports.png" alt="Reports & Compliance — Dark Mode" /></a></td>
    <td valign="top"><a href="docs/screenshots/light/reports.png"><img src="docs/screenshots/light/reports.png" alt="Reports & Compliance — Light Mode" /></a></td>
  </tr>
</table>

---

### 14. System Administration

**Route:** `/admin` &nbsp;·&nbsp; **Source:** `apps/web/src/pages/SystemAdminPage.tsx`

**In plain English:** This is the **building manager's office** (only visible to Admins). Here you decide *who* gets a key to SentinelX, *which rooms* they are allowed to enter, check if the server engines are healthy, and inspect the permanent activity logbook of every action taken.

**What you can do here:**
- Add, edit, or reset passwords for team members inside **User Directory**.
- Control permissions with roles (`ADMIN`, `SOC_MANAGER`, `INCIDENT_RESPONDER`, `SECURITY_ANALYST`) in **Roles & Permissions**.
- Check server, database, and detection-engine status in **System Health**.
- Search every login, role change, and admin action in the **Audit Log Explorer**.

<table>
  <tr>
    <th width="50%">Dark Mode (Obsidian)</th>
    <th width="50%">Light Mode (Warm Ivory)</th>
  </tr>
  <tr>
    <td valign="top"><a href="docs/screenshots/dark/admin.png"><img src="docs/screenshots/dark/admin.png" alt="System Administration — Dark Mode" /></a></td>
    <td valign="top"><a href="docs/screenshots/light/admin.png"><img src="docs/screenshots/light/admin.png" alt="System Administration — Light Mode" /></a></td>
  </tr>
</table>

---

### 15. UI Audit & Repair

**Route:** `/ui-audit` &nbsp;·&nbsp; **Source:** `apps/web/src/pages/UiAuditPage.tsx`

**In plain English:** Think of this as SentinelX's **built-in quality inspector**. It checks the web app itself for visual bugs, cramped mobile screens, or accessibility problems, proposes safe fixes, and lets an Admin approve or undo them anytime.

**What you can do here:**
- View overall interface health inside **Overview**.
- Inspect detected layout or accessibility findings with screenshot evidence under **Issues**.
- **Approve**, **Reject**, **Apply**, or **Rollback** suggested fixes in **Repair Proposals**, and check past changes in **History**.

<table>
  <tr>
    <th width="50%">Dark Mode (Obsidian)</th>
    <th width="50%">Light Mode (Warm Ivory)</th>
  </tr>
  <tr>
    <td valign="top"><a href="docs/screenshots/dark/ui-audit.png"><img src="docs/screenshots/dark/ui-audit.png" alt="UI Audit & Repair — Dark Mode" /></a></td>
    <td valign="top"><a href="docs/screenshots/light/ui-audit.png"><img src="docs/screenshots/light/ui-audit.png" alt="UI Audit & Repair — Light Mode" /></a></td>
  </tr>
</table>

---

### 16. Settings & Account Security

**Route:** `/settings` &nbsp;·&nbsp; **Source:** `apps/web/src/pages/SettingsPage.tsx`

**In plain English:** This is your **personal control panel** — where you make SentinelX feel comfortable for your eyes and keep your own login extra safe. Admins also see system-wide switches here for data retention and alert behavior.

**What you can do here:**
- Switch **Dark / Light Mode**, adjust glass transparency, reduce screen animations, and toggle alert sounds.
- Change your password, turn on **2-step verification (TOTP MFA)**, register **Passkeys**, and check where you're currently logged in.
- *(Admins only)* Tune detection thresholds, agent settings, notifications, and clean up old stored logs safely.

<table>
  <tr>
    <th width="50%">Dark Mode (Obsidian)</th>
    <th width="50%">Light Mode (Warm Ivory)</th>
  </tr>
  <tr>
    <td valign="top"><a href="docs/screenshots/dark/settings.png"><img src="docs/screenshots/dark/settings.png" alt="Settings — Dark Mode" /></a></td>
    <td valign="top"><a href="docs/screenshots/light/settings.png"><img src="docs/screenshots/light/settings.png" alt="Settings — Light Mode" /></a></td>
  </tr>
</table>

---

## How It All Fits Together

```mermaid
flowchart LR
    A["Windows 11 PC<br/>(Diary of Actions)"] --> B["Python Helper<br/>(Saves safely offline)"]
    B -->|"Checked Badge + Data"| C["Front Gate API<br/>(Node.js / Express)"]
    C --> D[("Local Vault<br/>MongoDB 7.0")]
    C --> E["Smart Checker<br/>(FastAPI Rules + IOCs)"]
    E -->|"Instant Alert"| F["Web Control Room<br/>(16 Pages · Dark & Light)"]
```

1. **Windows records an action** (like a sign-in, failed password, or new app starting).
2. **The helper agent picks it up** and keeps a backup copy on disk if the internet/network drops.
3. **The front gate checks the computer's ID badge** and makes sure the message is formatted properly.
4. **The local vault saves the record privately** on your own machine.
5. **The smart checker compares it against rules and bad-address lists** and pops up an instant warning on the web console if something looks wrong.

---

## Quick Start

### Easiest Way: Docker Compose

```bash
git clone https://github.com/priyammandal11073-source/SentinelX.git
cd SentinelX
cp .env.example .env                    # Windows PowerShell: Copy-Item .env.example .env

docker compose up -d --build
docker compose exec sentinelx-api npm run db:seed
docker compose exec sentinelx-api npm run db:indexes
```

<details>
<summary>Alternative: Run directly on your computer (without full Docker)</summary>

```bash
# 1. Start MongoDB and install packages
npm run docker:db:up && npm install
npm run db:seed && npm run db:indexes

# 2. Start API (port 3000) and Web App (port 5173)
npm run dev
```

```powershell
# 3. In a second terminal, start the Detection Engine (port 8000)
cd services/detection
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
.\.venv\Scripts\uvicorn app.main:app --reload --port 8000
```

```powershell
# 4. (Optional) Start collecting real Windows logs (Administrator PowerShell)
cd agents/windows
py -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python -m sentinelx_agent enroll --token <YOUR_TOKEN> --gateway http://127.0.0.1:3000
python -m sentinelx_agent run
```

</details>

| What | Docker Address | Local Dev Address |
| :--- | :--- | :--- |
| **SentinelX Web App** | `http://localhost` *(or `WEB_PORT`)* | `http://localhost:5173` |
| **Backend API** | `http://localhost:3000/api/v1` | `http://localhost:3000/api/v1` |
| **Detection Docs** | `http://localhost:8000/docs` | `http://localhost:8000/docs` |

> **Default demo login:** `admin` / `admin@sentinelx.local` · `AdminP@ssw0rd2026!` *(Please change all passwords and secret keys in `.env` before sharing on any network.)*

---

## Plain-English Glossary

| Word You Might See | Simple Meaning |
| :--- | :--- |
| **SIEM** | Software that gathers security logs from all your computers into one central place. |
| **SOC** | The "security control room" (both the team and the dashboard) that watches for attacks. |
| **Endpoint** | Any everyday computer — like a laptop, office PC, or server. |
| **Agent** | A small quiet helper program installed on a computer to report important activity. |
| **Event** | One single recorded action (e.g., *"User logged in"* or *"Wrong password typed"*). |
| **Alert** | A warning raised when SentinelX notices something suspicious. |
| **Incident** | A formal case folder grouping related warnings into one investigation. |
| **IOC** | A known-bad clue — like a hacker's IP address, malicious website, or virus file fingerprint. |
| **MITRE ATT&CK** | A public encyclopedia of tricks hackers commonly use. |
| **Playbook** | A step-by-step emergency checklist for handling a specific kind of problem. |
| **MFA / Passkey** | Extra login protection beyond a password (a 6-digit phone code, fingerprint, or security key). |
| **RBAC** | Rules deciding who is allowed to view or change things (Admin vs regular analyst). |

---

## Tech Stack & Project Structure

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS, Motion, Three.js, Socket.IO |
| **Backend API** | Node.js, Express 4, TypeScript, Zod, Argon2id, JWT, `otpauth`, `@simplewebauthn` |
| **Detection Engine** | Python 3.11+, FastAPI, Pydantic, PyYAML, Motor/PyMongo |
| **Endpoint Agent** | Python 3.10+, `pywin32`, `psutil`, SQLite (WAL), Windows DPAPI |
| **Database & Ops** | MongoDB 7.0, Mongoose 8, Docker Compose, Nginx |

```text
SentinelX/
├── apps/web/              # React 18 web app (all 16 pages, Dark & Light modes)
├── apps/api/              # Node.js / Express backend API & security gateway
├── services/detection/    # Python FastAPI smart checker (rules & threat matching)
├── agents/windows/        # Windows helper program that collects computer logs
├── docker/                # Container setup files
├── docs/                  # Docs, interactive brochure & Dark/Light screenshots
└── docker-compose.yml     # One-command full-stack launcher
```

---

## License & Author

- **Created by:** Priyam Mandal — [github.com/priyammandal11073-source/SentinelX](https://github.com/priyammandal11073-source/SentinelX)
- **Interactive Brochure:** [priyammandal11073-source.github.io/SentinelX](https://priyammandal11073-source.github.io/SentinelX/)
- **License:** **All Rights Reserved** (no open-source license selected yet).
