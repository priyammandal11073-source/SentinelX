# SentinelX — Threat Model & STRIDE Assessment
**Stage 19 Security Architecture & Threat Modeling**  
**Platform Architecture:** Air-Gapped / Offline-First SOC Platform  
**Target Environments:** Isolated Enterprise Enclaves, Government/Defense Networks, On-Premises Data Centers

---

## 1. System Overview & Boundaries

SentinelX is designed to operate securely without external cloud connectivity. The architecture comprises:
1. **SentinelX API Gateway (`apps/api`)**: Node.js/Express server providing REST APIs, Socket.IO real-time channels, and MongoDB persistence.
2. **SentinelX Web Console (`apps/web`)**: React/Vite single-page application for SOC analysts and system administrators.
3. **Detection Engine (`services/detection`)**: Python/FastAPI microservice executing rule evaluations and correlation logic.
4. **Endpoint Agents (`agents/windows`)**: Python Windows Service collecting Event Log telemetry, authenticating via pre-shared API keys and mutual HMAC signatures.

```
+--------------------------------------------------------------------------------+
|                               TRUST BOUNDARY 1                                 |
|                                                                                |
|  [ Windows Host ]                                                              |
|   +--------------------------+                                                 |
|   | SentinelX Windows Agent  |                                                 |
|   |  - Event Log Collector   |                                                 |
|   |  - Spool & Checkpoints   |                                                 |
|   +------------+-------------+                                                 |
|                |  mTLS / HTTPS / HMAC Header Authentication                     |
+----------------v---------------------------------------------------------------+
|                               TRUST BOUNDARY 2                                 |
|                                                                                |
|  [ SentinelX Core Server ]                                                     |
|   +-------------------------------------------------------------------------+  |
|   | SentinelX API (`apps/api`)                                               |  |
|   |  - Rate Limiting & Input Sanitization                                   |  |
|   |  - JWT & RBAC Middleware                                                |  |
|   |  - Ingestion & Playbook Handlers                                        |  |
|   +------------+-------------------------------+----------------------------+  |
|                |                               |                               |
|                | Internal IPC / Loopback       | Loopback Mongoose             |
|   +------------v-------------+   +-------------v----------------------------+  |
|   | Python Detection Engine  |   | MongoDB Database (AES-256-GCM Settings)  |  |
|   +--------------------------+   +------------------------------------------+  |
|                                                                                |
+----------------^---------------------------------------------------------------+
|                |  Session Cookies / Bearer JWT / WebSockets                    |
|                               TRUST BOUNDARY 3                                 |
|                                                                                |
|  [ Analyst Workstation ]                                                       |
|   +--------------------------+                                                 |
|   | SentinelX Web Frontend   |                                                 |
|   +--------------------------+                                                 |
+--------------------------------------------------------------------------------+
```

---

## 2. Threat Actor Profiles

| Actor Profile | Description | Capability / Access Level | Primary Goals |
| :--- | :--- | :--- | :--- |
| **Malicious Insider (Tier 1/2 Analyst)** | Legitimate authenticated user with limited role privileges (`SECURITY_ANALYST`) | Valid credentials, web console access, internal network | Privilege escalation to `ADMIN`, unauthorized data exfiltration, tampering with security alerts or forensic evidence |
| **Compromised Endpoint Host** | Workstation running the Windows agent infected with ransomware or adversary presence | Local administrator on endpoint, access to agent spool cache and credentials | Spoofing telemetry to mask attacks, tampering with agent credentials, replaying batches |
| **Network Adversary (Man-in-the-Middle)** | Unauthenticated entity with access to internal network segment | Passive packet sniffing, active packet injection on internal LAN | Intercepting plaintext settings or telemetry, session hijacking, replay of enrollment tokens |
| **Rogue Administrator** | Malicious or compromised user with `ADMIN` privileges | Full platform access, administrative API endpoints | Disabling all admins, hiding tracks by wiping audit logs, modifying system encryption keys |

---

## 3. STRIDE Threat Assessment

### S — Spoofing (Identity & Telemetry)
* **Threat:** Rogue host attempts to register as an authorized endpoint agent using an expired or stolen enrollment token.
* **Mitigation:**
  - One-time enrollment tokens are validated and atomically burned using `findOneAndUpdate({ is_used: false })`.
  - Enrolled agents receive unique random credentials (`agent_id` + API key) verified on every ingestion batch and heartbeat.
  - Revoked agents are instantly barred via in-memory and database status checks (`status === 'REVOKED'`).

### T — Tampering (Data & Integrity)
* **Threat:** Adversary modifies telemetry batches in transit or alters sensitive settings in the database.
* **Mitigation:**
  - All communication over production network enclaves mandates HTTPS/TLS.
  - Sensitive database settings are encrypted using authenticated **AES-256-GCM** with a 128-bit authentication tag. Any tampering with ciphertext invalidates the tag and halts decryption.
  - Forensic evidence and audit logs are append-only; retention cleanup explicitly protects active investigations and linked evidence.

### R — Repudiation (Accountability)
* **Threat:** SOC Analyst triggers a destructive playbook action or administrative role modification and denies doing so.
* **Mitigation:**
  - Mandatory audit logging via `recordAudit` captures `actor`, `action`, `target_resource`, `timestamp`, and `client_ip`.
  - Playbook executions require dual authorization (Four-Eyes Principle) with written rationales recorded in immutable audit trails.

### I — Information Disclosure (Confidentiality)
* **Threat:** Attacker extracts third-party API keys or triggers database errors leaking schema internals.
* **Mitigation:**
  - Sensitive settings values are masked with `••••••••••••` in all REST API responses.
  - Database errors (e.g. Mongoose `CastError`) are intercepted by centralized error handling and returned as generic HTTP 400 `INVALID_RESOURCE_ID` without stack traces.
  - Express fingerprinting is disabled (`app.disable('x-powered-by')`).

### D — Denial of Service (Availability)
* **Threat:** Malicious host floods the ingestion gateway with oversized JSON payloads or high-frequency requests.
* **Mitigation:**
  - Express request body size limit set to 5MB.
  - Rate limiting enforced on authentication endpoints and event ingestion gateways.
  - Batch size ceilings and maximum query limits enforced in `ingestionService.ts`.

### E — Elevation of Privilege (Authorization)
* **Threat:** Analyst crafts request to `/api/v1/admin/users` or attempts to demote the sole active administrator.
* **Mitigation:**
  - Granular RBAC middleware (`authorizeRole('ADMIN')` and `authorizePermission(module, action)`) enforced across all API routes.
  - Last-active-administrator protection serialized via asynchronous mutex prevents concurrent self-demotion or lockouts.
  - Self-approval of sensitive playbook actions prohibited.
