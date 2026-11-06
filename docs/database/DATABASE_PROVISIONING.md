# SentinelX — Local MongoDB Docker Provisioning Specification

## 1. Provisioning Strategy & Constraints

As established in the confirmed technical decisions, local development on Windows 11 utilizes **Docker Compose** to provision an isolated, reproducible **MongoDB 7.0 Community Server** instance. 

> **Documentation-Only Boundary:** This document specifies the complete configuration, environment variables, health checks, and lifecycle commands for the database container. In accordance with project rules, the actual `docker-compose.db.yml` file and container runtime will be instantiated in the implementation stage, not during this design stage.

### 1.1 Core Provisioning Principles
1. **Isolated Service Definition:** The database runs via a dedicated compose manifest: `docker-compose.db.yml`. This decouples database lifecycle management from application code restarts.
2. **Loopback Network Binding:** The container port is bound strictly to `127.0.0.1:27017`, preventing external network access from local area networks.
3. **Data Durability:** All database files reside on a persistent Docker named volume (`sentinelx_mongo_data`), ensuring zero telemetry or credential loss across container restarts, image updates, or system reboots.
4. **Enforced Authentication:** MongoDB is launched with authentication enabled (`--auth`). Root and application credentials are never hardcoded and are injected strictly via `.env` variables.
5. **Bounded Memory Footprint:** MongoDB's WiredTiger cache size is explicitly capped (`--wiredTigerCacheSizeGB 0.5`) to ensure predictable, low memory utilization on a developer workstation.

---

## 2. Planned `docker-compose.db.yml` Specification

The planned service definition will be structured as follows:

```yaml
version: '3.8'

services:
  sentinelx-mongo:
    image: mongo:7.0-jammy
    container_name: sentinelx-mongodb
    restart: unless-stopped
    ports:
      - "127.0.0.1:27017:27017"
    environment:
      MONGO_INITDB_ROOT_USERNAME: ${MONGO_ROOT_USER:-sentinelx_admin}
      MONGO_INITDB_ROOT_PASSWORD: ${MONGO_ROOT_PASSWORD}
      MONGO_INITDB_DATABASE: ${MONGO_DATABASE:-sentinelx}
    volumes:
      - sentinelx_mongo_data:/data/db
      - ./docker/mongo-init:/docker-entrypoint-initdb.d:ro
    command: [
      "mongod",
      "--auth",
      "--bind_ip", "0.0.0.0",
      "--wiredTigerCacheSizeGB", "0.5"
    ]
    healthcheck:
      test: ["CMD", "mongosh", "--eval", "db.runCommand({ ping: 1 }).ok", "--quiet"]
      interval: 10s
      timeout: 5s
      retries: 5
      start_period: 15s

volumes:
  sentinelx_mongo_data:
    name: sentinelx_mongo_data
```

---

## 3. Environment Variable Configuration

Database credentials are managed exclusively through environment files (`.env`) excluded from source control:

| Variable Name | Required | Default Local Value | Description |
|---|:---:|---|---|
| `MONGO_ROOT_USER` | Yes | `sentinelx_admin` | Administrative superuser account for the database instance. |
| `MONGO_ROOT_PASSWORD` | Yes | *(Must be provided in `.env`)* | Cryptographically strong password (min 16 chars). |
| `MONGO_DATABASE` | Yes | `sentinelx` | Primary application database name. |
| `MONGO_APP_USER` | Yes | `sentinelx_app` | Restricted user account used by Node.js backend. |
| `MONGO_APP_PASSWORD` | Yes | *(Must be provided in `.env`)* | Password for the application database user. |
| `MONGO_URI` | Yes | `mongodb://sentinelx_app:...@127.0.0.1:27017/sentinelx?authSource=sentinelx` | Full connection string passed to Mongoose. |

---

## 4. Database Lifecycle Management

### 4.1 Starting the Database Service
To start the database in detached background mode:
```powershell
# Validates .env and spins up the MongoDB container
docker compose -f docker-compose.db.yml up -d
```

### 4.2 Verifying Service Health
```powershell
# Checks container health status (returns 'healthy')
docker inspect --format='{{json .State.Health.Status}}' sentinelx-mongodb
```

### 4.3 Viewing Database Logs
```powershell
# Follows MongoDB startup, connection, and index build logs
docker compose -f docker-compose.db.yml logs -f sentinelx-mongo
```

### 4.4 Stopping the Database Service
```powershell
# Shuts down the container cleanly without data loss
docker compose -f docker-compose.db.yml down
```

---

## 5. Backup and Disaster Recovery

### 5.1 Local Backup Procedure (`mongodump`)
To create a point-in-time snapshot of the database while the container is running:
```powershell
# Executes mongodump inside the container and archives to local disk
docker exec sentinelx-mongodb mongodump `
  --username ${MONGO_ROOT_USER} `
  --password ${MONGO_ROOT_PASSWORD} `
  --authenticationDatabase admin `
  --db sentinelx `
  --archive > ./backups/sentinelx_backup_$(Get-Date -Format 'yyyyMMdd_HHmmss').archive
```

### 5.2 Local Restore Procedure (`mongorestore`)
```powershell
# Restores database state from an archive snapshot
cat ./backups/sentinelx_backup_target.archive | docker exec -i sentinelx-mongodb mongorestore `
  --username ${MONGO_ROOT_USER} `
  --password ${MONGO_ROOT_PASSWORD} `
  --authenticationDatabase admin `
  --archive --drop
```
