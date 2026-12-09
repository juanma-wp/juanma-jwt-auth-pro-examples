import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const manifest = JSON.parse(readFileSync(path.join(root, 'examples.json'), 'utf8'))
const site = path.join(root, '_site')

if (!Array.isArray(manifest.examples) || manifest.examples.length === 0) {
  throw new Error('examples.json needs an examples array')
}

rmSync(site, { recursive: true, force: true })
mkdirSync(site, { recursive: true })

for (const example of manifest.examples) {
  const folder = path.join(root, example.folder)
  const base = `/${manifest.repository}/${example.slug}/`
  console.log(`\nBuilding ${example.slug} with base ${base}`)
  if (process.env.CI === 'true') {
    execFileSync('npm', ['ci'], { cwd: folder, stdio: 'inherit' })
  }
  execFileSync('npm', ['run', 'build:pages'], {
    cwd: folder,
    stdio: 'inherit',
    env: { ...process.env, VITE_PAGES: 'true', VITE_PAGES_BASE: base },
  })
  const dest = path.join(site, example.slug)
  cpSync(path.join(folder, 'dist'), dest, { recursive: true })
  if (example.pluginZip) {
    const pluginDir = path.join(folder, example.pluginZip)
    const zipPath = path.join(dest, `${path.basename(pluginDir)}.zip`)
    execFileSync('python3', ['-c', zipScript(), pluginDir, zipPath], { stdio: 'inherit' })
  }
}

const index = renderIndex(manifest)
writeFileSync(path.join(site, 'index.html'), index)
writeFileSync(path.join(site, '404.html'), index)
console.log(`\nWrote ${site}`)

function zipScript() {
  return `
import os, sys, zipfile
plugin, dest = sys.argv[1], sys.argv[2]
folder = os.path.basename(plugin.rstrip('/'))
with zipfile.ZipFile(dest, 'w', zipfile.ZIP_DEFLATED) as archive:
    for dirpath, _, files in os.walk(plugin):
        for name in files:
            if name == '.DS_Store':
                continue
            full = os.path.join(dirpath, name)
            arc = os.path.join(folder, os.path.relpath(full, plugin))
            archive.write(full, arc.replace(os.sep, '/'))
print('zip', dest)
`
}

function renderIndex(data) {
  const cards = data.examples
    .map((example) => {
      const plugins = example.plugins
        .map((plugin) => {
          const href = plugin.url.startsWith('http') ? plugin.url : plugin.url
          return `<li><a href="${escapeAttr(href)}">${escapeHtml(plugin.name)}</a></li>`
        })
        .join('')
      return `<article>
        <h2><a href="${escapeAttr(example.slug)}/">${escapeHtml(example.title)}</a></h2>
        <p>${escapeHtml(example.description)}</p>
        <p>Required plugins</p>
        <ul>${plugins}</ul>
      </article>`
    })
    .join('\n')
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>JuanMa JWT Auth Pro examples</title>
  <style>
    :root { color-scheme: light; }
    body { margin: 0; font-family: Georgia, "Iowan Old Style", serif; background: #f3efe6; color: #1c1915; }
    main { max-width: 42rem; margin: 0 auto; padding: 4rem 1.25rem 5rem; }
    h1 { font-size: 3rem; font-weight: 500; letter-spacing: -0.03em; margin: 0.25rem 0 1rem; }
    p, li { font-family: "Avenir Next", "Segoe UI", sans-serif; line-height: 1.5; }
    a { color: #3d5c4d; }
    article { margin-top: 2rem; padding: 1.25rem 1.5rem; background: #fffdf8; border: 1px solid #e4dccb; border-radius: 1.25rem; }
    h2 { font-size: 1.75rem; font-weight: 500; margin: 0 0 0.5rem; }
  </style>
</head>
<body>
  <main>
    <p>JuanMa JWT Auth Pro 1.3.0</p>
    <h1>Examples</h1>
    <p>Each demo runs in the browser and talks to a WordPress site you choose. Install the plugins it lists, then open the demo and enter that site's URL.</p>
    ${cards}
  </main>
</body>
</html>
`
}

function escapeHtml(value) {
  return String(value).replace(/[&<>]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[char])
}

function escapeAttr(value) {
  return escapeHtml(value).replace(/"/g, '&quot;')
}
