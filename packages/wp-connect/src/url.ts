export type RestMode = 'pretty' | 'plain'

export type SiteTarget = {
  url: string
  mode: RestMode
}

/**
 * Accept a site root such as https://example.com or https://example.com/blog.
 * Query strings and hashes are not part of the site URL.
 */
export function normalizeSiteUrl(input: string): string | null {
  const trimmed = input.trim()
  if (!trimmed) return null
  let parsed: URL
  try {
    parsed = new URL(trimmed)
  } catch {
    return null
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null
  if (parsed.username || parsed.password) return null
  const path = parsed.pathname.replace(/\/+$/, '')
  const suffix = path === '' || path === '/' ? '' : path
  return `${parsed.protocol}//${parsed.host}${suffix}`
}

export function isLocalHost(url: string): boolean {
  try {
    const host = new URL(url).hostname
    return host === 'localhost' || host === '127.0.0.1' || host === '::1'
  } catch {
    return false
  }
}

/**
 * Pretty permalinks use /wp-json. Plain permalinks use ?rest_route=.
 * `route` is the REST route, such as /wp/v2/courses or /jwt/v1/token.
 */
export function toRestUrl(site: SiteTarget, route: string, query?: Record<string, string | number>): string {
  const path = route.startsWith('/') ? route : `/${route}`
  const extra = new URLSearchParams()
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      extra.set(key, String(value))
    }
  }
  if (site.mode === 'pretty') {
    const qs = extra.toString()
    return `${site.url}/wp-json${path}${qs ? `?${qs}` : ''}`
  }
  const params = new URLSearchParams()
  params.set('rest_route', path)
  for (const [key, value] of extra) params.append(key, value)
  return `${site.url}/?${params.toString()}`
}
