import { FormEvent, useState } from 'react'
import { passkeyErrorMessage } from '../lib/passkey-status'
import { PasskeyNotice, usePasskeyStatus } from './PasskeyNotice'

export function PasskeySignIn({ loginWithPasskey }: { loginWithPasskey: (username?: string) => Promise<void> }) {
  const status = usePasskeyStatus()
  const [username, setUsername] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const available = status.state === 'available'

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setPending(true)
    setError(null)
    try {
      await loginWithPasskey(username.trim() || undefined)
    } catch (err) {
      setError(passkeyErrorMessage(err))
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="mt-6 border-t border-line pt-6">
      {available ? (
        <form onSubmit={(event) => void onSubmit(event)} className="space-y-4">
          <p className="text-sm text-mute">An empty username asks the browser for any passkey saved for this site. A username limits the prompt to that account.</p>
          <label className="field">
            <span>Username for this passkey, optional</span>
            <input
              name="passkey-username"
              autoComplete="off"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              placeholder="Leave empty for a discoverable passkey"
            />
          </label>
          <button type="submit" className="btn-secondary w-full" disabled={pending} data-testid="passkey-sign-in">
            {pending ? 'Waiting for the passkey…' : 'Sign in with a passkey'}
          </button>
          {error && (
            <p role="alert" className="rounded-xl bg-claysoft px-3 py-2 text-sm text-clay">
              {error}
            </p>
          )}
        </form>
      ) : (
        <PasskeyNotice status={status} />
      )}
    </div>
  )
}
