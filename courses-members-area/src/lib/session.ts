import { debugLog } from './config'
import { createAuthCoordinator } from './coordinator'
import { loginRequest, logoutRequest, refreshRequest, verifyRequest, type SessionUser } from './auth-api'
import { readClaims } from './jwt'

function browserLock() {
  const locks = globalThis.navigator?.locks
  if (!locks) return undefined
  return {
    request<T>(name: string, callback: () => Promise<T>): Promise<T> {
      return locks.request(name, () => callback()) as Promise<T>
    },
  }
}

function browserChannel() {
  if (typeof BroadcastChannel === 'undefined') return null
  return new BroadcastChannel('fieldnote-auth')
}

export const auth = createAuthCoordinator({
  refresh: refreshRequest,
  locks: browserLock(),
  channel: browserChannel(),
  log: (message, extra) => debugLog(message, extra),
})

function noteToken(accessToken: string): void {
  const claims = readClaims(accessToken)
  debugLog('access token claims', claims ? { sub: claims.sub, exp: claims.exp, iss: claims.iss, roles: claims.roles } : null)
}

let boot: Promise<SessionUser | null> | null = null

export function bootstrapSession(): Promise<SessionUser | null> {
  if (!boot) {
    boot = (async () => {
      try {
        const accessToken = await auth.refresh()
        noteToken(accessToken)
        return await verifyRequest(accessToken)
      } catch (error) {
        debugLog('silent refresh skipped', error)
        auth.forgetLocal()
        return null
      }
    })()
  }
  return boot
}

export async function login(username: string, password: string): Promise<SessionUser> {
  const result = await loginRequest(username, password)
  auth.setSession(result.token)
  noteToken(result.token.accessToken)
  return result.user
}

export async function logout(): Promise<void> {
  try {
    await logoutRequest()
  } catch (error) {
    debugLog('logout request failed', error)
  } finally {
    auth.signOutLocal()
  }
}
