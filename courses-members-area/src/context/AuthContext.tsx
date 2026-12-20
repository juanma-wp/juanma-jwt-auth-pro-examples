import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import {
  auth,
  bootstrapSession,
  clearEmailOtpLogin,
  dismissPasskeyNudge as dismissPasskeyNudgeFlag,
  establishSession,
  login as loginSession,
  loginWithEmailOtp as loginWithEmailOtpSession,
  logout as logoutSession,
  passkeyNudgeDismissed,
  resetBoot,
  signedInWithEmailOtp,
} from '../lib/session'
import { loginWithPasskey as passkeyLogin } from '../lib/passkeys'
import { verifyRequest, type SessionUser } from '../lib/auth-api'

type AuthState = {
  user: SessionUser | null
  ready: boolean
  cookieNotice: string | null
  signedInWithEmailOtp: boolean
  passkeyNudgeDismissed: boolean
  login: (username: string, password: string) => Promise<void>
  loginWithPasskey: (username?: string) => Promise<void>
  loginWithEmailOtp: (email: string, code: string) => Promise<void>
  logout: () => Promise<void>
  dismissCookieNotice: () => void
  dismissPasskeyNudge: () => void
}

const AuthContext = createContext<AuthState | null>(null)

export function canManageRoles(roles: string[]): boolean {
  return roles.includes('administrator') || roles.includes('teacher')
}

export function roleLabel(roles: string[]): string {
  if (roles.includes('administrator')) return 'Admin'
  if (roles.includes('teacher')) return 'Teacher'
  if (roles.includes('student')) return 'Student'
  return roles[0] ? roles[0] : 'Student'
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null)
  const [ready, setReady] = useState(false)
  const [cookieNotice, setCookieNotice] = useState<string | null>(null)
  const [otpSession, setOtpSession] = useState(false)
  const [nudgeDismissed, setNudgeDismissed] = useState(false)
  const userRef = useRef<SessionUser | null>(null)
  const readyRef = useRef(false)

  useEffect(() => {
    userRef.current = user
  }, [user])

  useEffect(() => {
    readyRef.current = ready
  }, [ready])

  useEffect(() => {
    return auth.subscribe(() => {
      if (!readyRef.current) return
      if (!auth.getAccessToken()) {
        userRef.current = null
        setUser(null)
        setOtpSession(false)
        return
      }
      if (userRef.current) return
      void verifyRequest(auth.getAccessToken() as string)
        .then((next) => {
          userRef.current = next
          setUser(next)
        })
        .catch(() => {
          userRef.current = null
          setUser(null)
        })
    })
  }, [])

  useEffect(() => {
    let cancelled = false
    void bootstrapSession().then((next) => {
      if (cancelled) return
      userRef.current = next.user
      readyRef.current = true
      setUser(next.user)
      setCookieNotice(next.notice)
      setOtpSession(Boolean(next.user) && signedInWithEmailOtp())
      setNudgeDismissed(passkeyNudgeDismissed())
      setReady(true)
    })
    return () => {
      cancelled = true
    }
  }, [])

  async function login(username: string, password: string) {
    const next = await loginSession(username, password)
    userRef.current = next
    setCookieNotice(null)
    setOtpSession(false)
    setNudgeDismissed(false)
    setUser(next)
  }

  async function loginWithPasskey(username?: string) {
    const next = establishSession(await passkeyLogin(username))
    clearEmailOtpLogin()
    userRef.current = next
    setCookieNotice(null)
    setOtpSession(false)
    setNudgeDismissed(false)
    setUser(next)
  }

  async function loginWithEmailOtp(email: string, code: string) {
    const next = await loginWithEmailOtpSession(email, code)
    userRef.current = next
    setCookieNotice(null)
    setOtpSession(true)
    setNudgeDismissed(false)
    setUser(next)
  }

  async function logout() {
    await logoutSession()
    userRef.current = null
    setOtpSession(false)
    setNudgeDismissed(false)
    setUser(null)
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        ready,
        cookieNotice,
        signedInWithEmailOtp: otpSession,
        passkeyNudgeDismissed: nudgeDismissed,
        login,
        loginWithPasskey,
        loginWithEmailOtp,
        logout,
        dismissCookieNotice: () => setCookieNotice(null),
        dismissPasskeyNudge: () => {
          dismissPasskeyNudgeFlag()
          setNudgeDismissed(true)
        },
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthState {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used within AuthProvider')
  return value
}

export function useOptionalAuth(): AuthState | null {
  return useContext(AuthContext)
}

export { resetBoot }
