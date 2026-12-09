import { describe, expect, it } from 'vitest'
import { normalizeSiteUrl, probeWordPress, readSiteUrl, refreshFailureNotice, toRestUrl, writeSiteUrl } from '@wp-connect'

const requirements = [
  { namespace: 'jwt/v1', label: 'JuanMa JWT Auth Pro' },
  { namespace: 'fieldnote/v1', label: 'Fieldnote' },
]

function index(namespaces: string[]) {
  return new Response(JSON.stringify({ namespaces, routes: Object.fromEntries(namespaces.map((name) => [`/${name}`, {}])) }), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  })
}

describe('WordPress connection', () => {
  it('builds pretty and plain REST URLs', () => {
    expect(toRestUrl({ url: 'https://example.com', mode: 'pretty' }, '/wp/v2/courses', { per_page: 10 })).toBe(
      'https://example.com/wp-json/wp/v2/courses?per_page=10',
    )
    expect(toRestUrl({ url: 'https://example.com/blog', mode: 'plain' }, '/jwt/v1/token')).toBe(
      'https://example.com/blog/?rest_route=%2Fjwt%2Fv1%2Ftoken',
    )
  })

  it('stores only the site URL', () => {
    const bag = new Map<string, string>()
    const storage = {
      getItem: (key: string) => bag.get(key) ?? null,
      setItem: (key: string, value: string) => {
        bag.set(key, value)
      },
    }
    writeSiteUrl(storage, 'fieldnote.wpUrl', 'https://example.com')
    expect(readSiteUrl(storage, 'fieldnote.wpUrl')).toBe('https://example.com')
    expect(bag.size).toBe(1)
    expect(() => writeSiteUrl(storage, 'fieldnote.wpUrl', '{"access_token":"secret"}')).toThrow(/URL/)
  })

  it('rejects HTTP from an HTTPS page, and a missing plugin', async () => {
    expect(normalizeSiteUrl('https://example.com/')).toBe('https://example.com')
    const http = await probeWordPress('http://example.com', {
      pageProtocol: 'https:',
      pageOrigin: 'https://juanma-wp.github.io',
      requirements,
      fetchImpl: async () => index(['jwt/v1', 'fieldnote/v1']),
    })
    expect(http.ok).toBe(false)
    if (!http.ok) expect(http.code).toBe('not_https')

    const missing = await probeWordPress('https://example.com', {
      pageProtocol: 'https:',
      pageOrigin: 'https://juanma-wp.github.io',
      requirements,
      fetchImpl: async () => index(['jwt/v1']),
    })
    expect(missing.ok).toBe(false)
    if (!missing.ok) expect(missing.code).toBe('plugin_missing')
  })

  it('falls back to plain permalinks and reports a blocked browser fetch', async () => {
    const plain = await probeWordPress('https://example.com', {
      pageProtocol: 'https:',
      pageOrigin: 'https://juanma-wp.github.io',
      requirements,
      fetchImpl: async (input) => {
        const url = String(input)
        if (url.endsWith('/wp-json/')) return new Response('missing', { status: 404 })
        return index(['jwt/v1', 'fieldnote/v1'])
      },
    })
    expect(plain.ok && plain.mode).toBe('plain')

    const blocked = await probeWordPress('https://example.com', {
      pageProtocol: 'https:',
      pageOrigin: 'https://juanma-wp.github.io',
      requirements,
      fetchImpl: async () => {
        throw new TypeError('Failed to fetch')
      },
    })
    expect(blocked.ok).toBe(false)
    if (!blocked.ok) {
      expect(blocked.code).toBe('cors_blocked')
      expect(blocked.message).toContain('https://juanma-wp.github.io')
    }
  })

  it('explains a cross-site refresh cookie that did not survive reload', () => {
    expect(
      refreshFailureNotice({
        code: 'missing_refresh_token',
        hadCrossSiteLogin: false,
        pageOrigin: 'https://juanma-wp.github.io',
      }),
    ).toBeNull()
    const notice = refreshFailureNotice({
      code: 'missing_refresh_token',
      hint: 'SameSite is Lax',
      hadCrossSiteLogin: true,
      pageOrigin: 'https://juanma-wp.github.io',
    })
    expect(notice).toContain('SameSite=None')
    expect(notice).toContain('JWT_AUTH_COOKIE_PATH')
    expect(notice).toContain('third-party')
  })
})
