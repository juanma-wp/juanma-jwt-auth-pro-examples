# JuanMa JWT Auth Pro examples

Worked examples for [JuanMa JWT Auth Pro](https://github.com/juanma-wp/juanma-jwt-auth-pro) [1.3.0](https://github.com/juanma-wp/juanma-jwt-auth-pro/releases/tag/1.3.0), also published on WordPress.org as [juanma-jwt-auth-pro](https://wordpress.org/plugins/juanma-jwt-auth-pro/).

Each folder is a small product built against that release. The access token stays in memory. The refresh token stays in the plugin's HttpOnly cookie. A published demo asks for your WordPress URL. It does not ship with a token.

Published site, from the `main` branch: <https://juanma-wp.github.io/juanma-jwt-auth-pro-examples/>

## Examples

| Folder | Product |
| --- | --- |
| [courses-members-area](./courses-members-area/) | Fieldnote courses. The live app is [courses-members-area](https://juanma-wp.github.io/juanma-jwt-auth-pro-examples/courses-members-area/). |
| [my-account-devices](./my-account-devices/) | Harbor account and connected refresh sessions. Includes its [companion guide](./my-account-devices/GUIDE.md). |

Planned next:

- Editorial app
- Headless WooCommerce
- CLI

## Run the courses example locally

```bash
cd courses-members-area
npm install
npm run demo
```

That starts WordPress with wp-env, installs JuanMa JWT Auth Pro 1.3.0, seeds Fieldnote with WP-CLI, and opens the app at <http://localhost:5173>. Docker is required. See the example README for WordPress Studio and for connecting the published app to your own site.

## Adding an example

One workflow, [`.github/workflows/pages.yml`](./.github/workflows/pages.yml), builds every demo. It runs on a push to `main` and from the Actions tab (`workflow_dispatch`). It does not deploy pull requests. There is no branch per demo.

[`examples.json`](./examples.json) lists each demo: `slug`, `title`, `description`, `folder`, `plugins`, and an optional `pluginZip`. [`scripts/build-pages.mjs`](./scripts/build-pages.mjs) installs that folder, runs its `build:pages` script with Vite `base` set to `/juanma-jwt-auth-pro-examples/<slug>/`, and copies `dist` to `_site/<slug>/`. It writes `_site/index.html` from the manifest. If any example fails to build, the script exits and nothing is deployed.

To add a demo:

1. Add a folder with its own `package.json`.
2. Give it a `build:pages` script. The workflow sets `VITE_PAGES=true` and `VITE_PAGES_BASE`.
3. Add an entry to `examples.json`.

Shared connection checks live in [`packages/wp-connect`](./packages/wp-connect). That package probes `/wp-json/`, falls back to `?rest_route=`, and stores only a site URL. The settings screen stays in each example, because it uses that example's layout. Fieldnote imports the package as `@wp-connect`.

GitHub Pages has to be set to GitHub Actions once. In the repository: Settings → Pages → Build and deployment → Source → GitHub Actions. A token that can push code cannot change that setting.
