# SentinelX — REST API & Inter-Service Contract Specification

## 1. Global API Standards & Conventions

The SentinelX API adheres to RESTful conventions, strict JSON payload encoding, semantic HTTP status codes, and deterministic error handling.

### 1.1 URL Structure & Versioning
All endpoints are versioned explicitly in the URL path:
- **Application & Public REST API:** `/api/v1/*`
- **Internal Microservice Network:** `/internal/*`

### 1.2 Authentication Schemes
1. **Analyst Session (Bearer JWT):** Passed via standard HTTP header `Authorization: Bearer <jwt_access_token>`. Access tokens have a 15-minute lifespan. Refresh tokens are transmitted via an `httpOnly`, `Secure`, `SameSite=Strict` cookie to `/api/v1/auth/refresh`.
2. **Agent Telemetry Credentials:** Endpoint agents transmit authenticated headers:
   - `X-SentinelX-Agent-ID: <agent_id>`
   - `X-SentinelX-Agent-Key: <plaintext_api_key>`
3. **Internal Service Pre-Shared Key:** Inter-service calls between Node.js and the Python detection service authenticate using:
   - `X-Internal-Service-Key: <secret_service_token>`

### 1.3 Uniform Envelope & Pagination Standard
All success responses follow a standard envelope:

```json
{
  "success": true,
  "data": { ... },
  "meta": {
    "timestamp": "2026-11-06T12:00:00.000Z",
    "request_id": "req_84b1f92a",
    "pagination": {
      "page": 1,
      "limit": 50,
      "total_items": 1420,
      "total_pages": 29,
      "has_next": true,
      "has_prev": false
    }
  }
}
```

---

## 2. API Endpoint Groups

### 2.1 Group 1: Authentication & Session (`/api/v1/auth`)

#### `POST /api/v1/auth/login`
- **Purpose:** Authenticate analyst credentials and initiate a secure session.
- **Auth:** None (Public).
- **Request Body:**
  ```json
  {
    "username": "sec_analyst_1",
    "password": "SecurePassword123!"
  }
  ```
- **Validation:** `username` required string; `password` required string (min 8 chars).
- **Success Response (HTTP 200):**
  - Sets httpOnly cookie `refreshToken` (7 days).
  ```json
  {
    "success": true,
    "data": {
      "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
      "expires_in": 900,
      "user": {
        "id": "672b14d8e4b09c1234567801",
        "username": "sec_analyst_1",
        "email": "analyst1@sentinelx.local",
        "role": "SECURITY_ANALYST"
      }
    }
  }
  ```
- **Errors:** `401 Unauthorized` (Invalid credentials), `423 Locked` (Account temporarily locked).

#### `POST /api/v1/auth/refresh`
- **Purpose:** Exchange a valid refresh cookie for a fresh 15-minute access token.
- **Auth:** Refresh Token Cookie.
- **Success Response (HTTP 200):** Returns fresh `access_token` and rotates refresh cookie.
- **Errors:** `401 Unauthorized` (Token expired or reused).

#### `POST /api/v1/auth/logout`
- **Purpose:** Revoke current session and invalidate refresh token family.
- **Auth:** Bearer JWT.
- **Success Response (HTTP 200):** `{ "success": true, "data": { "message": "Logged out successfully" } }`.

#### `GET /api/v1/auth/me`
- **Purpose:** Retrieve profile, permissions, and active role for the authenticated user.
- **Auth:** Bearer JWT.
- **Success Response (HTTP 200):** Returns user profile and permissions matrix.

---

### 2.2 Group 2: Users & Roles (`/api/v1/users`, `/api/v1/roles`)

#### `GET /api/v1/users`
- **Purpose:** List platform users with role assignments and account statuses.
- **Auth:** Bearer JWT | **Permissions:** `ADMIN`, `SOC_MANAGER`.
- **Query Params:** `page`, `limit`, `role`, `status`.
- **Success Response (HTTP 200):** Paginated array of user objects.

#### `POST /api/v1/users`
- **Purpose:** Provision a new analyst or manager account.
- **Auth:** Bearer JWT | **Permissions:** `ADMIN`.
- **Request Body:** `{ "username", "email", "role_id", "first_name", "last_name", "initial_password" }`.
- **Success Response (HTTP 201):** Created user document.
- **Errors:** `409 Conflict` (Username or email already exists).

