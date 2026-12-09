# Fieldnote

A members' studio for short practical courses. Anyone can browse the catalog. Lesson text is included in the REST response only for a student enrolled in that course, or for a teacher. Teachers publish through the core REST API. Students who try get WordPress's own 403.

Sign-in is [JuanMa JWT Auth Pro](https://github.com/juanma-wp/juanma-jwt-auth-pro) **1.3.0** ([WordPress.org](https://wordpress.org/plugins/juanma-jwt-auth-pro/)). Courses, lessons, and profile use `/wp/v2`. Two small routes under `fieldnote/v1` save enrollment and progress, because core cannot check those values.

## Run it

Docker is required. Seeding runs WP-CLI with `wp-env run cli`. The PHP and Playground runtimes of wp-env cannot run that command, so this example does not start them.

```bash
cd courses-members-area
npm install
npm run demo
```

- App: <http://localhost:5173>
- WordPress: <http://localhost:8888>
- wp-admin: <http://localhost:8888/wp-admin> (`admin` / `password`, the wp-env default, local only)

Vite is pinned to port 5173 (`strictPort`) so the browser origin stays `http://localhost:5173`. If that port is taken, the dev server exits instead of moving to 5174 and missing the CORS allow-list.

Stop WordPress with `npm run wp:stop`.

| Command | What it does |
| --- | --- |
| `npm test` | Refresh locking, 401 retry, and claim parsing |
| `npm run typecheck` | TypeScript |
| `npm run wp:seed` | Run the WP-CLI seed again |
| `npm run dev` | Frontend only, against `VITE_WP_BASE_URL` |

### Local demo accounts

These passwords are created for this local site only. Do not reuse them anywhere else.

| Who | Username | Password | Role |
| --- | --- | --- | --- |
| Maya Chen, student (alumno) | `maya` | `studio-maya-demo` | `student` |
| Elena Voss, teacher (profesor) | `elena` | `studio-elena-demo` | `teacher` |

Maya is enrolled in Letterpress and Natural dye, and has marked the first letterpress lesson complete. Pricing a workshop is in the catalog. She is not enrolled, so its lesson bodies are empty in the API.

The seed is safe to run again. It does not reset a password that already exists. Changing a password in WordPress revokes that user's refresh sessions.

## Roles

The plugin registers two roles and maps them onto the post types with `capability_type` and `map_meta_cap`. Core REST then allows or refuses create, edit, and publish. Administrators receive the same capabilities as teachers.

| Role | Slug | Can |
| --- | --- | --- |
| Student (alumno) | `student` | `read`, `read_fieldnote_lessons`, `track_fieldnote_progress` |
| Teacher (profesor) | `teacher` | Those, plus `create_fieldnote_courses`, `edit_fieldnote_courses`, and the edit, publish, and delete capabilities for courses and lessons. `publish_fieldnote_lessons` is the create and publish capability for lessons. `edit_fieldnote_lessons` is what core checks when a lesson already exists. |

The seed sets `default_role` to `student` and turns on `users_can_register`. A new account from `wp-login.php` is a student.

## Create an account and reset a password

Sign-up and password reset use WordPress's own `wp-login.php` pages.

On the sign-in screen:

- **Create account** opens `{WordPress}/wp-login.php?action=register&redirect_to={this app}/login?registered=1`
- **Forgot password?** opens `{WordPress}/wp-login.php?action=lostpassword&redirect_to={this app}/login?checkemail=1`

What `redirect_to` does, checked against WordPress core:

| Step | Honours `redirect_to` |
| --- | --- |
| Registration form, after a successful submit | Yes. `wp_safe_redirect` sends the browser to the frontend login. Another port on `localhost` is allowed because the check compares the host, not the port. |
| Lost-password form, after a successful submit | Yes. Same redirect, with `checkemail=1`. |
| The set-password link in the email | No. Core builds `wp-login.php?action=rp&key=…&login=…`. |
| After saving the new password | No. The page stays on `wp-login.php` and its Log in link points back at `wp-login.php`. |

Then sign in on the Fieldnote screen. That call is `POST /wp-json/jwt/v1/token`. The wp-login cookie is not the access token.

Resetting the password through `wp-login.php` revokes JWT Auth Pro 1.3.0 refresh sessions. The form calls `reset_password()`, which calls `wp_set_password()`, and 1.3.0 hooks that action. A refresh cookie from before the reset gets `401` `invalid_refresh_token`. An access token issued before the reset still verifies until it expires.

### Local email

`wordpress/mu-plugins/fieldnote-dev-mail.php` copies each `wp_mail` into `wordpress/mu-plugins/mail-log/` when `WP_ENVIRONMENT_TYPE` is `local` or `development`, and tells WordPress the message was sent. Read the newest `.eml` after registering or requesting a reset.

Mailpit is not used. WordPress has no SMTP setting, and PHP inside the wp-env container cannot open a Mailpit port on the host's `localhost`. A plugin from the directory would be another admin screen for the same messages. The file is already on the mounted disk.

## What the PHP does

One plugin, `wordpress/fieldnote-courses/fieldnote-courses.php`, plus the dev mail file above.

| Piece | Why it is not core REST alone |
| --- | --- |
| Roles and capabilities | Core has no Teacher or Student role. `capability_type` and `map_meta_cap` make `/wp/v2/courses` and `/wp/v2/lessons` enforce create, edit, and publish. |
| Course and lesson post types | Core has posts and pages, not a course with a level and lessons ordered under it. `show_in_rest` puts them on `/wp/v2/courses` and `/wp/v2/lessons`. |
| `fieldnote_level` and `fieldnote_duration` | `register_post_meta` so those fields travel with the core post response. |
| Enrollment and completed-lesson user meta | `register_meta` with an auth callback so only that user, or someone with `edit_users`, can edit the keys. `/wp/v2/users/me?context=edit` returns them. |
| `rest_prepare_fieldnote_lesson` | A published post is readable by everyone in core REST. This removes `content` unless the user teaches or is enrolled, and adds `fieldnote_can_read`. The title and the public excerpt stay. |
| `POST /fieldnote/v1/courses/<id>/enroll` and `POST` or `DELETE /fieldnote/v1/lessons/<id>/complete` | The meta auth callback does not receive the submitted value, so it cannot reject a lesson the user is not enrolled in. These two routes check that, then store the meta. |
| `update_user_metadata` | Stops a direct `users/me` write from saving an enrollment or a completion the routes would have refused. WP-CLI skips it so the seed can set Maya's starting row. |

Profile name and bio are `POST /wp/v2/users/me`. There is no route whose only job is to return 403. A student publishing a course is refused by core with `rest_cannot_create`.

## Sign-in

Two tokens, two jobs. This matches plugin 1.3.0.

| Token | Lifetime | Where it lives | Used for |
| --- | --- | --- | --- |
| Access token (JWT) | 1 hour (`expires_in` 3600 unless `JMJAP_ACCESS_TTL` is set) | JavaScript memory only. It is not written to `localStorage` or `sessionStorage`. | `Authorization: Bearer` on REST requests |
| Refresh token | 30 days by default | Cookie `wp_jwt_refresh_token`, `HttpOnly`, so page scripts cannot read it | `POST /wp-json/jwt/v1/refresh` |

Login is `POST /wp-json/jwt/v1/token` with `credentials: 'include'`. The JSON body carries `data.access_token`. A reload calls `/jwt/v1/refresh` and then `/jwt/v1/verify`. Logout is `POST /wp-json/jwt/v1/logout`. An access token issued before logout still works until it expires.

The signing secret is `JMJAP_SECRET` in wp-config (set by `.wp-env.json` for this local site). When that constant is non-empty it wins over the saved setting.

In 1.3.0 the user id is the `sub` claim (a string). The token also has `iss` (`wp-rest-auth-jwt`), `iat`, `exp`, `jti`, and `roles`.

### One refresh at a time

Rotation is on by default. Each successful refresh revokes the cookie that was just presented. A second request with that same cookie gets `401` `invalid_refresh_token`.

Parallel 401s share one `refresh()` promise. Across tabs, `navigator.locks` holds `fieldnote-jwt-refresh` for the request, and a `BroadcastChannel` named `fieldnote-auth` carries the new access token so the waiting tab does not refresh again. A failed refresh does not call logout.

### CORS

Since 1.3.0 the plugin sends credentialed CORS headers only for an origin on the allow-list. The value is the string `cors_allowed_origins` inside the option `jwt_auth_pro_general_settings`, one origin per line. The seed sets it:

```bash
wp option patch update jwt_auth_pro_general_settings cors_allowed_origins "http://localhost:5173"
```

Scheme and port must match. An empty list denies cross-origin browser requests. A bare `*` is ignored.

### HTTPS

This demo is HTTP on `localhost:5173` talking to HTTP on `localhost:8888`. Those two ports are the same site. On a local wp-env or Studio site the refresh cookie is `Path=/; HttpOnly; SameSite=Lax`, without `Secure`.

Do not serve this dev server over HTTPS against that HTTP WordPress. Chrome treats the schemes as different sites and rejects the `Lax` cookie. A cross-site refresh cookie needs `SameSite=None` and `Secure`, which means WordPress itself is on HTTPS.

- [Frontend and WordPress over HTTP and HTTPS](https://jwt-auth-pro.juanma.codes/blog/frontend-wordpress-http-https/)
- [JWT Auth Pro with wp-env](https://jwt-auth-pro.juanma.codes/blog/jwt-auth-pro-with-wp-env/)
- [JWT Auth Pro with WordPress Studio](https://jwt-auth-pro.juanma.codes/blog/jwt-auth-pro-with-wordpress-studio/)
- [Modern JWT security best practices](https://jwt-auth-pro.juanma.codes/blog/modern-jwt-security-best-practices/)

## WordPress Studio

Create an HTTP site on localhost. A `*.local` HTTPS site is a different site from `http://localhost:5173`.

```bash
studio create --name "Fieldnote" --path ./fieldnote-studio
cd fieldnote-studio
curl -L -o juanma-jwt-auth-pro.zip https://downloads.wordpress.org/plugin/juanma-jwt-auth-pro.1.3.0.zip
studio wp plugin install ./juanma-jwt-auth-pro.zip --activate
studio wp config set JMJAP_SECRET "replace-me-with-a-long-random-string-of-32-plus-characters"
```

Copy `wordpress/fieldnote-courses` into `wp-content/plugins` and `wordpress/mu-plugins/fieldnote-dev-mail.php` into `wp-content/mu-plugins`. Activate Fieldnote. Then run the same commands as `scripts/seed.sh`, with `studio wp` in place of `wp-env run cli wp`.

Copy `.env.example` to `.env.local`, set `VITE_WP_BASE_URL` to the Studio URL, and run `npm run dev`.

## Limits

- Lesson titles and the public excerpt are world-readable. The body is removed from the REST response, not hidden in the browser. Anything that reads `post_content` outside REST, such as the WordPress theme, is not covered by that filter. Lessons are excluded from search.
- Core's 403 for a student who publishes says "posts", which is the string WordPress uses for this controller.
- Progress is a list of lesson ids on the user. It is not a gradebook, and it follows the account rather than the device.
- The set-password email does not return to the app. After choosing a password on `wp-login.php`, sign in on the Fieldnote screen.

## Debugging

Set `VITE_DEBUG=true` in `.env.local`. The console then logs refresh and retry events, and a small panel shows `sub`, `iss`, and `exp`. The raw token is not printed.

## Plugin version

WordPress is installed from the 1.3.0 zip:

`https://downloads.wordpress.org/plugin/juanma-jwt-auth-pro.1.3.0.zip`

Cookie defaults, the CORS option shape, rotation, `sub`, and refresh revocation on `wp_set_password` were checked against that tag.
