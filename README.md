<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="apps/web/public/branding/logo-icon-light.svg" />
  <source media="(prefers-color-scheme: light)" srcset="apps/web/public/branding/logo-icon.svg" />
  <img alt="SentinelX" src="apps/web/public/branding/logo-icon-light.svg" width="88" height="88" />
</picture>

# SentinelX

**Think of SentinelX as a smart home-security system — except for computers.**

*It watches Windows laptops and desktops in the background, spots suspicious behavior early, and gives your team one clear control room to check what happened and fix it — all privately on your own hardware.*

<p>
  <img src="https://img.shields.io/badge/v1.0.0-790B13?style=flat-square&labelColor=2B090E" alt="Version 1.0.0" />
  <img src="https://img.shields.io/badge/16_PAGES-DARK_%26_LIGHT-4A111A?style=flat-square&labelColor=0B090A" alt="16 Pages" />
  <img src="https://img.shields.io/badge/ICONS-SEGMENTED_VECTOR_PACK-790B13?style=flat-square&labelColor=171416" alt="Segmented Vector Icons" />
  <img src="https://img.shields.io/badge/MODE-LOCAL--FIRST-2B090E?style=flat-square&labelColor=4A111A" alt="Local First" />
  <img src="https://img.shields.io/badge/React_18-171416?style=flat-square&logo=react&logoColor=FFF0DC" alt="React 18" />
  <img src="https://img.shields.io/badge/Node.js-2B090E?style=flat-square&logo=nodedotjs&logoColor=FFF0DC" alt="Node.js" />
  <img src="https://img.shields.io/badge/FastAPI-4A111A?style=flat-square&logo=fastapi&logoColor=FFF0DC" alt="FastAPI" />
  <img src="https://img.shields.io/badge/MongoDB_7.0-171416?style=flat-square&logo=mongodb&logoColor=FFF0DC" alt="MongoDB" />
  <img src="https://img.shields.io/badge/Docker-790B13?style=flat-square&logo=docker&logoColor=FFF0DC" alt="Docker" />
</p>

<br />

<table>
  <tr>
    <td align="center"><a href="#what-does-sentinelx-do"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/icons/dark/overview.svg" /><source media="(prefers-color-scheme: light)" srcset="docs/assets/icons/light/overview.svg" /><img src="docs/assets/icons/dark/overview.svg" alt="Overview" width="26" height="26" align="absmiddle" /></picture><br /><sub><strong>Overview</strong></sub></a></td>
    <td align="center"><a href="#visual-icon-index"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/icons/dark/dashboard.svg" /><source media="(prefers-color-scheme: light)" srcset="docs/assets/icons/light/dashboard.svg" /><img src="docs/assets/icons/dark/dashboard.svg" alt="16 Pages" width="26" height="26" align="absmiddle" /></picture><br /><sub><strong>16 Pages</strong></sub></a></td>
    <td align="center"><a href="#how-it-all-fits-together"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/icons/dark/architecture.svg" /><source media="(prefers-color-scheme: light)" srcset="docs/assets/icons/light/architecture.svg" /><img src="docs/assets/icons/dark/architecture.svg" alt="How It Works" width="26" height="26" align="absmiddle" /></picture><br /><sub><strong>How It Works</strong></sub></a></td>
    <td align="center"><a href="#quick-start"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/icons/dark/quickstart.svg" /><source media="(prefers-color-scheme: light)" srcset="docs/assets/icons/light/quickstart.svg" /><img src="docs/assets/icons/dark/quickstart.svg" alt="Quick Start" width="26" height="26" align="absmiddle" /></picture><br /><sub><strong>Quick Start</strong></sub></a></td>
    <td align="center"><a href="#plain-english-glossary"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/icons/dark/glossary.svg" /><source media="(prefers-color-scheme: light)" srcset="docs/assets/icons/light/glossary.svg" /><img src="docs/assets/icons/dark/glossary.svg" alt="Glossary" width="26" height="26" align="absmiddle" /></picture><br /><sub><strong>Glossary</strong></sub></a></td>
    <td align="center"><a href="https://priyammandal11073-source.github.io/SentinelX/"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/icons/dark/landing.svg" /><source media="(prefers-color-scheme: light)" srcset="docs/assets/icons/light/landing.svg" /><img src="docs/assets/icons/dark/landing.svg" alt="Brochure" width="26" height="26" align="absmiddle" /></picture><br /><sub><strong>Live Brochure</strong></sub></a></td>
  </tr>
</table>

</div>

<p align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/sx-divider-dark.svg" /><source media="(prefers-color-scheme: light)" srcset="docs/assets/sx-divider-light.svg" /><img src="docs/assets/sx-divider-dark.svg" alt="" width="100%" /></picture></p>


<a id="what-does-sentinelx-do"></a>

## <picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/icons/dark/overview.svg" /><source media="(prefers-color-scheme: light)" srcset="docs/assets/icons/light/overview.svg" /><img src="docs/assets/icons/dark/overview.svg" alt="Overview" width="30" height="30" align="absmiddle" /></picture> What Does SentinelX Do? (In Plain English)

