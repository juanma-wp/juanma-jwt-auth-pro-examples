# Harbor: My Account with connected devices

A React example for JuanMa JWT Auth Pro **1.3.0**. Sign in, review your own refresh sessions, revoke one or all, and check that an already issued access JWT still works until expiry. No companion PHP plugin is required.

Read the [companion blog guide](./GUIDE.md). It is [published on the Spacefast site](https://jwt-auth-pro.juanma.codes/blog/build-my-account-connected-devices-with-jwt-auth-pro/), following the [Fieldnote guide](https://jwt-auth-pro.juanma.codes/blog/build-a-course-platform-with-jwt-auth-pro/).

## Run locally

Requires Node 20+ and Docker.

```bash
cd my-account-devices
npm install
npm run demo
```

This starts WordPress on http://localhost:8890, seeds a subscriber and CORS, then starts the app on http://localhost:5174. Ports differ from Fieldnote so both can run together. Sign in with `harbor` / `harbor-local-demo`. These credentials and the signing constant in `.wp-env.json` are for local development only. Seeding an existing user does not reset its password.

```bash
npm run wp:stop
npm test
npm run build
```

## Connect your own WordPress

Install and activate JuanMa JWT Auth Pro 1.3.0, configure its signing secret, and add your frontend origin to CORS Allowed Origins. Enter the WordPress URL in the app's WordPress screen. Only `harbor.wpUrl` is persisted; tokens are never put in browser storage.

The Pages build asks for a site URL and ignores the local default. When deployed, the expected app path is `https://juanma-wp.github.io/juanma-jwt-auth-pro-examples/my-account-devices/`. For that frontend, allow `https://juanma-wp.github.io` and use HTTPS on WordPress. Cross-site refresh needs `SameSite=None; Secure`; browsers blocking third-party cookies may prevent session restoration. The app displays the shared connection and cookie notices.

For WordPress Studio, install the plugin in a site with a custom `.local` HTTPS domain, configure its signing secret and CORS origin `http://localhost:5174`, then run `npm run dev` and connect that site's URL. Use your WordPress account. Registration and password reset use WordPress's native pages; registration must be enabled in WordPress. WordPress may keep you on its own host after these flows; return to Harbor to sign in.

## Sessions and token expiry

- `GET /jwt/v1/sessions?user=<current-user-id>&page=1&per_page=10` lists only the signed-in user's sessions, including for administrators.
- `DELETE /jwt/v1/sessions/<id>` revokes one refresh session.
- `DELETE /jwt/v1/sessions?user=<current-user-id>` revokes all refresh sessions for that account.
- Both deletes return 204 with no JSON body.
- Rows contain creation and expiry timestamps (Unix seconds), `ip_address` and `user_agent`. They are refresh sessions, not uniquely identified physical devices. Last use and current-device identity are not provided.
- Rotation can replace rows; reload before revoking a stale entry. A 404 is displayed if a session has already disappeared.
- Revocation does not invalidate an access token already issued. The experiment retains the original access token in component memory and calls `/verify` directly, without refreshing or retrying it.
- Normal API requests use one 401 retry; refreshes coordinate within and across tabs. Automatic refresh eventually detects revocation and signs out. Tabs share a cookie and are not separate devices; use another browser/profile to create an independent session.

## Published build

The root manifest registers this example. The existing Pages workflow builds it with `VITE_PAGES=true` and `VITE_PAGES_BASE=/juanma-jwt-auth-pro-examples/my-account-devices/`. Routes use hashes. The companion guide is published on the Spacefast site.

## Check revocation against WordPress

After `npm run wp:start` and `npm run wp:seed`, run `npm run test:integration`. It logs in twice against the fixed local site on port 8890, checks session fields, revokes one session, verifies its original JWT, checks the other refresh still works, then revokes all and verifies refresh is blocked. This removes every refresh session of the seeded local `harbor` user. It never targets your configured remote site.