#### `GET /api/v1/roles`
- **Purpose:** List available RBAC roles and granular permission sets.
- **Auth:** Bearer JWT | **Permissions:** All authenticated roles.

---

### 2.3 Group 3: SOC Dashboard & Metrics (`/api/v1/dashboard`)

#### `GET /api/v1/dashboard/metrics`
- **Purpose:** Aggregate top-level metrics for SOC Dashboard display.
- **Auth:** Bearer JWT | **Permissions:** All roles.
- **Query Params:** `time_window` (`1h`, `6h`, `24h`, `7d`).
- **Success Response (HTTP 200):**
  ```json
  {
    "success": true,
    "data": {
      "active_alerts_by_severity": {
        "CRITICAL": 2,
        "HIGH": 5,
        "MEDIUM": 12,
        "LOW": 4,
        "INFORMATIONAL": 18
      },
      "agent_status": {
        "online": 1,
        "offline": 0,
        "degraded": 0
      },
      "ingestion_velocity_eps": 14.5,
      "active_incidents_count": 1,
      "mttd_seconds": 1.2,
      "mttr_minutes": 24.5
    }
  }
  ```

---

### 2.4 Group 4: Endpoints (`/api/v1/endpoints`)

#### `GET /api/v1/endpoints`
- **Purpose:** List monitored endpoint assets and environmental context.
- **Auth:** Bearer JWT | **Permissions:** All roles.
- **Query Params:** `page`, `limit`, `os_family`, `environment`, `search`.

#### `GET /api/v1/endpoints/:id`
- **Purpose:** Retrieve comprehensive endpoint profile, hardware specifications, and network interfaces.
- **Auth:** Bearer JWT | **Permissions:** All roles.

---

### 2.5 Group 5: Agents & Enrollment (`/api/v1/agents`)

#### `POST /api/v1/agents/tokens`
- **Purpose:** Generate a signed, time-bound agent enrollment token.
- **Auth:** Bearer JWT | **Permissions:** `ADMIN`.
- **Request Body:** `{ "description": "Windows 11 Laptop Enrollment", "expires_in_hours": 24 }`.
- **Success Response (HTTP 201):** `{ "enrollment_token": "set_9a8b7c6d5e...", "expires_at": "..." }`.

#### `POST /api/v1/agents/register`
- **Purpose:** Agent enrollment handshake endpoint.
- **Auth:** Public with valid enrollment token in payload.
- **Request Body:**
  ```json
  {
    "enrollment_token": "set_9a8b7c6d5e...",
    "hostname": "DESKTOP-SECENG1",
    "os_family": "windows",
    "os_details": {
      "platform": "Windows 11 Pro",
      "release": "23H2",
      "arch": "x64"
    },
    "network_interfaces": [
      { "interface_name": "Wi-Fi", "mac_address": "00:1A:2B:3C:4D:5E", "ipv4": ["192.168.1.150"] }
    ],
    "agent_version": "1.0.0"
  }
  ```
- **Success Response (HTTP 201):**
  ```json
  {
    "success": true,
    "data": {
      "agent_id": "agt_9b1deb4d3b7d459",
      "agent_api_key": "agk_live_e3b0c44298fc1c149afbf4c8996fb924",
      "heartbeat_interval_sec": 30
    }
  }
  ```
- **Errors:** `401 Unauthorized` (Token expired or invalid).

#### `POST /api/v1/agents/:id/heartbeat`
- **Purpose:** Receive periodic status, hardware telemetry, and queue metrics from active agent.
- **Auth:** Agent API Key headers (`X-SentinelX-Agent-ID`, `X-SentinelX-Agent-Key`).
- **Request Body:**
  ```json
  {
    "cpu_usage_pct": 1.4,
    "ram_usage_mb": 42.1,
    "spool_queue_depth": 0,
    "total_events_sent": 14250,
    "timestamp": "2026-11-06T12:30:00.000Z"
  }
  ```
- **Success Response (HTTP 200):** `{ "status": "ACK", "acknowledged_at": "..." }`.

#### `DELETE /api/v1/agents/:id`
- **Purpose:** Revoke agent credentials and terminate ingestion authorization.
- **Auth:** Bearer JWT | **Permissions:** `ADMIN`.

