import { createApiClient } from './http'
import { debugEnabled } from './config'
import { auth } from './session'

/**
 * Requests pass an absolute URL from wpRest(), so the prefix is unused.
 * Tests build their own client with a relative prefix.
 */
export const api = createApiClient({
  baseUrl: 'http://127.0.0.1',
  auth,
  debug: debugEnabled,
})
