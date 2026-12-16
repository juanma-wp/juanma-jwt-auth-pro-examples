import { api } from './api'
import { ApiError, readErrorBody } from './errors'
import { base64urlToBytes, bytesToBase64url } from './base64url'
import { mapUser, type SessionUser } from './auth-api'
import type { TokenBundle } from './coordinator'
import { wpRest } from './site'
import { interpretPasskeyProbe, isSecurePageOrigin, pageSupportsPasskeys, type PasskeyStatus } from './passkey-status'

export type PasskeyRecord = {
  id: number
  name: string
  transports: string[]
  createdAt: number
  lastUsedAt: number | null
}

type JsonCredentialDescriptor = {
  type?: string
  id?: string
  transports?: string[]
}

type JsonPublicKey = {
  challenge?: string
  timeout?: number
  rpId?: string
  rp?: { id?: string; name?: string }
  user?: { id?: string; name?: string; displayName?: string }
  pubKeyCredParams?: Array<{ type: 'public-key'; alg: number }>
  attestation?: AttestationConveyancePreference
  authenticatorSelection?: AuthenticatorSelectionCriteria
  excludeCredentials?: JsonCredentialDescriptor[]
  allowCredentials?: JsonCredentialDescriptor[]
  userVerification?: UserVerificationRequirement
}

const cache = new Map<string, PasskeyStatus>()
const inflight = new Map<string, Promise<PasskeyStatus>>()

/**
 * One options request per site and page origin. It learns the real RP ID
 * (which may not be the WordPress hostname) and whether the feature is on.
 * Calling it creates a challenge; the ceremony requests a fresh one.
 */
export function assessPasskeys(siteUrl: string, pageOrigin = window.location.origin): Promise<PasskeyStatus> {
  if (!pageSupportsPasskeys()) return Promise.resolve({ state: 'unsupported' })
  if (!isSecurePageOrigin(pageOrigin)) return Promise.resolve({ state: 'insecure' })
  const key = `${siteUrl}|${pageOrigin}`
  const cached = cache.get(key)
  if (cached) return Promise.resolve(cached)
  const pending = inflight.get(key)
  if (pending) return pending
  const next = probe(siteUrl, pageOrigin)
    .then((status) => {
      cache.set(key, status)
      inflight.delete(key)
      return status
    })
    .catch((error: unknown) => {
      inflight.delete(key)
      const status: PasskeyStatus = {
        state: 'unknown',
        message: error instanceof Error && error.message ? error.message : 'Passkeys could not be checked.',
      }
      return status
    })
  inflight.set(key, next)
  return next
}

export function resetPasskeyStatus(): void {
  cache.clear()
  inflight.clear()
}

async function probe(siteUrl: string, pageOrigin: string): Promise<PasskeyStatus> {
  let response: Response
  try {
    response = await fetch(wpRest('/jwt/v1/passkeys/login/options'), {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({}),
    })
  } catch {
    return { state: 'unknown', message: 'Passkeys could not be checked. Password sign-in still works.' }
  }
  const body = await readBody(response)
  return interpretPasskeyProbe({ pageOrigin, siteUrl, httpStatus: response.status, body })
}

/**
 * Discoverable sign-in when `username` is omitted. A username binds the
 * challenge to that account and may include allowCredentials.
 */
export async function loginWithPasskey(username?: string): Promise<{ token: TokenBundle; user: SessionUser }> {
  const trimmed = username?.trim() ?? ''
  const options = await postPublic('/jwt/v1/passkeys/login/options', trimmed ? { username: trimmed } : {})
  const credential = await getCredential(toRequestOptions(publicKeyOf(options)))
  const verified = await postPublic('/jwt/v1/passkeys/login/verify', assertionPayload(credential))
  return sessionFrom(verified)
}

export async function registerPasskey(name: string): Promise<PasskeyRecord> {
  const options = await api.post(wpRest('/jwt/v1/passkeys/register/options'), {})
  const credential = await createCredential(toCreationOptions(publicKeyOf(options)))
  const created = await api.post(wpRest('/jwt/v1/passkeys/register/verify'), attestationPayload(credential, name))
  return mapPasskey(unwrap(created))
}

export async function listPasskeys(): Promise<PasskeyRecord[]> {
  const body = await api.get(wpRest('/jwt/v1/passkeys'))
  const data = unwrap(body)
  const rows = Array.isArray(data.passkeys) ? data.passkeys : []
  return rows.map(mapPasskey)
}

export async function renamePasskey(id: number, name: string): Promise<PasskeyRecord> {
  const body = await api.patch(wpRest(`/jwt/v1/passkeys/${id}`), { name })
  return mapPasskey(unwrap(body))
}

export async function deletePasskey(id: number): Promise<void> {
  await api.delete(wpRest(`/jwt/v1/passkeys/${id}`))
}

async function postPublic(route: string, json: unknown): Promise<unknown> {
  const response = await fetch(wpRest(route), {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(json),
  })
  const body = await readBody(response)
  if (!response.ok) {
    const parsed = readErrorBody(body, 'The passkey request failed')
    throw new ApiError(parsed.message, response.status, parsed.code, parsed.hint)
  }
  return body
}

async function readBody(response: Response): Promise<unknown> {
  try {
    return await response.json()
  } catch {
    return null
  }
}

function unwrap(payload: unknown): Record<string, unknown> {
  if (!payload || typeof payload !== 'object') return {}
  const data = (payload as { data?: unknown }).data
  if (data && typeof data === 'object') return data as Record<string, unknown>
  return payload as Record<string, unknown>
}

