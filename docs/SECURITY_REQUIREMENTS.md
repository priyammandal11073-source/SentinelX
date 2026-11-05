# SentinelX — Security Requirements & Threat Model

## 1. Security Architecture & Threat Philosophy

In a cybersecurity platform, the monitoring system itself is a high-value target for adversaries seeking to blind defenders, tamper with audit trails, or gain persistence. Therefore, **SentinelX adheres to Zero Trust principles across all system boundaries**.

### 1.1 Core Security Principles
1. **Logs and Threat Intel are Untrusted Input:** Security logs collected from endpoints and indicators imported from external feeds must be treated as hostile input. They may contain embedded exploit payloads, command injections, format string bugs, or Cross-Site Scripting (XSS) vectors designed to compromise the analyst's browser.
2. **Defense in Depth:** Security controls are layered: transport encryption, token authentication, cryptographic enrollment handshakes, schema validation, rate limiting, and output encoding.
3. **Least Privilege Enforcement:** Every component, service, user, and agent operates with the absolute minimum permissions required to perform its function.
4. **Zero Hardcoded Secrets:** Credentials, private keys, JWT secrets, and API tokens are injected strictly via environment variables and never committed to source control.

---

## 2. STRIDE Threat Model

The following STRIDE threat assessment identifies potential threats against SentinelX and specifies corresponding architectural countermeasures:

| Threat Category | Potential Attack Scenario | Countermeasure & Defensive Control |
|---|---|---|
| **Spoofing** | Attacker impersonates a legitimate endpoint agent and transmits fabricated security logs to deceive analysts. | Agents must authenticate using a unique `agent_id` and a high-entropy `agent_api_key` issued during cryptographic enrollment. Ingestion API verifies credentials on every batch. |
| **Tampering** | Attacker intercepts or modifies security telemetry in transit between the Windows endpoint and Ingestion Gateway. | Mandatory TLS 1.3 encryption for all network traffic. Ingestion API validates payload integrity using HMAC signatures or strict JSON schema checksums. |
| **Repudiation** | Malicious analyst modifies an alert status to `FALSE_POSITIVE` or deletes a detection rule, then denies the action. | Every administrative, analyst, or detection action is recorded in an append-only, immutable `audit_logs` collection containing user ID, IP address, timestamp, and action diff. |
| **Information Disclosure** | Unauthenticated user accesses raw security logs containing sensitive Windows domain usernames, internal IP addresses, or environment variables. | Strict JWT authentication and RBAC checks on all event exploration endpoints. API errors return sanitized error messages with zero stack traces or internal schema details. |
| **Denial of Service** | Compromised host floods Ingestion API with 100,000 fake events per second, exhausting database storage and CPU. | Token-bucket rate limiting per agent (100 batches/min). Max batch size capped at 100 events / 2MB. Dynamic backpressure via HTTP 429 `Retry-After`. |
| **Elevation of Privilege** | Tier 1 Security Analyst tampers with API requests to modify detection rules or create administrative user accounts. | Server-side RBAC validation middleware enforces permission checks independently of frontend UI controls. Role escalation is strictly prohibited. |

---

## 3. Application Security Requirements

### 3.1 Authentication & Session Management
- **Password Hashing:** Passwords must be hashed using **Argon2id** (memory cost: 64MB, time cost: 3 iterations, parallelism: 4) or **bcrypt** with a minimum work factor of 12. Plaintext passwords must never be logged or stored.
- **JWT Token Architecture:**
  - Access Token: Short-lived (15 minutes), signed with HMAC-SHA256 or RS256, carrying user ID and role claims.
  - Refresh Token: Long-lived (7 days), stored in an `httpOnly`, `Secure`, `SameSite=Strict` cookie, with database-backed token family tracking and automatic rotation to detect token reuse attacks.
- **Account Lockout:** Enforce temporary 15-minute account lockouts following 5 consecutive failed authentication attempts.

### 3.2 Role-Based Access Control (RBAC)
- All protected endpoints must execute server-side RBAC middleware (`requireRole(['ADMIN', ...])`) prior to executing controller logic.
- Analysts cannot elevate their own roles or modify permissions assigned to their account.
- Horizontal access controls prevent analysts from accessing restricted incidents without appropriate case assignment where required.

