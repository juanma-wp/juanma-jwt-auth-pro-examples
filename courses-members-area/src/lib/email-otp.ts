import { ApiError, readErrorBody } from './errors'
import { mapUser, type SessionUser } from './auth-api'
import type { TokenBundle } from './coordinator'
import { wpRest } from './site'

export const OTP_RESEND_COOLDOWN_SECONDS = 60

export const OTP_REQUEST_SENT_MESSAGE =
  'If an account can use email sign-in, a code is on its way. Check that inbox, including spam.'

export const PASSWORD_LOGIN_DISABLED_MESSAGE =
  'Password sign-in is turned off on this site. Sign in with an email code or a passkey.'

type Envelope = {
  success?: boolean
  data?: Record<string, unknown>
  message?: string
}

/**
 * Codes keep leading zeros. Treat the value as text: trim the ends, never
 * coerce with Number() or parseInt().
 */
export function normalizeOtpCode(code: string): string {
  return code.trim()
}

export function remainingCooldownSeconds(startedAtMs: number, nowMs: number, cooldownSeconds = OTP_RESEND_COOLDOWN_SECONDS): number {
  const elapsed = Math.floor((nowMs - startedAtMs) / 1000)
  return Math.max(0, cooldownSeconds - elapsed)
}

export function emailOtpErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    switch (error.code) {
      case 'email_otp_disabled':
        return 'Email sign-in is turned off on this WordPress site. An administrator can enable it under Settings → JuanMa JWT Auth Pro.'
      case 'invalid_email':
        return 'Enter a valid email address.'
      case 'email_otp_not_configured':
        return 'Email sign-in is not configured on this WordPress site. A signing secret is required.'
      case 'invalid_otp':
        return 'That code is wrong, expired, already used, or no longer valid. Request a new code if you need another try.'
      case 'email_otp_rate_limited':
        return 'Too many email-code attempts. Wait a minute before requesting another code, or try again later.'
      case 'password_login_disabled':
        return PASSWORD_LOGIN_DISABLED_MESSAGE
      default:
        return error.message || 'Email sign-in failed.'
    }
  }
  if (error instanceof Error && error.message) return error.message
  return 'Email sign-in failed.'
}

export function passwordLoginErrorMessage(error: unknown): string {
  if (error instanceof ApiError && error.code === 'password_login_disabled') {
    return PASSWORD_LOGIN_DISABLED_MESSAGE
  }
  if (error instanceof ApiError && error.message) return error.message
  if (error instanceof Error && error.message) return error.message
  return 'Sign-in failed'
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json()
  } catch {
    return null
  }
}

function unwrap(payload: unknown): Record<string, unknown> {
  if (!payload || typeof payload !== 'object') return {}
  const record = payload as Envelope
  if (record.data && typeof record.data === 'object') return record.data
  return payload as Record<string, unknown>
}

async function fail(response: Response, fallback: string): Promise<never> {
  const body = await readJson(response)
  const parsed = readErrorBody(body, fallback)
  const friendly = emailOtpErrorMessage(new ApiError(parsed.message, response.status, parsed.code, parsed.hint))
  throw new ApiError(friendly, response.status, parsed.code, parsed.hint)
}

export async function requestEmailOtp(email: string): Promise<{ sent: true; message: string }> {
  const response = await fetch(wpRest('/jwt/v1/otp/request'), {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ email: email.trim() }),
  })
  if (!response.ok) await fail(response, 'The sign-in code could not be requested')
  const payload = (await readJson(response)) as Envelope | null
  const data = unwrap(payload)
  const sent = data.sent === true || data.sent === 1
  if (!sent) throw new ApiError('The site did not confirm that a code was sent', response.status, 'email_otp_request_failed')
  const message = typeof payload?.message === 'string' && payload.message ? payload.message : OTP_REQUEST_SENT_MESSAGE
  return { sent: true, message }
}

export async function verifyEmailOtp(email: string, code: string): Promise<{ token: TokenBundle; user: SessionUser }> {
  const normalized = normalizeOtpCode(code)
  const response = await fetch(wpRest('/jwt/v1/otp/verify'), {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ email: email.trim(), code: normalized }),
  })
  if (!response.ok) await fail(response, 'The sign-in code could not be verified')
  const data = unwrap(await readJson(response))
  const accessToken = typeof data.access_token === 'string' ? data.access_token : ''
  const expiresIn = typeof data.expires_in === 'number' ? data.expires_in : 3600
  if (!accessToken) throw new ApiError('Sign-in did not return an access token', response.status, 'missing_access_token')
  return { token: { accessToken, expiresIn }, user: mapUser(data.user) }
}
