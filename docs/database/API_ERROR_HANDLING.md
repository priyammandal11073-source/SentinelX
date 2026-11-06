# SentinelX — API Error Handling & Status Codes Specification

## 1. Error Handling Philosophy

SentinelX enforces a deterministic, secure error handling architecture across all public and internal interfaces:
1. **Predictable Schema:** Every error response follows a uniform JSON structure.
2. **Defensive Obfuscation:** Error messages returned to clients never leak internal implementation details, database connection strings, collection names, SQL/NoSQL query fragments, or raw stack traces.
3. **Traceability:** Every error response includes a unique `request_id` allowing engineers to correlate client-facing issues with detailed server-side audit and error logs.
4. **Actionable Client Codes:** Machine-readable error codes (e.g., `TOKEN_EXPIRED`, `BATCH_SIZE_EXCEEDED`) enable client applications and endpoint agents to execute deterministic retry or re-authentication flows.

---

## 2. Standardized Error Response Envelope

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_FAILED",
    "message": "The submitted event batch contains schema validation errors.",
    "details": [
      {
        "field": "events[0].event_id",
        "issue": "Required number, received null."
      }
    ],
    "request_id": "req_f47ac10b",
    "timestamp": "2026-11-06T12:00:00.000Z"
  }
}
```

---

## 3. Comprehensive Error Code Catalog

### 3.1 Authentication & Authorization Errors
| Error Code | HTTP Status | Description & Trigger Scenario | Client Handling Strategy |
|---|:---:|---|---|
| `AUTH_REQUIRED` | `401 Unauthorized` | Missing or malformed `Authorization: Bearer` header. | Redirect to login. |
| `TOKEN_EXPIRED` | `401 Unauthorized` | Access token lifetime (15 minutes) has elapsed. | Call `/api/v1/auth/refresh` silently. |
| `INVALID_CREDENTIALS` | `401 Unauthorized` | Incorrect username or password. | Prompt user; increment failed attempt counter. |
| `REFRESH_TOKEN_INVALID` | `401 Unauthorized` | Refresh token expired, revoked, or token family reused. | Terminate session; prompt login. |
| `ACCOUNT_LOCKED` | `423 Locked` | 5 consecutive failed login attempts reached; locked for 15 min. | Display lockout timer to user. |
| `FORBIDDEN_INSUFFICIENT_ROLE` | `403 Forbidden` | Authenticated user lacks RBAC permissions for the resource. | Render access denied notification. |

### 3.2 Endpoint Agent & Ingestion Errors
| Error Code | HTTP Status | Description & Trigger Scenario | Client Handling Strategy |
|---|:---:|---|---|
| `AGENT_UNAUTHENTICATED` | `401 Unauthorized` | Missing `X-SentinelX-Agent-ID` or invalid `X-SentinelX-Agent-Key`. | Check local agent configuration file. |
| `AGENT_REVOKED` | `401 Unauthorized` | Agent key has been permanently revoked by an administrator. | Agent halts transmission and logs critical error. |
| `ENROLLMENT_TOKEN_INVALID` | `401 Unauthorized` | Agent registration token expired, revoked, or malformed. | Request new token from administrator. |
| `INVALID_BATCH_PAYLOAD` | `400 Bad Request` | Batch JSON payload does not match Zod schema. | Log error; drop invalid event to avoid queue block. |
| `BATCH_SIZE_EXCEEDED` | `400 Bad Request` | Batch exceeds 100 events or 2MB payload ceiling. | Reduce agent batch flush size. |
| `RATE_LIMIT_EXCEEDED` | `429 Too Many Requests` | Agent sent > 100 batches in a 60-second window. | Agent halts for duration in `Retry-After` header. |

### 3.3 Resource & Validation Errors
| Error Code | HTTP Status | Description & Trigger Scenario | Client Handling Strategy |
|---|:---:|---|---|
| `VALIDATION_FAILED` | `400 Bad Request` | Request parameters or body failed schema validation. | Highlight invalid input fields in UI. |
| `MALFORMED_JSON` | `400 Bad Request` | Request body cannot be parsed as valid JSON. | Verify payload serialization. |
| `RESOURCE_NOT_FOUND` | `404 Not Found` | Requested ID does not exist in the collection. | Display 404 state to user. |
| `DUPLICATE_RESOURCE` | `409 Conflict` | Attempted to insert a unique constraint conflict (e.g. username). | Notify user that resource exists. |
| `INVALID_STATE_TRANSITION` | `422 Unprocessable` | Illegal triage transition (e.g., closing an unassigned incident). | Enforce workflow rules. |

### 3.4 Server & Database Errors
| Error Code | HTTP Status | Description & Trigger Scenario | Client Handling Strategy |
|---|:---:|---|---|
| `DATABASE_UNAVAILABLE` | `503 Service Unavailable` | MongoDB is unreachable or connection pool exhausted. | Return Retry-After; alert administrator. |
| `DETECTION_SERVICE_UNREACHABLE`| `503 Service Unavailable` | Python FastAPI engine is down or unresponsive. | Ingestion continues; detection queues retry. |
| `INTERNAL_SERVER_ERROR` | `500 Internal Server Error`| Unhandled server exception. | Display generic error with `request_id`. |

---

## 4. HTTP Status Code Mapping Matrix

| Status Code | Standard Meaning | SentinelX Architectural Usage |
|---|---|---|
| **200 OK** | Request succeeded | Standard for successful `GET`, `PATCH`, and `PUT` operations. |
| **201 Created** | Resource created | Standard for successful `POST` operations creating database records. |
| **202 Accepted** | Request accepted for processing | **Strictly used for Ingestion API (`POST /api/v1/events/ingest`)** acknowledging that the event batch was validated and queued. |
| **400 Bad Request** | Invalid client input | Schema validation failure, malformed JSON, or missing required fields. |
| **401 Unauthorized** | Missing/invalid authentication | Invalid user JWT or invalid agent API key. |
| **403 Forbidden** | Authenticated but unauthorized | User role has insufficient permissions under the RBAC matrix. |
| **404 Not Found** | Resource missing | Entity ID (user, alert, incident, rule) does not exist. |
| **409 Conflict** | Resource conflict | Unique key conflict (e.g., duplicate username or indicator value). |
| **422 Unprocessable** | Semantic business logic error | Invalid lifecycle state transition or missing mandatory triage note. |
| **423 Locked** | Account locked | User account locked due to repeated authentication failures. |
| **429 Too Many Requests**| Rate limit hit | Token-bucket limit reached; contains `Retry-After` header. |
| **500 Internal Error** | Unhandled exception | Unexpected runtime error; stack trace logged internally, redacted from response. |
| **503 Unavailable** | Upstream/database failure | MongoDB or detection engine down; triggers backpressure. |
