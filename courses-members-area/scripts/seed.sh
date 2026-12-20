#!/usr/bin/env bash
# Seed Fieldnote with WP-CLI. No PHP seed file.
# Requires Docker wp-env (`npm run wp:start`) or run the same `wp` commands
# with `studio wp` inside a WordPress Studio site.
set -euo pipefail
cd "$(dirname "$0")/.."

WP_ENV="./node_modules/.bin/wp-env"
if [[ ! -x "$WP_ENV" ]]; then
  echo "wp-env is not installed. Run npm install in courses-members-area." >&2
  exit 1
fi

ORIGIN="${FIELDNOTE_ORIGIN:-http://localhost:5173}"

wp() {
  "$WP_ENV" run cli wp "$@"
}

wp option update blogname "Fieldnote"
wp option update blogdescription "Members courses for people who make things."
wp option update users_can_register 1
wp option update default_role student
wp rewrite structure '/%postname%/' --hard
wp rewrite flush --hard

if wp option get jwt_auth_pro_general_settings >/dev/null 2>&1; then
  wp option patch update jwt_auth_pro_general_settings cors_allowed_origins "$ORIGIN"
else
  wp option update jwt_auth_pro_general_settings --format=json "{\"cors_allowed_origins\":\"${ORIGIN}\"}"
fi

