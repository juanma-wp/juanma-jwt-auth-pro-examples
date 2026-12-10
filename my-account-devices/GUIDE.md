---
title: Build a My Account page with connected devices using JWT Auth Pro
description: List and revoke WordPress refresh sessions from a React account dashboard, and see why an issued JWT survives revocation.
slug: build-my-account-connected-devices-with-jwt-auth-pro
status: published
url: https://jwt-auth-pro.juanma.codes/blog/build-my-account-connected-devices-with-jwt-auth-pro/
---

# Build a My Account page with connected devices using JWT Auth Pro

Harbor is a small account dashboard built against JuanMa JWT Auth Pro **1.3.0**. It lists the signed-in user's refresh sessions and lets them revoke one or all. It also makes one detail visible: revoking a refresh session does not invalidate the access JWT already issued.

This guide accompanies [`my-account-devices/`](https://github.com/juanma-wp/juanma-jwt-auth-pro-examples/tree/main/my-account-devices). The source and GitHub Pages demo are published. Read the [blog edition](https://jwt-auth-pro.juanma.codes/blog/build-my-account-connected-devices-with-jwt-auth-pro/).

## Quick start

1. Open the published demo at `https://juanma-wp.github.io/juanma-jwt-auth-pro-examples/my-account-devices/`.
2. Install and activate [JuanMa JWT Auth Pro 1.3.0](https://wordpress.org/plugins/juanma-jwt-auth-pro/) on an HTTPS WordPress site. Configure its signing secret in the plugin settings or with `JMJAP_SECRET`.
3. Add `https://juanma-wp.github.io` to the plugin's **CORS Allowed Origins**, without the app path. An empty list denies cross-origin requests. No companion plugin is needed.
4. Enter your WordPress URL in Harbor's WordPress screen. The app probes `/wp-json/` and falls back to `?rest_route=` for plain permalinks. Only the site URL is stored as `harbor.wpUrl`.
5. Sign in using a WordPress account. Open the same app in a second browser or profile and sign in to create another refresh session.
6. Reload the sessions list, revoke a session, and use **Check original access token** to observe the JWT's remaining validity.

### Refresh cookies across sites

Cross-site restoration needs an HTTPS WordPress endpoint and the plugin's `SameSite=None; Secure` HttpOnly refresh cookie. The browser sends that cookie because requests use `credentials: 'include'`.

Browsers that block third-party cookies may allow the initial password login while preventing restoration on reload. Harbor uses the same connection checks and cookie notices as Fieldnote. Host the frontend and WordPress in a suitable same-site deployment if browser policy prevents cross-site refresh. See the [Fieldnote guide's cookie section](https://jwt-auth-pro.juanma.codes/blog/build-a-course-platform-with-jwt-auth-pro/#the-refresh-cookie-across-two-sites).

## What you are building

The account screen shows the user's display name, email and roles, followed by a paginated list of active refresh sessions. Each row shows its ID, user agent, IP address, creation and expiry. Revocation asks for confirmation because the selected row may be this browser's session.

A refresh session is not a unique physical device. A browser can create multiple sessions, and a user agent is descriptive text rather than a reliable device identity. Version 1.3.0 does not expose a current-session marker or last-activity timestamp. Harbor does not infer either from the IP or user agent.

The React app uses a hash router for GitHub Pages. Settings and login are public; the account screen requires authentication. Registration and password reset open native `wp-login.php` pages. WordPress registration must be enabled to create an account. WordPress's redirect rules may leave you on its own host; return to Harbor after setting or resetting your password.

## The architecture

The access JWT lives in JavaScript memory. The opaque refresh token lives in the plugin's HttpOnly cookie. The frontend never reads the refresh token or writes either token to localStorage or sessionStorage.

The shared connection package handles site validation and REST URL construction. This example reuses Fieldnote's authentication implementation, with Harbor-specific storage keys, refresh locks and broadcast channel. Concurrent 401 responses share a refresh; the request retries once. Web Locks and BroadcastChannel coordinate refresh rotation across tabs.

Normal account requests use `src/lib/api.ts`. The expiry experiment uses `verifyRequest` directly so it cannot hide the original JWT's expiry behind a refresh.

## Run locally with one command

Install Node 20+ and start Docker, then:

```bash
git clone https://github.com/juanma-wp/juanma-jwt-auth-pro-examples.git
cd juanma-jwt-auth-pro-examples/my-account-devices
npm install
npm run demo
```

WordPress runs at `http://localhost:8890`; Harbor runs at `http://localhost:5174`. The ports are separate from Fieldnote's. The wp-env configuration pins the plugin zip to 1.3.0 and uses a development signing secret. The seed enables native registration with the subscriber role, sets pretty permalinks and allows `http://localhost:5174` for CORS.

Sign in as `harbor` with password `harbor-local-demo`. This is a sample local account, not a credential for any published site. Existing accounts keep their passwords on subsequent seed runs. Stop WordPress with `npm run wp:stop`.

## Run locally in WordPress Studio

Create a Studio site, set a custom `.local` domain and enable HTTPS. Install and activate JWT Auth Pro 1.3.0. Configure a random signing secret and add `http://localhost:5174` to CORS Allowed Origins.

Run `npm install` and `npm run dev` in `my-account-devices/`, enter the Studio site's URL in Harbor, and sign in with an account on that site. Studio uses its own users; the Docker seed account is not created there automatically. See the [Fieldnote Studio walkthrough](https://jwt-auth-pro.juanma.codes/blog/build-a-course-platform-with-jwt-auth-pro/) for the setup sequence.

## List only the current user's sessions

The sessions endpoint treats an administrator differently: without a `user` parameter, an administrator can receive sessions belonging to everyone. An account dashboard should explicitly ask for its own user ID, obtained from the server-verified authenticated user:

```ts
api.get(wpRest('/jwt/v1/sessions', {
  user: user.id,
  page: 1,
  per_page: 10,
}))
```

The response is a plain `{ items, total }` object. It is not the `{ success, data }` envelope used by login. `items` contains the session rows. `created_at` and `expires_at` are Unix seconds, converted to milliseconds for JavaScript dates. `ip_address` and `user_agent` may be absent or empty; the UI labels missing values as not recorded.

The server enforces ownership and permissions. Filtering in React is not an authorization boundary. Harbor never offers an account picker for other users.

## Revoke one session or all sessions

The individual action sends:

```ts
await api.delete(wpRest(`/jwt/v1/sessions/${session.id}`))
```

The account-wide action sends:

```ts
await api.delete(wpRest('/jwt/v1/sessions', { user: user.id }))
```

Both endpoints return **204 No Content**. The client handles that status before attempting to parse JSON. After a successful delete, Harbor resets pagination and reloads the list. Network and permission errors remain visible, and the confirmation stays available for another attempt.

Refresh rotation can replace a session row while this screen is open. If a row has already disappeared, the server can return 404. Reload the list to see the current rows.

## An access token outlives revocation

Revocation blocks refresh. It does not recall access JWTs that have already been signed. Try this with the local demo:

1. Sign in in two independent browsers or profiles. Tabs in one profile share the refresh cookie and coordinate tokens, so they are not independent devices.
2. Reload the list in the first browser. Both logins should have active sessions.
3. Select **Revoke all sessions** and confirm. This also revokes the first browser's refresh session.
4. Immediately select **Check original access token**. The server can still accept it until the expiry shown on screen.
5. Reload the app. Silent refresh now fails and the app requires sign-in again.

The experiment keeps the original JWT only in component memory and calls `GET /jwt/v1/verify` with its Bearer header. It does not refresh or retry. This makes the observed result about that JWT, rather than a replacement token. Normal automatic refresh can also discover revocation and return the user to login before they reload.

Revoking a single row may leave this browser signed in if that row belonged to the other browser. The API does not tell Harbor which row represents the current browser. Changing a password also revokes refresh sessions under the plugin's default policy, while existing access JWTs remain subject to their own expiry.

## The CORS allow-list since 1.3.0

The configured origin must match the frontend scheme, host and port. Use `http://localhost:5174` for local development and `https://juanma-wp.github.io` for the Pages deployment. Do not include `/juanma-jwt-auth-pro-examples/my-account-devices/` in the allow-list.

CORS permission does not override cookie policy or authorize access to another user's sessions. Harbor's settings screen checks the site and reports connection problems before login.

## Limits

The list describes refresh sessions, not live connections or verified device identities. No last-seen field or current-device badge is available in this API. Revocation blocks renewal; an already issued access JWT can continue working until expiry. Third-party cookie restrictions can prevent cross-site restoration. The local one-command setup requires Docker; Studio uses the separate setup above.

The source includes authentication and connection tests. Run `npm test` and `npm run build` in the example folder. The root manifest registers Harbor for the existing GitHub Pages build. The companion guide is published on the Spacefast site.
