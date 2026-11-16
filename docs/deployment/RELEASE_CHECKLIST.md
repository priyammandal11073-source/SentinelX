# SentinelX — Release Engineering Checklist & Verification Guide

This checklist governs the quality gates, validation commands, deployment steps, and rollback procedures required for releasing new versions of the SentinelX platform.

---

## 1. Versioning Policy & Current Release

SentinelX follows [Semantic Versioning (SemVer)](https://semver.org/): `MAJOR.MINOR.PATCH`.

- **Current Platform Release:** `v1.0.0`
- **Release Codename:** *SentinelX General Availability (GA)*
- **Core API Version:** `1.0.0`
- **Detection Service Version:** `1.0.0`
- **Web Interface Version:** `1.0.0`

---

## 2. Pre-Release Quality Gates

Every release must pass all automated verification gates without errors or regressions before deployment.

### Quality Gate Summary Matrix

| Gate | Command | Passing Criteria | Status |
|---|---|---|:---:|
| **Web Typecheck** | `npm run typecheck:web` | `tsc --noEmit` exits with 0 errors | **PASSED** |
| **API Typecheck** | `npm run typecheck:api` | `tsc --noEmit` exits with 0 errors | **PASSED** |
| **Web Production Build** | `npm run build:web` | Vite bundle generated in `apps/web/dist` | **PASSED** |
| **API Production Build** | `npm run build:api` | Transpiled JS generated in `apps/api/dist` | **PASSED** |
| **API Automated Tests** | `npm run test:api` | 24 test suites, 259 tests passing | **PASSED** |
| **Detection Pytest Suite** | `pytest services/detection/tests` | 31 tests passing | **PASSED** |
| **Compose Syntax Audit** | `docker compose config` | 0 syntax or dependency schema errors | **PASSED** |
| **Index Verification** | `npm run db:indexes` | 23 collection schemas synchronized | **PASSED** |

---

## 3. Pre-Deployment Configuration Audit

Before running deployment commands in production:

- [ ] `.env` created from `.env.example`.
- [ ] `NODE_ENV` set to `production`.
- [ ] `ALLOW_INSECURE_DEV_SECRETS` set to `false`.
- [ ] Cryptographic keys generated via `openssl rand -hex 32`:
  - [ ] `JWT_ACCESS_SECRET`
  - [ ] `JWT_REFRESH_SECRET`
  - [ ] `COOKIE_SECRET`
  - [ ] `SETTINGS_ENCRYPTION_KEY`
  - [ ] `INTERNAL_SERVICE_KEY`
- [ ] `ADMIN_INITIAL_PASSWORD` changed from development default.
- [ ] `CORS_ORIGIN` restricted to designated production hostnames.
- [ ] Database credentials (`MONGO_INITDB_ROOT_PASSWORD`) rotated.

---

## 4. Deployment Execution Steps

```bash
# Step 1: Clean build and start all containers
docker compose up -d --build

# Step 2: Verify container health
docker compose ps

# Step 3: Seed initial roles and compliance baselines (first-time only)
docker compose exec sentinelx-api npm run db:seed

# Step 4: Synchronize database schema indexes
docker compose exec sentinelx-api npm run db:indexes

# Step 5: Run comprehensive platform healthcheck
./scripts/healthcheck.sh   # (or .\scripts\healthcheck.ps1 on Windows)
```

---

## 5. Post-Deployment Smoke Verification

Verify core operational workflows manually or via API:

1. **Service Health Check:**
   `GET http://localhost:3000/api/v1/health` returns HTTP 200 with `status: "HEALTHY"`.
2. **Authentication Flow:**
   Log in at `http://localhost` using the seeded administrative credentials. Verify JWT cookie and profile state.
3. **Telemetry Ingestion:**
   Submit a test security event batch via `POST /api/v1/events/ingest`. Verify response HTTP 200 with batch acknowledgment.
4. **Detection Pipeline:**
   Verify the event is evaluated by the detection service and appears in the Events explorer.
5. **Real-Time Live Updates:**
   Verify Socket.IO connection status indicator displays "SOC Engine Online" in the sidebar footer.

---

## 6. Upgrade & Rollback Procedures

### Standard Upgrade Procedure
1. Create a database backup:
   ```bash
   ./scripts/backup-db.sh
   ```
2. Pull latest code or check out release tag:
   ```bash
   git pull origin main
   ```
3. Rebuild and launch containers:
   ```bash
   docker compose up -d --build
   ```
4. Run database index synchronization:
   ```bash
   docker compose exec sentinelx-api npm run db:indexes
   ```

### Emergency Rollback Procedure
If a release causes regressions or critical defects:
1. Revert code to the previous known-good tag:
   ```bash
   git checkout v0.9.x
   ```
2. Re-deploy container images:
   ```bash
   docker compose up -d --build
   ```
3. If database migrations occurred, restore the pre-release backup:
   ```bash
   ./scripts/restore-db.sh backups/pre_release_backup.archive.gz
   ```
4. Verify health with `./scripts/healthcheck.sh`.
