#!/usr/bin/env bash
# Seed Fieldnote and set the JWT Auth Pro 1.3.0 CORS allow-list.
# cors_allowed_origins is a string inside the jwt_auth_pro_general_settings
# option (one origin per line). The plugin reads that string at runtime.
set -euo pipefail
cd "$(dirname "$0")/.."

WP_ENV="./node_modules/.bin/wp-env"
if [[ ! -x "$WP_ENV" ]]; then
  echo "wp-env is not installed. Run npm install in courses-members-area." >&2
  exit 1
fi

ORIGIN="${FIELDNOTE_ORIGIN:-http://localhost:5173}"

"$WP_ENV" run cli wp eval-file wp-content/plugins/fieldnote-courses/bin/seed.php "$ORIGIN"

# The settings screen stores a string, not a JSON array. Patch that key so a
# restart keeps the Vite origin even if the option already existed.
"$WP_ENV" run cli wp option patch update jwt_auth_pro_general_settings cors_allowed_origins "$ORIGIN"
"$WP_ENV" run cli wp option get jwt_auth_pro_general_settings --format=json
