#!/usr/bin/env bash
set -euo pipefail

cd /srv/personal-crm
source ./database.sh
deploy_environment=prod

lock_operations wait
current_app
export APP_IMAGE="$current_image"
backup_database "$current_image" daily
prune_backups daily