Every computer quietly keeps a diary of what happens on it — *who logged in, who typed the wrong password, what apps opened, and what background services started.* Normally, those diaries stay hidden inside each individual computer. If someone breaks into a laptop, nobody notices until it's too late.

<table>
  <tr>
    <td width="33%" valign="top">
      <picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/icons/dark/endpoints.svg" /><source media="(prefers-color-scheme: light)" srcset="docs/assets/icons/light/endpoints.svg" /><img src="docs/assets/icons/dark/endpoints.svg" alt="Collector Agent" width="34" height="34" align="absmiddle" /></picture><br />
      <strong>1. Quiet Helper Program</strong><br />
      <sub>Sits on each Windows computer and sends copies of important diary entries to your private SentinelX server.</sub>
    </td>
    <td width="33%" valign="top">
      <picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/icons/dark/detection-rules.svg" /><source media="(prefers-color-scheme: light)" srcset="docs/assets/icons/light/detection-rules.svg" /><img src="docs/assets/icons/dark/detection-rules.svg" alt="Smart Checker" width="34" height="34" align="absmiddle" /></picture><br />
      <strong>2. Automatic Pattern Checker</strong><br />
      <sub>Spots trouble early — like 5 wrong passwords in a row, or a computer visiting a known-bad website.</sub>
    </td>
    <td width="33%" valign="top">
      <picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/icons/dark/dashboard.svg" /><source media="(prefers-color-scheme: light)" srcset="docs/assets/icons/light/dashboard.svg" /><img src="docs/assets/icons/dark/dashboard.svg" alt="Control Room" width="34" height="34" align="absmiddle" /></picture><br />
      <strong>3. One Clear Control Room</strong><br />
      <sub>Shows everything in both <strong>Dark Mode (Obsidian)</strong> and <strong>Light Mode (Warm Ivory)</strong> with zero confusing log dumps.</sub>
    </td>
  </tr>
</table>

> <picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/icons/dark/security.svg" /><source media="(prefers-color-scheme: light)" srcset="docs/assets/icons/light/security.svg" /><img src="docs/assets/icons/dark/security.svg" alt="Local-First" width="18" height="18" align="absmiddle" /></picture> **Why "local-first"?** Unlike cloud security tools that upload your private data to another company's servers, SentinelX runs entirely on your own computer or private network. Nothing leaves your machine.

<p align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/sx-divider-dark.svg" /><source media="(prefers-color-scheme: light)" srcset="docs/assets/sx-divider-light.svg" /><img src="docs/assets/sx-divider-dark.svg" alt="" width="100%" /></picture></p>


<a id="visual-icon-index"></a>

## <picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/icons/dark/mitre-attack.svg" /><source media="(prefers-color-scheme: light)" srcset="docs/assets/icons/light/mitre-attack.svg" /><img src="docs/assets/icons/dark/mitre-attack.svg" alt="Icon Index" width="30" height="30" align="absmiddle" /></picture> Visual Icon Index — All 16 Pages

Click any **SentinelX segmented vector icon** below to jump straight to that page's plain-English guide and full-page **Dark & Light Mode** screenshots *(freshly captured December 23, 2026)*.

