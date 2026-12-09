import { execSync, spawn } from 'node:child_process'
import { createConnection } from 'node:net'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const wpEnv = path.join(root, 'node_modules', '.bin', 'wp-env')
const vite = path.join(root, 'node_modules', '.bin', 'vite')

function run(command, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd: root, stdio: 'inherit' })
    child.on('error', reject)
    child.on('exit', (code) => {
      if (code === 0) resolve()
      else reject(new Error(`${path.basename(command)} ${args.join(' ')} exited with ${code}`))
    })
  })
}

function hasDocker() {
  try {
    execSync('docker info', { stdio: 'ignore' })
    return true
  } catch {
    return false
  }
}

async function startWordPress() {
  if (hasDocker()) {
    await run(wpEnv, ['start'])
    return 'docker'
  }

  console.log('Docker is not available. Trying wp-env start --runtime=php.')
  try {
    await run(wpEnv, ['start', '--runtime=php'])
    return 'php'
  } catch (error) {
    console.error(error instanceof Error ? error.message : error)
  }

  console.log('This copy of wp-env has no php runtime. Starting WordPress Playground without its auto-login redirect, which would break the CORS preflight.')
  await startPlayground()
  return 'playground'
}

function startPlayground() {
  const cli = path.join(root, 'node_modules', '@wp-playground', 'cli', 'wp-playground.js')
  const child = spawn(
    process.execPath,
    [
      cli,
      'server',
      '--port',
      '8888',
      '--php',
      '8.2',
      '--site-url',
      'http://localhost:8888',
      '--workers',
      '1',
      '--blueprint',
      path.join(root, 'wordpress', 'playground-blueprint.json'),
      '--mount-dir',
      path.join(root, 'wordpress', 'fieldnote-courses'),
      '/wordpress/wp-content/plugins/fieldnote-courses',
      '--mount-dir',
      path.join(root, 'wordpress', 'mu-plugins'),
      '/wordpress/wp-content/mu-plugins',
    ],
    { cwd: root, stdio: 'inherit' },
  )
  child.on('exit', (code) => {
    if (code && code !== 0) {
      console.error(`Playground exited with ${code}`)
    }
  })
  process.on('SIGINT', () => child.kill('SIGINT'))
  process.on('SIGTERM', () => child.kill('SIGTERM'))
  return waitForPort(8888).then(() => child)
}

function waitForPort(port) {
  return new Promise((resolve, reject) => {
    const started = Date.now()
    const tick = () => {
      const socket = createConnection({ port, host: '127.0.0.1' })
      socket.setTimeout(500)
      socket.once('connect', () => {
        socket.destroy()
        resolve()
      })
      socket.once('error', () => {
        socket.destroy()
        if (Date.now() - started > 120000) reject(new Error(`Nothing is listening on port ${port}`))
        else setTimeout(tick, 500)
      })
      socket.once('timeout', () => {
        socket.destroy()
        setTimeout(tick, 500)
      })
    }
    tick()
  })
}

async function waitForCatalog() {
  const url = 'http://localhost:8888/wp-json/fieldnote/v1/courses'
  for (let attempt = 1; attempt <= 30; attempt += 1) {
    try {
      const response = await fetch(url)
      if (response.ok) {
        const body = await response.json()
        if (Array.isArray(body) && body.length >= 3) return
      }
    } catch {
      // The server is still coming up.
    }
    await new Promise((resolve) => setTimeout(resolve, 1000))
  }
  throw new Error('Fieldnote did not finish seeding on the Playground site.')
}

let runtime = 'docker'
try {
  runtime = await startWordPress()
} catch (error) {
  console.error(error instanceof Error ? error.message : error)
  console.error(`
Could not start WordPress.
Docker is not available, wp-env start --runtime=php failed, and --runtime=playground failed.
Install Docker and run npm run demo again, or point the app at WordPress Studio.
The Studio steps are in README.md.
`)
  process.exit(1)
}

if (runtime === 'playground') {
  console.log('Playground cannot run wp-env run. The mu-plugin seeds Fieldnote on the first request.')
  await waitForCatalog()
} else {
  await run('bash', ['scripts/seed.sh'])
}

await run(vite)
