import { refreshFailureNotice } from '@wp-connect'
import { crossSiteLoginKey, debugLog, emailOtpLoginKey, passkeyNudgeDismissedKey } from './config'
import { createAuthCoordinator, type TokenBundle } from './coordinator'
import { loginRequest, logoutRequest, refreshRequest, verifyRequest, type SessionUser } from './auth-api'
import { verifyEmailOtp } from './email-otp'
import { ApiError } from './errors'
import { readClaims } from './jwt'
import { getSite } from './site'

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

export type BootResult = { user: SessionUser | null; notice: string | null }

let boot: Promise<BootResult> | null = null

function hostsDiffer(siteUrl: string): boolean {
  try {
    return new URL(siteUrl).host !== window.location.host
  } catch {
    return true
  }
}

function markCrossSiteLogin(): void {
  const site = getSite()
  if (!site || !hostsDiffer(site.url)) {
    sessionStorage.removeItem(crossSiteLoginKey)
    return
  }
  sessionStorage.setItem(crossSiteLoginKey, '1')
}

export function resetBoot(): void {
  boot = null
}

export function bootstrapSession(): Promise<BootResult> {
  if (!boot) {
    boot = (async () => {
      try {
        const accessToken = await auth.refresh()
        noteToken(accessToken)
        return { user: await verifyRequest(accessToken), notice: null }
      } catch (error) {
        debugLog('silent refresh skipped', error)
        auth.forgetLocal()
        const notice = refreshFailureNotice({
          code: error instanceof ApiError ? error.code : '',
          hint: error instanceof ApiError ? error.hint : '',
          hadCrossSiteLogin: sessionStorage.getItem(crossSiteLoginKey) === '1',
          pageOrigin: window.location.origin,
        })
        return { user: null, notice }
      }
    })()
  }
  return boot
}

export function establishSession(result: { token: TokenBundle; user: SessionUser }): SessionUser {
  auth.setSession(result.token)
  noteToken(result.token.accessToken)
  markCrossSiteLogin()
  return result.user
}

export async function login(username: string, password: string): Promise<SessionUser> {
  clearEmailOtpLogin()
  return establishSession(await loginRequest(username, password))
}

export async function loginWithEmailOtp(email: string, code: string): Promise<SessionUser> {
  const user = establishSession(await verifyEmailOtp(email, code))
  markEmailOtpLogin()
  return user
}

export function signedInWithEmailOtp(): boolean {
  return sessionStorage.getItem(emailOtpLoginKey) === '1'
}

export function markEmailOtpLogin(): void {
  sessionStorage.setItem(emailOtpLoginKey, '1')
  sessionStorage.removeItem(passkeyNudgeDismissedKey)
}

export function clearEmailOtpLogin(): void {
  sessionStorage.removeItem(emailOtpLoginKey)
  sessionStorage.removeItem(passkeyNudgeDismissedKey)
}

export function passkeyNudgeDismissed(): boolean {
  return sessionStorage.getItem(passkeyNudgeDismissedKey) === '1'
}

export function dismissPasskeyNudge(): void {
  sessionStorage.setItem(passkeyNudgeDismissedKey, '1')
}

export async function logout(): Promise<void> {
  try {
    await logoutRequest()
  } catch (error) {
    debugLog('logout request failed', error)
  } finally {
    auth.signOutLocal()
    sessionStorage.removeItem(crossSiteLoginKey)
    clearEmailOtpLogin()
  }
}
