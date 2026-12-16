import { useEffect, useState } from 'react'
import { pagesBuild } from '../lib/config'
import { getSite } from '../lib/site'
import { assessPasskeys } from '../lib/passkeys'
import { PASSKEY_LOCAL_GUIDE, passkeyStatusCopy, type PasskeyStatus } from '../lib/passkey-status'

export function usePasskeyStatus(): PasskeyStatus | { state: 'checking' } {
  const site = getSite()
  const [status, setStatus] = useState<PasskeyStatus | { state: 'checking' }>({ state: 'checking' })

  useEffect(() => {
    if (!site) return
    let cancelled = false
    assessPasskeys(site.url)
      .then((next) => {
        if (!cancelled) setStatus(next)
      })
      .catch(() => {
        if (!cancelled) setStatus({ state: 'unknown', message: 'Passkeys could not be checked. Password sign-in still works.' })
      })
    return () => {
      cancelled = true
    }
  }, [site])

  return status
}

export function PasskeyNotice({ status }: { status: PasskeyStatus | { state: 'checking' } }) {
  if (status.state === 'checking') {
    return <p className="text-sm text-mute">Checking whether this site can use passkeys…</p>
  }
  const copy = passkeyStatusCopy(status, window.location.origin, pagesBuild)
  if (!copy) return null
  return (
    <div data-testid="passkey-unavailable" className="rounded-2xl border border-dashed border-line bg-paper px-4 py-3 text-sm leading-relaxed text-mute">
      <p>{copy.text}</p>
      {copy.showGuide && (
        <p className="mt-2">
          <a className="font-medium text-moss underline-offset-4 hover:underline" href={PASSKEY_LOCAL_GUIDE}>
            How to run passkeys locally
          </a>
        </p>
      )}
    </div>
  )
}