<table>
  <tr>
    <td width="25%" align="center" valign="top"><a href="#1-landing-page"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/icons/dark/landing.svg" /><source media="(prefers-color-scheme: light)" srcset="docs/assets/icons/light/landing.svg" /><img src="docs/assets/icons/dark/landing.svg" alt="Landing Page" width="44" height="44" align="absmiddle" /></picture></a><br /><a href="#1-landing-page"><strong>01. Landing Page</strong></a><br /><sub>Welcome &amp; overview</sub></td>
    <td width="25%" align="center" valign="top"><a href="#2-sign-in-registration"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/icons/dark/login.svg" /><source media="(prefers-color-scheme: light)" srcset="docs/assets/icons/light/login.svg" /><img src="docs/assets/icons/dark/login.svg" alt="Sign-In" width="44" height="44" align="absmiddle" /></picture></a><br /><a href="#2-sign-in-registration"><strong>02. Sign-In</strong></a><br /><sub>Secure entry gate</sub></td>
    <td width="25%" align="center" valign="top"><a href="#3-security-operations-console-dashboard"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/icons/dark/dashboard.svg" /><source media="(prefers-color-scheme: light)" srcset="docs/assets/icons/light/dashboard.svg" /><img src="docs/assets/icons/dark/dashboard.svg" alt="Dashboard" width="44" height="44" align="absmiddle" /></picture></a><br /><a href="#3-security-operations-console-dashboard"><strong>03. Dashboard</strong></a><br /><sub>Main TV wall</sub></td>
    <td width="25%" align="center" valign="top"><a href="#4-alerts-management"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/icons/dark/alerts.svg" /><source media="(prefers-color-scheme: light)" srcset="docs/assets/icons/light/alerts.svg" /><img src="docs/assets/icons/dark/alerts.svg" alt="Alerts" width="44" height="44" align="absmiddle" /></picture></a><br /><a href="#4-alerts-management"><strong>04. Alerts</strong></a><br /><sub>Warning inbox</sub></td>
  </tr>
  <tr>
    <td width="25%" align="center" valign="top"><a href="#5-incident-management"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/icons/dark/incidents.svg" /><source media="(prefers-color-scheme: light)" srcset="docs/assets/icons/light/incidents.svg" /><img src="docs/assets/icons/dark/incidents.svg" alt="Incidents" width="44" height="44" align="absmiddle" /></picture></a><br /><a href="#5-incident-management"><strong>05. Incidents</strong></a><br /><sub>Detective cases</sub></td>
    <td width="25%" align="center" valign="top"><a href="#6-events-threat-hunting"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/icons/dark/events.svg" /><source media="(prefers-color-scheme: light)" srcset="docs/assets/icons/light/events.svg" /><img src="docs/assets/icons/dark/events.svg" alt="Events" width="44" height="44" align="absmiddle" /></picture></a><br /><a href="#6-events-threat-hunting"><strong>06. Events</strong></a><br /><sub>Activity search</sub></td>
    <td width="25%" align="center" valign="top"><a href="#7-endpoint-inventory"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/icons/dark/endpoints.svg" /><source media="(prefers-color-scheme: light)" srcset="docs/assets/icons/light/endpoints.svg" /><img src="docs/assets/icons/dark/endpoints.svg" alt="Endpoints" width="44" height="44" align="absmiddle" /></picture></a><br /><a href="#7-endpoint-inventory"><strong>07. Endpoints</strong></a><br /><sub>PC attendance</sub></td>
    <td width="25%" align="center" valign="top"><a href="#8-log-sources-agent-setup"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/icons/dark/log-sources.svg" /><source media="(prefers-color-scheme: light)" srcset="docs/assets/icons/light/log-sources.svg" /><img src="docs/assets/icons/dark/log-sources.svg" alt="Log Sources" width="44" height="44" align="absmiddle" /></picture></a><br /><a href="#8-log-sources-agent-setup"><strong>08. Log Sources</strong></a><br /><sub>Agent pairing</sub></td>
  </tr>
  <tr>
    <td width="25%" align="center" valign="top"><a href="#9-threat-intelligence"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/icons/dark/threat-intel.svg" /><source media="(prefers-color-scheme: light)" srcset="docs/assets/icons/light/threat-intel.svg" /><img src="docs/assets/icons/dark/threat-intel.svg" alt="Threat Intel" width="44" height="44" align="absmiddle" /></picture></a><br /><a href="#9-threat-intelligence"><strong>09. Threat Intel</strong></a><br /><sub>Wanted posters</sub></td>
    <td width="25%" align="center" valign="top"><a href="#10-mitre-attck-matrix"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/icons/dark/mitre-attack.svg" /><source media="(prefers-color-scheme: light)" srcset="docs/assets/icons/light/mitre-attack.svg" /><img src="docs/assets/icons/dark/mitre-attack.svg" alt="MITRE ATT&amp;CK" width="44" height="44" align="absmiddle" /></picture></a><br /><a href="#10-mitre-attck-matrix"><strong>10. MITRE ATT&amp;CK</strong></a><br /><sub>Attacker tricks</sub></td>
    <td width="25%" align="center" valign="top"><a href="#11-detection-rules"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/icons/dark/detection-rules.svg" /><source media="(prefers-color-scheme: light)" srcset="docs/assets/icons/light/detection-rules.svg" /><img src="docs/assets/icons/dark/detection-rules.svg" alt="Rules" width="44" height="44" align="absmiddle" /></picture></a><br /><a href="#11-detection-rules"><strong>11. Rules</strong></a><br /><sub>Alert recipes</sub></td>
    <td width="25%" align="center" valign="top"><a href="#12-response-playbooks"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/icons/dark/playbooks.svg" /><source media="(prefers-color-scheme: light)" srcset="docs/assets/icons/light/playbooks.svg" /><img src="docs/assets/icons/dark/playbooks.svg" alt="Playbooks" width="44" height="44" align="absmiddle" /></picture></a><br /><a href="#12-response-playbooks"><strong>12. Playbooks</strong></a><br /><sub>Drill checklists</sub></td>
  </tr>
  <tr>
    <td width="25%" align="center" valign="top"><a href="#13-reports-compliance"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/icons/dark/reports.svg" /><source media="(prefers-color-scheme: light)" srcset="docs/assets/icons/light/reports.svg" /><img src="docs/assets/icons/dark/reports.svg" alt="Reports" width="44" height="44" align="absmiddle" /></picture></a><br /><a href="#13-reports-compliance"><strong>13. Reports</strong></a><br /><sub>Safety binder</sub></td>
    <td width="25%" align="center" valign="top"><a href="#14-system-administration"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/icons/dark/admin.svg" /><source media="(prefers-color-scheme: light)" srcset="docs/assets/icons/light/admin.svg" /><img src="docs/assets/icons/dark/admin.svg" alt="Admin" width="44" height="44" align="absmiddle" /></picture></a><br /><a href="#14-system-administration"><strong>14. Admin</strong></a><br /><sub>Keys &amp; roles</sub></td>
    <td width="25%" align="center" valign="top"><a href="#15-ui-audit-repair"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/icons/dark/ui-audit.svg" /><source media="(prefers-color-scheme: light)" srcset="docs/assets/icons/light/ui-audit.svg" /><img src="docs/assets/icons/dark/ui-audit.svg" alt="UI Audit" width="44" height="44" align="absmiddle" /></picture></a><br /><a href="#15-ui-audit-repair"><strong>15. UI Audit</strong></a><br /><sub>Quality check</sub></td>
    <td width="25%" align="center" valign="top"><a href="#16-settings-account-security"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/icons/dark/settings.svg" /><source media="(prefers-color-scheme: light)" srcset="docs/assets/icons/light/settings.svg" /><img src="docs/assets/icons/dark/settings.svg" alt="Settings" width="44" height="44" align="absmiddle" /></picture></a><br /><a href="#16-settings-account-security"><strong>16. Settings</strong></a><br /><sub>Preferences</sub></td>
  </tr>
