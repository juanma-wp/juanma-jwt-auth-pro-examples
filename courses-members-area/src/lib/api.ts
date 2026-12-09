import { createApiClient } from './http'
import { wpBaseUrl, debugEnabled } from './config'
import { auth } from './session'

export const api = createApiClient({
  baseUrl: wpBaseUrl,
  auth,
  debug: debugEnabled,
})
