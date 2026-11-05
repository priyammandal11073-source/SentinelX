# SentinelX — API Design & Ingestion Contract Specification

## 1. API Architecture & Standards

The SentinelX API adheres to RESTful conventions, strict JSON payload encoding, predictable HTTP status codes, and centralized error handling.

### 1.1 Base URL & Versioning
All public and internal endpoints are prefixed with the API version:
- Application & Public API: `/api/v1`
- Internal Service Inter-communication: `/internal`

### 1.2 Authentication Schemes
1. **User Bearer Authentication:** Standard `Authorization: Bearer <jwt_access_token>` header for all authenticated analyst and admin web requests.
2. **Agent Token Authentication:** Custom header `X-SentinelX-Agent-Key: <agent_api_key>` combined with `X-SentinelX-Agent-ID: <agent_id>` for endpoint ingestion and heartbeat endpoints.
3. **Internal Microservice Token:** Pre-shared secret header `X-Internal-Service-Key: <secret_token>` for communication between Node.js backend and Python detection service.

### 1.3 Standard Response & Error Envelope
All endpoints return a uniform response envelope:

```json
// Success Response
{
  "success": true,
  "data": { ... },
  "meta": {
    "timestamp": "2026-11-06T03:15:00.000Z",
    "request_id": "req_84f93a10"
  }
}

// Error Response
{
  "success": false,
  "error": {
    "code": "INVALID_PAYLOAD",
    "message": "Field 'user.name' cannot be null",
    "details": [
      { "field": "events[0].user.name", "issue": "Required string" }
    ]
  },
  "meta": {
    "timestamp": "2026-11-06T03:15:00.000Z",
    "request_id": "req_84f93a10"
  }
}
```

---

## 2. API Endpoint Groups

### 2.1 Authentication & Session (`/api/v1/auth`)
| Method | Route | Description | Auth Required |
|---|---|---|---|
| `POST` | `/api/v1/auth/login` | Authenticate analyst with username/password. Returns access token + sets httpOnly refresh cookie. | None |
| `POST` | `/api/v1/auth/refresh` | Exchange refresh token for fresh 15-minute access token. | Refresh Cookie |
| `POST` | `/api/v1/auth/logout` | Invalidate current session and revoke refresh token. | Bearer JWT |
| `GET` | `/api/v1/auth/me` | Fetch authenticated user profile, permissions, and active role. | Bearer JWT |

### 2.2 Endpoint & Agent Management (`/api/v1/agents`)
| Method | Route | Description | Auth Required |
|---|---|---|---|
| `POST` | `/api/v1/agents/tokens` | Generate single-use or multi-use cryptographic enrollment token. | Bearer JWT (Admin) |
| `POST` | `/api/v1/agents/register` | Initial agent handshake: validates enrollment token, returns `agent_id` and permanent `agent_api_key`. | Enrollment Token |
| `POST` | `/api/v1/agents/:id/heartbeat` | Agent transmits periodic status, health metrics, and queue depth. | Agent Key |
| `GET` | `/api/v1/agents` | List all registered agents with real-time status and telemetry counters. | Bearer JWT |
| `GET` | `/api/v1/agents/:id` | Fetch detailed endpoint profile and configuration. | Bearer JWT |
| `DELETE` | `/api/v1/agents/:id` | Revoke agent key and mark status as `REVOKED`. | Bearer JWT (Admin) |

### 2.3 Event Ingestion & Explorer (`/api/v1/events`)
| Method | Route | Description | Auth Required |
|---|---|---|---|
| `POST` | `/api/v1/events/ingest` | High-throughput batch ingestion endpoint for agents. | Agent Key |
| `GET` | `/api/v1/events` | Query and filter normalized security events with pagination. | Bearer JWT |
| `GET` | `/api/v1/events/:id` | Fetch full event document including raw XML payload. | Bearer JWT |
| `GET` | `/api/v1/events/stats/volume` | Return aggregated ingestion velocity time-series (events/sec). | Bearer JWT |

