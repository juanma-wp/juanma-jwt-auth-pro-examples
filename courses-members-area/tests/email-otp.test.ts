import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../src/lib/errors'
import {
  OTP_REQUEST_SENT_MESSAGE,
  OTP_RESEND_COOLDOWN_SECONDS,
  emailOtpErrorMessage,
  normalizeOtpCode,
  passwordLoginErrorMessage,
  remainingCooldownSeconds,
  requestEmailOtp,
  verifyEmailOtp,
} from '../src/lib/email-otp'
import { loginRequest } from '../src/lib/auth-api'

vi.mock('../src/lib/site', () => ({
  wpRest: (route: string) => `http://wp.test/wp-json${route}`,
}))

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

describe('OTP code handling', () => {
  it('keeps leading zeros and only trims the ends', () => {
    expect(normalizeOtpCode('  048215  ')).toBe('048215')
    expect(normalizeOtpCode('000001')).toBe('000001')
    expect(normalizeOtpCode('048215')).not.toBe(String(Number('048215')))
  })

  it('counts down the 60-second resend cooldown', () => {
    const started = 1_000_000
    expect(OTP_RESEND_COOLDOWN_SECONDS).toBe(60)
    expect(remainingCooldownSeconds(started, started)).toBe(60)
    expect(remainingCooldownSeconds(started, started + 15_000)).toBe(45)
    expect(remainingCooldownSeconds(started, started + 60_000)).toBe(0)
    expect(remainingCooldownSeconds(started, started + 90_000)).toBe(0)
  })
})

describe('OTP error mapping', () => {
  it('maps every Email OTP error code and password_login_disabled', () => {
    expect(emailOtpErrorMessage(new ApiError('off', 403, 'email_otp_disabled'))).toMatch(/turned off/)
    expect(emailOtpErrorMessage(new ApiError('bad', 400, 'invalid_email'))).toMatch(/valid email/)
    expect(emailOtpErrorMessage(new ApiError('secret', 500, 'email_otp_not_configured'))).toMatch(/signing secret/)
    expect(emailOtpErrorMessage(new ApiError('nope', 401, 'invalid_otp'))).toMatch(/wrong, expired/)
    expect(emailOtpErrorMessage(new ApiError('slow', 429, 'email_otp_rate_limited'))).toMatch(/Wait a minute/)
    expect(emailOtpErrorMessage(new ApiError('pw', 403, 'password_login_disabled'))).toMatch(/email code or a passkey/)
    expect(passwordLoginErrorMessage(new ApiError('Password login is disabled', 403, 'password_login_disabled'))).toMatch(
      /email code or a passkey/,
    )
  })
})

describe('Email OTP requests', () => {
  it('posts the email with credentials and returns the generic confirmation', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      expect(String(input)).toBe('http://wp.test/wp-json/jwt/v1/otp/request')
      expect(init?.method).toBe('POST')
      expect(init?.credentials).toBe('include')
      expect(init?.body).toBe(JSON.stringify({ email: 'maya@fieldnote.local' }))
      return jsonResponse(200, {
        success: true,
        message: 'If an account can use email sign-in, a code is on its way',
        data: { sent: true },
      })
    })
    vi.stubGlobal('fetch', fetchMock)

    const result = await requestEmailOtp('  maya@fieldnote.local  ')
    expect(result.sent).toBe(true)
    expect(result.message).toMatch(/code is on its way/)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('maps a disabled feature without claiming whether the account exists', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        jsonResponse(403, { code: 'email_otp_disabled', message: 'Email OTP is disabled', data: { status: 403 } }),
      ),
    )
    await expect(requestEmailOtp('maya@fieldnote.local')).rejects.toMatchObject({
      code: 'email_otp_disabled',
      message: expect.stringMatching(/turned off/),
    })
  })

  it('verifies a leading-zero code as a string and returns the token session', async () => {
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      expect(init?.credentials).toBe('include')
      expect(init?.body).toBe(JSON.stringify({ email: 'maya@fieldnote.local', code: '048215' }))
      return jsonResponse(200, {
        success: true,
        data: {
          access_token: 'otp-token',
          token_type: 'Bearer',
          expires_in: 3600,
          user: { id: 4, username: 'maya', email: 'maya@fieldnote.local', display_name: 'Maya Chen', roles: ['student'] },
        },
      })
    })
    vi.stubGlobal('fetch', fetchMock)

    const session = await verifyEmailOtp('maya@fieldnote.local', '  048215 ')
    expect(session.token.accessToken).toBe('otp-token')
    expect(session.user.username).toBe('maya')
    expect(session.user.roles).toEqual(['student'])
  })

  it('maps invalid_otp and rate limiting on verify', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => jsonResponse(401, { code: 'invalid_otp', message: 'Invalid code', data: { status: 401 } })),
    )
    await expect(verifyEmailOtp('maya@fieldnote.local', '000000')).rejects.toMatchObject({
      code: 'invalid_otp',
      message: expect.stringMatching(/wrong, expired/),
    })

    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        jsonResponse(429, { code: 'email_otp_rate_limited', message: 'Too many attempts', data: { status: 429 } }),
      ),
    )
    await expect(verifyEmailOtp('maya@fieldnote.local', '048215')).rejects.toMatchObject({
      code: 'email_otp_rate_limited',
    })
  })
})

describe('password login disabled', () => {
  it('steers a password sign-in to email codes or a passkey', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        jsonResponse(403, {
          code: 'password_login_disabled',
          message: 'Password login is disabled',
          data: { status: 403 },
        }),
      ),
    )
    await expect(loginRequest('maya', 'studio-maya-demo')).rejects.toMatchObject({
      code: 'password_login_disabled',
      status: 403,
      message: expect.stringMatching(/email code or a passkey/),
    })
  })
})

describe('generic request copy', () => {
  it('does not claim that a mailbox exists', () => {
    expect(OTP_REQUEST_SENT_MESSAGE).toMatch(/If an account can use email sign-in/)
  })
})
