import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const example = readFileSync(new URL('../README.md', import.meta.url), 'utf8')
const root = readFileSync(new URL('../../README.md', import.meta.url), 'utf8')

describe('example documentation', () => {
  it('names plugin 1.6.0, Email OTP, the secret constant, and the subject claim', () => {
    expect(example).toContain('1.6.0')
    expect(example).toContain('JMJAP_SECRET')
    expect(example).toContain('HttpOnly')
    expect(example).toMatch(/`sub`/)
    expect(example).toContain('cors_allowed_origins')
    expect(example).toContain('## Passkeys')
    expect(example).toContain('## Email OTP')
    expect(example).toContain('email_otp_enabled')
    expect(example).toContain('JMJAP_DISABLE_PASSWORD_LOGIN')
    expect(example).toContain('mail-log')
    expect(example).toContain('manage_options')
    expect(example).toContain('passkeys_enabled')
    expect(example).toContain('passkey_rp_id')
    expect(example).toContain('passkey_origins')
    expect(example).toContain('jwt_auth_pro_settings')
    expect(example).toContain('strictPort')
    expect(example).toContain('https://juanma-wp.github.io')
    expect(root).toContain('courses-members-area')
  })

  it('does not point at the old plugin, the old secret, or browser storage as a token jar', () => {
    const docs = `${example}\n${root}`
    expect(docs).not.toMatch(/wp-rest-auth-multi/)
    expect(docs).not.toMatch(/WP_JWT_AUTH_SECRET/)
    expect(docs).not.toMatch(/check localStorage/i)
    expect(docs).not.toMatch(/CORS is automatic/i)
  })
})
