#!/usr/bin/env bash
# Saves the whole database to /var/backups/sql-battle and keeps the last 14 days.
set -euo pipefail
cd "$(dirname "$0")/.."
dir="${BACKUP_DIR:-/var/backups/sql-battle}"; keep="${BACKUP_DAYS:-14}"
umask 077; mkdir -p "$dir"
file="$dir/sql-battle-$(date +%F-%H%M%S).sql.gz"
trap 'rm -f "$file.part"' EXIT
docker compose exec -T db pg_dump --clean --if-exists -U sqlbattle sqlbattle < /dev/null | gzip > "$file.part"
gzip -dc "$file.part" | tail -n 5 | grep -q 'database dump complete' || { echo "The backup is not complete. Nothing was saved." >&2; exit 1; }
mv "$file.part" "$file"
find "$dir" -name 'sql-battle-*.sql.gz' -mtime +"$keep" -delete
echo "Saved $file ($(du -h "$file" | cut -f1))"
