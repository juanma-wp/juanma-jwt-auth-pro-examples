import { api } from '../lib/api'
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
export function sessionDate(value: number): string {
  return value ? new Date(Number(value) * 1000).toLocaleString() : 'Not recorded'
}
