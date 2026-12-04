# SentinelX — Security Hardening Review & Vulnerability Assessment
**Stage 19 Security Engineering Audit**  
**Classification:** Internal Confidential / SOC Security Engineering  
**Scope:** `apps/api`, `apps/web`, `services/detection`, `agents/windows`  
**Date:** November 2026

---

## 1. Executive Summary

SentinelX underwent an extensive security hardening audit and remediation cycle in Stage 19. As an offline-first SIEM/SOC platform operating in sensitive air-gapped or restricted enterprise enclaves, SentinelX requires robust defense-in-depth across authentication, authorization, cryptographic storage, telemetry ingestion, and endpoint management.

This security review details the vulnerability analysis, threat severity classifications, implemented mitigations, and residual risk posture across all core platform subsystems.

---

## 2. Vulnerability Analysis & Remediations

### SEC-01: Symmetric Encryption at Rest for Sensitive System Settings
* **Severity:** **HIGH (CVSS: 7.5)**
* **Component:** `apps/api/src/services/adminService.ts`, `apps/api/src/models/SystemSetting.ts`
* **Vulnerability Description:** While sensitive configuration values (such as detection API keys, webhook signing secrets, and third-party alert credentials) were visually masked in the web frontend, they were historically persisted as plaintext strings in MongoDB. Any unauthorized database read access or database backup compromise would expose active credentials.
* **Remediation:** 
  - Implemented authenticated symmetric encryption at rest using **AES-256-GCM** in `apps/api/src/utils/crypto.ts`.
  - Every sensitive setting value is encrypted with a unique 96-bit (12-byte) initialization vector (IV) and a 128-bit (16-byte) authentication tag.
  - Stored format: `enc:v1:<iv_hex>:<authTag_hex>:<ciphertext_hex>`.
  - Cryptographic keys are derived from `SETTINGS_ENCRYPTION_KEY` configured via secure environment variables.
  - Plaintext values are decrypted strictly in memory upon verified operational requirement and are never exposed via REST endpoints.

### SEC-02: Instant Access Token Revocation upon Password Reset
* **Severity:** **HIGH (CVSS: 7.8)**
* **Component:** `apps/api/src/middleware/auth.ts`, `apps/api/src/services/adminService.ts`
* **Vulnerability Description:** Previously, resetting a user's password revoked their refresh tokens in the database, but stateless JWT access tokens remained valid until their expiration window (`15m`). An attacker holding an exfiltrated access token could continue executing authenticated actions after the victim or administrator performed a credential reset.
* **Remediation:**
  - Hardened JWT authentication middleware (`apps/api/src/middleware/auth.ts`) to cross-reference the token's issued-at timestamp (`decoded.iat`) against the user's `security.password_changed_at` timestamp.
  - Any access token issued prior to `password_changed_at` is immediately rejected with HTTP 401 `TOKEN_REVOKED`.
  - Refresh tokens are atomically revoked across all active sessions (`is_revoked: true`).

### SEC-03: Agent Enrollment Token Concurrency & Replay Protection
* **Severity:** **HIGH (CVSS: 7.4)**
* **Component:** `apps/api/src/services/agentService.ts:registerAgent`
* **Vulnerability Description:** The agent enrollment workflow queried token validity and subsequently marked it as consumed across separate database operations. Under high-concurrency race conditions, an attacker intercepting a single-use enrollment token could register multiple malicious or unmanaged agent endpoints before the token was marked used (TOCTOU flaw).
* **Remediation:**
  - Replaced two-phase read-then-write with an atomic MongoDB operation:
    ```ts
    EnrollmentToken.findOneAndUpdate(
      { token_hash, is_used: false, expires_at: { $gt: now } },
      { $set: { is_used: true, used_at: now } },
      { new: true }
    )
    ```
  - Only the single execution thread that successfully claims and marks the token can enroll the agent. Concurrent attempts fail immediately with HTTP 401.

### SEC-04: Separation of Duties & Dual Authorization for Playbook Execution
* **Severity:** **MEDIUM (CVSS: 6.5)**
* **Component:** `apps/api/src/services/playbookService.ts`, `apps/api/src/routes/playbooks.ts`
* **Vulnerability Description:** High-impact playbook actions (such as `REVOKE_AGENT_CREDENTIAL` or `ISOLATE_ENDPOINT`) were gated by approval workflows, but non-admin users could potentially approve their own execution requests if they possessed elevated role permissions, violating the four-eyes principle.
* **Remediation:**
  - Implemented strict separation of duties in `approveExecution`: Requesters are strictly prohibited from approving their own execution requests (`SELF_APPROVAL_PROHIBITED`) unless holding global `ADMIN` status.
  - Approval routes require mandatory written justification rationales recorded in immutable audit logs.

