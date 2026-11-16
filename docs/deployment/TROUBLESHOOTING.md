# SentinelX — Operational Troubleshooting & Diagnostics Guide

This document provides a systematic diagnostic runbook for identifying, troubleshooting, and resolving operational issues across SentinelX services.

---

## 1. Quick Diagnostic Checklist

When experiencing issues, run the automated health check script first:

```powershell
# Windows
.\scripts\healthcheck.ps1
```
```bash
# Linux / macOS
./scripts/healthcheck.sh
```

---

## 2. Common Issues & Resolution Matrix

### Issue 1: Port Already in Use (Ports 80, 3000, 8000, or 27017)

**Symptom:**
`bind: address already in use` or container fails to bind to port.

**Resolution:**
1. Identify the conflicting process:
   ```powershell
   # Windows PowerShell
   Get-NetTCPConnection -LocalPort 3000, 8000, 80, 27017 -ErrorAction SilentlyContinue | Select-Object LocalPort, OwningProcess
   ```
   ```bash
   # Linux / macOS
   sudo lsof -i :3000,8000,80,27017
   ```
2. Either terminate the conflicting process or change the port mapping in `.env`:
   ```bash
   API_PORT=3001
   WEB_PORT=8080
   DETECTION_PORT=8001
   ```

---

### Issue 2: Fatal Startup Error: `PRODUCTION SECURITY VIOLATION`

**Symptom:**
`sentinelx-api` container exits immediately with code 1.
Logs show: `[FATAL] PRODUCTION SECURITY VIOLATION: JWT_ACCESS_SECRET is set to the default development secret`.

**Root Cause:**
In `NODE_ENV=production`, SentinelX blocks startup if default development keys or passwords are used.

**Resolution:**
Generate secure secrets in your `.env` file:
```bash
openssl rand -hex 32
```
Update `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `COOKIE_SECRET`, `SETTINGS_ENCRYPTION_KEY`, and `INTERNAL_SERVICE_KEY`.

---

### Issue 3: MongoDB Connection Refused or Timeout

**Symptom:**
`[Database] Primary MongoDB URI connection failed: connect ECONNREFUSED 127.0.0.1:27017`.

**Resolution:**
1. Check if the MongoDB container is running:
   ```bash
   docker ps --filter "name=sentinelx-mongodb"
   ```
2. Verify container logs:
   ```bash
   docker logs --tail 30 sentinelx-mongodb
   ```
3. Test container health check directly:
   ```bash
   docker exec -it sentinelx-mongodb mongosh --eval "db.runCommand({ ping: 1 }).ok"
   ```
4. If using native development, ensure Docker is running with `npm run docker:db:up`.

---

### Issue 4: Detection Engine Reports `Internal Service Key Mismatch`

**Symptom:**
FastAPI logs show `403 Forbidden` or `Failed to sync active detection rules: HTTP 403`.

**Root Cause:**
`INTERNAL_SERVICE_KEY` in `apps/api/.env` does not match `INTERNAL_SERVICE_KEY` in `services/detection/.env`.

**Resolution:**
Ensure both `.env` files share the exact same `INTERNAL_SERVICE_KEY` string.
Restart both services after updating:
```bash
docker compose restart sentinelx-api sentinelx-detection
```

---

### Issue 5: WebSocket / Socket.IO Reconnection Loops

**Symptom:**
Browser console displays `WebSocket connection to 'ws://localhost/socket.io/...' failed`.

**Root Cause:**
The reverse proxy (Nginx) is not configured with HTTP/1.1 and `Upgrade` connection headers, or `CORS_ORIGIN` does not permit the client domain.

**Resolution:**
1. Verify `apps/web/nginx.conf` contains:
   ```nginx
   location /socket.io/ {
       proxy_pass http://sentinelx-api:3000;
       proxy_http_version 1.1;
       proxy_set_header Upgrade $http_upgrade;
       proxy_set_header Connection "Upgrade";
   }
   ```
2. Verify that `CORS_ORIGIN` in `.env` includes your browser URL (e.g. `http://localhost`).

---

### Issue 6: 404 Not Found When Refreshing Web App Routes

**Symptom:**
Directly accessing `http://localhost/alerts` or refreshing the browser yields `404 Not Found`.

**Root Cause:**
Client-side Single Page Applications require the web server to route all non-file paths to `index.html`.

**Resolution:**
Ensure `apps/web/nginx.conf` includes:
```nginx
location / {
    try_files $uri $uri/ /index.html;
}
```

---

## 3. Log Inspection Commands

| Component | Container Command | Native Execution Path |
|---|---|---|
| **All Services** | `docker compose logs -f` | N/A |
| **Core API** | `docker logs -f sentinelx-api` | Console standard output |
| **Detection Engine** | `docker logs -f sentinelx-detection` | Console standard output |
| **MongoDB** | `docker logs -f sentinelx-mongodb` | `/data/db/mongod.log` |
| **Web Server** | `docker logs -f sentinelx-web` | `/var/log/nginx/error.log` |

---

## 4. Disaster Recovery & Reset Runbook

To perform a complete clean-slate restart (erasing all temporary volumes):

> [!CAUTION]
> This command will permanently erase all MongoDB data. Always create a backup with `./scripts/backup-db.sh` before running.

```bash
# 1. Stop and purge all containers and named volumes
docker compose down -v

# 2. Rebuild and launch fresh stack
docker compose up -d --build

# 3. Seed fresh roles, compliance baselines, and indexes
docker compose exec sentinelx-api npm run db:seed
docker compose exec sentinelx-api npm run db:indexes
```
