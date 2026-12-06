#!/usr/bin/env bash
# Manual rollback: deploys the previous image again; it is still on the server.
# Never run automatically. Usage: bash rollback.sh
set -euo pipefail

cd "$(dirname "$0")"

exec bash deploy.sh prod --rollback