function publicKeyOf(payload: unknown): JsonPublicKey {
  const data = unwrap(payload)
  const publicKey = data.publicKey
  if (!publicKey || typeof publicKey !== 'object') {
    throw new ApiError('Passkey options did not include a challenge', 500, 'passkey_rejected')
  }
  return publicKey as JsonPublicKey
}

function sessionFrom(payload: unknown): { token: TokenBundle; user: SessionUser } {
  const data = unwrap(payload)
  const accessToken = typeof data.access_token === 'string' ? data.access_token : ''
  const expiresIn = typeof data.expires_in === 'number' ? data.expires_in : 3600
  if (!accessToken) throw new ApiError('Sign-in did not return an access token', 500, 'missing_access_token')
  return { token: { accessToken, expiresIn }, user: mapUser(data.user) }
}

function mapPasskey(value: unknown): PasskeyRecord {
  const row = value && typeof value === 'object' ? (value as Record<string, unknown>) : {}
  const transports = Array.isArray(row.transports) ? row.transports.filter((item): item is string => typeof item === 'string') : []
  const last = typeof row.last_used_at === 'number' && row.last_used_at > 0 ? row.last_used_at : null
  return {
    id: typeof row.id === 'number' ? row.id : Number(row.id) || 0,
    name: typeof row.name === 'string' && row.name ? row.name : 'Passkey',
    transports,
    createdAt: typeof row.created_at === 'number' ? row.created_at : 0,
    lastUsedAt: last,
  }
}

function toRequestOptions(json: JsonPublicKey): PublicKeyCredentialRequestOptions {
  if (!json.challenge) throw new ApiError('Passkey options did not include a challenge', 500, 'passkey_rejected')
  const options: PublicKeyCredentialRequestOptions = {
    challenge: bytesOf(json.challenge),
    userVerification: json.userVerification ?? 'required',
  }
  if (json.timeout) options.timeout = json.timeout
  if (json.rpId) options.rpId = json.rpId
  const allow = descriptors(json.allowCredentials)
  if (allow.length) options.allowCredentials = allow
  return options
}

function toCreationOptions(json: JsonPublicKey): PublicKeyCredentialCreationOptions {
  if (!json.challenge || !json.user?.id || !json.rp?.name) {
    throw new ApiError('Passkey options did not include a challenge', 500, 'passkey_rejected')
  }
  const options: PublicKeyCredentialCreationOptions = {
    challenge: bytesOf(json.challenge),
    rp: { name: json.rp.name, id: json.rp.id },
    user: {
      id: bytesOf(json.user.id),
      name: json.user.name ?? '',
      displayName: json.user.displayName ?? json.user.name ?? '',
    },
    pubKeyCredParams: json.pubKeyCredParams?.length ? json.pubKeyCredParams : [{ type: 'public-key', alg: -7 }],
    attestation: json.attestation ?? 'none',
    authenticatorSelection: json.authenticatorSelection ?? {
      residentKey: 'required',
      requireResidentKey: true,
      userVerification: 'required',
    },
  }
  if (json.timeout) options.timeout = json.timeout
  const exclude = descriptors(json.excludeCredentials)
  if (exclude.length) options.excludeCredentials = exclude
  return options
}

function descriptors(list: JsonCredentialDescriptor[] | undefined): PublicKeyCredentialDescriptor[] {
  if (!list) return []
  return list.flatMap((item) => {
    if (!item.id) return []
    const descriptor: PublicKeyCredentialDescriptor = { type: 'public-key', id: bytesOf(item.id) }
    if (item.transports?.length) descriptor.transports = item.transports as AuthenticatorTransport[]
    return [descriptor]
  })
}

function bytesOf(value: string): BufferSource {
  return base64urlToBytes(value) as BufferSource
}

async function getCredential(publicKey: PublicKeyCredentialRequestOptions): Promise<PublicKeyCredential> {
  return requirePublicKey(await navigator.credentials.get({ publicKey }))
}

async function createCredential(publicKey: PublicKeyCredentialCreationOptions): Promise<PublicKeyCredential> {
  return requirePublicKey(await navigator.credentials.create({ publicKey }))
}

function requirePublicKey(credential: Credential | null): PublicKeyCredential {
  if (!credential || credential.type !== 'public-key') {
    const cancelled = new Error('The passkey prompt was closed. Try again when you are ready.')
    cancelled.name = 'NotAllowedError'
    throw cancelled
  }
  return credential as PublicKeyCredential
}

function assertionPayload(credential: PublicKeyCredential): Record<string, unknown> {
  const response = credential.response as AuthenticatorAssertionResponse
  return {
    id: credential.id,
    type: credential.type,
    response: {
      clientDataJSON: bytesToBase64url(response.clientDataJSON),
      authenticatorData: bytesToBase64url(response.authenticatorData),
      signature: bytesToBase64url(response.signature),
      userHandle: response.userHandle ? bytesToBase64url(response.userHandle) : null,
    },
  }
}

function attestationPayload(credential: PublicKeyCredential, name: string): Record<string, unknown> {
  const response = credential.response as AuthenticatorAttestationResponse
  const transports = typeof response.getTransports === 'function' ? response.getTransports() : []
  return {
    id: credential.id,
    type: credential.type,
    name: name.trim(),
    transports,
    response: {
      clientDataJSON: bytesToBase64url(response.clientDataJSON),
      attestationObject: bytesToBase64url(response.attestationObject),
    },
  }
}
