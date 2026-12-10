# Harbor: My Account with connected devices

A React account dashboard for JuanMa JWT Auth Pro **1.3.0 and later**. List your own refresh sessions, revoke one or all, and check what happens to an issued access JWT. No companion PHP plugin is required.

## Quick start — WordPress Studio required

Use **[WordPress Studio](https://wordpress.studio/)** on your computer and the **[published Harbor app](https://juanma-wp.github.io/juanma-jwt-auth-pro-examples/my-account-devices/)**. This path does not require Node, npm, Git, Docker or hosting.

1. In Studio, create a **Blank site** named Harbor. In **Advanced**, set a custom domain such as `harbor.wp.local`, enable **HTTPS**, and choose your WordPress username and password under **WordPress credentials**. Approve the local-domain setup and [trust Studio's certificate](https://wordpress.studio/docs/ssl-in-studio/). Keep the site running.
2. Open `https://harbor.wp.local` in your browser. It must load without a certificate warning before you continue.
3. Open that site's **WP Admin → Plugins → Add New Plugin → Upload Plugin**. Upload and activate the [JWT Auth Pro 1.3.0 plugin zip](https://downloads.wordpress.org/plugin/juanma-jwt-auth-pro.1.3.0.zip).
4. Open **Settings → JuanMa JWT Auth Pro → JWT Settings**. Choose **Generate New Secret** and save. In **General Settings**, add `https://juanma-wp.github.io` to **CORS Allowed Origins**, then save. Do not copy the secret into Harbor.
5. Open [Harbor](https://juanma-wp.github.io/juanma-jwt-auth-pro-examples/my-account-devices/) in a browser on the same computer. Connect to `https://harbor.wp.local`, then sign in with the WordPress credentials you chose in Studio. Allow local-network access if your browser requests it.
6. Your account and at least one session should appear. Use another browser profile on the same computer to create an independent session; two tabs share a cookie. Revoke all sessions, check the original token, then reload to see that refresh no longer restores your login.

**Studio has no shared Harbor demo user.** Studio's automatic wp-admin login does not supply a password to Harbor. Use the WordPress account you configured. Native registration and password reset need WordPress registration and working email delivery respectively; neither is needed for this quick start.

The published app and Studio are different sites. A browser that blocks their cross-site refresh cookie may sign in but lose the session on reload. See the [complete quick start and troubleshooting](./GUIDE.md#quick-start), also [published on the blog](https://jwt-auth-pro.juanma.codes/blog/build-my-account-connected-devices-with-jwt-auth-pro/).

## Develop against Studio

**Requires:** the configured Studio site above, Node.js 22.12+ or a newer supported LTS release, npm and Git. Docker is not used.

```bash
git clone https://github.com/juanma-wp/juanma-jwt-auth-pro-examples.git
cd juanma-jwt-auth-pro-examples/my-account-devices
npm ci
npm run dev
```

Open `http://localhost:5174` and enter your Studio site's HTTPS URL. Add `http://localhost:5174` to WordPress's CORS allow-list as a separate line. Keep Studio and the Vite terminal running. `npm run dev` starts only the frontend: it does not create WordPress, install the plugin or seed users. Ctrl+C stops Vite.

If you use the source archive, keep `my-account-devices/` and `packages/wp-connect/` as siblings under the extracted root. The latter is a required shared package. An optional `VITE_WP_BASE_URL` environment variable can prefill your site's URL; no environment file is required.

## Alternative: Docker with wp-env

**Requires:** Node and npm as above, a running Docker engine, Bash, and free ports **8890** and **5174**. On Windows, use a Bash-capable terminal for the seed script. This creates a separate WordPress site; it does not configure Studio.

From `my-account-devices/`, after `npm ci`:

```bash
npm run demo
```

This starts WordPress on `http://localhost:8890`, installs JWT Auth Pro 1.3.0, seeds a subscriber and CORS, then starts the app on `http://localhost:5174`. Stop another Vite process first if it already uses that port.

**Only this Docker site** has the sample account `harbor` / `harbor-local-demo`. These credentials and the signing constant in `.wp-env.json` are for development. Seeding an existing user does not reset its password. Ctrl+C stops Vite; run `npm run wp:stop` separately to stop WordPress.

## Use an existing WordPress site

You need permission to install plugins, change JWT settings and configure CORS on that site, plus a WordPress user whose password you know. For the published app, WordPress must use trusted HTTPS and allow `https://juanma-wp.github.io`. For the local frontend, allow `http://localhost:5174`. Origins have no path or trailing slash. Enter the WordPress root URL, not `/wp-admin` or `/wp-json/`.

Only `harbor.wpUrl` is persisted in browser storage; tokens are never put there. Cross-site refresh needs the plugin's HttpOnly `SameSite=None; Secure` cookie and a browser that permits it.

## Sessions and token expiry

- `GET /jwt/v1/sessions?user=<current-user-id>&page=1&per_page=10` lists only the signed-in user's sessions, including for administrators.
- `DELETE /jwt/v1/sessions/<id>` revokes one refresh session; `DELETE /jwt/v1/sessions?user=<current-user-id>` revokes all. Both return 204 without a JSON body.
- Rows expose creation and expiry (Unix seconds), `ip_address` and `user_agent`. Last activity and the current browser's session identity are not provided.
- Rotation can replace rows; reload before revoking a stale entry. A missing row returns 404.
- Revoking one session blocks renewal but leaves its access JWT valid until expiry. Revoking all sessions also invalidates issued access JWTs from 1.4.0 by default; on 1.3.x they remain valid until expiry. The check button uses the original JWT in memory without refreshing it.
- Normal API requests retry once on a 401 and coordinate refresh across tabs. Automatic refresh eventually detects revocation and signs out. JWT refresh sessions are separate from WordPress's wp-admin login cookies.

## Tests and builds

From `my-account-devices/`, after `npm ci`:

```bash
npm test
npm run build
```

These checks need Node and npm; they do not need Studio or Docker.

For the integration check, **Docker is required**. Start and seed its site first:

```bash
npm run wp:start
npm run wp:seed
npm run test:integration
npm run wp:stop
```

The integration check uses the fixed local site on port 8890 and the seeded `harbor` account. It revokes all that account's refresh sessions. It never uses the Studio or remote URL configured in the app.

The root manifest registers this example for the existing GitHub Pages workflow, with `VITE_PAGES=true` and `VITE_PAGES_BASE=/juanma-jwt-auth-pro-examples/my-account-devices/`. The published build always asks for a WordPress URL.
