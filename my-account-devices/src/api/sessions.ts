import { api } from '../lib/api'
import { isApiError } from '../lib/errors'
import { wpRest } from '../lib/site'

export type DeviceSession = {
  id: number
  user_id: number
  created_at: number
  expires_at: number
  ip_address: string | null
  user_agent: string | null
}
export type SessionPage = { items: DeviceSession[]; total: number }
export const pageSize = 10

// Always scope administrators to their own account too.
export function listSessions(userId: string, page: number): Promise<SessionPage> {
  return api.get(wpRest('/jwt/v1/sessions', { user: userId, page, per_page: pageSize })) as Promise<SessionPage>
}
export async function revokeSession(id: number): Promise<void> {
  await api.delete(wpRest(`/jwt/v1/sessions/${id}`))
}
export async function revokeAllSessions(userId: string): Promise<void> {
  await api.delete(wpRest('/jwt/v1/sessions', { user: userId }))
}
/**
 * Explain what /verify said about the original access JWT.
 *
 * Pass null when WordPress accepted it. Revoking every session leaves it
 * valid on 1.3.x; from 1.4.0 the plugin rejects it with token_revoked.
 */
export function originalTokenResult(error: unknown): string {
  if (error === null) return 'The original access token is still accepted by WordPress. This check does not refresh it.'
  if (isApiError(error) && error.code === 'token_revoked') {
    return 'WordPress rejected the original access token at once (token_revoked). Since JuanMa JWT Auth Pro 1.4.0, revoking every session also invalidates issued access tokens by default.'
  }
  return error instanceof Error ? error.message : 'The original token was rejected.'
}
export function sessionDate(value: number): string {
  return value ? new Date(Number(value) * 1000).toLocaleString() : 'Not recorded'
}
