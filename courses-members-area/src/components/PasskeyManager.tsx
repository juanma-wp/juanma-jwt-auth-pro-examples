import { FormEvent, useEffect, useState } from 'react'
import { deletePasskey, listPasskeys, registerPasskey, renamePasskey, type PasskeyRecord } from '../lib/passkeys'
import { passkeyErrorMessage } from '../lib/passkey-status'
import { PasskeyNotice, usePasskeyStatus } from './PasskeyNotice'

function when(unixSeconds: number | null): string {
  if (!unixSeconds) return 'Not used yet'
  return new Date(unixSeconds * 1000).toLocaleString()
}

export function PasskeyManager() {
  const status = usePasskeyStatus()
  const [rows, setRows] = useState<PasskeyRecord[] | null>(null)
  const [name, setName] = useState('')
  const [drafts, setDrafts] = useState<Record<number, string>>({})
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [removing, setRemoving] = useState<number | null>(null)

  useEffect(() => {
    if (status.state !== 'available') return
    let cancelled = false
    listPasskeys()
      .then((next) => {
        if (cancelled) return
        setRows(next)
        setDrafts(Object.fromEntries(next.map((row) => [row.id, row.name])))
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(passkeyErrorMessage(err))
      })
    return () => {
      cancelled = true
    }
  }, [status.state])

  async function onAdd(event: FormEvent) {
    event.preventDefault()
    setPending(true)
    setError(null)
    setMessage(null)
    try {
      const created = await registerPasskey(name.trim() || 'This device')
      setRows((current) => [created, ...(current ?? []).filter((row) => row.id !== created.id)])
      window.dispatchEvent(new Event('fieldnote:passkeys-changed'))
      setDrafts((current) => ({ ...current, [created.id]: created.name }))
      setName('')
      setMessage('Passkey saved.')
    } catch (err) {
      setError(passkeyErrorMessage(err))
    } finally {
      setPending(false)
    }
  }

  async function onRename(id: number) {
    const nextName = (drafts[id] ?? '').trim()
    setPending(true)
    setError(null)
    setMessage(null)
    try {
      const updated = await renamePasskey(id, nextName)
      setRows((current) => (current ?? []).map((row) => (row.id === id ? updated : row)))
      setDrafts((current) => ({ ...current, [id]: updated.name }))
      setMessage('Passkey renamed.')
    } catch (err) {
      setError(passkeyErrorMessage(err))
    } finally {
      setPending(false)
    }
  }

  async function onRemove(id: number) {
    setPending(true)
    setError(null)
    setMessage(null)
    try {
      await deletePasskey(id)
      setRows((current) => (current ?? []).filter((row) => row.id !== id))
      window.dispatchEvent(new Event('fieldnote:passkeys-changed'))
      setRemoving(null)
      setMessage('Passkey removed.')
    } catch (err) {
      setError(passkeyErrorMessage(err))
    } finally {
      setPending(false)
    }
  }

  return (
    <section aria-labelledby="passkeys-heading" className="mt-8 rounded-3xl border border-line bg-card p-6 shadow-card" data-testid="passkey-section">
      <h2 id="passkeys-heading" className="font-serif text-3xl">
        Passkeys
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-mute">
        A passkey signs you in without a password. It is stored by this device or your password manager, and this account can keep more than one.
      </p>
      {status.state === 'available' ? (
        <>
          <form onSubmit={(event) => void onAdd(event)} className="mt-5 space-y-3">
            <label className="field">
              <span>Name</span>
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="This device"
                maxLength={100}
                aria-describedby="passkey-name-help"
              />
            </label>
            <p id="passkey-name-help" className="text-sm text-mute">
              Shown in this list. The browser still asks you to verify with a fingerprint, face, or device PIN.
            </p>
            <button type="submit" className="btn-primary" disabled={pending} data-testid="passkey-add">
              {pending ? 'Waiting…' : 'Add a passkey'}
            </button>
          </form>
          {rows === null && !error && <p className="mt-4 text-sm text-mute">Loading passkeys…</p>}
          {rows && rows.length === 0 && <p className="mt-4 text-sm text-mute">No passkeys yet.</p>}
          {rows && rows.length > 0 && (
            <ul className="mt-5 space-y-4" data-testid="passkey-list">
              {rows.map((row) => (
                <li key={row.id} className="rounded-2xl border border-line bg-paper px-4 py-3">
                  <label className="field">
                    <span>Name</span>
                    <input
                      value={drafts[row.id] ?? row.name}
                      onChange={(event) => setDrafts((current) => ({ ...current, [row.id]: event.target.value }))}
                      maxLength={100}
                    />
                  </label>
                  <p className="mt-2 text-xs text-mute">
                    Added {when(row.createdAt)}
                    {' · '}
                    {row.lastUsedAt ? `Last used ${when(row.lastUsedAt)}` : 'Not used yet'}
                    {row.transports.length ? ` · ${row.transports.join(', ')}` : ''}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button type="button" className="btn-secondary" disabled={pending} onClick={() => void onRename(row.id)}>
                      Rename
                    </button>
                    {removing === row.id ? (
                      <>
                        <button type="button" className="btn-primary" disabled={pending} onClick={() => void onRemove(row.id)}>
                          Remove passkey
                        </button>
                        <button type="button" className="btn-ghost" disabled={pending} onClick={() => setRemoving(null)}>
                          Keep it
                        </button>
                      </>
                    ) : (
                      <button type="button" className="btn-ghost" disabled={pending} onClick={() => setRemoving(row.id)}>
                        Remove
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      ) : (
        <div className="mt-5">
          <PasskeyNotice status={status} />
        </div>
      )}
      {message && <p className="mt-4 text-sm text-moss">{message}</p>}
      {error && (
        <p role="alert" className="mt-4 text-sm text-clay">
          {error}
        </p>
      )}
    </section>
  )
}