</table>


<p align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/sx-divider-dark.svg" /><source media="(prefers-color-scheme: light)" srcset="docs/assets/sx-divider-light.svg" /><img src="docs/assets/sx-divider-dark.svg" alt="" width="100%" /></picture></p>


## <picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/icons/dark/events.svg" /><source media="(prefers-color-scheme: light)" srcset="docs/assets/icons/light/events.svg" /><img src="docs/assets/icons/dark/events.svg" alt="Every Page" width="30" height="30" align="absmiddle" /></picture> Explore Every Page (Dark & Light)

Every screenshot below is a **fresh full-page long capture** taken **December 23, 2026** directly from the live latest application (`apps/web`). Click any image to inspect it full-size!

### <picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/icons/dark/landing.svg" /><source media="(prefers-color-scheme: light)" srcset="docs/assets/icons/light/landing.svg" /><img src="docs/assets/icons/dark/landing.svg" alt="Landing Page" width="28" height="28" align="absmiddle" /></picture> 1. Landing Page

**Route:** `/` &nbsp;·&nbsp; **Source:** `apps/web/src/pages/LandingPage.tsx`

**In plain English:** This is the front door of SentinelX — the welcome page anyone sees before logging in. It explains what SentinelX does in friendly language, lets visitors preview the security console, switch between Dark and Light themes, and jump straight to Sign-In.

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

<p align="right"><sub><a href="#visual-icon-index">↑ Back to Icon Index</a></sub></p>

---

### <picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/icons/dark/login.svg" /><source media="(prefers-color-scheme: light)" srcset="docs/assets/icons/light/login.svg" /><img src="docs/assets/icons/dark/login.svg" alt="Sign-In & Registration" width="28" height="28" align="absmiddle" /></picture> 2. Sign-In & Registration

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
    <td valign="top"><a href="docs/screenshots/dark/login.png"><img src="docs/screenshots/dark/login.png" alt="Sign-In & Registration — Dark Mode" /></a></td>
    <td valign="top"><a href="docs/screenshots/light/login.png"><img src="docs/screenshots/light/login.png" alt="Sign-In & Registration — Light Mode" /></a></td>
  </tr>
</table>

<p align="right"><sub><a href="#visual-icon-index">↑ Back to Icon Index</a></sub></p>

---

### <picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/icons/dark/dashboard.svg" /><source media="(prefers-color-scheme: light)" srcset="docs/assets/icons/light/dashboard.svg" /><img src="docs/assets/icons/dark/dashboard.svg" alt="Security Operations Console (Dashboard)" width="28" height="28" align="absmiddle" /></picture> 3. Security Operations Console (Dashboard)

**Route:** `/dashboard` &nbsp;·&nbsp; **Source:** `apps/web/src/pages/DashboardPage.tsx`

**In plain English:** This is the main **security guard's TV wall**. Instead of clicking through ten different menus, one glance tells you: *Are my computers healthy? How many warnings popped up today? Which laptop needs attention first?*

**What you can do here:**
- Change the time window (`1h`, `6h`, `24h`, `7d`, `30d`) to zoom into recent or monthly activity.
- Read the 4 big summary cards: **Total Alerts**, **Active Incidents**, **Monitored Endpoints**, and **System Health**.
- Check **Top Affected Endpoints** to immediately spot the computer with the most trouble.
- Review **MITRE ATT&CK Coverage**, **Alert Severity Breakdown**, **Recent Activity Stream**, and **Active Incidents & Triage Queue**.
- Press `Ctrl + K` anytime to jump quickly to any page, or click **`+ New Incident`** to open a new case.

<table>
  <tr>
    <th width="50%">Dark Mode (Obsidian)</th>
    <th width="50%">Light Mode (Warm Ivory)</th>
  </tr>
  <tr>
    <td valign="top"><a href="docs/screenshots/dark/dashboard.png"><img src="docs/screenshots/dark/dashboard.png" alt="Security Operations Console (Dashboard) — Dark Mode" /></a></td>
    <td valign="top"><a href="docs/screenshots/light/dashboard.png"><img src="docs/screenshots/light/dashboard.png" alt="Security Operations Console (Dashboard) — Light Mode" /></a></td>
  </tr>
</table>

<p align="right"><sub><a href="#visual-icon-index">↑ Back to Icon Index</a></sub></p>

---

