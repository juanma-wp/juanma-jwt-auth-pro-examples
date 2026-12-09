#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
wp() { ./node_modules/.bin/wp-env run cli wp "$@"; }
wp option update blogname Harbor
wp option update users_can_register 1
wp option update default_role subscriber
wp rewrite structure '/%postname%/' --hard
wp rewrite flush --hard
wp option update jwt_auth_pro_general_settings --format=json '{"cors_allowed_origins":"http://localhost:5174"}'
if ! wp user get harbor >/dev/null 2>&1; then
  wp user create harbor harbor@example.test --role=subscriber --user_pass=harbor-local-demo --display_name='Alex Morgan'
fi
echo 'Local account: harbor / harbor-local-demo (development only).'
