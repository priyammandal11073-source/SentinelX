#!/usr/bin/env bash
# ==============================================================================
# SentinelX Database Backup Utility (Bash)
# Uses a restricted-permission temporary config file for MongoDB credentials
# so passwords are never exposed in process argument lists.
# ==============================================================================
set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-backups}"
CONTAINER_NAME="${CONTAINER_NAME:-sentinelx-mongodb}"
DB_NAME="${DB_NAME:-sentinelx}"
MONGO_USER="${MONGO_USER:-sentinelx_admin}"
MONGO_PASSWORD="${MONGO_PASSWORD:-}"

TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
mkdir -p "$BACKUP_DIR"

TMP_CFG=""
TMP_ARCHIVE=""
cleanup() {
    if [ -n "$TMP_CFG" ] && [ -f "$TMP_CFG" ]; then
        rm -f "$TMP_CFG"
    fi
    if [ -n "$TMP_ARCHIVE" ] && [ -f "$TMP_ARCHIVE" ]; then
        rm -f "$TMP_ARCHIVE"
    fi
}
trap cleanup EXIT

echo "================================================================================"
echo " SentinelX Database Backup ($TIMESTAMP)"
echo "================================================================================"

if docker ps --format '{{.Names}}' 2>/dev/null | grep -Fxq "$CONTAINER_NAME"; then
    echo "[Backup] Found running Docker container: $CONTAINER_NAME"
    ARCHIVE_FILE="${BACKUP_DIR}/backup_${TIMESTAMP}.archive.gz"
    TMP_ARCHIVE="${ARCHIVE_FILE}.tmp"

    echo "[Backup] Dumping to archive: $ARCHIVE_FILE..."
    if [ -n "$MONGO_PASSWORD" ]; then
        export MONGO_USER MONGO_PASSWORD DB_NAME
        docker exec -i -e MONGO_USER -e MONGO_PASSWORD -e DB_NAME "$CONTAINER_NAME" sh -c '
            set -eu
            umask 077
            CFG=$(mktemp /tmp/sx_mongodump_XXXXXX.yaml)
            trap "rm -f \"$CFG\"" EXIT
            printf "password: \"%s\"\n" "$(printf "%s" "$MONGO_PASSWORD" | sed "s/[\"\\\\]/\\\\&/g")" > "$CFG"
            mongodump --db "$DB_NAME" --username "$MONGO_USER" --authenticationDatabase admin --config "$CFG" --archive --gzip
        ' > "$TMP_ARCHIVE"
    else
        docker exec -i "$CONTAINER_NAME" mongodump --db "$DB_NAME" --archive --gzip > "$TMP_ARCHIVE"
    fi
    mv -f "$TMP_ARCHIVE" "$ARCHIVE_FILE"
    TMP_ARCHIVE=""

    SIZE=$(du -h "$ARCHIVE_FILE" | cut -f1)
    echo "[Backup] Success: $ARCHIVE_FILE ($SIZE)"
else
    echo "[Backup] Docker container not active. Attempting host mongodump..."
    if ! command -v mongodump &> /dev/null; then
        echo "[Backup Error] mongodump not found and container $CONTAINER_NAME is not running." >&2
        exit 1
    fi

    TARGET_DIR="${BACKUP_DIR}/backup_${TIMESTAMP}"
    AUTH_ARGS=()
    if [ -n "$MONGO_PASSWORD" ]; then
        TMP_CFG=$(mktemp)
        chmod 600 "$TMP_CFG"
        ESCAPED_PW=$(printf '%s' "$MONGO_PASSWORD" | sed 's/["\\]/\\&/g')
        printf 'password: "%s"\n' "$ESCAPED_PW" > "$TMP_CFG"
        AUTH_ARGS=(--username "$MONGO_USER" --authenticationDatabase admin --config "$TMP_CFG")
    fi

    mongodump --host 127.0.0.1:27017 --db "$DB_NAME" "${AUTH_ARGS[@]}" --out "$TARGET_DIR"
    echo "[Backup] Success: $TARGET_DIR"
fi
echo "================================================================================"
