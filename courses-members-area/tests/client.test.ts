import { createServer, type Server } from 'node:http'
import { afterEach, describe, expect, it } from 'vitest'
import { createAuthCoordinator } from '../src/lib/coordinator'
import { createApiClient } from '../src/lib/http'
import { ApiError } from '../src/lib/errors'

type Stats = { refreshes: number; maxInFlight: number }

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function listen(handler: (stats: Stats) => (req: import('node:http').IncomingMessage, res: import('node:http').ServerResponse) => void): Promise<{ server: Server; base: string; stats: Stats }> {
  const stats: Stats = { refreshes: 0, maxInFlight: 0 }
  const server = createServer(handler(stats))
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const address = server.address()
  if (!address || typeof address === 'string') throw new Error('No port')
  return { server, base: `http://127.0.0.1:${address.port}`, stats }
}

describe('API client 401 retry', () => {
  let server: Server | null = null

  afterEach(async () => {
    if (!server) return
    await new Promise<void>((resolve, reject) => server?.close((error) => (error ? reject(error) : resolve())))
    server = null
  })

  it('refreshes once for parallel 401 responses', async () => {
    let inFlight = 0
    const started = await listen((stats) => async (req, res) => {
      if (req.url === '/wp-json/jwt/v1/refresh') {
        inFlight += 1
        stats.maxInFlight = Math.max(stats.maxInFlight, inFlight)
        await delay(40)
        inFlight -= 1
        stats.refreshes += 1
        res.setHeader('content-type', 'application/json')
        res.end(JSON.stringify({ success: true, data: { access_token: 'fresh-token', expires_in: 3600 } }))
        return
      }
      const auth = req.headers.authorization ?? ''
      if (auth !== 'Bearer fresh-token') {
        res.statusCode = 401
        res.end(JSON.stringify({ code: 'invalid_token', message: 'Invalid or expired JWT token', data: { status: 401 } }))
        return
      }
      res.setHeader('content-type', 'application/json')
      res.end(JSON.stringify([{ id: 1, title: 'Letterpress' }]))
    })
    server = started.server

    const auth = createAuthCoordinator({
      refresh: async () => {
        const response = await fetch(`${started.base}/wp-json/jwt/v1/refresh`, { method: 'POST' })
        const body = (await response.json()) as { data: { access_token: string; expires_in: number } }
        return { accessToken: body.data.access_token, expiresIn: body.data.expires_in }
      },
    })
    auth.setSession({ accessToken: 'stale-token', expiresIn: 3600 })
    const client = createApiClient({ baseUrl: started.base, auth })
    const results = await Promise.all([0, 1, 2, 3, 4].map(() => client.get('wp-json/fieldnote/v1/courses')))
    expect(results).toHaveLength(5)
    expect(started.stats.refreshes).toBe(1)
    expect(started.stats.maxInFlight).toBe(1)
    auth.dispose()
  })

  it('does not refresh a second time when the retry is still unauthorized', async () => {
    const started = await listen((stats) => (req, res) => {
      if (req.url === '/wp-json/jwt/v1/refresh') {
        stats.refreshes += 1
        res.setHeader('content-type', 'application/json')
        res.end(JSON.stringify({ success: true, data: { access_token: 'still-rejected', expires_in: 3600 } }))
        return
      }
      res.statusCode = 401
      res.end(JSON.stringify({ code: 'invalid_token', message: 'Invalid or expired JWT token', data: { status: 401 } }))
    })
    server = started.server
    const auth = createAuthCoordinator({
      refresh: async () => {
        const response = await fetch(`${started.base}/wp-json/jwt/v1/refresh`, { method: 'POST' })
        const body = (await response.json()) as { data: { access_token: string; expires_in: number } }
        return { accessToken: body.data.access_token, expiresIn: body.data.expires_in }
      },
    })
    auth.setSession({ accessToken: 'stale-token', expiresIn: 3600 })
    const client = createApiClient({ baseUrl: started.base, auth })
    await expect(client.get('wp-json/fieldnote/v1/courses')).rejects.toBeInstanceOf(ApiError)
    expect(started.stats.refreshes).toBe(1)
    auth.dispose()
  })

  it('does not refresh when the caller has no access token', async () => {
    const started = await listen((stats) => (req, res) => {
      if (req.url === '/wp-json/jwt/v1/refresh') stats.refreshes += 1
      res.statusCode = 401
      res.end(JSON.stringify({ code: 'fieldnote_auth_required', message: 'Sign in to continue.', data: { status: 401 } }))
    })
    server = started.server
    const auth = createAuthCoordinator({
      refresh: async () => {
        started.stats.refreshes += 1
        return { accessToken: 'nope', expiresIn: 3600 }
      },
    })
    const client = createApiClient({ baseUrl: started.base, auth })
    await expect(client.get('wp-json/fieldnote/v1/lessons/1')).rejects.toMatchObject({ status: 401 })
    expect(started.stats.refreshes).toBe(0)
    auth.dispose()
  })

  it('does not prefix an absolute WordPress URL', async () => {
    const started = await listen(() => (req, res) => {
      if (req.url?.startsWith('/wp-json/wp/v2/courses')) {
        res.setHeader('content-type', 'application/json')
        res.end(JSON.stringify([{ id: 16 }]))
        return
      }
      res.statusCode = 404
      res.end()
    })
    server = started.server
    const auth = createAuthCoordinator({
      refresh: async () => ({ accessToken: 'unused', expiresIn: 3600 }),
    })
    const client = createApiClient({ baseUrl: 'http://127.0.0.1', auth })
    const body = await client.get(`${started.base}/wp-json/wp/v2/courses?per_page=100`)
    expect(body).toEqual([{ id: 16 }])
    auth.dispose()
  })
})
