// Destructive only to refresh sessions for the seeded LOCAL harbor account.
// Start and seed wp-env before running npm run test:integration.
import assert from 'node:assert/strict'

const base = 'http://localhost:8890/wp-json/jwt/v1'
const marker = `Harbor integration ${Date.now()}`
function client(label) {
  let cookie = ''
  let token = ''
  return {
    async request(path, method = 'GET', body) {
      const response = await fetch(`${base}${path}`, {
        method,
        headers: {
          Accept: 'application/json',
          Origin: 'http://localhost:5174',
          'Content-Type': 'application/json',
          'User-Agent': `${marker} ${label}`,
          ...(cookie ? { Cookie: cookie } : {}),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      })
      assert.equal(response.headers.get('access-control-allow-origin'), 'http://localhost:5174', 'Configured frontend origin must be allowed')
      assert.equal(response.headers.get('access-control-allow-credentials'), 'true')
      const setCookie = response.headers.getSetCookie().find(value => value.startsWith('wp_jwt_refresh_token='))
      if (setCookie) cookie = setCookie.split(';')[0]
      const payload = response.status === 204 ? null : await response.json()
      return { status: response.status, payload }
    },
    async login() {
      const result = await this.request('/token', 'POST', { username: 'harbor', password: 'harbor-local-demo' })
      assert.equal(result.status, 200, 'Local demo login must succeed')
      token = result.payload.data.access_token
      return String(result.payload.data.user.id)
    },
  }
}

const a = client('A')
const b = client('B')
const user = await a.login()
await b.login()
const listed = await b.request(`/sessions?user=${user}&per_page=100`)
assert.equal(listed.status, 200)
assert.ok(listed.payload.items.every(row => Number(row.user_id) === Number(user)))
const sessionA = listed.payload.items.find(row => row.user_agent === `${marker} A`)
assert.ok(sessionA, 'A must appear in the session list with the recorded user agent')
assert.ok(Number(sessionA.created_at) > 0)
assert.ok(Number(sessionA.expires_at) > Number(sessionA.created_at))
assert.ok('ip_address' in sessionA)
assert.equal((await b.request(`/sessions/${sessionA.id}`, 'DELETE')).status, 204)
assert.equal((await a.request('/verify')).status, 200, 'Issued access JWT survives individual revocation')
assert.equal((await a.request('/refresh', 'POST')).status, 401, 'Revoked refresh token must fail')
assert.equal((await b.request('/refresh', 'POST')).status, 200, 'Other refresh session must survive')
console.log('PASS: list own sessions; revoke one; original JWT survives; other browser can refresh.')
assert.equal((await b.request(`/sessions?user=${user}`, 'DELETE')).status, 204)
assert.equal((await b.request('/verify')).status, 200, 'Issued access JWT survives account-wide revocation')
assert.equal((await b.request('/refresh', 'POST')).status, 401)
const empty = await b.request(`/sessions?user=${user}`)
assert.equal(empty.payload.total, 0)
console.log('PASS: revoke all; existing JWT still verifies; refresh fails; session list is empty.')