---

### 2.6 Group 6: Log Sources (`/api/v1/log-sources`)

#### `GET /api/v1/log-sources`
- **Purpose:** Inspect active telemetry channels and event filtering rules per agent.
- **Auth:** Bearer JWT | **Permissions:** All roles.

#### `PATCH /api/v1/log-sources/:id`
- **Purpose:** Update event ID inclusion/exclusion filters or flush interval.
- **Auth:** Bearer JWT | **Permissions:** `ADMIN`, `SOC_MANAGER`.

---

### 2.7 Group 7: Event Ingestion API (`/api/v1/events/ingest`)

#### `POST /api/v1/events/ingest`
- **Purpose:** High-throughput batch telemetry ingestion endpoint for endpoint agents.
- **Auth:** Agent API Key headers (`X-SentinelX-Agent-ID`, `X-SentinelX-Agent-Key`).
- **Protocol:** HTTP loopback during local development; TLS 1.3 / HTTPS for remote agents.
- **Request Headers:**
  - `Content-Type: application/json`
  - `X-SentinelX-Agent-ID: agt_9b1deb4d3b7d459`
  - `X-SentinelX-Agent-Key: agk_live_e3b0c44...`
- **Constraints:** Maximum 100 events per batch; maximum 2MB payload size.
- **Request Body:**
  ```json
  {
    "batch_id": "bch_91f83a20-b4d1-4198",
    "agent_id": "agt_9b1deb4d3b7d459",
    "sent_at": "2026-11-06T12:28:45.500Z",
    "events": [
      {
        "event_uuid": "f47ac10b-58cc-4372-a567-0e02b2c3d479",
        "source_record_id": 849201,
        "source_provider": "Microsoft-Windows-Security-Auditing",
        "channel": "Security",
        "event_id": 4625,
        "timestamp": "2026-11-06T12:28:45.120Z",
        "raw_data": {
          "TargetUserName": "Administrator",
          "TargetDomainName": "WORKGROUP",
          "Status": "0xC000006D",
          "SubStatus": "0xC000006A",
          "LogonType": 2,
          "WorkstationName": "DESKTOP-SECENG1",
          "IpAddress": "127.0.0.1",
          "IpPort": "50432",
          "ProcessName": "C:\\Windows\\System32\\runas.exe"
        }
      }
    ]
  }
  ```
- **Success Response (HTTP 202 Accepted):**
  ```json
  {
    "success": true,
    "data": {
      "batch_id": "bch_91f83a20-b4d1-4198",
      "status": "ACCEPTED",
      "accepted_count": 1,
      "rejected_count": 0,
      "processing_time_ms": 12
    }
  }
  ```
- **Error Responses:**
  - `400 Bad Request`: Payload validation failed or exceeded batch size limits.
  - `401 Unauthorized`: Agent API key invalid, missing, or revoked.
  - `429 Too Many Requests`: Agent rate limit exceeded (includes `Retry-After: 5`).

---

### 2.8 Group 8: Security Event Explorer (`/api/v1/events`)

#### `GET /api/v1/events`
- **Purpose:** Search and filter normalized security telemetry with sub-second compound queries.
- **Auth:** Bearer JWT | **Permissions:** All roles.
- **Query Params:**
  - `from`, `to`: ISO-8601 timestamp range (e.g., `2026-11-06T00:00:00Z`).
  - `event_code`: Filter by numeric Event ID (e.g., `4625`).
  - `host`: Filter by hostname.
  - `username`: Filter by username.
  - `source_ip`: Filter by network source IP.
  - `process`: Filter by process executable name.
  - `search`: Free-text query string.
  - `page`: Page index (default: 1).
  - `limit`: Page size (default: 50, max: 200).
- **Success Response (HTTP 200):** Paginated array of normalized event documents.

#### `GET /api/v1/events/:id`
- **Purpose:** Retrieve complete event document including raw OS payload.
- **Auth:** Bearer JWT | **Permissions:** All roles.

---

### 2.9 Group 9: Detection Rules (`/api/v1/rules`)

#### `GET /api/v1/rules`
- **Purpose:** List detection rules with status, severity, and MITRE ATT&CK coverage tags.
- **Auth:** Bearer JWT | **Permissions:** All roles.

