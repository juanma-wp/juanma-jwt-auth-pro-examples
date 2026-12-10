import { useEffect, useState } from 'react'
import { listSessions, originalTokenResult, pageSize, revokeAllSessions, revokeSession, sessionDate, type SessionPage } from '../api/sessions'
import { useAuth } from '../context/AuthContext'
import { auth } from '../lib/session'
import { verifyRequest } from '../lib/auth-api'
import { readClaims } from '../lib/jwt'

export default function AccountPage() {
  const { user, logout } = useAuth()
  const [data, setData] = useState<SessionPage | null>(null)
  const [page, setPage] = useState(1)
  const [version, setVersion] = useState(0)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [confirmation, setConfirmation] = useState<number | 'all' | null>(null)
  // Avoid making authenticated requests after revoking this browser's session.
  const [allRevoked, setAllRevoked] = useState(false)
  // Retain the originally issued JWT in memory for the expiry experiment.
  const [originalToken] = useState(() => auth.getAccessToken())
  const expiry = originalToken ? readClaims(originalToken)?.exp : null

  useEffect(() => {
    if (!user || allRevoked) return
    let cancelled = false
    setData(null)
    setError('')
    listSessions(user.id, page).then(next => {
      if (!cancelled) setData(next)
    }).catch((err: unknown) => {
      if (!cancelled) setError(err instanceof Error ? err.message : 'Could not load sessions.')
    })
    return () => { cancelled = true }
  }, [user?.id, page, version, allRevoked])

  async function revoke() {
    if (!user || confirmation === null) return
    setPending(true)
    setError('')
    try {
      if (confirmation === 'all') {
        await revokeAllSessions(user.id)
        setAllRevoked(true)
        setMessage('Every refresh session is revoked, including this browser\'s. Check the original access token below, then sign in again.')
      } else {
        await revokeSession(confirmation)
        setMessage('Refresh session revoked. An already issued access token remains valid until its expiry.')
        setPage(1)
        setVersion(v => v + 1)
      }
      setConfirmation(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Revocation failed.')
    } finally { setPending(false) }
  }
  async function verifyOriginal() {
    if (!originalToken) return
    setPending(true)
    try {
      await verifyRequest(originalToken)
      setMessage(originalTokenResult(null))
    } catch (err) {
      setMessage(originalTokenResult(err))
    } finally { setPending(false) }
  }
  return <div className="space-y-8">
    <section><p className="text-sm uppercase tracking-widest text-moss">My account</p>
      <h1 className="mt-3 font-serif text-5xl">{user?.displayName}</h1>
      <p className="mt-3 text-mute">{user?.email} · {user?.roles.join(', ')}</p>
    </section>
    <section className="rounded-3xl border border-line bg-card p-6 space-y-4">
      <h2 className="font-serif text-3xl">Connected devices</h2>
      <p className="text-mute">Each row is an active refresh session, not a physical device. WordPress records creation, expiry, IP and user agent. It does not expose last activity or identify this browser's session.</p>
      {allRevoked && <div className="space-y-3">
        <p>All refresh sessions are revoked. This browser can no longer renew its login.</p>
        <button className="btn-primary" onClick={() => void logout()}>Sign in again</button>
      </div>}
      {!allRevoked && <><div className="flex flex-wrap gap-3">
        <button className="btn-ghost" disabled={pending} onClick={() => setVersion(v => v + 1)}>Reload sessions</button>
        <button className="btn-primary" disabled={pending || !data?.total} onClick={() => setConfirmation('all')}>Revoke all sessions</button>
      </div>
      {error && <p role="alert" className="text-clay">{error}</p>}
      {!data && !error && <p role="status">Loading sessions…</p>}
      {data && <>
        <p>{data.total} active refresh sessions</p>
        {data.items.length === 0 && <p>No sessions on this page.</p>}
        <ul className="space-y-4">{data.items.map(session => <li key={session.id} className="rounded-2xl border border-line p-4 space-y-2">
          <h3 className="font-semibold">Session #{session.id}</h3>
          <p className="break-words text-sm">{session.user_agent || 'User agent not recorded'}</p>
          <p className="text-sm text-mute">IP: {session.ip_address || 'Not recorded'}</p>
          <p className="text-sm">Created: {sessionDate(session.created_at)} · Expires: {sessionDate(session.expires_at)}</p>
          <button className="btn-ghost" disabled={pending} onClick={() => setConfirmation(session.id)}>Revoke session #{session.id}</button>
        </li>)}</ul>
        <nav className="flex items-center gap-4" aria-label="Session pages">
          <button className="btn-ghost" disabled={pending || page === 1} onClick={() => setPage(p => p - 1)}>Previous</button>
          <span>Page {page}</span>
          <button className="btn-ghost" disabled={pending || page * pageSize >= data.total} onClick={() => setPage(p => p + 1)}>Next</button>
        </nav>
      </>}</>}
      {confirmation !== null && <div className="rounded-xl border border-clay p-4 space-y-3" role="group" aria-label="Confirm revocation">
        <p>{confirmation === 'all'
          ? 'Revoke every refresh session, including this browser? Every browser will need to sign in again: at once with JuanMa JWT Auth Pro 1.4.0 or later by default, or when its access token expires with earlier versions.'
          : `Revoke session #${confirmation}? That browser will need to sign in again when its access token expires.`}</p>
        <button className="btn-primary" disabled={pending} onClick={() => void revoke()}>{pending ? 'Revoking…' : 'Confirm revocation'}</button>{' '}
        <button className="btn-ghost" disabled={pending} onClick={() => setConfirmation(null)}>Cancel</button>
      </div>}
    </section>
    <section className="rounded-3xl border border-line bg-card p-6 space-y-4">
      <h2 className="font-serif text-3xl">What revocation changes</h2>
      <p>Revoking one session blocks its future refreshes. The access token already issued can still authorize requests until it expires.</p>
      <p>Revoking all sessions does the same on JuanMa JWT Auth Pro 1.3. Since 1.4.0 it also invalidates the access tokens already issued, at once by default. Revoke all sessions, then check the original token below to see which applies to your site.</p>
      <p>Original access token expires: {expiry ? sessionDate(expiry) : 'Unknown'}. The token is kept in memory only.</p>
      <button className="btn-ghost" disabled={pending || !originalToken} onClick={() => void verifyOriginal()}>Check original access token</button>
      {message && <p role="status">{message}</p>}
    </section>
  </div>
}
