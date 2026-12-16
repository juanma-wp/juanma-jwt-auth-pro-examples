import { describe, expect, it } from 'vitest'
import { base64urlToBytes, bytesToBase64url } from '../src/lib/base64url'
import { ApiError } from '../src/lib/errors'
import {
  hostMatchesRpId,
  interpretPasskeyProbe,
  isSecurePageOrigin,
  originMatchesRpId,
  passkeyErrorMessage,
  passkeyStatusCopy,
} from '../src/lib/passkey-status'

describe('base64url', () => {
  it('round-trips the standard vectors and a high byte', () => {
    const vectors: Array<[string, string]> = [
      ['', ''],
      ['f', 'Zg'],
      ['fo', 'Zm8'],
      ['foo', 'Zm9v'],
      ['foob', 'Zm9vYg'],
      ['fooba', 'Zm9vYmE'],
      ['foobar', 'Zm9vYmFy'],
    ]
    for (const [text, encoded] of vectors) {
      const bytes = new TextEncoder().encode(text)
      expect(bytesToBase64url(bytes)).toBe(encoded)
      expect(Array.from(base64urlToBytes(encoded))).toEqual(Array.from(bytes))
    }
    const high = new Uint8Array([0, 255, 16])
    expect(Array.from(base64urlToBytes(bytesToBase64url(high)))).toEqual([0, 255, 16])
  })

  it('rejects characters outside the unpadded alphabet', () => {
    expect(() => base64urlToBytes('abc+')).toThrow(/base64url/)
    expect(() => base64urlToBytes('ab c')).toThrow(/base64url/)
  })
})

describe('relying party match', () => {
  it('follows the plugin host and secure-origin rules', () => {
    expect(hostMatchesRpId('localhost', 'localhost')).toBe(true)
    expect(hostMatchesRpId('app.example.com', 'example.com')).toBe(true)
    expect(hostMatchesRpId('example.com', 'example.com')).toBe(true)
    expect(hostMatchesRpId('notexample.com', 'example.com')).toBe(false)
    expect(hostMatchesRpId('127.0.0.1', 'localhost')).toBe(false)
    expect(hostMatchesRpId('juanma-wp.github.io', 'localhost')).toBe(false)
    expect(isSecurePageOrigin('http://localhost:5173')).toBe(true)
    expect(isSecurePageOrigin('http://127.0.0.1:8888')).toBe(true)
    expect(isSecurePageOrigin('https://fieldnote.wp.local')).toBe(true)
    expect(isSecurePageOrigin('http://fieldnote.wp.local')).toBe(false)
    expect(originMatchesRpId('http://localhost:5173', 'localhost')).toBe(true)
    expect(originMatchesRpId('https://juanma-wp.github.io', 'fieldnote.wp.local')).toBe(false)
  })
})

describe('passkey availability', () => {
  const options = {
    success: true,
    data: { publicKey: { challenge: 'abc', rpId: 'localhost', userVerification: 'required' } },
  }

  it('enables discoverable login when the page host matches the returned RP ID', () => {
    expect(
      interpretPasskeyProbe({
        pageOrigin: 'http://localhost:5173',
        siteUrl: 'https://fieldnote.wp.local',
        httpStatus: 200,
        body: options,
      }),
    ).toEqual({ state: 'available', rpId: 'localhost' })
  })

  it('explains a hosted demo whose page is not the relying party', () => {
    const status = interpretPasskeyProbe({
      pageOrigin: 'https://juanma-wp.github.io',
      siteUrl: 'https://fieldnote.wp.local',
      httpStatus: 200,
      body: options,
    })
    expect(status).toEqual({ state: 'mismatch', rpId: 'localhost' })
    const copy = passkeyStatusCopy(status, 'https://juanma-wp.github.io', true)
    expect(copy?.text).toMatch(/hosted demo/)
    expect(copy?.text).toMatch(/Password sign-in still works/)
    expect(copy?.showGuide).toBe(true)
  })

  it('reports passkeys off, a missing route, and rate limiting', () => {
    expect(
      interpretPasskeyProbe({
        pageOrigin: 'http://localhost:5173',
        siteUrl: 'http://localhost:8888',
        httpStatus: 403,
        body: { code: 'passkeys_disabled', message: 'Passkeys are disabled', data: { status: 403 } },
      }),
    ).toEqual({ state: 'disabled' })
    expect(
      interpretPasskeyProbe({
        pageOrigin: 'http://localhost:5173',
        siteUrl: 'http://localhost:8888',
        httpStatus: 404,
        body: { code: 'rest_no_route', message: 'No route was found', data: { status: 404 } },
      }),
    ).toEqual({ state: 'missing' })
    expect(
      interpretPasskeyProbe({
        pageOrigin: 'http://localhost:5173',
        siteUrl: 'http://localhost:8888',
        httpStatus: 429,
        body: { code: 'passkey_rate_limited', message: 'Too many passkey attempts. Try again later.', data: { status: 429 } },
      }),
    ).toEqual({ state: 'rate_limited' })
  })
})

describe('passkey ceremony errors', () => {
  it('uses friendly text for cancel, expiry, rate limiting, and bad credentials', () => {
    expect(passkeyErrorMessage({ name: 'NotAllowedError' })).toMatch(/closed/)
    expect(passkeyErrorMessage(new ApiError('The passkey challenge is invalid or has expired', 400, 'passkey_challenge'))).toMatch(/expired/)
    expect(passkeyErrorMessage(new ApiError('Too many passkey attempts. Try again later.', 429, 'passkey_rate_limited'))).toMatch(/Wait a few minutes/)
    expect(passkeyErrorMessage(new ApiError('Invalid credentials', 403, 'invalid_credentials'))).toMatch(/does not match an account/)
  })
})