### 2.4 Detection Rules (`/api/v1/rules`)
| Method | Route | Description | Auth Required |
|---|---|---|---|
| `GET` | `/api/v1/rules` | List all detection rules with enabled status and MITRE tags. | Bearer JWT |
| `POST` | `/api/v1/rules` | Create a new declarative detection rule. | Bearer JWT (Admin / Manager) |
| `GET` | `/api/v1/rules/:id` | Fetch rule details and match logic. | Bearer JWT |
| `PUT` | `/api/v1/rules/:id` | Update rule parameters, severity, or threshold logic. | Bearer JWT (Admin / Manager) |
| `PATCH` | `/api/v1/rules/:id/toggle` | Enable or disable rule in real-time. | Bearer JWT (Admin / Manager) |
| `DELETE` | `/api/v1/rules/:id` | Delete a detection rule. | Bearer JWT (Admin) |

### 2.5 Alert Operations (`/api/v1/alerts`)
| Method | Route | Description | Auth Required |
|---|---|---|---|
| `GET` | `/api/v1/alerts` | Filter and paginate security alerts (by severity, status, host). | Bearer JWT |
| `GET` | `/api/v1/alerts/:id` | Retrieve full alert details, matched events, and notes. | Bearer JWT |
| `PATCH` | `/api/v1/alerts/:id/status` | Update alert triage state (`UNDER_INVESTIGATION`, `TRUE_POSITIVE`, `FALSE_POSITIVE`, `CLOSED`). | Bearer JWT |
| `PATCH` | `/api/v1/alerts/:id/assign` | Assign alert to a specific analyst. | Bearer JWT |
| `POST` | `/api/v1/alerts/:id/notes` | Append an investigative note to the alert record. | Bearer JWT |
| `POST` | `/api/v1/alerts/:id/escalate` | Escalate an alert into a new or existing Incident case. | Bearer JWT |

### 2.6 Incident Response (`/api/v1/incidents`)
| Method | Route | Description | Auth Required |
|---|---|---|---|
| `GET` | `/api/v1/incidents` | List active and historical incident cases. | Bearer JWT |
| `POST` | `/api/v1/incidents` | Create a new incident case. | Bearer JWT |
| `GET` | `/api/v1/incidents/:id` | Fetch comprehensive case details, timeline, and linked alerts. | Bearer JWT |
| `PATCH` | `/api/v1/incidents/:id` | Update case status, severity, lead responder, or remediation notes. | Bearer JWT |
| `POST` | `/api/v1/incidents/:id/timeline`| Append a milestone, evidence item, or action to the investigation timeline. | Bearer JWT |

### 2.7 Threat Intelligence & IOCs (`/api/v1/iocs`)
| Method | Route | Description | Auth Required |
|---|---|---|---|
| `GET` | `/api/v1/iocs` | List active indicators with type, confidence, and severity filters. | Bearer JWT |
| `POST` | `/api/v1/iocs` | Add a new indicator of compromise. | Bearer JWT (Admin / Manager / IR) |
| `POST` | `/api/v1/iocs/bulk` | Bulk import indicators via CSV or JSON array. | Bearer JWT (Admin / Manager) |
| `GET` | `/api/v1/iocs/lookup/:val`| Check whether a specific IP/domain/hash matches known IOCs. | Bearer JWT |
| `DELETE` | `/api/v1/iocs/:id` | Deactivate or delete an indicator. | Bearer JWT (Admin) |

### 2.8 MITRE ATT&CK & Analytics (`/api/v1/mitre` & `/api/v1/dashboard`)
| Method | Route | Description | Auth Required |
|---|---|---|---|
| `GET` | `/api/v1/mitre/coverage` | Return detection coverage matrix (techniques vs active rules). | Bearer JWT |
| `GET` | `/api/v1/mitre/alerts` | Aggregate historical alerts mapped across MITRE tactics. | Bearer JWT |
| `GET` | `/api/v1/dashboard/metrics` | Retrieve high-level summary cards (active alerts, online agents, MTTD/MTTR). | Bearer JWT |

