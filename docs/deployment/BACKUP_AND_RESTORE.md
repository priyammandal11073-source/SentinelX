# SentinelX — Database Backup, Restore & Recovery Procedures

This guide establishes standard operational procedures for persistent data management, scheduled backups, point-in-time restores, disaster recovery, and database schema migrations for SentinelX.

---

## 1. Persistence Architecture & Storage Volumes

SentinelX utilizes MongoDB 7.0 Community as its primary persistence engine. All collections, document schemas, indexes, and cryptographic audit records reside in a dedicated Docker named volume:

- **Docker Volume Name:** `sentinelx_mongo_data`
- **Container Mount Path:** `/data/db`
- **Host Location (Docker Desktop Windows):** `\\wsl$\docker-desktop-data\version-pack-data\community\docker\volumes\sentinelx_mongo_data`
- **Host Location (Linux):** `/var/lib/docker/volumes/sentinelx_mongo_data/_data`

> [!IMPORTANT]
> The named volume `sentinelx_mongo_data` survives container restarts, Docker Compose re-creations (`docker compose down && docker compose up -d`), image rebuilds, and system reboots. It is only destroyed if explicitly purged with `docker compose down -v` or `docker volume rm sentinelx_mongo_data`.

---

## 2. Automated Backup Procedures

SentinelX provides native backup automation scripts supporting both containerized and host-based MongoDB instances.

### 2.1 One-Click Backup Script

#### Windows (PowerShell)
```powershell
# Runs an automated compressed backup to the backups/ directory
.\scripts\backup-db.ps1 -MongoPassword "sentinelx_dev_password_change_me"
```

#### Linux / macOS (Bash)
```bash
MONGO_PASSWORD="sentinelx_dev_password_change_me" ./scripts/backup-db.sh
```

### 2.2 Manual `mongodump` Execution

To create a consistent, compressed BSON archive directly using Docker:

```bash
docker exec -i sentinelx-mongodb mongodump \
  --username sentinelx_admin \
  --password "sentinelx_dev_password_change_me" \
  --authenticationDatabase admin \
  --db sentinelx \
  --archive \
  --gzip > backups/sentinelx_backup_$(date +"%Y%m%d_%H%M%S").archive.gz
```

### 2.3 Automated Scheduled Backups

#### Linux (Cron)
Add a root cron job to run daily backups at 02:00 AM and retain the last 14 days:
```cron
0 2 * * * cd /opt/sentinelx && MONGO_PASSWORD="your_password" ./scripts/backup-db.sh >> /var/log/sentinelx_backup.log 2>&1
0 3 * * * find /opt/sentinelx/backups -name "*.archive.gz" -mtime +14 -delete
```

#### Windows (Task Scheduler)
Create a Scheduled Task running PowerShell:
```powershell
$Action = New-ScheduledTaskAction -Execute "PowerShell.exe" -Argument "-NoProfile -ExecutionPolicy Bypass -File E:\Projects\SentinelX\scripts\backup-db.ps1"
$Trigger = New-ScheduledTaskTrigger -Daily -At "02:00 AM"
Register-ScheduledTask -TaskName "SentinelX-Daily-DB-Backup" -Action $Action -Trigger $Trigger -Description "Daily SentinelX MongoDB backup"
```

---

## 3. Database Restore Procedures

Restoring replaces or updates target collections from a previously created archive file.

### 3.1 One-Click Restore Script

#### Windows (PowerShell)
```powershell
.\scripts\restore-db.ps1 -BackupFile "backups\backup_20261116_220000.archive.gz" -MongoPassword "sentinelx_dev_password_change_me"
```

#### Linux / macOS (Bash)
```bash
./scripts/restore-db.sh backups/backup_20261116_220000.archive.gz "sentinelx_dev_password_change_me"
```

### 3.2 Manual `mongorestore` Execution

```bash
cat backups/sentinelx_backup_20261116_220000.archive.gz | docker exec -i sentinelx-mongodb mongorestore \
  --username sentinelx_admin \
  --password "sentinelx_dev_password_change_me" \
  --authenticationDatabase admin \
  --nsInclude "sentinelx.*" \
  --archive \
  --gzip \
  --drop
```
*Note: The `--drop` flag drops existing collections prior to restoration, ensuring clean consistency without duplicate key collisions.*

---

## 4. Disaster Recovery Scenarios

### Scenario A: Database Container Crashed or Stopped
1. Check container state:
   ```bash
   docker ps -a --filter "name=sentinelx-mongodb"
   ```
2. Inspect failure logs:
   ```bash
   docker logs --tail 50 sentinelx-mongodb
   ```
3. Restart container:
   ```bash
   docker compose restart sentinelx-mongo
   ```

### Scenario B: Volume Corruption or Host Migration
1. Set up a fresh SentinelX installation on the target host.
2. Initialize services:
   ```bash
   docker compose up -d sentinelx-mongo
   ```
3. Transfer the latest backup archive (`sentinelx_backup_*.archive.gz`) to the target host.
4. Execute restore:
   ```bash
   ./scripts/restore-db.sh backups/latest_backup.archive.gz
   ```
5. Run index verification to guarantee all compound indexes are built:
   ```bash
   docker compose exec sentinelx-api npm run db:indexes
   ```

---

## 5. Schema Indexes & Data Evolution

SentinelX maintains 23 collection schemas with compound indexes (for deduplication, time-range queries, and sorting).

### Index Synchronization Command
Run the index initialization script at any time to verify and build missing indexes:
```bash
# In Docker
docker compose exec sentinelx-api npm run db:indexes

# In Native Development
npm run db:indexes
```

### Key Schema Indexes Summary
- `security_events`: Compound unique index `{ agent_id: 1, source_record_id: 1, '@timestamp': 1 }` for strict telemetry deduplication, plus `{ '@timestamp': -1, 'event.code': 1 }`.
- `alerts`: Compound indexes on `{ suppression_fingerprint: 1, created_at: -1 }` and `{ status: 1, severity: 1 }`.
- `refresh_tokens`: TTL index on `expires_at` for automatic session document expiration.
- `audit_logs`: Time-series indexes on `{ timestamp: -1, action: 1 }`.
