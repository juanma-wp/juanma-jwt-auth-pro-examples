/**
 * Claims carried by a JuanMa JWT Auth Pro 1.3.0 access token.
 * The user id is the standard `sub` claim. There is no `data.user` object.
 */
export type AccessClaims = {
  sub: string | null
  iss: string | null
  exp: number | null
  iat: number | null
  jti: string | null
  roles: string[]
}

export function readClaims(token: string): AccessClaims | null {
  const segment = token.split('.')[1]
  if (!segment) return null
  try {
    const json = JSON.parse(decodeBase64Url(segment)) as unknown
    if (!json || typeof json !== 'object') return null
    const payload = json as Record<string, unknown>
    const roles = Array.isArray(payload.roles)
      ? payload.roles.filter((role): role is string => typeof role === 'string')
      : []
    const sub = payload.sub
    return {
      sub: typeof sub === 'string' || typeof sub === 'number' ? String(sub) : null,
      iss: typeof payload.iss === 'string' ? payload.iss : null,
      exp: typeof payload.exp === 'number' ? payload.exp : null,
      iat: typeof payload.iat === 'number' ? payload.iat : null,
      jti: typeof payload.jti === 'string' ? payload.jti : null,
      roles,
    }
  } catch {
    return null
  }
}

function decodeBase64Url(value: string): string {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/')
  const pad = padded.length % 4 === 0 ? '' : '='.repeat(4 - (padded.length % 4))
  return atob(padded + pad)
}
