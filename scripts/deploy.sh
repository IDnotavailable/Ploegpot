#!/usr/bin/env bash
# Pushes the code in src/ and updates the EXISTING web app deployment,
# so the URL your team uses stays the same.
set -euo pipefail
cd "$(dirname "$0")/.."

if [ -z "${DEPLOYMENT_ID:-}" ] && [ -f deployment.env ]; then
  # shellcheck disable=SC1091
  source deployment.env
fi
if [ -z "${DEPLOYMENT_ID:-}" ] || [ "$DEPLOYMENT_ID" = "PASTE_YOUR_DEPLOYMENT_ID_HERE" ]; then
  echo "DEPLOYMENT_ID is not set. Copy deployment.env.example to deployment.env and fill it in." >&2
  exit 1
fi

DESC="${1:-$(git log -1 --pretty=%s 2>/dev/null || echo 'update')}"

npx clasp push --force
# Without --versionNumber, clasp creates a new version and points the deployment at it.
npx clasp create-deployment --deploymentId "$DEPLOYMENT_ID" --description "$DESC"
echo "Deployed to $DEPLOYMENT_ID (same URL as before)."