### <picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/icons/dark/alerts.svg" /><source media="(prefers-color-scheme: light)" srcset="docs/assets/icons/light/alerts.svg" /><img src="docs/assets/icons/dark/alerts.svg" alt="Alerts Management" width="28" height="28" align="absmiddle" /></picture> 4. Alerts Management

**Route:** `/alerts` &nbsp;·&nbsp; **Source:** `apps/web/src/pages/AlertsPage.tsx`

**In plain English:** Think of this page as your **security warning inbox**. Whenever SentinelX notices something fishy (like repeated wrong passwords or a strange program running), it drops a warning here sorted by how urgent it is — just like urgent emails at the top of your inbox.

**What you can do here:**
- Search warnings by keyword, computer name, user account, or IP address.
- Filter by urgency (**Critical**, **High**, **Medium**, **Low**, **Informational**), status, assignee, or attack technique.
- Click any warning to see *why* it fired, mark it as **Investigating**, **Resolved**, or **False Positive**, or escalate it into a formal **Incident**.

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

<p align="right"><sub><a href="#visual-icon-index">↑ Back to Icon Index</a></sub></p>

---

### <picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/icons/dark/incidents.svg" /><source media="(prefers-color-scheme: light)" srcset="docs/assets/icons/light/incidents.svg" /><img src="docs/assets/icons/dark/incidents.svg" alt="Incident Management" width="28" height="28" align="absmiddle" /></picture> 5. Incident Management

**Route:** `/incidents` &nbsp;·&nbsp; **Source:** `apps/web/src/pages/IncidentsPage.tsx`

**In plain English:** If **Alerts** are single smoke alarms going off, **Incidents** are the full **detective case folders**. When several warnings belong to the same real problem, you group them into one case so the whole team can track what happened, who's fixing it, and whether the threat is contained.

**What you can do here:**
- See summary counts for **Total Incidents**, **Critical & P1 Incidents**, **Under Investigation**, and **Threats Contained**.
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

<p align="right"><sub><a href="#visual-icon-index">↑ Back to Icon Index</a></sub></p>

---

### <picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/icons/dark/events.svg" /><source media="(prefers-color-scheme: light)" srcset="docs/assets/icons/light/events.svg" /><img src="docs/assets/icons/dark/events.svg" alt="Events & Threat Hunting" width="28" height="28" align="absmiddle" /></picture> 6. Events & Threat Hunting

**Route:** `/events` &nbsp;·&nbsp; **Source:** `apps/web/src/pages/EventsPage.tsx`

**In plain English:** This is a **super-fast search engine for everything your computers have been doing**. Instead of waiting for an alarm to go off, an investigator can ask questions like: *"Show me every computer that ran PowerShell in the last 24 hours."*

**What you can do here:**
- Build plain-English search filters with **AND (Match All)** or **OR (Match Any)** rules — no coding required.
- Pick a time window and click **Run Hunt Query** to get matching records in milliseconds.
- Save favorite searches under **Saved Hunts** so you can re-run them anytime.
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

<p align="right"><sub><a href="#visual-icon-index">↑ Back to Icon Index</a></sub></p>

---

### <picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/icons/dark/endpoints.svg" /><source media="(prefers-color-scheme: light)" srcset="docs/assets/icons/light/endpoints.svg" /><img src="docs/assets/icons/dark/endpoints.svg" alt="Endpoint Inventory" width="28" height="28" align="absmiddle" /></picture> 7. Endpoint Inventory

**Route:** `/endpoints` &nbsp;·&nbsp; **Source:** `apps/web/src/pages/EndpointsPage.tsx`

**In plain English:** This is the **attendance sheet for all your computers**. At a glance, you can see every laptop, desktop, and server connected to SentinelX — whether it's online or offline, how hard its CPU/memory is working, and how many warnings it has triggered.

**What you can do here:**
- Check how many computers are **Online**, **Degraded**, **Offline**, or **Disabled**.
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

<p align="right"><sub><a href="#visual-icon-index">↑ Back to Icon Index</a></sub></p>

---

### <picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/icons/dark/log-sources.svg" /><source media="(prefers-color-scheme: light)" srcset="docs/assets/icons/light/log-sources.svg" /><img src="docs/assets/icons/dark/log-sources.svg" alt="Log Sources & Agent Setup" width="28" height="28" align="absmiddle" /></picture> 8. Log Sources & Agent Setup

**Route:** `/log-sources` &nbsp;·&nbsp; **Source:** `apps/web/src/pages/LogSourcesPage.tsx`

**In plain English:** This is the **doorbell & camera pairing screen**. Whenever you want SentinelX to start watching a brand-new computer, you come here to create a safe one-time setup code and check that data feeds are flowing smoothly.

**What you can do here:**
- Click **Add Source** to open a guided wizard generating a single-use enrollment token for a new Windows computer.
- Check how many messages per second (EPS) are arriving and how many events were collected in the last 24 hours.
- Pause, edit, inspect, or remove any data feed that's no longer needed.

