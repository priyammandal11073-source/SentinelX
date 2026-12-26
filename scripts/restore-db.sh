#!/usr/bin/env bash
# ==============================================================================
# SentinelX Database Restore Utility (Bash)
# Requires explicit confirmation before destructive --drop restore and avoids
# passing MongoDB passwords on command lines.
# ==============================================================================
set -euo pipefail

FORCE_RESTORE=false
if [ "${1:-}" = "--yes" ] || [ "${1:-}" = "-y" ]; then
    FORCE_RESTORE=true
    shift
fi

if [ $# -lt 1 ]; then
    echo "Usage: MONGO_PASSWORD=... $0 [--yes] <backup-file.archive.gz>"
    exit 1
fi

BACKUP_FILE="$1"
CONTAINER_NAME="${CONTAINER_NAME:-sentinelx-mongodb}"
DB_NAME="${DB_NAME:-sentinelx}"
MONGO_USER="${MONGO_USER:-sentinelx_admin}"
MONGO_PASSWORD="${MONGO_PASSWORD:-}"

if [ ! -f "$BACKUP_FILE" ]; then
    echo "[Restore Error] Backup file not found: $BACKUP_FILE" >&2
    exit 1
fi

echo "================================================================================"
echo " SentinelX Database Restore (DESTRUCTIVE --drop)"
echo " Source: $BACKUP_FILE"
echo " Target: $DB_NAME"
echo "================================================================================"

if [ "$FORCE_RESTORE" != "true" ] && [ "${CONFIRM_RESTORE:-}" != "yes" ]; then
    echo "[WARNING] This will DROP existing collections in '$DB_NAME' before restoring."
    read -r -p "Type the database name '$DB_NAME' to confirm restore: " REPLY
    if [ "$REPLY" != "$DB_NAME" ]; then
        echo "[Restore] Aborted by user."
        exit 1
    fi
fi

TMP_CFG=""
cleanup() {
    if [ -n "$TMP_CFG" ] && [ -f "$TMP_CFG" ]; then
        rm -f "$TMP_CFG"
    fi
}
trap cleanup EXIT

if docker ps --format '{{.Names}}' 2>/dev/null | grep -Fxq "$CONTAINER_NAME"; then
    echo "[Restore] Restoring into container: $CONTAINER_NAME..."
    if [ -n "$MONGO_PASSWORD" ]; then
        export MONGO_USER MONGO_PASSWORD DB_NAME
        docker exec -i -e MONGO_USER -e MONGO_PASSWORD -e DB_NAME "$CONTAINER_NAME" sh -c '
            set -eu
            umask 077
            CFG=$(mktemp /tmp/sx_mongorestore_XXXXXX.yaml)
            trap "rm -f \"$CFG\"" EXIT
            printf "password: \"%s\"\n" "$(printf "%s" "$MONGO_PASSWORD" | sed "s/[\"\\\\]/\\\\&/g")" > "$CFG"
            mongorestore --nsInclude "${DB_NAME}.*" --username "$MONGO_USER" --authenticationDatabase admin --config "$CFG" --archive --gzip --drop
        ' < "$BACKUP_FILE"
    else
        docker exec -i "$CONTAINER_NAME" mongorestore --nsInclude "${DB_NAME}.*" --archive --gzip --drop < "$BACKUP_FILE"
    fi
    echo "[Restore] Container database restore complete."
else
    echo "[Restore] Docker container not active. Attempting host mongorestore..."
    if ! command -v mongorestore &> /dev/null; then
        echo "[Restore Error] mongorestore not found and container $CONTAINER_NAME is not running." >&2
        exit 1
    fi

    AUTH_ARGS=()
    if [ -n "$MONGO_PASSWORD" ]; then
        TMP_CFG=$(mktemp)
        chmod 600 "$TMP_CFG"
        ESCAPED_PW=$(printf '%s' "$MONGO_PASSWORD" | sed 's/["\\]/\\&/g')
        printf 'password: "%s"\n' "$ESCAPED_PW" > "$TMP_CFG"
        AUTH_ARGS=(--username "$MONGO_USER" --authenticationDatabase admin --config "$TMP_CFG")
    fi

    mongorestore --host 127.0.0.1:27017 --nsInclude "${DB_NAME}.*" "${AUTH_ARGS[@]}" --archive="$BACKUP_FILE" --gzip --drop
    echo "[Restore] Standalone database restore complete."
fi
echo "================================================================================"
