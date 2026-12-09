# JuanMa JWT Auth Pro examples

Worked examples for [JuanMa JWT Auth Pro](https://github.com/juanma-wp/juanma-jwt-auth-pro) [1.3.0](https://github.com/juanma-wp/juanma-jwt-auth-pro/releases/tag/1.3.0), also published on WordPress.org as [juanma-jwt-auth-pro](https://wordpress.org/plugins/juanma-jwt-auth-pro/).

Each folder is a small product built against that release. The access token stays in memory. The refresh token stays in the plugin's HttpOnly cookie.

## Examples

| Folder | Product |
| --- | --- |
| [courses-members-area](./courses-members-area/) | Headless members' courses: catalog, protected lessons, progress, and an instructor studio |

Planned next:

- My Account with connected devices
- Editorial app
- Headless WooCommerce
- CLI

## Run the courses example

```bash
cd courses-members-area
npm install
npm run demo
```

That starts WordPress with wp-env, installs JuanMa JWT Auth Pro 1.3.0, seeds Fieldnote, and opens the app at <http://localhost:5173>. Docker is required for the default wp-env runtime. See the example README for WordPress Studio and for what the app expects from plugin 1.3.0.
