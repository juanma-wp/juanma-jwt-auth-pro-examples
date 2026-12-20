import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { Mark } from './Mark'
import { PasskeyPairingNudge } from './PasskeyPairingNudge'
import { roleLabel, useAuth } from '../context/AuthContext'
import { readClaims } from '../lib/jwt'
import { auth } from '../lib/session'
import { debugEnabled } from '../lib/config'

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `text-sm font-medium ${isActive ? 'text-ink' : 'text-mute hover:text-ink'}`

export function Shell({ children }: { children: React.ReactNode }) {
  const { user, logout, cookieNotice, dismissCookieNotice } = useAuth()
  const navigate = useNavigate()

  async function onLogout() {
    await logout()
    navigate('/')
  }

  return (
    <div className="min-h-screen">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-card focus:px-3 focus:py-2"
      >
        Skip to content
      </a>
      <header className="border-b border-line/80">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-3 px-5 py-4">
          <Link to="/" className="flex items-center gap-3">
            <Mark />
            <span className="font-serif text-2xl tracking-tight text-ink">Fieldnote</span>
          </Link>
          <nav className="flex items-center gap-5" aria-label="Primary">
            <NavLink to="/" end className={linkClass}>
              Catalog
            </NavLink>
            <NavLink to="/settings" className={linkClass}>
              WordPress
            </NavLink>
            {user && (
              <NavLink to="/studio" className={linkClass}>
                Studio
              </NavLink>
            )}
            {user && (
              <NavLink to="/account" className={linkClass}>
                Account
              </NavLink>
            )}
          </nav>
          <div className="flex items-center gap-3">
            {user ? (
              <>
                <p className="hidden text-right sm:block">
                  <span className="block text-sm font-medium text-ink">{user.displayName}</span>
                  <span className="block text-xs text-mute">{roleLabel(user.roles)}</span>
                </p>
                <button type="button" className="btn-ghost" onClick={() => void onLogout()}>
                  Sign out
                </button>
              </>
            ) : (
              <Link to="/login" className="btn-primary">
                Sign in
              </Link>
            )}
          </div>
        </div>
      </header>
      <main id="main" className="mx-auto max-w-6xl px-5 py-10">
        {cookieNotice && (
          <p role="status" className="mb-8 rounded-3xl border border-clay/30 bg-claysoft px-5 py-4 text-sm leading-relaxed text-ink">
            {cookieNotice}{' '}
            <button type="button" className="font-medium text-moss underline" onClick={dismissCookieNotice}>
              Dismiss
            </button>
          </p>
        )}
        <PasskeyPairingNudge />
        {children}
      </main>
      <footer className="mx-auto max-w-6xl px-5 pb-10 text-sm text-mute">
        Fieldnote · courses for the bench, not the feed.
      </footer>
      {debugEnabled && <DebugDock />}
    </div>
  )
}

function DebugDock() {
  const [, setTick] = useState(0)
  useEffect(() => auth.subscribe(() => setTick((value) => value + 1)), [])
  const token = auth.getAccessToken()
  const claims = token ? readClaims(token) : null
  return (
    <aside className="fixed bottom-4 right-4 z-40 max-w-xs rounded-xl border border-line bg-card/95 p-3 text-xs text-mute shadow-card">
      <p className="font-medium text-ink">JWT debug</p>
      {claims ? (
        <dl className="mt-2 space-y-1">
          <div className="flex justify-between gap-4">
            <dt>sub</dt>
            <dd className="text-ink">{claims.sub ?? 'missing'}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt>iss</dt>
            <dd className="truncate text-ink">{claims.iss ?? 'missing'}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt>exp</dt>
            <dd className="text-ink">{claims.exp ? new Date(claims.exp * 1000).toLocaleTimeString() : 'missing'}</dd>
          </div>
        </dl>
      ) : (
        <p className="mt-2">No access token in memory.</p>
      )}
    </aside>
  )
}

export function SessionGate() {
  return (
    <div className="grid min-h-screen place-items-center px-6" aria-busy="true">
      <div className="text-center">
        <Mark className="mx-auto h-12 w-12" />
        <p className="mt-5 font-serif text-2xl text-ink">Fieldnote</p>
        <p className="mt-2 text-sm text-mute">Checking your session</p>
      </div>
    </div>
  )
}
