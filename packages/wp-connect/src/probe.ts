import { isLocalHost, normalizeSiteUrl, type RestMode } from './url'

export type PluginRequirement = {
  /** REST namespace, for example jwt/v1 or fieldnote/v1. */
  namespace: string
  /** Shown when the namespace is missing. */
  label: string
}

export type ProbeSuccess = {
  ok: true
  url: string
  mode: RestMode
  namespaces: string[]
}

export type ProbeFailure = {
  ok: false
  code: 'invalid_url' | 'not_https' | 'cors_blocked' | 'rest_disabled' | 'plugin_missing'
  message: string
}

export type ProbeResult = ProbeSuccess | ProbeFailure

type IndexBody = {
  namespaces?: unknown
  routes?: unknown
}

function namespacesOf(body: IndexBody): string[] {
  if (!Array.isArray(body.namespaces)) return []
  return body.namespaces.filter((item): item is string => typeof item === 'string')
}

function routesOf(body: IndexBody): string[] {
  if (!body.routes || typeof body.routes !== 'object') return []
  return Object.keys(body.routes as Record<string, unknown>)
}

async function readIndex(response: Response): Promise<IndexBody | null> {
  const type = response.headers.get('content-type') ?? ''
  if (!type.includes('json') && !type.includes('javascript')) {
    try {
      const text = await response.clone().text()
      if (!text.trim().startsWith('{')) return null
      return JSON.parse(text) as IndexBody
    } catch {
      return null
    }
  }
  try {
    return (await response.json()) as IndexBody
  } catch {
    return null
  }
}

/**
 * Check that a WordPress site can serve this example.
 * The page origin is the browser origin that must be on the CORS allow-list.
 */
export async function probeWordPress(
  input: string,
  options: {
    pageProtocol: string
    pageOrigin: string
    requirements: PluginRequirement[]
    fetchImpl?: typeof fetch
  },
): Promise<ProbeResult> {
  const url = normalizeSiteUrl(input)
  if (!url) {
    return {
      ok: false,
      code: 'invalid_url',
      message: 'Enter the WordPress address, including https://, with no path after the site root unless WordPress is installed in a subdirectory.',
    }
  }

  const pageIsHttps = options.pageProtocol === 'https:'
  if (pageIsHttps && url.startsWith('http:') && !isLocalHost(url)) {
    return {
      ok: false,
      code: 'not_https',
      message: 'This page is HTTPS, so WordPress must be HTTPS too. Browsers block an HTTP request from this page, and a cross-site refresh cookie cannot be stored without Secure.',
    }
  }

  const fetcher = options.fetchImpl ?? fetch
  const pretty = `${url}/wp-json/`
  const plain = `${url}/?rest_route=/`

  let mode: RestMode = 'pretty'
  let response: Response
  try {
    response = await fetcher(pretty, { headers: { Accept: 'application/json' }, credentials: 'include' })
  } catch {
    return {
      ok: false,
      code: 'cors_blocked',
      message: `The browser could not read ${pretty}. If the site is online, JuanMa JWT Auth Pro is blocking it: add ${options.pageOrigin} to Allowed origins. That value is an origin, so it has no path. A firewall or a private site looks the same from here.`,
    }
  }

  if (response.status === 404) {
    try {
      response = await fetcher(plain, { headers: { Accept: 'application/json' }, credentials: 'include' })
      mode = 'plain'
    } catch {
      return {
        ok: false,
        code: 'cors_blocked',
        message: `Pretty REST URLs returned 404, and the browser could not read ${plain}. Add ${options.pageOrigin} to the CORS allow-list, or confirm the REST API is enabled.`,
      }
    }
  }

  if (!response.ok) {
    return {
      ok: false,
      code: 'rest_disabled',
      message: `The REST index returned ${response.status}. Permalinks, a security plugin, or a disabled REST API can cause that.`,
    }
  }

  const body = await readIndex(response)
  if (!body) {
    return {
      ok: false,
      code: 'rest_disabled',
      message: 'The address responded, but not with the WordPress REST index. Check the site URL. Plain permalinks are tried automatically when /wp-json/ is missing.',
    }
  }

  const namespaces = namespacesOf(body)
  const routes = routesOf(body)
  for (const requirement of options.requirements) {
    const present = namespaces.includes(requirement.namespace) || routes.some((route) => route.startsWith(`/${requirement.namespace}`))
    if (!present) {
      return {
        ok: false,
        code: 'plugin_missing',
        message: `${requirement.label} is not active on this site. The REST index has no ${requirement.namespace} namespace.`,
      }
    }
  }

  return { ok: true, url, mode, namespaces }
}
