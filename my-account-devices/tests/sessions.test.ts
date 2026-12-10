import { createServer, type Server, type RequestListener } from 'node:http'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { listSessions, originalTokenResult, revokeAllSessions, revokeSession } from '../src/api/sessions'
import { ApiError } from '../src/lib/errors'
import { setSite } from '../src/lib/site'

vi.mock('../src/lib/session', () => ({
  auth: { getAccessToken: () => 'test-access-token', refresh: vi.fn() },
}))

let server: Server | null = null
async function serve(handler: RequestListener) {
  server = createServer(handler)
  await new Promise<void>(resolve => server!.listen(0, '127.0.0.1', resolve))
  const address = server.address()
  if (!address || typeof address === 'string') throw new Error('No server port')
  setSite({ url: `http://127.0.0.1:${address.port}`, mode: 'pretty' })
}

afterEach(async () => {
  setSite(null)
  if (server) await new Promise<void>((resolve, reject) => server!.close(error => error ? reject(error) : resolve()))
  server = null
})

describe('sessions REST contract', () => {
  it('scopes listing to the account and passes pagination, including for administrators', async () => {
    await serve((req, res) => {
      const url = new URL(req.url!, 'http://example.test')
      expect(url.pathname).toBe('/wp-json/jwt/v1/sessions')
      expect(url.searchParams.get('user')).toBe('7')
      expect(url.searchParams.get('page')).toBe('2')
      expect(url.searchParams.get('per_page')).toBe('10')
      expect(req.headers.authorization).toBe('Bearer test-access-token')
      res.setHeader('content-type', 'application/json')
      res.end(JSON.stringify({ items: [{ id: 21, user_id: 7, ip_address: '127.0.0.1' }], total: 11 }))
    })
    const result = await listSessions('7', 2)
    expect(result.total).toBe(11)
    expect(result.items[0].ip_address).toBe('127.0.0.1')
  })

  it('handles empty 204 bodies for individual and account-wide revocation', async () => {
    const calls: string[] = []
    await serve((req, res) => {
      calls.push(`${req.method} ${req.url}`)
      res.writeHead(204).end()
    })
    await expect(revokeSession(21)).resolves.toBeUndefined()
    await expect(revokeAllSessions('7')).resolves.toBeUndefined()
    expect(calls).toEqual(['DELETE /wp-json/jwt/v1/sessions/21', 'DELETE /wp-json/jwt/v1/sessions?user=7'])
  })

  it('surfaces stale rows and ownership errors instead of claiming successful revocation', async () => {
    await serve((req, res) => {
      const status = req.url!.endsWith('/21') ? 404 : 403
      res.writeHead(status, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ code: status === 404 ? 'jwt_session_not_found' : 'jwt_session_forbidden', message: 'Session unavailable' }))
    })
    await expect(revokeSession(21)).rejects.toMatchObject({ status: 404, code: 'jwt_session_not_found' })
    await expect(revokeSession(22)).rejects.toMatchObject({ status: 403, code: 'jwt_session_forbidden' })
  })
})

describe('original access token check', () => {
  it('explains acceptance, immediate revocation (1.4+) and other errors', () => {
    expect(originalTokenResult(null)).toContain('still accepted')
    expect(originalTokenResult(new ApiError('Token has been revoked', 401, 'token_revoked'))).toContain('Since JuanMa JWT Auth Pro 1.4.0')
    expect(originalTokenResult(new ApiError('Token expired', 401, 'token_expired'))).toBe('Token expired')
    expect(originalTokenResult('nope')).toBe('The original token was rejected.')
  })
})
