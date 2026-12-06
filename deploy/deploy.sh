#!/usr/bin/env bash
# Deploys one app image from the environment directory:
#   bash deploy.sh <prod|staging> <image> [<registry user>]
#   bash deploy.sh prod --rollback
# with a short-lived GHCR token on stdin when a registry user is given.
# Order: backup → image → database → migrations → new app → smoke /health.
# A failed step stops the script with an error; nothing is rolled back automatically
# (manual rollback: Deploy prod workflow).
set -euo pipefail

cd "$(dirname "$0")"
source ./database.sh

deploy_environment="${1:-}"
case "$deploy_environment" in
  prod)
    deploy_directory=/srv/personal-crm
    APP_DOMAIN="app.lichnocrm.ru"
    export APP_PORT=3000
    ;;
  staging)
    deploy_directory=/srv/personal-crm-staging
    APP_DOMAIN="test-app.lichnocrm.ru"
    export APP_PORT=3001 APP_MEMORY_LIMIT=384m DB_MEMORY_LIMIT=256m
    ;;
  *)
    echo "Usage: bash deploy.sh <prod|staging> <image> [<registry user>]" >&2
    exit 1
    ;;
esac
if [ "$(pwd -P)" != "$deploy_directory" ]; then
  echo "Use the copy of deploy.sh in $deploy_directory." >&2
  exit 1
fi
# Successfully deployed images, oldest first: the previous and the current one
RELEASES_FILE="releases"

image="${2:?an app image is required}"
registry_user="${3:-}"

lock_operations

if [ "$deploy_environment" = prod ]; then
  current_app
  if [ "$image" = --rollback ]; then
    if [ ! -s "$RELEASES_FILE" ]; then
      echo "No successful production deployment is recorded." >&2
      exit 1
    fi
    image="$(tail -n 1 "$RELEASES_FILE")"
    if [ "$image" = "$current_image" ]; then
      if [ "$(wc -l < "$RELEASES_FILE")" -lt 2 ]; then
        echo "No previous production version is recorded." >&2
        exit 1
      fi
      image="$(head -n 1 "$RELEASES_FILE")"
    fi
    step "Rollback to $image"
    if ! docker image inspect "$image" >/dev/null 2>&1; then
      echo "The rollback image is missing from this server: $image" >&2
      exit 1
    fi
  fi
elif [ ! -f database-initialized ]; then
  echo "Initialize the staging database with restore.sh --staging before deployment." >&2
  exit 1
fi
export APP_IMAGE="$image"

if [ "$deploy_environment" = prod ]; then
  step "Database backup before deployment"
  backup_database "$current_image" pre-deploy
  prune_backups pre-deploy
fi

step "Image $image"
# Tags are commit SHAs and never change, so an image already on the server is the right one
if docker image inspect "$image" >/dev/null 2>&1; then
  echo "Already on the server"
else
  if [ -n "$registry_user" ]; then
    (
      # Concurrent jobs must not overwrite each other's registry credentials.
      DOCKER_CONFIG="$(mktemp -d)"
      export DOCKER_CONFIG
      trap 'rm -f -- "$DOCKER_CONFIG/config.json"; rmdir -- "$DOCKER_CONFIG"' EXIT
      docker login ghcr.io --username "$registry_user" --password-stdin >/dev/null
      compose pull app
    )
  else
    compose pull app
  fi
fi

step "Database"
compose up --detach --wait db

step "Stop old app before migrations"
compose stop app

step "Migrations"
# Failure leaves the app stopped for manual investigation; no automatic rollback.
compose run --rm migrate

step "New version"
compose up --detach --wait --wait-timeout 120 app

step "Smoke test https://$APP_DOMAIN/health"
# Through nginx and HTTPS on this server, the way users reach the app
if ! curl --fail --silent --show-error --max-time 10 \
  --retry 5 --retry-delay 3 --retry-all-errors \
  --resolve "$APP_DOMAIN:443:127.0.0.1" "https://$APP_DOMAIN/health"; then
  echo >&2
  echo "SMOKE TEST FAILED: the new version is running, but /health is not OK." >&2
  echo "Nothing was rolled back." >&2
  exit 1
fi
echo

{ grep --invert-match --line-regexp --fixed-strings "$image" "$RELEASES_FILE" 2>/dev/null || true
  echo "$image"; } | tail -n 2 > "$RELEASES_FILE.new"
mv "$RELEASES_FILE.new" "$RELEASES_FILE"

cleanup_images() (
  staging_directory=/srv/personal-crm-staging
  protected="$(cat "$RELEASES_FILE")"
  if [ -d "$staging_directory" ]; then
    # Wait until staging finishes pulling and starting its container.
    exec 8>"$staging_directory/operations.lock"
    flock 8
    staging_images="$(docker ps --all \
      --filter label=com.docker.compose.project=staging \
      --filter label=com.docker.compose.service=app \
      --format '{{.Image}}')"
    protected+=$'\n'"$staging_images"
  fi
  step "Cleanup: remove unused CRM images older than two weeks"
  cutoff="$(date -u -d '14 days ago' +%s)"
  docker image ls "${image%:*}" --format '{{.Repository}}:{{.Tag}}' | while read -r old; do
    if grep -Fxq -- "$old" <<< "$protected"; then
      continue
    fi
    if ! created="$(docker image inspect --format '{{.Created}}' "$old")"; then
      continue
    fi
    if (( $(date -u -d "$created" +%s) < cutoff )); then
      docker image rm "$old" >/dev/null
    fi
  done
)

if [ "$deploy_environment" = prod ]; then
  cleanup_images
fi

step "Deployed $image"
echo "DEPLOYED_SHA=${image##*:}"