### 2.9 Internal Detection Inter-Service API (`/internal`)
| Method | Route | Description | Auth Required |
|---|---|---|---|
| `POST` | `/internal/detect/batch` | Node Ingestion forwards normalized batch to Python Detection Engine. | Internal Secret |
| `POST` | `/api/v1/alerts/internal`| Python Detection Engine creates new alert on Node Backend. | Internal Secret |
| `GET` | `/internal/rules/active` | Python Detection Engine fetches latest active rules from MongoDB. | Internal Secret |

---

## 3. Initial Event Ingestion Contract Specification

### 3.1 Ingestion Request Contract: `POST /api/v1/events/ingest`
- **Headers:**
  - `Content-Type: application/json`
  - `X-SentinelX-Agent-ID: agt_9b1deb4d3b7d459`
  - `X-SentinelX-Agent-Key: agk_sec_e4b10...`
- **Constraints:**
  - Maximum batch size: 100 events per request.
  - Maximum payload size: 2 MB.

#### Sample Batch Request Payload
```json
{
  "agent_id": "agt_9b1deb4d3b7d459",
  "sent_at": "2026-11-06T03:12:00.120Z",
  "batch_size": 2,
  "events": [
    {
      "source_provider": "Microsoft-Windows-Security-Auditing",
      "event_id": 4625,
      "channel": "Security",
      "timestamp": "2026-11-06T03:11:58.450Z",
      "raw_data": {
        "TargetUserName": "Administrator",
        "TargetDomainName": "WORKGROUP",
        "Status": "0xC000006D",
        "SubStatus": "0xC000006A",
        "LogonType": 2,
        "WorkstationName": "DESKTOP-WIN11PRO",
        "IpAddress": "127.0.0.1",
        "IpPort": "50432",
        "ProcessName": "C:\\Windows\\System32\\runas.exe"
      }
    },
    {
      "source_provider": "Microsoft-Windows-Security-Auditing",
      "event_id": 4688,
      "channel": "Security",
      "timestamp": "2026-11-06T03:11:59.010Z",
      "raw_data": {
        "NewProcessName": "C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe",
        "CommandLine": "powershell.exe -ExecutionPolicy Bypass -enc W2FkbWluXQ==",
        "ParentProcessName": "C:\\Windows\\System32\\cmd.exe",
        "SubjectUserName": "priya",
        "SubjectDomainName": "DESKTOP-WIN11PRO",
        "ProcessId": "0x14a8"
      }
    }
  ]
}
```

### 3.2 Normalized Schema Output (Stored in MongoDB)
The Ingestion Gateway normalizes the above Windows Event Log fields into the common schema:

```json
{
  "_id": "672b14d8e4b09c1234567890",
  "@timestamp": "2026-11-06T03:11:58.450Z",
  "received_at": "2026-11-06T03:12:00.150Z",
  "agent_id": "agt_9b1deb4d3b7d459",
  "event": {
    "code": 4625,
    "action": "logon-failed",
    "provider": "Microsoft-Windows-Security-Auditing",
    "severity_level": "MEDIUM",
    "category": "authentication"
  },
  "host": {
    "hostname": "DESKTOP-WIN11PRO",
    "ip": "127.0.0.1",
    "os": "windows"
  },
  "user": {
    "name": "Administrator",
    "domain": "WORKGROUP",
    "logon_type": 2
  },
  "process": {
    "name": "runas.exe",
    "path": "C:\\Windows\\System32\\runas.exe"
  },
  "network": {
    "source_ip": "127.0.0.1",
    "source_port": 50432
  },
  "raw": { ... },
  "tags": ["windows", "security", "authentication", "logon-failed"]
}
```

### 3.3 Batch Ingestion Responses
- **HTTP 202 Accepted:** Batch validated and queued for persistence and detection.
```json
{
  "success": true,
  "data": {
    "status": "ACCEPTED",
    "accepted_count": 2,
    "rejected_count": 0,
    "batch_processing_time_ms": 14
  }
}
```
- **HTTP 400 Bad Request:** Payload malformed or schema validation failed.
- **HTTP 401 Unauthorized:** Invalid or missing agent API key.
- **HTTP 429 Too Many Requests:** Rate limit exceeded. Contains `Retry-After: 5` header.