<table>
  <tr>
    <th width="50%">Dark Mode (Obsidian)</th>
    <th width="50%">Light Mode (Warm Ivory)</th>
  </tr>
  <tr>
    <td valign="top"><a href="docs/screenshots/dark/log-sources.png"><img src="docs/screenshots/dark/log-sources.png" alt="Log Sources & Agent Setup — Dark Mode" /></a></td>
    <td valign="top"><a href="docs/screenshots/light/log-sources.png"><img src="docs/screenshots/light/log-sources.png" alt="Log Sources & Agent Setup — Light Mode" /></a></td>
  </tr>
</table>

<p align="right"><sub><a href="#visual-icon-index">↑ Back to Icon Index</a></sub></p>

---

### <picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/icons/dark/threat-intel.svg" /><source media="(prefers-color-scheme: light)" srcset="docs/assets/icons/light/threat-intel.svg" /><img src="docs/assets/icons/dark/threat-intel.svg" alt="Threat Intelligence" width="28" height="28" align="absmiddle" /></picture> 9. Threat Intelligence

**Route:** `/threat-intel` &nbsp;·&nbsp; **Source:** `apps/web/src/pages/ThreatIntelPage.tsx`

**In plain English:** Think of this as SentinelX's **wanted poster board**. It keeps a list of known-bad internet addresses, suspicious websites, and dangerous file fingerprints so SentinelX can immediately spot if any of your computers touches something dangerous.

**What you can do here:**
- Type or paste any IP address, website name, filename, or file hash into **Instant Lookup** to check if it's already known bad.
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

<p align="right"><sub><a href="#visual-icon-index">↑ Back to Icon Index</a></sub></p>

---

### <picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/icons/dark/mitre-attack.svg" /><source media="(prefers-color-scheme: light)" srcset="docs/assets/icons/light/mitre-attack.svg" /><img src="docs/assets/icons/dark/mitre-attack.svg" alt="MITRE ATT&CK Matrix" width="28" height="28" align="absmiddle" /></picture> 10. MITRE ATT&CK Matrix

**Route:** `/mitre-attack` &nbsp;·&nbsp; **Source:** `apps/web/src/pages/MitreAttackPage.tsx`

**In plain English:** Imagine a **checklist of every trick burglars like to use** (picking locks, sneaking through a window, cutting the alarm). Security experts worldwide use a shared list called **MITRE ATT&CK**. This page colors in which attacker tricks SentinelX is already watching for, which ones triggered warnings, and where your blind spots are.

**What you can do here:**
- Check your overall **Matrix Coverage Rate** percentage at a glance.
- Filter by **All**, **Active Alerts**, **Covered**, or **Uncovered** to see what's protected and what needs more rules.
- Click any technique card (like *PowerShell* or *Valid Accounts*) to read what it means and see which rules guard against it.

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

<p align="right"><sub><a href="#visual-icon-index">↑ Back to Icon Index</a></sub></p>

---

### <picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/icons/dark/detection-rules.svg" /><source media="(prefers-color-scheme: light)" srcset="docs/assets/icons/light/detection-rules.svg" /><img src="docs/assets/icons/dark/detection-rules.svg" alt="Detection Rules" width="28" height="28" align="absmiddle" /></picture> 11. Detection Rules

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

<p align="right"><sub><a href="#visual-icon-index">↑ Back to Icon Index</a></sub></p>

---

### <picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/icons/dark/playbooks.svg" /><source media="(prefers-color-scheme: light)" srcset="docs/assets/icons/light/playbooks.svg" /><img src="docs/assets/icons/dark/playbooks.svg" alt="Response Playbooks" width="28" height="28" align="absmiddle" /></picture> 12. Response Playbooks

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

<p align="right"><sub><a href="#visual-icon-index">↑ Back to Icon Index</a></sub></p>

---

### <picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/icons/dark/reports.svg" /><source media="(prefers-color-scheme: light)" srcset="docs/assets/icons/light/reports.svg" /><img src="docs/assets/icons/dark/reports.svg" alt="Reports & Compliance" width="28" height="28" align="absmiddle" /></picture> 13. Reports & Compliance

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

<p align="right"><sub><a href="#visual-icon-index">↑ Back to Icon Index</a></sub></p>

---

### <picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/icons/dark/admin.svg" /><source media="(prefers-color-scheme: light)" srcset="docs/assets/icons/light/admin.svg" /><img src="docs/assets/icons/dark/admin.svg" alt="System Administration" width="28" height="28" align="absmiddle" /></picture> 14. System Administration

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

<p align="right"><sub><a href="#visual-icon-index">↑ Back to Icon Index</a></sub></p>

---

### <picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/icons/dark/ui-audit.svg" /><source media="(prefers-color-scheme: light)" srcset="docs/assets/icons/light/ui-audit.svg" /><img src="docs/assets/icons/dark/ui-audit.svg" alt="UI Audit & Repair" width="28" height="28" align="absmiddle" /></picture> 15. UI Audit & Repair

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

<p align="right"><sub><a href="#visual-icon-index">↑ Back to Icon Index</a></sub></p>

---

### <picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/icons/dark/settings.svg" /><source media="(prefers-color-scheme: light)" srcset="docs/assets/icons/light/settings.svg" /><img src="docs/assets/icons/dark/settings.svg" alt="Settings & Account Security" width="28" height="28" align="absmiddle" /></picture> 16. Settings & Account Security

