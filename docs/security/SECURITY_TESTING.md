# SentinelX — Security Testing & Verification Catalog
**Stage 19 Automated Security Test Documentation**  
**Test Runner:** Vitest v5.1.0 (Node.js) & Pytest v9.2.0 (Python)  
**Test Location:** `apps/api/src/__tests__/securityHardening.test.ts`

---

## 1. Overview

Stage 19 introduces a dedicated security verification suite (`securityHardening.test.ts`) covering 20 automated security test cases designed to prevent regressions in authentication, authorization, session invalidation, cryptographic protections, input sanitization, and privilege escalation defenses.

---

## 2. Security Test Catalog (`securityHardening.test.ts`)

| # | Test Suite Category | Test Case Description | Expected Result |
| :--- | :--- | :--- | :--- |
| **1** | **HTTP Security Headers** | Should set defensive HTTP response headers (CSP, HSTS, X-Content-Type-Options) | `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin` |
| **2** | **HTTP Security Headers** | Should strip Express `X-Powered-By` fingerprint header | `res.headers['x-powered-by']` is `undefined` |
| **3** | **Authentication & Invalidation** | Should reject unauthenticated requests to protected endpoints | HTTP 401 `AUTH_REQUIRED` |
| **4** | **Authentication & Invalidation** | Should reject malformed or forged JWT access tokens | HTTP 401 `INVALID_TOKEN` |
| **5** | **Authentication & Invalidation** | Should immediately invalidate access tokens issued prior to password reset | HTTP 401 `TOKEN_REVOKED` |
| **6** | **RBAC & Privilege Escalation** | Should block non-ADMIN users from accessing administrative endpoints | HTTP 403 `FORBIDDEN` |
| **7** | **RBAC & Privilege Escalation** | Should prevent analysts from updating alert status without `alerts:UPDATE` | HTTP 403 `FORBIDDEN` |
| **8** | **RBAC & Privilege Escalation** | Should allow SOC_MANAGER with `alerts:UPDATE` to proceed past RBAC check | Passes RBAC check |
| **9** | **RBAC & Privilege Escalation** | Should prevent an administrator from demoting or disabling their own account | HTTP 400 `SELF_DISABLE_PROHIBITED` |
| **10** | **Data Encryption at Rest** | Should encrypt sensitive settings using authenticated AES-256-GCM | Value matches `enc:v1:<iv>:<tag>:<ciphertext>` |
| **11** | **Data Encryption at Rest** | Should successfully decrypt authenticated ciphertext in memory | Decrypted value matches original plaintext |
| **12** | **Data Encryption at Rest** | Should detect tampered ciphertext and reject with error | Throws cryptographic authentication failure |
| **13** | **Data Encryption at Rest** | Should mask sensitive settings in API outputs | API returns `••••••••••••` |
| **14** | **Input Sanitization & NoSQL** | Should strip MongoDB operator keys starting with `$` from body and query | Keys starting with `$` are stripped |
| **15** | **Input Sanitization & NoSQL** | Should neutralize prototype pollution attempts (`__proto__`, `constructor`) | Prototype properties ignored |
| **16** | **Agent Security** | Should atomically burn single-use enrollment tokens and prevent race reuse | First succeeds (201), concurrent requests fail (401) |
| **17** | **Agent Security** | Should reject agent authentication if agent has been revoked | HTTP 401 `AGENT_REVOKED` |
| **18** | **Audit Log Scrubbing** | Should automatically scrub passwords, tokens, and API keys from audit logs | Replaced with `'[REDACTED]'` |
| **19** | **Separation of Duties** | Should prohibit non-admin users from approving their own playbook execution | HTTP 403 `SELF_APPROVAL_PROHIBITED` |
| **20** | **Information Disclosure** | Should return clean 400 on invalid ObjectId format without driver stack leaks | HTTP 400 `INVALID_RESOURCE_ID` |

---

## 3. How to Execute Security Regression Tests

### Run Dedicated Security Hardening Suite
```bash
npx vitest run apps/api/src/__tests__/securityHardening.test.ts
```

### Run Complete API Test Suite (All 22 Test Files)
```bash
npm run test:api
```

### Run Python Detection Engine Tests
```bash
services\detection\.venv\Scripts\pytest.exe services\detection\tests
```

### Run Windows Agent Tests
```bash
powershell -Command "cd agents/windows; .venv\Scripts\python.exe -m pytest tests"
```

### Run Workspace Typechecks and Build Gates
```bash
npm run typecheck:api
npm run typecheck:web
npm run build:web
```
