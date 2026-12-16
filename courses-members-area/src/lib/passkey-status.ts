import { ApiError } from './errors'

/**
 * How to run the local passkey flow. The hosted Pages app cannot complete a
 * ceremony against a WordPress site on another domain.
 */
export const PASSKEY_LOCAL_GUIDE =
  'https://github.com/juanma-wp/juanma-jwt-auth-pro-examples/blob/main/courses-members-area/README.md#passkeys'

export type PasskeyStatus =
  | { state: 'available'; rpId: string }
  | { state: 'unsupported' }
  | { state: 'insecure' }
  | { state: 'mismatch'; rpId: string }
  | { state: 'disabled' }
  | { state: 'missing' }
  | { state: 'not_configured' }
  | { state: 'rate_limited' }
  | { state: 'unknown'; message: string }

const LOOPBACK = new Set(['localhost', '127.0.0.1', '::1'])

export function pageSupportsPasskeys(): boolean {
  return typeof PublicKeyCredential !== 'undefined'
}

/**
 * The plugin allows HTTP only for localhost and the loopback addresses.
 * Every other origin has to be HTTPS. This matches
 * JuanMa_JWT_Passkey_Config::is_secure_origin.
 */
export function isSecurePageOrigin(origin: string): boolean {
  let url: URL
  try {
    url = new URL(origin)
  } catch {
    return false
  }
  if (url.protocol === 'https:') return true
  if (url.protocol !== 'http:') return false
  return LOOPBACK.has(bareHost(url.hostname))
}

/**
 * A page host matches an RP ID when it is that host, or a subdomain of it.
 * `notexample.com` does not match `example.com`. IP addresses are not RP IDs;
 * `localhost` is. This matches JuanMa_JWT_Passkey_Config::origin_matches_rp.
 */
export function hostMatchesRpId(host: string, rpId: string): boolean {
  const pageHost = bareHost(host)
  const rp = rpId.trim().toLowerCase()
  if (!pageHost || !isValidRpId(rp)) return false
  if (pageHost === rp) return true
  return pageHost.endsWith(`.${rp}`)
}

export function originMatchesRpId(origin: string, rpId: string): boolean {
  if (!isSecurePageOrigin(origin)) return false
  try {
    return hostMatchesRpId(new URL(origin).hostname, rpId)
  } catch {
    return false
  }
}

export function isValidRpId(rpId: string): boolean {
  if (rpId === 'localhost') return true
  if (rpId.length > 253) return false
  return /^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(rpId)
}

function bareHost(host: string): string {
  return host.trim().toLowerCase().replace(/^\[|\]$/g, '').replace(/\.$/g, '')
}

export function siteRpId(siteUrl: string): string {
  try {
    return bareHost(new URL(siteUrl).hostname)
  } catch {
    return ''
  }
}

type ProbeInput = {
  pageOrigin: string
  siteUrl: string
  httpStatus: number
  body: unknown
}

/**
 * Decide whether this page can run a ceremony, from the login-options response.
 *
 * Options are issued before the origin allow-list is checked. The relying
 * party id in that payload is what the browser will enforce, which may differ
 * from the WordPress hostname when an administrator set `passkey_rp_id`.
 */
export function interpretPasskeyProbe(input: ProbeInput): PasskeyStatus {
  const code = errorCode(input.body)
  const siteHost = siteRpId(input.siteUrl)
  const pageMatchesSite = originMatchesRpId(input.pageOrigin, siteHost)

  if (input.httpStatus === 429 || code === 'passkey_rate_limited') return { state: 'rate_limited' }
  if (code === 'passkeys_disabled') return pageMatchesSite ? { state: 'disabled' } : { state: 'mismatch', rpId: siteHost }
  if (code === 'passkey_not_configured' || code === 'passkey_insecure_origin') return { state: 'not_configured' }
  if (input.httpStatus === 404 || code === 'rest_no_route') {
    return pageMatchesSite ? { state: 'missing' } : { state: 'mismatch', rpId: siteHost }
  }

  if (input.httpStatus >= 200 && input.httpStatus < 300) {
    const rpId = readRpId(input.body)
    if (!rpId) return { state: 'not_configured' }
    if (originMatchesRpId(input.pageOrigin, rpId)) return { state: 'available', rpId }
    return { state: 'mismatch', rpId }
  }

  if (code) return { state: 'unknown', message: errorMessageOf(input.body) }
  return { state: 'unknown', message: 'Passkeys could not be checked on this site.' }
}