### SEC-05: Comprehensive NoSQL Injection Defense & Parameter Sanitization
* **Severity:** **HIGH (CVSS: 7.3)**
* **Component:** `apps/api/src/middleware/mongoSanitize.ts`, `apps/api/src/index.ts`
* **Vulnerability Description:** Express query parsers convert object-style query parameters (e.g., `?hostname[$ne]=x`) into JavaScript objects. If forwarded to Mongoose filters without explicit type coercion, attackers could bypass security filters or query unauthorized data segments.
* **Remediation:**
  - Implemented global `mongoSanitize` middleware that recursively strips keys starting with `$` or containing `.`.
  - Neutralized prototype pollution attempts (`__proto__`, `constructor`, `prototype`).
  - Added strict primitive validation in query services (e.g., `querySecurityEvents` in `ingestionService.ts`).

### SEC-06: Production Security Headers & Fingerprint Removal
* **Severity:** **LOW (CVSS: 3.4)**
* **Component:** `apps/api/src/middleware/securityHeaders.ts`, `apps/api/src/index.ts`
* **Vulnerability Description:** Default Express headers leaked server framework signatures via `X-Powered-By: Express` and omitted defensive HTTP headers protecting against MIME-sniffing, clickjacking, and cross-site framing.
* **Remediation:**
  - Explicitly disabled Express signature: `app.disable('x-powered-by')`.
  - Added centralized security header middleware enforcing:
    - `X-Content-Type-Options: nosniff`
    - `X-Frame-Options: DENY`
    - `Strict-Transport-Security: max-age=31536000; includeSubDomains` (in production)
    - `Referrer-Policy: strict-origin-when-cross-origin`
    - `Content-Security-Policy: default-src 'self'`

### SEC-07: Concurrency-Safe Last-Active-Administrator Lockout Protection
* **Severity:** **MEDIUM (CVSS: 5.9)**
* **Component:** `apps/api/src/services/adminService.ts`
* **Vulnerability Description:** Demoting or deactivating administrator accounts verified that at least one active administrator remained. Concurrent demotion requests could race, allowing the last two administrators to simultaneously demote each other and lock the organization out of administrative access.
* **Remediation:**
  - Serialized user update operations using an in-process mutex (`AsyncMutex`) around administrator count verification and status transitions.
  - Enforced strict self-demotion and self-disable barriers for acting administrators.

### SEC-08: Audit Log Payload Sanitization & Circular Reference Defense
* **Severity:** **MEDIUM (CVSS: 5.3)**
* **Component:** `apps/api/src/services/auditService.ts`
* **Vulnerability Description:** Complex object payloads passed to `recordAudit` could accidentally contain unredacted credential fields (e.g. `password_hash`, `api_key`), or cause `RangeError: Maximum call stack size exceeded` when encountering circular references or Mongoose document internal structures.
* **Remediation:**
  - Enhanced `sanitizeAuditPayload` with `WeakSet` tracking for circular references, depth limits, and Mongoose `.toObject()` normalization.
  - Automatically redacts any keys matching `/(password|hash|token|secret|api[_-]?key|credential|auth|cookie|jwt)/i` with `'[REDACTED]'`.

---

## 3. Residual Risk & Architectural Posture

| Risk Area | Inherent Risk | Mitigating Controls | Residual Risk |
| :--- | :--- | :--- | :--- |
| **Settings at Rest** | High | AES-256-GCM authenticated encryption with external key derivation | Low |
| **JWT Session Hijacking** | High | 15-minute access token lifespan, instant revocation on password change, refresh rotation | Low |
| **Agent Spoofing** | High | Single-use atomic enrollment tokens, HMAC request signatures, instant revocation | Low |
| **Privilege Escalation** | Medium | Dual authorization, four-eyes principle, last-admin lockout mutex | Very Low |
| **NoSQL Operator Injection** | High | Global input sanitizer, recursive query scrubbing, primitive casting | Very Low |
| **Information Leakage** | Low | Obfuscated Mongoose CastError messages, generic 400 responses, no stack traces | Negligible |
