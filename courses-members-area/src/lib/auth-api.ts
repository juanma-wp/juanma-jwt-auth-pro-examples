import { ApiError, readErrorBody } from './errors'
import type { TokenBundle } from './coordinator'
import { wpRest } from './site'

export type SessionUser = {
  id: string
  username: string
  email: string
  displayName: string
  roles: string[]
}

type Envelope = {
  success?: boolean
  data?: Record<string, unknown>
  message?: string
}

function endpoint(route: string): string {
  return wpRest(route)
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

export function mapUser(raw: unknown): SessionUser {
  const user = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
  const roles = Array.isArray(user.roles) ? user.roles.filter((role): role is string => typeof role === 'string') : []
  const display = user.display_name ?? user.displayName ?? user.username
  return {
    id: user.id === undefined || user.id === null ? '' : String(user.id),
    username: typeof user.username === 'string' ? user.username : '',
    email: typeof user.email === 'string' ? user.email : '',
    displayName: typeof display === 'string' ? display : '',
    roles,
  }
}

async function fail(response: Response, fallback: string): Promise<never> {
  const body = await readJson(response)
  const parsed = readErrorBody(body, fallback)
  throw new ApiError(parsed.message, response.status, parsed.code, parsed.hint)
}

export async function loginRequest(username: string, password: string): Promise<{ token: TokenBundle; user: SessionUser }> {
  const response = await fetch(endpoint('/jwt/v1/token'), {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ username, password }),
  })
  if (!response.ok) {
    const body = await readJson(response)
    const parsed = readErrorBody(body, 'Sign-in failed')
    const message =
      parsed.code === 'password_login_disabled'
        ? 'Password sign-in is turned off on this site. Sign in with an email code or a passkey.'
        : parsed.message
    throw new ApiError(message, response.status, parsed.code, parsed.hint)
  }
  const data = unwrap(await readJson(response))
  const accessToken = typeof data.access_token === 'string' ? data.access_token : ''
  const expiresIn = typeof data.expires_in === 'number' ? data.expires_in : 3600
  if (!accessToken) throw new ApiError('Sign-in did not return an access token', response.status, 'missing_access_token')
  return { token: { accessToken, expiresIn }, user: mapUser(data.user) }
}

export async function refreshRequest(): Promise<TokenBundle> {
  const response = await fetch(endpoint('/jwt/v1/refresh'), {
    method: 'POST',
    credentials: 'include',
    headers: { Accept: 'application/json' },
  })
  if (!response.ok) await fail(response, 'Session expired')
  const data = unwrap(await readJson(response))
  const accessToken = typeof data.access_token === 'string' ? data.access_token : ''
  const expiresIn = typeof data.expires_in === 'number' ? data.expires_in : 3600
  if (!accessToken) throw new ApiError('Refresh did not return an access token', response.status, 'missing_access_token')
  return { accessToken, expiresIn }
}

export async function verifyRequest(accessToken: string): Promise<SessionUser> {
  const response = await fetch(endpoint('/jwt/v1/verify'), {
    credentials: 'include',
    headers: { Accept: 'application/json', Authorization: `Bearer ${accessToken}` },
  })
  if (!response.ok) await fail(response, 'Could not verify the session')
  const data = unwrap(await readJson(response))
  return mapUser(data.user)
}

export async function logoutRequest(): Promise<void> {
  await fetch(endpoint('/jwt/v1/logout'), {
    method: 'POST',
    credentials: 'include',
    headers: { Accept: 'application/json' },
  })
}