#### `POST /api/v1/rules`
- **Purpose:** Create and deploy a new detection rule.
- **Auth:** Bearer JWT | **Permissions:** `ADMIN`, `SOC_MANAGER`.
- **Request Body:** `{ "rule_id", "name", "description", "severity", "rule_type", "detection_logic", "mitre_techniques", "suppression_window_sec" }`.
- **Success Response (HTTP 201):** Created rule document.

#### `PATCH /api/v1/rules/:id/toggle`
- **Purpose:** Enable or disable a detection rule in real time.
- **Auth:** Bearer JWT | **Permissions:** `ADMIN`, `SOC_MANAGER`.

---

### 2.10 Group 10: Alerts (`/api/v1/alerts`)

#### `GET /api/v1/alerts`
- **Purpose:** Query, filter, and paginate security alert triage queue.
- **Auth:** Bearer JWT | **Permissions:** All roles.
- **Query Params:** `status`, `severity`, `assigned_to`, `from`, `to`, `page`, `limit`.

#### `PATCH /api/v1/alerts/:id/status`
- **Purpose:** Transition alert triage state (`UNDER_INVESTIGATION`, `CONFIRMED_TRUE_POSITIVE`, `CLOSED_FALSE_POSITIVE`, `ESCALATED`).
- **Auth:** Bearer JWT | **Permissions:** All roles.
- **Request Body:**
  ```json
  {
    "status": "CLOSED_FALSE_POSITIVE",
    "rationale": "Authorized administrative logon activity verified with IT support."
  }
  ```
- **Validation:** When `status` is `CLOSED_FALSE_POSITIVE`, `rationale` is strictly required.

#### `POST /api/v1/alerts/:id/escalate`
- **Purpose:** Escalate a confirmed alert into an active Incident case.
- **Auth:** Bearer JWT | **Permissions:** All roles.
- **Request Body:** `{ "incident_title": "...", "severity": "HIGH", "summary": "..." }`.
- **Success Response (HTTP 201):** Created incident document (`INC-2026-0001`).

---

### 2.11 Group 11: Incidents (`/api/v1/incidents`)

#### `GET /api/v1/incidents`
- **Purpose:** List incident cases with status, severity, and SLA indicators.
- **Auth:** Bearer JWT | **Permissions:** All roles.

#### `GET /api/v1/incidents/:id`
- **Purpose:** Retrieve comprehensive incident details, linked alerts, evidence locker, and timeline.
- **Auth:** Bearer JWT | **Permissions:** All roles.

#### `PATCH /api/v1/incidents/:id`
- **Purpose:** Update incident status, severity, lead responder, or containment notes.
- **Auth:** Bearer JWT | **Permissions:** `ADMIN`, `SOC_MANAGER`, `INCIDENT_RESPONDER`.

---

### 2.12 Group 12: Threat Intelligence & IOCs (`/api/v1/iocs`)

#### `GET /api/v1/iocs`
- **Purpose:** List threat indicators with type, confidence, and severity filters.
- **Auth:** Bearer JWT | **Permissions:** All roles.

#### `POST /api/v1/iocs`
- **Purpose:** Manually create an indicator of compromise.
- **Auth:** Bearer JWT | **Permissions:** `ADMIN`, `SOC_MANAGER`, `INCIDENT_RESPONDER`.
- **Request Body:** `{ "value": "198.51.100.25", "type": "IPV4", "threat_type": "C2", "confidence": 90, "severity": "HIGH", "description": "..." }`.

#### `POST /api/v1/iocs/bulk`
- **Purpose:** Bulk import indicators via CSV or JSON array (maximum 10,000 items).
- **Auth:** Bearer JWT | **Permissions:** `ADMIN`, `SOC_MANAGER`.

#### `GET /api/v1/iocs/lookup/:val`
- **Purpose:** Instant lookup to check if an artifact matches active IOCs.
- **Auth:** Bearer JWT | **Permissions:** All roles.

---

### 2.13 Group 13: MITRE ATT&CK (`/api/v1/mitre`)

#### `GET /api/v1/mitre/coverage`
- **Purpose:** Return MITRE ATT&CK coverage matrix comparing enabled rules to tactics and techniques.
- **Auth:** Bearer JWT | **Permissions:** All roles.

