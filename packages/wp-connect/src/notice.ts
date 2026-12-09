/**
 * Decide whether a failed silent refresh should be explained.
 * A first visit also gets missing_refresh_token, and that is not an error.
 * The explanation is for a cross-site login whose cookie did not survive reload,
 * or for a hint the plugin itself returned.
 */
export function refreshFailureNotice(input: {
  code: string
  hint?: string
  hadCrossSiteLogin: boolean
  pageOrigin: string
}): string | null {
  if (input.code !== 'missing_refresh_token') return null
  const hint = input.hint?.trim() ?? ''
  if (!hint && !input.hadCrossSiteLogin) return null

  const parts = [
    'The access token is only in memory, so this page stays signed in until you reload or the token expires. The refresh cookie did not come back with the next request.',
    'This page and WordPress are different sites. Safari ITP, Firefox ETP, and Chrome with third-party cookies blocked will not keep that cookie. Allowing cookies for this site in the browser is one fix.',
    `On the WordPress site, use HTTPS and add ${input.pageOrigin} to the CORS allow-list. The origin has no path. JuanMa JWT Auth Pro 1.3.0 then sets the refresh cookie wp_jwt_refresh_token to SameSite=None and Secure when the login request is cross-site. In production the cookie Path is /wp-json/ with pretty permalinks, and / with plain permalinks. If a constant overrides that, set JWT_AUTH_COOKIE_SAMESITE to None, JWT_AUTH_COOKIE_SECURE to true, and JWT_AUTH_COOKIE_PATH to match the permalink style.`,
  ]
  if (hint) parts.unshift(hint)
  return parts.join(' ')
}
