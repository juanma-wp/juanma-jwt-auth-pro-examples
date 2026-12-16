/**
 * Unpadded base64url, the encoding WebAuthn uses for binary fields in JSON.
 *
 * The plugin documents this alphabet in developer-docs/passkeys.md and decodes
 * it in JuanMa_JWT_Passkey_Codec. There is no extra dependency: `atob` / `btoa`
 * speak standard base64, and this module only swaps the URL-safe characters
 * and the padding.
 *
 * `btoa` and `atob` operate on binary strings (one character per byte), not
 * on UTF-16 text. Callers pass bytes from `ArrayBuffer` and get bytes back.
 */

const CHUNK = 0x8000

export function bytesToBase64url(buffer: ArrayBuffer | Uint8Array): string {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer)
  let binary = ''
  for (let index = 0; index < bytes.length; index += CHUNK) {
    const slice = bytes.subarray(index, index + CHUNK)
    binary += String.fromCharCode(...slice)
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

export function base64urlToBytes(value: string): Uint8Array {
  const trimmed = value.trim().replace(/=+$/g, '')
  if (trimmed === '') return new Uint8Array()
  if (!/^[A-Za-z0-9_-]+$/.test(trimmed)) {
    throw new Error('Value is not unpadded base64url')
  }
  const padded = trimmed.replace(/-/g, '+').replace(/_/g, '/')
  const pad = '='.repeat((4 - (padded.length % 4)) % 4)
  const binary = atob(padded + pad)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index)
  }
  return bytes
}
