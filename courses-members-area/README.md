# Fieldnote

A members' studio for short practical courses. Students sign in, read lessons they are enrolled in, and keep progress on their account. Instructors publish courses. Students who open the studio get a 403.

The app is a React client talking to WordPress. Sign-in is [JuanMa JWT Auth Pro](https://github.com/juanma-wp/juanma-jwt-auth-pro) **1.3.0** ([WordPress.org](https://wordpress.org/plugins/juanma-jwt-auth-pro/)). Courses and lessons are a companion plugin in this folder, `wordpress/fieldnote-courses`. Lesson bodies are not in the core REST API. They are returned by `fieldnote/v1` only after WordPress has authenticated the request.

## Run it

From this folder, with [Docker](https://docs.docker.com/get-docker/) running:

```bash
npm install
npm run demo
```

- App: <http://localhost:5173>
- WordPress: <http://localhost:8888>
- wp-admin: <http://localhost:8888/wp-admin> (`admin` / `password`, the wp-env default, local only)

`npm run demo` starts WordPress, seeds Fieldnote, and runs Vite. It uses Docker when Docker is available. Without Docker it tries `wp-env start --runtime=php`. Current `@wordpress/env` does not accept `php` (the choices are `docker` and `playground`). The script then starts WordPress Playground itself, without Playground's auto-login redirect. That redirect answers a CORS preflight with 302, and the browser refuses the login call. The blueprint is `wordpress/playground-blueprint.json`: it installs JuanMa JWT Auth Pro 1.3.0, activates Fieldnote, and defines `JMJAP_SECRET`.

Playground cannot run `wp-env run`, so `wordpress/mu-plugins/fieldnote-seed.php` seeds the site on the first request, including `cors_allowed_origins`. Under Docker, `scripts/seed.sh` does the same with WP-CLI:

```bash
wp option patch update jwt_auth_pro_general_settings cors_allowed_origins "http://localhost:5173"
```

Vite is pinned to port 5173 (`strictPort`) so the browser origin stays `http://localhost:5173`. If that port is taken, the dev server exits instead of moving to 5174 and missing the CORS allow-list.

Stop WordPress with `npm run wp:stop`.

| Command | What it does |
| --- | --- |
| `npm test` | Refresh locking, 401 retry, and claim parsing |
| `npm run typecheck` | TypeScript |
| `npm run wp:seed` | Seed again and set the CORS origin |
| `npm run dev` | Frontend only, against `VITE_WP_BASE_URL` |

### Local demo accounts

These passwords are created for this local site only. Do not reuse them anywhere else.

| Who | Username | Password | Can publish |
| --- | --- | --- | --- |
| Maya Chen, student | `maya` | `studio-maya-demo` | No. Studio returns 403 |
| Elena Voss, instructor | `elena` | `studio-elena-demo` | Yes |

Maya is enrolled in Letterpress and Natural dye, and has finished the first letterpress lesson. Pricing a workshop is in the catalog but she is not enrolled, so its lessons return 403 until she enrolls.

The seed is safe to run again. It does not reset passwords or lesson progress. Changing a password in WordPress revokes that user's refresh sessions.

## Create an account and reset a password

Sign-up and password reset use WordPress's own `wp-login.php` pages. The app does not add registration or reset endpoints.

The seed turns on `users_can_register` and sets `default_role` to `student`, the same role Maya has. A new account can read the catalog and enroll. It cannot publish.

On the sign-in screen:

- **Create account** opens `{WordPress}/wp-login.php?action=register&redirect_to={this app}/login?registered=1`
- **Forgot password?** opens `{WordPress}/wp-login.php?action=lostpassword&redirect_to={this app}/login?checkemail=1`

What `redirect_to` does, checked against WordPress core in this environment:

| Step | Honours `redirect_to` |
| --- | --- |
| Registration form, after a successful submit | Yes. `wp_safe_redirect` sends the browser to the frontend login. `localhost` on another port is allowed because the check compares the host, not the port. |
| Lost-password form, after a successful submit | Yes. Same redirect, to the frontend login with `checkemail=1`. |
| The set-password link in the email | No. Core builds `wp-login.php?action=rp&key=…&login=…` and does not carry `redirect_to`. |
| After saving the new password | No. The page stays on `wp-login.php` and shows "Your password has been reset" with a Log in link back to `wp-login.php`, not the app. |

The flow is:

1. Create the account on `wp-login.php`. WordPress stores the user with role `student` and emails a link to set the password. The random password from `register_new_user` is not shown.
2. Read that email (below). Open the link. It is `wp-login.php?action=rp`.
3. Choose a password there. `reset_password()` calls `wp_set_password()`.
4. Sign in on the Fieldnote login screen with the username and the password you just set. That is the JWT login (`POST /wp-json/jwt/v1/token`). The `wp-login.php` session is a separate cookie and is not the access token.

Forgot password is the same email and the same `action=rp` screen, for an account that already has a password.

### Password reset and refresh tokens

JuanMa JWT Auth Pro 1.3.0 revokes that user's refresh sessions on the `wp_set_password` action (`JuanMa_JWT_Sessions::revoke_on_password_change`, filter `juanma_jwt_auth_pro_revoke_sessions_on_password_change`, default true). Core's `reset_password()` calls `wp_set_password()`, and the `wp-login.php` reset form calls `reset_password()`. A refresh cookie from before the reset then gets `401` `invalid_refresh_token`. An access token issued before the reset still works until it expires. That was checked here against plugin 1.3.0: login, reset through `wp-login.php`, refresh with the old cookie returns 401, and `GET /jwt/v1/verify` with the old access token still returns 200.

### Local email

Outgoing mail is copied to `wordpress/mu-plugins/mail-log/` by `fieldnote-dev-mail.php`. That file runs only when `WP_ENVIRONMENT_TYPE` is `local` or `development`. Read the newest `.eml` file after registering or requesting a reset.

Mailpit was not wired up. WordPress has no SMTP setting, so pointing PHPMailer at Mailpit needs PHP either way. Playground's PHP and the PHP inside a wp-env container do not reach a Mailpit process listening on the host's `localhost:1025`. The log directory is already mounted into both, so the messages are on disk with no extra process.

## WordPress Studio

`npm run demo` uses wp-env. To use [WordPress Studio](https://developer.wordpress.com/studio/) instead, create an HTTP site on localhost (a `*.local` HTTPS site is a different site from `http://localhost:5173`; see the HTTPS notes below).

```bash
studio create --name "Fieldnote" --path ./fieldnote-studio
cd fieldnote-studio
curl -L -o juanma-jwt-auth-pro.zip https://downloads.wordpress.org/plugin/juanma-jwt-auth-pro.1.3.0.zip
studio wp plugin install ./juanma-jwt-auth-pro.zip --activate
studio wp config set JMJAP_SECRET "replace-me-with-a-long-random-string-of-32-plus-characters"
```

Copy `wordpress/fieldnote-courses` into the site's `wp-content/plugins` and `wordpress/mu-plugins` into `wp-content/mu-plugins` (the mail log and the Playground seed). Activate Fieldnote Courses, then:

```bash
studio wp eval-file wp-content/plugins/fieldnote-courses/bin/seed.php http://localhost:5173
studio wp option patch update jwt_auth_pro_general_settings cors_allowed_origins "http://localhost:5173"
```

Copy `.env.example` to `.env.local`, set `VITE_WP_BASE_URL` to the Studio URL, and run `npm run dev`.

More on Studio and this plugin: [JWT Auth Pro with WordPress Studio](https://jwt-auth-pro.juanma.codes/blog/jwt-auth-pro-with-wordpress-studio/).

## What you are looking at

```
courses-members-area/
├── src/                  React app
│   ├── lib/coordinator.ts   in-memory token, single-flight refresh, cross-tab lock
│   ├── lib/http.ts          ky client, one retry after 401
│   └── lib/auth-api.ts      /jwt/v1/token, /refresh, /verify, /logout
├── wordpress/fieldnote-courses/   courses, lessons, enrollment, progress
├── wordpress/mu-plugins/          local seed and the dev mail log
├── .wp-env.json
└── scripts/demo.mjs
```

Public catalog: `GET /wp-json/fieldnote/v1/courses`. Lesson HTML: `GET /wp-json/fieldnote/v1/lessons/<id>`, enrolled users only (instructors and administrators can preview). Progress is user meta. `POST /wp-json/fieldnote/v1/courses` requires the `manage_fieldnote` capability, which students do not have.

## Sign-in

Two tokens, two jobs. This matches plugin 1.3.0.

| Token | Lifetime | Where it lives | Used for |
| --- | --- | --- | --- |
| Access token (JWT) | 1 hour (`expires_in` 3600 unless `JMJAP_ACCESS_TTL` is set) | JavaScript memory only. It is not written to `localStorage` or `sessionStorage`. | `Authorization: Bearer` on REST requests |
| Refresh token | 30 days by default | Cookie `wp_jwt_refresh_token`, `HttpOnly`, so page scripts cannot read it | `POST /wp-json/jwt/v1/refresh` |

Login is `POST /wp-json/jwt/v1/token` with `credentials: 'include'`. The JSON body carries `data.access_token`. The refresh token is only in the `Set-Cookie` header. A reload has no access token left, so the app calls `/jwt/v1/refresh` and then `/jwt/v1/verify`. Logout is `POST /wp-json/jwt/v1/logout`, which revokes the refresh token and clears the cookie. An access token issued before logout still works until it expires. That is what 1.3.0 does.

The signing secret is the `JMJAP_SECRET` constant in wp-config (set by `.wp-env.json` for this local site). When that constant is non-empty it wins over the value saved in the plugin settings.

The access token payload uses the standard subject claim. In 1.3.0 the user id is `sub` (a string). The token also has `iss` (`wp-rest-auth-jwt`), `iat`, `exp`, `jti`, and `roles`. It does not put the user id in `data.user.id`.

### One refresh at a time

Rotation is on by default (`juanma_jwt_auth_pro_rotate_refresh_token`). Each successful refresh revokes the cookie that was just presented and sets a new one. A second request that still carries the old cookie gets `401` `invalid_refresh_token`. The current cookie stays valid. The plugin does not revoke the whole session on that replay.

That is why parallel 401s share a single `refresh()` promise, and why a second tab does not refresh with the same cookie:

- In one tab, every caller awaits the same in-flight refresh.
- Across tabs, `navigator.locks` holds `fieldnote-jwt-refresh` for the duration of the request. The tab that refreshes posts the new access token on a `BroadcastChannel` named `fieldnote-auth`. The tab that was waiting adopts that token and does not call `/refresh` again.
- A 401 from an API call retries once with the new access token. The refresh request itself is not retried. A failed refresh drops the in-memory session and does not call logout, so a losing tab cannot revoke the cookie the other tab just stored.

### CORS

Since 1.3.0 the plugin does not reflect arbitrary origins. Credentialed CORS headers are sent only for an origin on the allow-list. An empty list denies cross-origin browser requests. A bare `*` is ignored. Scheme and port must match.

The list is the string `cors_allowed_origins` inside the option `jwt_auth_pro_general_settings` (Settings → JuanMa JWT Auth Pro → General Settings → CORS Allowed Origins, one origin per line). The seed sets it, and `scripts/seed.sh` also runs:

```bash
wp option patch update jwt_auth_pro_general_settings cors_allowed_origins "http://localhost:5173"
```

Same-origin requests do not need an entry. This app is a different origin from WordPress, so it does.

### HTTPS

This demo is HTTP on `localhost:5173` talking to HTTP on `localhost:8888`. Those two ports are the same site (the port does not count). On a local wp-env or Studio site the refresh cookie is `Path=/; HttpOnly; SameSite=Lax`, without `Secure`, and the browser stores it.

Do not serve this dev server over HTTPS against that HTTP WordPress. Chrome treats `https://localhost` and `http://localhost` as different sites and rejects the `Lax` cookie. A cross-site refresh cookie needs `SameSite=None` and `Secure`, which means WordPress itself has to be on HTTPS.

The four combinations, and how to put HTTPS in front of wp-env, are in the plugin guides:

- [Frontend and WordPress over HTTP and HTTPS](https://jwt-auth-pro.juanma.codes/blog/frontend-wordpress-http-https/)
- [JWT Auth Pro with wp-env](https://jwt-auth-pro.juanma.codes/blog/jwt-auth-pro-with-wp-env/)
- [JWT Auth Pro with WordPress Studio](https://jwt-auth-pro.juanma.codes/blog/jwt-auth-pro-with-wordpress-studio/)
- [Modern JWT security best practices](https://jwt-auth-pro.juanma.codes/blog/modern-jwt-security-best-practices/)

## Debugging

Set `VITE_DEBUG=true` in `.env.local`. The console then logs refresh and retry events, and a small panel shows `sub`, `iss`, and `exp`. The raw token is not printed. Leave the flag off the rest of the time.

To watch a refresh without waiting an hour, set `JMJAP_ACCESS_TTL` in `.wp-env.json` (the constant wins over the saved setting) and restart wp-env. The minimum the plugin will issue from settings is 300 seconds. The constant can be shorter.

## Plugin version

WordPress is installed from the 1.3.0 zip:

`https://downloads.wordpress.org/plugin/juanma-jwt-auth-pro.1.3.0.zip`

The behavior above was checked against that tag: cookie defaults, the CORS option shape, rotation, and `sub` as the user id.