export function passkeyStatusCopy(
  status: PasskeyStatus,
  pageOrigin: string,
  hostedDemo = false,
): { text: string; showGuide: boolean } | null {
  const hosted = hostedDemo || /github\.io$/i.test(safeHost(pageOrigin))
  switch (status.state) {
    case 'available':
      return null
    case 'unsupported':
      return {
        text: 'This browser cannot use passkeys because PublicKeyCredential is missing. Password sign-in still works.',
        showGuide: false,
      }
    case 'insecure':
      return {
        text: `Passkeys need HTTPS, or http://localhost. This page is ${pageOrigin}. Password sign-in still works.`,
        showGuide: true,
      }
    case 'mismatch':
      return {
        text: hosted
          ? `This hosted demo cannot use passkeys. A passkey is tied to the WordPress relying party (${status.rpId || 'the site hostname'}), and this page is ${pageOrigin}, so the browser would reject the ceremony. Password sign-in still works.`
          : `Passkeys are unavailable on this page. The WordPress relying party is ${status.rpId || 'the site hostname'}, and this page is ${pageOrigin}. Those hosts have to match. Password sign-in still works.`,
        showGuide: true,
      }
    case 'disabled':
      return {
        text: 'Passkeys are turned off on this WordPress site. An administrator can enable them under Settings → JuanMa JWT Auth Pro. Password sign-in still works.',
        showGuide: true,
      }
    case 'missing':
      return {
        text: "This site's JuanMa JWT Auth Pro does not include passkeys yet. They are on the plugin's main branch until the next release. Password sign-in still works.",
        showGuide: true,
      }
    case 'not_configured':
      return {
        text: 'Passkeys are not configured on this WordPress site. Set a relying party id and at least one allowed origin. Password sign-in still works.',
        showGuide: true,
      }
    case 'rate_limited':
      return {
        text: 'Too many passkey attempts. Wait a few minutes and try again. Password sign-in still works.',
        showGuide: false,
      }
    case 'unknown':
      return { text: status.message || 'Passkeys could not be checked. Password sign-in still works.', showGuide: false }
  }
}

/**
 * Messages for a ceremony that already started: cancel, an expired challenge,
 * rate limiting, and a credential the site rejected.
 */
export function passkeyErrorMessage(error: unknown): string {
  if (isDomException(error)) {
    if (error.name === 'NotAllowedError' || error.name === 'AbortError') {
      return 'The passkey prompt was closed. Try again when you are ready.'
    }
    if (error.name === 'SecurityError') {
      return 'This page cannot use a passkey for this WordPress site. The relying party does not match the page address.'
    }
    if (error.name === 'InvalidStateError') {
      return 'This passkey is already registered on this account.'
    }
  }
  if (error instanceof ApiError) {
    switch (error.code) {
      case 'passkey_challenge':
        return 'That passkey challenge expired. Start the sign-in again.'
      case 'passkey_rate_limited':
        return 'Too many passkey attempts. Wait a few minutes and try again.'
      case 'invalid_credentials':
        return 'That passkey does not match an account on this site.'
      case 'passkeys_disabled':
        return 'Passkeys are turned off on this WordPress site.'
      case 'passkey_origin':
      case 'passkey_insecure_origin':
        return 'This page address is not allowed to use passkeys for this WordPress site.'
      case 'passkey_not_found':
        return 'That passkey is no longer on this account.'
      case 'invalid_passkey_name':
        return 'Give the passkey a name.'
      case 'passkey_limit':
        return 'This account has as many passkeys as the site allows.'
      case 'passkey_exists':
        return 'This passkey is already registered.'
      case 'invalid_passkey':
      case 'passkey_rejected':
        return 'The passkey could not be verified. Try again.'
      case 'not_authenticated':
        return 'Sign in again, then retry the passkey.'
      default:
        return error.message || 'The passkey could not be used.'
    }
  }
  if (error instanceof Error && error.message) return error.message
  return 'The passkey could not be used.'
}

function isDomException(error: unknown): error is { name: string } {
  if (!error || typeof error !== 'object' || !('name' in error)) return false
  const name = (error as { name?: unknown }).name
  return typeof name === 'string'
}

function errorCode(body: unknown): string {
  if (!body || typeof body !== 'object') return ''
  const code = (body as { code?: unknown }).code
  return typeof code === 'string' ? code : ''
}

function errorMessageOf(body: unknown): string {
  if (!body || typeof body !== 'object') return 'Passkeys could not be checked on this site.'
  const message = (body as { message?: unknown }).message
  return typeof message === 'string' && message ? message : 'Passkeys could not be checked on this site.'
}

function readRpId(body: unknown): string {
  const data = unwrapData(body)
  const publicKey = data.publicKey
  if (!publicKey || typeof publicKey !== 'object') return ''
  const record = publicKey as Record<string, unknown>
  if (typeof record.rpId === 'string') return record.rpId
  const rp = record.rp
  if (rp && typeof rp === 'object' && typeof (rp as { id?: unknown }).id === 'string') {
    return (rp as { id: string }).id
  }
  return ''
}

function unwrapData(body: unknown): Record<string, unknown> {
  if (!body || typeof body !== 'object') return {}
  const data = (body as { data?: unknown }).data
  if (data && typeof data === 'object') return data as Record<string, unknown>
  return body as Record<string, unknown>
}

function safeHost(origin: string): string {
  try {
    return new URL(origin).hostname
  } catch {
    return ''
  }
}
