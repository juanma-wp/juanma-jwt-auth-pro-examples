# Fieldnote

A members' studio for short practical courses. Anyone can browse the catalog. Lesson text is included in the REST response only for a student enrolled in that course, or for a teacher. Teachers publish through the core REST API. Students who try get WordPress's own 403.

Sign-in is [JuanMa JWT Auth Pro](https://github.com/juanma-wp/juanma-jwt-auth-pro) **1.6.0** ([WordPress.org](https://wordpress.org/plugins/juanma-jwt-auth-pro/)). Courses, lessons, and profile use `/wp/v2`. Two small routes under `fieldnote/v1` save enrollment and progress, because core cannot check those values. Password, passkey, and email one-time-code sign-in all return the same access token and HttpOnly refresh cookie.

## Quick start

**Required: [WordPress Studio](https://wordpress.studio/) installed on your computer.** Use the [published Fieldnote app](https://juanma-wp.github.io/juanma-jwt-auth-pro-examples/courses-members-area/) with a WordPress site running in Studio on the same computer. You need internet access for downloads and permission to add a local domain and trust its certificate. No Node.js, npm, Git, Docker, hosting plan or WordPress.com account is needed for this path.

### 1. Create a Studio site with HTTPS

In Studio choose **Add site → Blank site**, name it **Fieldnote**, and open **Advanced**. Set **Domain name** to `fieldnote.wp.local` and enable **HTTPS**. Under **WordPress credentials**, set a username and password you can use in Fieldnote. Create the site and keep it running.

Accept the system prompt to configure the local domain. Complete certificate trust using Studio's **Show certificate** or **Trust certificate** control. On macOS, follow the [certificate trust instructions](https://wordpress.studio/docs/ssl-in-studio/). This guide uses `fieldnote.wp.local` as a sample local domain; substitute the one you chose throughout.

**Check:** open `https://fieldnote.wp.local` directly in this browser without a certificate warning. Open **WP Admin** from Studio. Studio's automatic admin login does not supply a password for Fieldnote: if necessary, set one in **Users → Profile** and save it.

### 2. Install both plugins and configure JWT

Download the installable [JWT Auth Pro 1.6.0 zip](https://downloads.wordpress.org/plugin/juanma-jwt-auth-pro.1.6.0.zip) and [Fieldnote plugin zip](https://juanma-wp.github.io/juanma-jwt-auth-pro-examples/courses-members-area/fieldnote-courses.zip). In this site's WP Admin, use **Plugins → Add New Plugin → Upload Plugin** for each zip and activate both. The GitHub source-code zip is not the installable plugin. Fieldnote activation creates the Student and Teacher roles and the course and lesson post types.

In **Settings → JuanMa JWT Auth Pro → JWT Settings**, choose **Generate New Secret**, then **Save Changes**. Keep the secret in WordPress. If `JMJAP_SECRET` is already configured in `wp-config.php`, it takes precedence over this saved value.

In **General Settings → CORS Allowed Origins**, add the following origin and save. Enable the CORS switch if your version shows one:

```text
https://juanma-wp.github.io
```

Use the origin only: no trailing slash and no demo path. CORS permission and cookie permission are separate browser requirements.

**Check:** both plugins are active, a signing secret is configured, and the saved CORS list contains the origin above.

### 3. Import courses and create your student

Download [fieldnote-sample.xml](https://raw.githubusercontent.com/juanma-wp/juanma-jwt-auth-pro-examples/main/courses-members-area/wordpress/fieldnote-courses/sample/fieldnote-sample.xml) using your browser's **Save link as** if it displays XML. In WP Admin choose **Tools → Import → WordPress**; install and run the importer if prompted, upload the XML and assign its content to your existing administrator. Keep Fieldnote active during the import so WordPress recognizes the course and lesson post types. Run the import once on this fresh site; it supplies three sample courses and their lessons, not demo users or enrollments.

In **Users → Add New User**, create a user with the **Student** role and a password you know. For the first test, create the user here rather than relying on a registration email. Keep your administrator account for site configuration and publishing.

**Check:** the WordPress **Courses** and **Lessons** lists contain the imported content, and the new user has the Student role. The `maya` and `elena` accounts are created only by the optional Docker seed; they do not exist on this Studio site.

### 4. Connect and test the student journey

On this same computer, open the [published Fieldnote app](https://juanma-wp.github.io/juanma-jwt-auth-pro-examples/courses-members-area/). Enter `https://fieldnote.wp.local` on **Connect a site**. Use the WordPress site root, leaving off `/wp-admin` and `/wp-json/`. Allow local-network access if the browser asks for it.

Browse the catalog while signed out. Open a course and lesson: the title and excerpt are public; the lesson body is withheld. Sign in with the **Student** credentials from step 3. Open a course, choose **Enroll**, open a lesson and mark it complete. Open **Account** to check progress.

**Check:** the enrolled student can read the lesson body and save progress. A new student starts with no enrollments. This example lets any student enroll in any published course; it has no payment or invitation check.

To test publishing, sign out and sign in with your Studio administrator, or create a separate **Teacher** user in WP Admin. Open **Studio** in Fieldnote and publish a course and its first lesson. **Studio** in the app is its publishing screen; **WordPress Studio** is the desktop application running WordPress. A Student who submits the publishing form receives WordPress's expected **403**.

### If a step does not work

- **Site URL does not open directly:** start the site in Studio, check its custom domain and HTTPS, and finish certificate trust.
- **Connect fails:** check both active plugins, the exact CORS origin and local-network permission. A URL that ends in `/wp-admin` or `/wp-json/` is not the site root.
- **Sign-in fails:** use a WordPress user on this site with a known password. Set a password in WP Admin if Studio logged you in automatically. Check the signing secret if the error concerns configuration.
- **The catalog is empty:** activate Fieldnote before importing the XML and check that Courses and Lessons exist in WP Admin. Connecting alone does not seed a site.
- **A student sees no lesson body:** enroll in that course first. A 403 on publishing is expected for Student accounts.
- **Sign-in works but a reload loses it:** your browser may block the cross-site refresh cookie. Use a browser profile that permits it for this test; private browsing may block it. Starting the frontend on localhost alone does not remove this requirement.
- **Passkeys do not appear, or the page says this demo cannot use them:** the hosted app and a Studio site are different domains. Password sign-in is the path on that page. See [Passkeys](#passkeys).
- **Email OTP does not send a code:** enable **Email sign-in** under Settings → JuanMa JWT Auth Pro, and use a Student or Teacher account. Administrators (`manage_options`) are excluded by default. See [Email OTP](#email-otp).

### The refresh cookie across two sites

GitHub Pages and the Studio domain are different sites. Refresh requires HTTPS WordPress and a `SameSite=None; Secure` HttpOnly refresh cookie. JWT Auth Pro chooses these attributes for HTTPS cross-site requests unless cookie constants override them. Browser third-party cookie blocking can still prevent restoration. See the [HTTP and HTTPS guide](https://jwt-auth-pro.juanma.codes/blog/frontend-wordpress-http-https/) and [cookie reference](https://jwt-auth-pro.juanma.codes/docs/cookies/) for deployment choices and overrides.

The app stores the site address as `fieldnote.wpUrl` in localStorage and a cross-site login flag in sessionStorage. Neither is a token. Access tokens stay in JavaScript memory and refresh tokens in the HttpOnly cookie.

## Develop the frontend against Studio

**Required:** the working Studio site from the quick start, Node.js 22.12+ or a newer supported LTS release, npm and Git. Clone the full repository: the sibling `packages/wp-connect/` folder is required by the app's imports. Docker is not used in this path.

```bash
git clone https://github.com/juanma-wp/juanma-jwt-auth-pro-examples.git
cd juanma-jwt-auth-pro-examples/courses-members-area
npm ci
npm run dev
```

Keep the terminal open and visit `http://localhost:5173`. In WordPress **Settings → JuanMa JWT Auth Pro → General Settings → CORS Allowed Origins**, add `http://localhost:5173` on its own line. Keep `https://juanma-wp.github.io` if you also use the published app. Connect the local app to your Studio site's HTTPS URL and use the same WordPress user credentials.

`npm run dev` starts only the frontend. It does not create WordPress, install plugins, import content or seed users. An empty connection form is expected. Optionally copy `.env.example` to `.env.local` and set `VITE_WP_BASE_URL` to your Studio URL to prefill it. Port 5173 must be free; Vite uses `strictPort` and exits rather than silently switching ports. Stop Vite with Ctrl+C and stop WordPress separately in Studio.

Localhost and `fieldnote.wp.local` are still different sites: the cross-site cookie requirements from the quick start apply here too.

## Passkeys

A passkey signs you in without a password and returns the same access token and refresh cookie as `POST /jwt/v1/token`. Passkeys have been part of [JuanMa JWT Auth Pro](https://github.com/juanma-wp/juanma-jwt-auth-pro) since 1.5.0. The plugin requires PHP 8.2. This example now installs 1.6.0, which also includes Email OTP. Passkeys stay off until an administrator enables them.

The browser binds a passkey to a relying party id and to the page that calls `navigator.credentials`. The plugin's default relying party id is the WordPress hostname. The page host must be that id, or a subdomain of it. HTTP is allowed only on localhost. A challenge lasts 120 seconds.

The published app at `https://juanma-wp.github.io` cannot run that ceremony against a WordPress site on another domain, including `https://fieldnote.wp.local`. Fieldnote asks the site for passkey options, compares `publicKey.rpId` with this page, and hides the passkey button when they do not match. Password sign-in stays on the form. The same note appears when the browser has no `PublicKeyCredential`, when the site answers `passkeys_disabled`, or when the installed plugin is older than 1.5.0 and has no `/jwt/v1/passkeys/login/options` route.

### Local run with Studio and Vite

Both sides of the ceremony have to agree on `localhost`, or the app and WordPress have to share a registrable domain. This path uses localhost.

1. Install JuanMa JWT Auth Pro 1.6.0 or later. Use **Plugins → Add New Plugin** in the Studio site and install it from WordPress.org, or upload the [1.6.0 release zip](https://github.com/juanma-wp/juanma-jwt-auth-pro/releases/download/1.6.0/juanma-jwt-auth-pro-1.6.0.zip). Activate it. Studio's PHP must be 8.2 or newer.

2. In **Settings → JuanMa JWT Auth Pro → JWT Settings**, turn passkeys on. Set the relying party id to `localhost`. Set the allowed origins to the Vite origin, one origin per line:

   ```text
   http://localhost:5173
   ```

   Those values are stored on the option `jwt_auth_pro_settings`, keys `passkeys_enabled` (`1` or `0`), `passkey_rp_id`, and `passkey_origins`. An empty `passkey_rp_id` means the WordPress hostname. An empty `passkey_origins` means the home and site URL origins, which does not include Vite's port. `passkey_rp_name` is optional and defaults to the site title. A constant wins over the saved value: `JMJAP_PASSKEYS`, `JMJAP_PASSKEY_RP_ID`, `JMJAP_PASSKEY_ORIGINS`.

   The Studio address can stay `https://fieldnote.wp.local`. The relying party check looks at the page, which is Vite on localhost, not at the Studio hostname. In **General Settings → CORS Allowed Origins**, keep `http://localhost:5173` on its own line. CORS and the passkey origin list are different settings.

3. From `courses-members-area/`, with Node.js 22.12+ or a newer supported LTS release, npm, and Git:

   ```bash
   npm ci
   npm run dev
   ```

   Open `http://localhost:5173`. Do not use `127.0.0.1`: that host is not the relying party id `localhost`. Connect the app to the Studio site. Sign in with a WordPress password once. Open **Account**, name the passkey, and choose **Add a passkey**. The browser asks you to verify. Sign out. On the sign-in screen, choose **Sign in with a passkey** and leave the username empty. That is discoverable login. A username limits the prompt to that account.

4. Reload the app. The access token lives only in memory, so the reload calls `/jwt/v1/refresh` with the cookie the passkey sign-in set. Studio on `fieldnote.wp.local` and Vite on `localhost` are different sites, so the browser may drop that cookie. The quick start's cookie notes apply. To see the session come back after a reload, run WordPress on localhost as well (the wp-env path below) or serve the app on the same registrable domain as WordPress.

### Same registrable domain

Set `passkey_rp_id` to the parent domain, for example `example.com`, and put each page origin in `passkey_origins`, for example `https://app.example.com` and `https://example.com`. The page host must be the relying party id or a subdomain of it. `notexample.com` does not match `example.com`. Then the passkey button is shown. The localhost values from the blueprint are for the Vite path, not for this one.

### wp-env

`npm run demo` installs JuanMa JWT Auth Pro 1.6.0. From `courses-members-area/`, run `npm run wp:start` and `npm run wp:seed`. The seed sets `passkeys_enabled` to `1`, `passkey_rp_id` to `localhost`, `passkey_origins` to `http://localhost:5173` and `http://localhost:8888`, and `email_otp_enabled` to `1`. Then `npm run dev`, and connect to `http://localhost:8888`. Both hosts are `localhost`, so the refresh cookie is same-site and a reload keeps the session.

### Install 1.6.0

Passkeys require JuanMa JWT Auth Pro 1.5.0 or later. Email OTP requires 1.6.0. PHP 8.2 is required. Install that version from WordPress.org, or upload the [1.6.0 release zip](https://github.com/juanma-wp/juanma-jwt-auth-pro/releases/download/1.6.0/juanma-jwt-auth-pro-1.6.0.zip). `blueprint.json` installs the WordPress.org plugin and writes the localhost passkey settings plus `email_otp_enabled`. `blueprint-passkeys.json` installs the 1.6.0 release zip, so the site has passkeys and email codes even if the directory copy has not caught up, and opens JWT Settings. Both set `passkeys_enabled`, `passkey_rp_id` (`localhost`), `passkey_origins` (`http://localhost:5173` and `http://localhost:8888`), and `email_otp_enabled` (`1`) on `jwt_auth_pro_settings`. The signing secret is generated when missing; it is never a hardcoded constant.

### What the screen does with errors

Closing the browser prompt (`NotAllowedError`) says the prompt was closed. An expired or reused challenge (`passkey_challenge`, 400) says to start again. Too many attempts (`passkey_rate_limited`, 429) says to wait. A signature or account the site rejects (`invalid_credentials`, 403) says the passkey does not match an account here.

## Email OTP

Email one-time codes arrived in JuanMa JWT Auth Pro 1.6.0. An existing user requests a numeric code at `POST /jwt/v1/otp/request` and exchanges it at `POST /jwt/v1/otp/verify`. A successful verify returns the same access token and `wp_jwt_refresh_token` cookie as a password or passkey login. The plugin does not create accounts, and the login does not set a WordPress auth cookie. Email sign-in stays off until an administrator enables it, or until `JMJAP_EMAIL_OTP` is set in `wp-config.php`.

The Fieldnote sign-in screen offers **Sign in with an email code** next to password and passkey sign-in:

1. Enter the account email and choose **Send sign-in code**.
2. The next step always shows the same confirmation, including for an unknown address, so the form does not reveal whether an account exists.
3. Enter the code. Leading zeros are kept: the field is text, not a number. Choose **Verify and sign in**.
4. A 60-second cooldown applies before **Resend code**. **Use a different email** returns to the first step.

After an email-code sign-in, if this page can use passkeys and the account has none yet, Fieldnote shows a dismissible prompt to register a passkey in My Account. The next visit can then use one tap, without waiting for another email. The hosted GitHub Pages passkey explanation is unchanged: that origin still cannot run a ceremony against a WordPress site on another domain.

### Who can use Email OTP

Accounts that can `manage_options`, including WordPress administrators, are excluded by default. A mailbox compromise then cannot skip `wp-login.php` protections such as two-factor authentication. Opt an administrator in with the `juanma_jwt_auth_pro_email_otp_user_allowed` filter. Fieldnote Student and Teacher accounts do not have `manage_options`, so the Docker demo users `maya` (`maya@fieldnote.local`) and `elena` (`elena@fieldnote.local`) can sign in with Email OTP out of the box. Use those accounts, not the site administrator, when testing this flow.

### Reading the code locally

On Docker / wp-env, `wordpress/mu-plugins/fieldnote-dev-mail.php` is mounted and writes each `wp_mail` into `wordpress/mu-plugins/mail-log/` when `WP_ENVIRONMENT_TYPE` is `local` or `development`. Request a code, then open the newest `.eml` in that folder. The message body contains the 6-digit code.

On WordPress Studio, configure Studio's mail capture (or another local mail catcher) before requesting a code. Installing Fieldnote does not install the Docker mail log.

A malformed address is `400 invalid_email`. The feature being off is `403 email_otp_disabled`. A missing signing secret is `500 email_otp_not_configured`. A wrong, expired, missing, used, or exhausted code is `401 invalid_otp`. Too many requests or verifies is `429 email_otp_rate_limited`.

### Full passwordless mode

`JMJAP_DISABLE_PASSWORD_LOGIN` in `wp-config.php`, or the matching settings checkbox (`disable_password_login`), makes `POST /jwt/v1/token` return `403 password_login_disabled` without checking the password. Passkeys, email codes, refresh, and sessions keep working. `wp-login.php` is unchanged, so this does not lock anyone out of wp-admin. Fieldnote maps that error to a message that steers the user to an email code or a passkey. Turn on email codes or passkeys before disabling password login, or the app has no way to sign in.

Settings on `jwt_auth_pro_settings`: `email_otp_enabled` (default off), `email_otp_ttl` (default 600 seconds, clamped 60–900), `email_otp_length` (default 6; 6 or 8), `disable_password_login` (default off). Constants: `JMJAP_EMAIL_OTP`, `JMJAP_EMAIL_OTP_TTL`, `JMJAP_EMAIL_OTP_LENGTH`, `JMJAP_DISABLE_PASSWORD_LOGIN`.

## Alternative: Docker and wp-env

**Required:** Node.js 22.12+ or a newer supported LTS release, npm, Git, a running Docker engine and Bash. On Windows use a Bash-capable environment for the seed script. This creates a separate WordPress site; it does not use or change Studio. Ports 8888, 8889 and 5173 must be free. From `courses-members-area/`, after `npm ci`, run:

```bash
npm run demo
```

This starts WordPress on `http://localhost:8888`, installs JWT Auth Pro 1.6.0 and Fieldnote, seeds courses and users, and starts the frontend on `http://localhost:5173` with that backend explicitly selected. Stop an existing frontend on 5173 first. If this browser remembers another backend, use the app's WordPress settings to connect to `http://localhost:8888`.

**Docker-only users:** Student `maya` / `studio-maya-demo` / `maya@fieldnote.local`; Teacher `elena` / `studio-elena-demo` / `elena@fieldnote.local`. They are created by the seed, never by Studio or the published frontend. The seed enrolls Maya in two courses and preserves passwords of existing users on later runs. Those Student and Teacher accounts can use Email OTP. The signing secret in `.wp-env.json` is a development placeholder.

Stop Vite with Ctrl+C, then run `npm run wp:stop` from this example folder. `wp:start`, `wp:seed` and the file-based mail log belong to this Docker path. Do not run `scripts/seed.sh` to configure Studio: it invokes Docker's `wp-env run cli`. The PHP and Playground runtimes of wp-env cannot run that command.

The Docker app and WordPress use HTTP on different ports of localhost. They are cross-origin but same-site, so their cookie behavior differs from the HTTPS Studio domain.

## Optional registration and password reset

The quick start creates users directly in WP Admin and needs no mail delivery. To test self-registration, in **Settings → General** enable **Anyone can register** and set **New User Default Role → Student**. Registration and password reset open WordPress's native `wp-login.php` pages. A working mail delivery or local mail capture setup is required to receive the password link.

For Studio, configure and verify mail delivery or capture before testing those email flows. Installing Fieldnote or importing its sample XML does not install the Docker mail log. You can continue testing sign-in with a password set by an administrator.

For Docker, `wordpress/mu-plugins/fieldnote-dev-mail.php` is mounted by `.wp-env.json` and writes messages under `wordpress/mu-plugins/mail-log/` on your machine for local/development environments. It captures mail instead of delivering it; open the newest `.eml` for the password link or the Email OTP code.

After registration or a reset, return to Fieldnote and sign in there. WordPress may keep you on its own host. Its wp-admin cookie does not sign you in to the app.

## Verify changes

From `courses-members-area/`, run `npm test` and `npm run build`. These require Node and npm, not WordPress or Docker. From the repository root, `node scripts/build-pages.mjs` builds both published demos. Automated frontend checks do not prove Studio's desktop setup or email delivery works end to end.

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
| Roles and capabilities | Core has no Teacher or Student role. They are created on activation, and again on `init` so an update can add a capability. `capability_type` and `map_meta_cap` make `/wp/v2/courses` and `/wp/v2/lessons` enforce create, edit, and publish. |
| Course and lesson post types | Core has posts and pages, not a course with a level and lessons ordered under it. `show_in_rest` puts them on `/wp/v2/courses` and `/wp/v2/lessons`. |
| `fieldnote_level` and `fieldnote_duration` | `register_post_meta` so those fields travel with the core post response. |
| Enrollment and completed-lesson user meta | `register_meta` with an auth callback so only that user, or someone with `edit_users`, can edit the keys. `/wp/v2/users/me?context=edit` returns them. |
| `rest_prepare_fieldnote_lesson` | A published post is readable by everyone in core REST. This removes `content` unless the user teaches or is enrolled, and adds `fieldnote_can_read`. The title and the public excerpt stay. |
| `POST /fieldnote/v1/courses/<id>/enroll` and `POST` or `DELETE /fieldnote/v1/lessons/<id>/complete` | The meta auth callback does not receive the submitted value, so it cannot reject a lesson the user is not enrolled in. These two routes check that, then store the meta. |
| `update_user_metadata` | Stops a direct `users/me` write from saving an enrollment or a completion the routes would have refused. WP-CLI skips it so the seed can set Maya's starting row. |

Profile name and bio are `POST /wp/v2/users/me`. There is no route whose only job is to return 403. A student publishing a course is refused by core with `rest_cannot_create`.

## Sign-in

Two tokens, two jobs. This matches plugin 1.6.0.

| Token | Lifetime | Where it lives | Used for |
| --- | --- | --- | --- |
| Access token (JWT) | 1 hour (`expires_in` 3600 unless `JMJAP_ACCESS_TTL` is set) | JavaScript memory only. It is not written to `localStorage` or `sessionStorage`. | `Authorization: Bearer` on REST requests |
| Refresh token | 30 days by default | Cookie `wp_jwt_refresh_token`, `HttpOnly`, so page scripts cannot read it | `POST /wp-json/jwt/v1/refresh` |

Login is `POST /wp-json/jwt/v1/token` with `credentials: 'include'`. The JSON body carries `data.access_token`. A passkey sign-in, when the site has that feature, is `POST /wp-json/jwt/v1/passkeys/login/verify` and returns the same body and refresh cookie. An email-code sign-in is `POST /wp-json/jwt/v1/otp/request` followed by `POST /wp-json/jwt/v1/otp/verify`. A reload calls `/jwt/v1/refresh` and then `/jwt/v1/verify`. Logout is `POST /wp-json/jwt/v1/logout`. An access token issued before logout still works until it expires. See [Passkeys](#passkeys) and [Email OTP](#email-otp).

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

### A site on another domain

The page on `https://juanma-wp.github.io` and a WordPress site on any other host are cross-site. Checked against JuanMa JWT Auth Pro 1.3.0:

| Setting | Value |
| --- | --- |
| WordPress | HTTPS. `SameSite=None` is rejected without `Secure`, including on localhost. |
| CORS | Option `jwt_auth_pro_general_settings`, key `cors_allowed_origins`, one origin per line. Use `https://juanma-wp.github.io`. An origin has no path. Scheme and port must match. An empty list, or a bare `*`, does not allow the browser. |
| Refresh cookie | Name `wp_jwt_refresh_token`, `HttpOnly`, no `Domain` (host only). |
| SameSite and Secure | Auto-detect. When the login request is cross-site and the site is HTTPS, 1.3.0 sets `SameSite=None` and `Secure`. Constants override that: `JWT_AUTH_COOKIE_SAMESITE` and `JWT_AUTH_COOKIE_SECURE`. |
| Path | In production, pretty permalinks use `/wp-json/` (or a subdirectory plus `wp-json/`). Plain permalinks (`?rest_route=`) use the home path, usually `/`, because the request URL does not start with `/wp-json/`. Override with `JWT_AUTH_COOKIE_PATH`. |

The access token stays in memory. `localStorage` keeps one key, `fieldnote.wpUrl`, the site address. After a cross-site sign-in, `sessionStorage` keeps a flag so a reload can explain a missing refresh cookie. That flag is not a token. A reload asks `/jwt/v1/refresh` to send the cookie. If the browser kept it, the session returns. If it did not, and this tab had signed in to a site on another host, the app says so. Safari ITP, Firefox ETP, and Chrome with third-party cookies blocked drop that cookie. Sign-in still works until you reload or the access token expires. Allowing cookies for the Pages site in the browser is the client-side fix. The server-side fix is the table above.

Local dev is HTTP on `localhost:5173` talking to HTTP on `localhost:8888`. Those two ports are the same site, so the cookie is `Path=/; HttpOnly; SameSite=Lax`, without `Secure`. Do not serve this dev server over HTTPS against that HTTP WordPress. Chrome treats the schemes as different sites and rejects the `Lax` cookie.

- [Frontend and WordPress over HTTP and HTTPS](https://jwt-auth-pro.juanma.codes/blog/frontend-wordpress-http-https/)
- [JWT Auth Pro with wp-env](https://jwt-auth-pro.juanma.codes/blog/jwt-auth-pro-with-wp-env/)
- [JWT Auth Pro with WordPress Studio](https://jwt-auth-pro.juanma.codes/blog/jwt-auth-pro-with-wordpress-studio/)
- [Modern JWT security best practices](https://jwt-auth-pro.juanma.codes/blog/modern-jwt-security-best-practices/)

## Optional Studio Blueprint

The repository's `blueprint.json` can automate plugin installation, the signing secret, CORS, registration settings and sample content. It does not create Maya or Elena. It installs JWT Auth Pro from the WordPress.org directory (1.6.0 at the time of this change) and writes passkey settings plus `email_otp_enabled` for localhost. `blueprint-passkeys.json` installs the [1.6.0 release zip](https://github.com/juanma-wp/juanma-jwt-auth-pro/releases/download/1.6.0/juanma-jwt-auth-pro-1.6.0.zip) and writes the same settings. Both generate a signing secret when one is missing. Blueprint setup is an alternative to manual import, not an extra step on the same site. See [Studio Blueprints](https://wordpress.studio/docs/blueprints/), [Passkeys](#passkeys), and [Email OTP](#email-otp). Configure HTTPS, trust the certificate and create your users as in the quick start. No CLI is required for the manual quick start.

## Limits

- Lesson titles and the public excerpt are world-readable. The body is removed from the REST response, not hidden in the browser. Anything that reads `post_content` outside REST, such as the WordPress theme, is not covered by that filter. Lessons are excluded from search.
- Core's 403 for a student who publishes says "posts", which is the string WordPress uses for this controller.
- Progress is a list of lesson ids on the user. It is not a gradebook, and it follows the account rather than the device.
- The set-password email does not return to the app. After choosing a password on `wp-login.php`, sign in on the Fieldnote screen.

## Debugging

Set `VITE_DEBUG=true` in `.env.local`. The console then logs refresh and retry events, and a small panel shows `sub`, `iss`, and `exp`. The raw token is not printed.

## Plugin version

WordPress is installed from the 1.6.0 zip:

`https://downloads.wordpress.org/plugin/juanma-jwt-auth-pro.1.6.0.zip`

Cookie defaults, the CORS option shape, rotation, `sub`, refresh revocation on `wp_set_password`, passkeys, and Email OTP were checked against that tag.