---

### 2.14 Group 14: Security Analytics & Reports (`/api/v1/analytics`, `/api/v1/reports`)

#### `GET /api/v1/analytics/trends`
- **Purpose:** Retrieve time-series aggregations for MTTD, MTTR, and rule false-positive ratios.
- **Auth:** Bearer JWT | **Permissions:** `ADMIN`, `SOC_MANAGER`.

#### `POST /api/v1/reports/incident/:id`
- **Purpose:** Generate and export a Post-Incident Review (PIR) report.
- **Auth:** Bearer JWT | **Permissions:** `ADMIN`, `SOC_MANAGER`, `INCIDENT_RESPONDER`.
- **Request Body:** `{ "format": "MARKDOWN" }`.

---

### 2.15 Group 15: Audit Logs & System Administration (`/api/v1/audit-logs`, `/api/v1/settings`)

#### `GET /api/v1/audit-logs`
- **Purpose:** Query immutable compliance audit records.
- **Auth:** Bearer JWT | **Permissions:** `ADMIN` strictly.
- **Query Params:** `page`, `limit`, `action`, `actor`, `from`, `to`.

#### `GET /api/v1/settings`
- **Purpose:** Retrieve platform operational configurations.
- **Auth:** Bearer JWT | **Permissions:** `ADMIN`.

#### `PATCH /api/v1/settings/:key`
- **Purpose:** Update a configuration setting (e.g., `retention_days`).
- **Auth:** Bearer JWT | **Permissions:** `ADMIN`.

---

## 3. Inter-Service Communication Contract (Node.js <-> Python Detection Engine)

Communication between the Node.js backend and the Python detection service occurs over local loopback (`http://127.0.0.1:8000`) and is authenticated via the `X-Internal-Service-Key` header.

### 3.1 Detection Batch Submission: `POST /internal/detect/batch`
- **Caller:** Node.js Ingestion Gateway
- **Recipient:** Python Detection Service
- **Headers:** `X-Internal-Service-Key: <secret_service_token>`
- **Request Body:** Array of normalized events:
  ```json
  {
    "batch_id": "bch_91f83a20-b4d1-4198",
    "event_count": 1,
    "events": [ { ...normalized event document... } ]
  }
  ```
- **Success Response (HTTP 200):**
  ```json
  {
    "status": "PROCESSED",
    "evaluated_rules_count": 12,
    "matched_rules_count": 1,
    "processing_time_ms": 8
  }
  ```

### 3.2 Alert Creation Webhook: `POST /api/v1/alerts/internal`
- **Caller:** Python Detection Service
- **Recipient:** Node.js Application API
- **Headers:** `X-Internal-Service-Key: <secret_service_token>`
- **Request Body:** Synthesized Alert object:
  ```json
  {
    "rule_id": "672b14d8e4b09c1234567807",
    "title": "Multiple Failed Windows Logons Detected",
    "severity": "HIGH",
    "agent_id": "672b14d8e4b09c1234567804",
    "endpoint_id": "672b14d8e4b09c1234567803",
    "trigger_event_ids": ["672b14d8e4b09c1234567806"],
    "trigger_summary": {
      "user_name": "Administrator",
      "hostname": "DESKTOP-SECENG1",
      "source_ip": "127.0.0.1",
      "details": "Threshold exceeded: 5 failed logons within 60 seconds."
    },
    "mitre_mappings": [
      { "tactic": "Credential Access", "technique_id": "T1110" }
    ],
    "suppression_fingerprint": "a9f8b4c0d1e2"
  }
  ```
- **Success Response (HTTP 201):** Returns created alert record and triggers Socket.IO broadcast (`alert:new`).

### 3.3 Active Rules Synchronization: `GET /internal/rules/active`
- **Caller:** Python Detection Service
- **Recipient:** Node.js Application API
- **Headers:** `X-Internal-Service-Key: <secret_service_token>`
- **Success Response (HTTP 200):** Array of all currently enabled detection rules.

### 3.4 Detection Service Health: `GET /internal/health`
- **Caller:** Node.js Backend or Monitoring
- **Recipient:** Python Detection Service
- **Success Response (HTTP 200):** `{ "status": "HEALTHY", "active_rules_loaded": 12, "active_iocs_cached": 450 }`.