# Passkeys live on jwt_auth_pro_settings since plugin 1.5.0 (PHP 8.2).
# Email OTP lives there since 1.6.0 and stays off until enabled.
# RP ID localhost matches Vite on http://localhost:5173. The origin list
# replaces the default, so the WordPress port is listed too, plus
# FIELDNOTE_ORIGIN when that is another localhost origin.
PASSKEY_ORIGIN_PHP="'http://localhost:5173' . chr(10) . 'http://localhost:8888'"
if [[ "$ORIGIN" != "http://localhost:5173" && "$ORIGIN" != "http://localhost:8888" && "$ORIGIN" =~ ^https?://[A-Za-z0-9.:-]+$ ]]; then
  PASSKEY_ORIGIN_PHP="${PASSKEY_ORIGIN_PHP} . chr(10) . '${ORIGIN}'"
fi
wp eval "\$settings = get_option( 'jwt_auth_pro_settings', array() ); if ( ! is_array( \$settings ) ) { \$settings = array(); } \$settings['passkeys_enabled'] = 1; \$settings['passkey_rp_id'] = 'localhost'; \$settings['passkey_origins'] = ${PASSKEY_ORIGIN_PHP}; \$settings['email_otp_enabled'] = 1; update_option( 'jwt_auth_pro_settings', \$settings );"

ensure_user() {
  local login="$1" email="$2" role="$3" pass="$4" name="$5" description="$6"
  local id
  if id="$(wp user get "$login" --field=ID 2>/dev/null)"; then
    wp user update "$id" --role="$role" --display_name="$name" --description="$description" >/dev/null
  else
    id="$(wp user create "$login" "$email" --role="$role" --user_pass="$pass" --display_name="$name" --description="$description" --porcelain)"
  fi
  printf '%s' "$id"
}

MAYA="$(ensure_user maya maya@fieldnote.local student 'studio-maya-demo' 'Maya Chen' 'Prints small editions and is working through the letterpress course.')"
ELENA="$(ensure_user elena elena@fieldnote.local teacher 'studio-elena-demo' 'Elena Voss' 'Teaches letterpress, dye, and the unglamorous math of a workshop day.')"

ensure_course() {
  local slug="$1" title="$2" excerpt="$3" content="$4" level="$5"
  local id
  id="$(wp post list --post_type=fieldnote_course --name="$slug" --post_status=publish --field=ID)"
  if [[ -z "$id" ]]; then
    id="$(wp post create --post_type=fieldnote_course --post_status=publish --post_name="$slug" --post_title="$title" --post_excerpt="$excerpt" --post_content="$content" --post_author="$ELENA" --porcelain)"
    wp post meta update "$id" fieldnote_level "$level" >/dev/null
  fi
  printf '%s' "$id"
}

ensure_lesson() {
  local course="$1" slug="$2" title="$3" excerpt="$4" content="$5" duration="$6" order="$7"
  local id
  id="$(wp post list --post_type=fieldnote_lesson --name="$slug" --post_status=publish --field=ID)"
  if [[ -z "$id" ]]; then
    id="$(wp post create --post_type=fieldnote_lesson --post_status=publish --post_name="$slug" --post_title="$title" --post_excerpt="$excerpt" --post_content="$content" --post_parent="$course" --menu_order="$order" --post_author="$ELENA" --porcelain)"
    wp post meta update "$id" fieldnote_duration "$duration" >/dev/null
  fi
  printf '%s' "$id"
}

LETTER="$(ensure_course letterpress-for-small-studios "Letterpress for small studios" \
  "Lock up a short form, pull a clean impression, and finish a run without wasting the good paper." \
  "<p>A three-evening course for people who already have access to a press and want the sequence, not a history lecture.</p>" \
  Foundations)"
DYE="$(ensure_course natural-dye-from-garden-to-cloth "Natural dye, from garden to cloth" \
  "Mordant cloth, build a small palette from walnut and onion, and keep notes you can repeat." \
  "<p>Color from the garden is reliable when the notes are. Mordant, dye, rinse, and write down what you did.</p>" \
  Studio)"
PRICE="$(ensure_course pricing-a-workshop "Pricing a workshop" \
  "Price a teaching day from the costs you already pay, and write an offer a stranger can accept." \
  "<p>Most underpriced workshops leave out the day before and the day after.</p>" \
  Practice)"

L1="$(ensure_lesson "$LETTER" letterpress-setting-type "Setting type and locking the form" \
  "Compose the line, plane the form, and proof on newsprint before the good paper." \
  "<p>Start with the chase on a flat surface. Plane from the center out. If the planer hops, something is proud. Correct the typos on newsprint.</p>" \
  "18 min" 1)"
ensure_lesson "$LETTER" letterpress-impression "Ink, paper, and a clean impression" \
  "Roll the ink out until the slab sounds the same on every pass." \
  "<p>A hungry roller gives you a gray first sheet. Packing is the whole craft. You want a kiss you can feel with a fingernail, not a bruise.</p>" \
  "16 min" 2 >/dev/null
ensure_lesson "$LETTER" letterpress-short-run "A short run without waste" \
  "Count the edition, then add sheets for the mistakes you have not made yet." \
  "<p>Print in a rhythm you can keep. When a sheet is wrong, put it in a separate pile. The edition is whatever is left the next morning.</p>" \
  "14 min" 3 >/dev/null

ensure_lesson "$DYE" dye-mordant "Mordants that keep the color" \
  "Weigh the dry cloth, then weigh the alum as a percentage of that weight." \
  "<p>A dye bath without a mordant is a stain that leaves in the wash. Heat slowly and write the minutes down.</p>" \
  "15 min" 1 >/dev/null
ensure_lesson "$DYE" dye-palette "A walnut and onion palette" \
  "Onion skins for gold, walnut hulls for a ground. Strain the bath." \
  "<p>Simmer the skins in their own pot. Leaving the plant matter in the dye pot gives you specks you will pick off for an hour.</p>" \
  "20 min" 2 >/dev/null
ensure_lesson "$DYE" dye-notes "Rinsing, drying, and the batch note" \
  "Rinse until the water runs clear, then write a note you can repeat." \
  "<p>The batch note is the lesson. Cloth weight, mordant, dye, minutes, and what the dried cloth looks like in daylight.</p>" \
  "12 min" 3 >/dev/null

ensure_lesson "$PRICE" pricing-day-cost "What a day in the studio actually costs" \
  "List the costs that show up because the workshop exists." \
  "<p>Divide by the number of students you can actually teach. Add a margin you can say out loud.</p>" \
  "12 min" 1 >/dev/null
ensure_lesson "$PRICE" pricing-offer "An offer people can say yes to" \
  "Say what the day is, who it is for, and what they leave with." \
  "<p>Put the price next to the date. Stop at a page. The questions you still receive are the sentences you left out.</p>" \
  "10 min" 2 >/dev/null

ENROLLED="$(wp user meta get "$MAYA" fieldnote_enrolled_courses 2>/dev/null || true)"
if [[ -z "$ENROLLED" ]]; then
  wp user meta update "$MAYA" fieldnote_enrolled_courses "[${LETTER},${DYE}]" --format=json >/dev/null
  wp user meta update "$MAYA" fieldnote_completed_lessons "[${L1}]" --format=json >/dev/null
fi

echo "Fieldnote seed ready."
echo "CORS allowed origin: $ORIGIN"
echo "Local demo student:  maya / studio-maya-demo"
echo "Local demo teacher:  elena / studio-elena-demo"
echo "These passwords are for this local site only."
wp option get jwt_auth_pro_general_settings --format=json
