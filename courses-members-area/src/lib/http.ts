import ky, { HTTPError, type KyInstance } from 'ky'
import type { AccessTokenSource } from './coordinator'
import { ApiError, readErrorBody } from './errors'

const RETRY_HEADER = 'x-fieldnote-retry'

export type ApiClient = {
  get(path: string): Promise<unknown>
  post(path: string, json?: unknown): Promise<unknown>
  patch(path: string, json?: unknown): Promise<unknown>
  delete(path: string): Promise<unknown>
}

type ClientOptions = {
  baseUrl: string
  auth: AccessTokenSource
  debug?: boolean
  fetch?: typeof fetch
}

/**
 * Ky client that retries a 401 once.
 *
 * Parallel 401s share one refresh() promise, so a burst of lesson requests
 * rotates the refresh cookie a single time.
 */
export function createApiClient(options: ClientOptions): ApiClient {
  const prefixUrl = options.baseUrl.replace(/\/$/, '')
  const authPaths = ['/jwt/v1/token', '/jwt/v1/refresh', '/jwt/v1/logout']

  const client: KyInstance = ky.create({
    prefixUrl,
    credentials: 'include',
    timeout: 20000,
    retry: { limit: 0 },
    fetch: options.fetch,
    hooks: {
      beforeRequest: [
        (request) => {
          const token = options.auth.getAccessToken()
          if (token) request.headers.set('Authorization', `Bearer ${token}`)
          if (options.debug) {
            console.info('[fieldnote]', request.method, request.url, 'bearer', Boolean(token))
          }
        },
      ],
      afterResponse: [
        async (request, _options, response) => {
          if (response.status !== 401) return
          if (request.headers.get(RETRY_HEADER) === '1') return
          if (authPaths.some((path) => request.url.includes(path))) return
          if (!options.auth.getAccessToken()) return
          if (options.debug) console.info('[fieldnote] 401, refreshing once', request.url)
          try {
            const next = await options.auth.refresh()
            request.headers.set('Authorization', `Bearer ${next}`)
            request.headers.set(RETRY_HEADER, '1')
            return ky(request, { credentials: 'include', retry: { limit: 0 }, fetch: options.fetch })
          } catch (error) {
            if (options.debug) console.info('[fieldnote] refresh after 401 failed', error)
          }
        },
      ],
    },
  })

  async function send(method: 'get' | 'post' | 'patch' | 'delete', path: string, json?: unknown): Promise<unknown> {
    try {
      const response = await client[method](path.replace(/^\//, ''), json === undefined ? undefined : { json })
      if (response.status === 204) return null
      return await response.json()
    } catch (error) {
      if (error instanceof HTTPError) {
        let body: unknown = null
        try {
          body = await error.response.json()
        } catch {
          body = null
        }
        const parsed = readErrorBody(body, error.response.statusText || 'Request failed')
        throw new ApiError(parsed.message, error.response.status, parsed.code)
      }
      throw error
    }
  }

  return {
    get: (path) => send('get', path),
    post: (path, json) => send('post', path, json),
    patch: (path, json) => send('patch', path, json),
    delete: (path) => send('delete', path),
  }
}
