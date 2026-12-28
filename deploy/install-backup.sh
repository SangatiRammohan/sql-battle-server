#!/usr/bin/env bash
# Runs the backup every day at 3:15 in the morning, India time. Run once with: sudo bash deploy/install-backup.sh
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "Run it with sudo: sudo bash deploy/install-backup.sh"; exit 1; }
app="$(cd "$(dirname "$0")/.." && pwd)"
cat > /etc/systemd/system/sql-battle-backup.service <<UNIT
[Unit]
Description=SQL battle database backup
After=docker.service
[Service]
Type=oneshot
ExecStart=/usr/bin/env bash "$app/deploy/backup.sh"
UNIT
cat > /etc/systemd/system/sql-battle-backup.timer <<UNIT
[Unit]
Description=Daily SQL battle database backup
[Timer]
OnCalendar=*-*-* 03:15:00 Asia/Kolkata
Persistent=true
[Install]
WantedBy=timers.target
UNIT
systemctl daemon-reload
systemctl enable --now sql-battle-backup.timer
bash "$app/deploy/backup.sh"
systemctl list-timers sql-battle-backup.timer --no-pager