### 3.3 Input Validation & Injection Prevention
- **Schema Validation:** Ingestion and application APIs must validate 100% of incoming payloads against strict Zod (Node.js) or Pydantic (Python) schemas. Any unexpected fields must be stripped or rejected (`strict` mode).
- **NoSQL Injection Prevention:** Mongoose and MongoDB queries must use parameterized object filters. Raw strings must never be concatenated into query selectors.
- **Regular Expression Denial of Service (ReDoS):** Detection rules utilizing regex patterns must be sanitized and executed with timeout limits to prevent catastrophic backtracking.

### 3.4 Cross-Site Scripting (XSS) Prevention
- Security logs frequently contain strings generated by attackers (e.g., `<script>` tags in User-Agent, ProcessCommandLine, or filename fields).
- **Mandatory Output Encoding:** The React frontend must render all telemetry strings as text content, never utilizing `dangerouslySetInnerHTML`.
- Code inspector components must use properly escaped syntax highlighters.
- Content Security Policy (CSP) headers must restrict script execution strictly to local trusted bundles.

---

## 4. Agent & Ingestion Security Requirements

### 4.1 Agent Enrollment Lifecycle
1. **Enrollment Token Generation:** An Administrator generates an Enrollment Token via the web UI. Tokens are cryptographically random strings (UUIDv4 or 256-bit hex) associated with an expiration timestamp and maximum usage count.
2. **Handshake & Provisioning:** During installation, the Python agent transmits the enrollment token alongside host identifiers (Hostname, MAC, OS UUID).
3. **Credential Issuance:** Upon successful verification, the backend generates:
   - A unique `agent_id`
   - A cryptographically strong `agent_api_key` (SHA-256 hashed in database, plaintext returned once to agent).
4. **Secure Local Storage:** The agent stores its API key in a restricted-permission local configuration file (Windows ACL set to `SYSTEM` and `Administrators` only).

### 4.2 Ingestion Channel Hardening
- Agents communicate with the Ingestion Gateway strictly over HTTPS/TLS.
- Every ingestion batch request must present valid `X-SentinelX-Agent-ID` and `X-SentinelX-Agent-Key` headers.
- Agents whose keys have been marked as `REVOKED` in the database are immediately rejected with HTTP 401 Unauthorized.

---

## 5. Network & Inter-Service Security

### 5.1 Python Detection Service Isolation
- The Python Detection Service runs on internal loopback or private container network (Port 8000).
- It must **not** be exposed to public networks or external clients.
- All requests between Node.js and Python services must include an `X-Internal-Service-Key` header verified by FastAPI middleware.

### 5.2 Database Protection
- MongoDB must run with authentication enabled (`--auth`).
- Connection strings with embedded credentials must reside strictly in `.env` files.
- MongoDB port (27017) must bind strictly to `localhost` / internal Docker network.

---

## 6. Audit Logging & Compliance Requirements

### 6.1 Audit Trail Mandate
An immutable audit log entry must be generated synchronously for every state-altering action:
- User login / logout / failed authentication.
- Agent enrollment / revocation / status change.
- Detection rule creation / edit / toggle / deletion.
- Alert status change / assignment / triage note.
- Incident creation / status update / evidence addition.
- IOC creation / deletion / bulk import.
- System configuration modifications.

### 6.2 Audit Log Integrity
- Non-administrative users have zero access to the audit log viewer.
- The system provides **no API endpoint** to delete or alter records in the `audit_logs` collection.
- Audit records include: Timestamp, Actor ID, Actor Username, Action Type, Target Resource ID, Source IP Address, and Change Delta.

---

## 7. Data Retention & Privacy

- Security telemetry often contains Personally Identifiable Information (PII) such as usernames, workstation identifiers, and IP addresses.
- **Automated Purging:** Raw `security_events` are automatically purged after 14 days using MongoDB TTL indexes to comply with data minimization principles.
- **Incident Preservation:** Telemetry linked to active or escalated `incidents` is duplicated into the case evidence archive, ensuring long-term evidentiary integrity even after raw event TTL expiration.

