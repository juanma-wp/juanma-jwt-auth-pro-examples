import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { listPasskeys } from '../lib/passkeys'
import { usePasskeyStatus } from './PasskeyNotice'

export function PasskeyPairingNudge({ compact = false }: { compact?: boolean }) {
  const { user, signedInWithEmailOtp, passkeyNudgeDismissed, dismissPasskeyNudge } = useAuth()
  const status = usePasskeyStatus()
  const [hasPasskey, setHasPasskey] = useState<boolean | null>(null)

  useEffect(() => {
    if (!user || !signedInWithEmailOtp || status.state !== 'available') {
      setHasPasskey(null)
      return
    }
    let cancelled = false
    const refresh = () => {
      listPasskeys()
        .then((rows) => {
          if (!cancelled) setHasPasskey(rows.length > 0)
        })
        .catch(() => {
          if (!cancelled) setHasPasskey(false)
        })
    }
    refresh()
    window.addEventListener('fieldnote:passkeys-changed', refresh)
    return () => {
      cancelled = true
      window.removeEventListener('fieldnote:passkeys-changed', refresh)
    }
  }, [user, signedInWithEmailOtp, status.state])

  if (!user || !signedInWithEmailOtp || passkeyNudgeDismissed) return null
  if (status.state !== 'available') return null
  if (hasPasskey !== false) return null

  return (
    <aside
      className={
        compact
          ? 'mt-6 rounded-2xl border border-line bg-paper px-4 py-3 text-sm leading-relaxed text-ink'
          : 'mb-8 rounded-3xl border border-line bg-card px-5 py-4 text-sm leading-relaxed text-ink shadow-card'
      }
      data-testid="passkey-pairing-nudge"
      role="status"
    >
      <p className="font-semibold">Add a passkey for next time</p>
      <p className="mt-1 text-mute">
        You signed in with an email code. Register a passkey in My Account so the next visit can use one tap, without waiting for another email.
      </p>
      <div className="mt-3 flex flex-wrap gap-3">
        <Link to="/account" className="btn-primary" data-testid="passkey-pairing-nudge-account">
          Open My Account
        </Link>
        <button type="button" className="btn-ghost" onClick={dismissPasskeyNudge} data-testid="passkey-pairing-nudge-dismiss">
          Not now
        </button>
      </div>
    </aside>
  )
}