**Route:** `/settings` &nbsp;·&nbsp; **Source:** `apps/web/src/pages/SettingsPage.tsx`

**In plain English:** This is your **personal control panel** — where you make SentinelX feel comfortable for your eyes and keep your own login extra safe. Admins also see system-wide switches here for data retention and alert behavior.

**What you can do here:**
- Switch **Dark / Light Mode**, adjust glass transparency, reduce screen animations, and toggle alert sounds.
- Change your password, turn on **2-step verification (TOTP MFA)**, register **Passkeys**, and check active sessions.
- *(Admins only)* Tune detection thresholds, agent settings, notifications, and clean up old stored logs safely.

<table>
  <tr>
    <th width="50%">Dark Mode (Obsidian)</th>
    <th width="50%">Light Mode (Warm Ivory)</th>
  </tr>
  <tr>
    <td valign="top"><a href="docs/screenshots/dark/settings.png"><img src="docs/screenshots/dark/settings.png" alt="Settings & Account Security — Dark Mode" /></a></td>
    <td valign="top"><a href="docs/screenshots/light/settings.png"><img src="docs/screenshots/light/settings.png" alt="Settings & Account Security — Light Mode" /></a></td>
  </tr>
</table>

<p align="right"><sub><a href="#visual-icon-index">↑ Back to Icon Index</a></sub></p>


<p align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/sx-divider-dark.svg" /><source media="(prefers-color-scheme: light)" srcset="docs/assets/sx-divider-light.svg" /><img src="docs/assets/sx-divider-dark.svg" alt="" width="100%" /></picture></p>


<a id="how-it-all-fits-together"></a>

## <picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/icons/dark/architecture.svg" /><source media="(prefers-color-scheme: light)" srcset="docs/assets/icons/light/architecture.svg" /><img src="docs/assets/icons/dark/architecture.svg" alt="Architecture" width="30" height="30" align="absmiddle" /></picture> How It All Fits Together

```mermaid
flowchart LR
    A["Windows 11 PC<br/>(Diary of Actions)"] --> B["Python Helper<br/>(Saves safely offline)"]
    B -->|"Checked Badge + Data"| C["Front Gate API<br/>(Node.js / Express)"]
    C --> D[("Local Vault<br/>MongoDB 7.0")]
    C --> E["Smart Checker<br/>(FastAPI Rules + IOCs)"]
    E -->|"Instant Alert"| F["Web Control Room<br/>(16 Pages · Dark & Light)"]
```

1. **Windows records an action** (like a sign-in, failed password, or new app starting).
2. **The helper agent picks it up** and keeps a backup copy on disk if the network drops.
3. **The front gate checks the computer's ID badge** and makes sure the message is formatted properly.
4. **The local vault saves the record privately** on your own machine.
5. **The smart checker compares it against rules and bad-address lists** and pushes an instant warning to the web console if something looks wrong.

<p align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/sx-divider-dark.svg" /><source media="(prefers-color-scheme: light)" srcset="docs/assets/sx-divider-light.svg" /><img src="docs/assets/sx-divider-dark.svg" alt="" width="100%" /></picture></p>


<a id="quick-start"></a>

## <picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/icons/dark/quickstart.svg" /><source media="(prefers-color-scheme: light)" srcset="docs/assets/icons/light/quickstart.svg" /><img src="docs/assets/icons/dark/quickstart.svg" alt="Quick Start" width="30" height="30" align="absmiddle" /></picture> Quick Start

### <picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/icons/dark/terminal.svg" /><source media="(prefers-color-scheme: light)" srcset="docs/assets/icons/light/terminal.svg" /><img src="docs/assets/icons/dark/terminal.svg" alt="Docker" width="22" height="22" align="absmiddle" /></picture> Easiest Way: Docker Compose

```bash
git clone https://github.com/priyammandal11073-source/SentinelX.git
cd SentinelX
cp .env.example .env                    # Windows PowerShell: Copy-Item .env.example .env

docker compose up -d --build
docker compose exec sentinelx-api npm run db:seed
docker compose exec sentinelx-api npm run db:indexes
```

<details>
<summary><strong>Alternative: Run directly on your computer (without full Docker)</strong></summary>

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

> <picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/icons/dark/alerts.svg" /><source media="(prefers-color-scheme: light)" srcset="docs/assets/icons/light/alerts.svg" /><img src="docs/assets/icons/dark/alerts.svg" alt="Security Note" width="18" height="18" align="absmiddle" /></picture> **Default demo login:** `admin` / `admin@sentinelx.local` · `AdminP@ssw0rd2026!` *(Please change all passwords and secret keys in `.env` before sharing on any network.)*

<p align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/sx-divider-dark.svg" /><source media="(prefers-color-scheme: light)" srcset="docs/assets/sx-divider-light.svg" /><img src="docs/assets/sx-divider-dark.svg" alt="" width="100%" /></picture></p>


<a id="plain-english-glossary"></a>

