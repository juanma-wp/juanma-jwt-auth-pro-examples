import { execSync, spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const wpEnv = path.join(root, 'node_modules', '.bin', 'wp-env')
const vite = path.join(root, 'node_modules', '.bin', 'vite')

function run(command, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd: root, stdio: 'inherit', env: { ...process.env, VITE_WP_BASE_URL: 'http://localhost:8888' } })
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

if (!hasDocker()) {
  console.error(`
Docker is required for npm run demo.
Seeding uses wp-env run cli, which runs WP-CLI inside the wp-env container.
The PHP and Playground runtimes of wp-env cannot run that command, so this example does not start them.
Install Docker and run npm run demo again, or follow the WordPress Studio steps in README.md (studio wp).
`)
  process.exit(1)
}

await run(wpEnv, ['start'])
await run('bash', ['scripts/seed.sh'])
await run(vite)