## <picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/icons/dark/glossary.svg" /><source media="(prefers-color-scheme: light)" srcset="docs/assets/icons/light/glossary.svg" /><img src="docs/assets/icons/dark/glossary.svg" alt="Glossary" width="30" height="30" align="absmiddle" /></picture> Plain-English Glossary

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
| **MITRE ATT&amp;CK** | A public encyclopedia of tricks hackers commonly use. |
| **Playbook** | A step-by-step emergency checklist for handling a specific kind of problem. |
| **MFA / Passkey** | Extra login protection beyond a password (a 6-digit phone code, fingerprint, or security key). |
| **RBAC** | Rules deciding who is allowed to view or change things (Admin vs regular analyst). |

<p align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/sx-divider-dark.svg" /><source media="(prefers-color-scheme: light)" srcset="docs/assets/sx-divider-light.svg" /><img src="docs/assets/sx-divider-dark.svg" alt="" width="100%" /></picture></p>


## <picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/icons/dark/stack.svg" /><source media="(prefers-color-scheme: light)" srcset="docs/assets/icons/light/stack.svg" /><img src="docs/assets/icons/dark/stack.svg" alt="Tech Stack" width="30" height="30" align="absmiddle" /></picture> Tech Stack &amp; <picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/icons/dark/structure.svg" /><source media="(prefers-color-scheme: light)" srcset="docs/assets/icons/light/structure.svg" /><img src="docs/assets/icons/dark/structure.svg" alt="Structure" width="30" height="30" align="absmiddle" /></picture> Project Structure

| Layer | Technologies |
| :--- | :--- |
| <picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/icons/dark/dashboard.svg" /><source media="(prefers-color-scheme: light)" srcset="docs/assets/icons/light/dashboard.svg" /><img src="docs/assets/icons/dark/dashboard.svg" alt="dashboard" width="18" height="18" align="absmiddle" /></picture> **Frontend** | React 18, TypeScript, Vite, Tailwind CSS, Motion, Three.js, Socket.IO |
| <picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/icons/dark/security.svg" /><source media="(prefers-color-scheme: light)" srcset="docs/assets/icons/light/security.svg" /><img src="docs/assets/icons/dark/security.svg" alt="security" width="18" height="18" align="absmiddle" /></picture> **Backend API** | Node.js, Express 4, TypeScript, Zod, Argon2id, JWT, `otpauth`, `@simplewebauthn` |
| <picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/icons/dark/detection-rules.svg" /><source media="(prefers-color-scheme: light)" srcset="docs/assets/icons/light/detection-rules.svg" /><img src="docs/assets/icons/dark/detection-rules.svg" alt="detection-rules" width="18" height="18" align="absmiddle" /></picture> **Detection Engine** | Python 3.11+, FastAPI, Pydantic, PyYAML, Motor/PyMongo |
| <picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/icons/dark/endpoints.svg" /><source media="(prefers-color-scheme: light)" srcset="docs/assets/icons/light/endpoints.svg" /><img src="docs/assets/icons/dark/endpoints.svg" alt="endpoints" width="18" height="18" align="absmiddle" /></picture> **Endpoint Agent** | Python 3.10+, `pywin32`, `psutil`, SQLite (WAL), Windows DPAPI |
| <picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/icons/dark/database.svg" /><source media="(prefers-color-scheme: light)" srcset="docs/assets/icons/light/database.svg" /><img src="docs/assets/icons/dark/database.svg" alt="database" width="18" height="18" align="absmiddle" /></picture> **Database &amp; Ops** | MongoDB 7.0, Mongoose 8, Docker Compose, Nginx |

```text
SentinelX/
├── apps/web/              # React 18 web app (all 16 pages, Dark & Light modes)
├── apps/api/              # Node.js / Express backend API & security gateway
├── services/detection/    # Python FastAPI smart checker (rules & threat matching)
├── agents/windows/        # Windows helper program that collects computer logs
├── docker/                # Container setup files
├── docs/
│   ├── assets/icons/      # Authentic SentinelX Dark & Light Segmented SVG Icons
│   └── screenshots/       # Fresh full-page Dark & Light captures (Dec 23, 2026)
└── docker-compose.yml     # One-command full-stack launcher
```

<p align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/sx-divider-dark.svg" /><source media="(prefers-color-scheme: light)" srcset="docs/assets/sx-divider-light.svg" /><img src="docs/assets/sx-divider-dark.svg" alt="" width="100%" /></picture></p>


## <picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/icons/dark/author.svg" /><source media="(prefers-color-scheme: light)" srcset="docs/assets/icons/light/author.svg" /><img src="docs/assets/icons/dark/author.svg" alt="Author" width="30" height="30" align="absmiddle" /></picture> License &amp; Author

- **Created by:** Priyam Mandal — [github.com/priyammandal11073-source/SentinelX](https://github.com/priyammandal11073-source/SentinelX)
- **Interactive Brochure:** [priyammandal11073-source.github.io/SentinelX](https://priyammandal11073-source.github.io/SentinelX/)
- **Icon System:** Built with SentinelX's **Sample 1 Segmented Color-Blocking** vector icon pack (`socSquircleIcons.tsx` &amp; `uiSegmentedIcons.tsx`) in **Warm Ivory (`#FFF0DC`) / Deep Crimson (`#790B13`) / Wine (`#2B090E`) / Charcoal (`#171416`)**.
- **License:** **All Rights Reserved** (no open-source license selected yet).
