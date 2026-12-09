import { FormEvent, useState } from 'react'
import { Link } from 'react-router-dom'
import { resetBoot, useOptionalAuth } from '../context/AuthContext'
import { useSite } from '../context/SiteContext'
import { getSite, probeSite } from '../lib/site'

export default function SettingsPage() {
  const site = useSite()
  const auth = useOptionalAuth()
  const connected = getSite()
  const [value, setValue] = useState(site.draft || connected?.url || '')
  const [pending, setPending] = useState(false)
  const [localError, setLocalError] = useState<string | null>(null)

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setPending(true)
    setLocalError(null)
    try {
      const result = await probeSite(value)
      if (!result.ok) {
        setLocalError(result.message)
        return
      }
      if (auth && connected && connected.url !== result.url) {
        await auth.logout()
        resetBoot()
      }
      site.adopt(result)
    } catch {
      setLocalError('The site could not be saved.')
    } finally {
      setPending(false)
    }
  }

  const error = localError ?? site.error

  return (
    <div className="mx-auto max-w-xl">
      <p className="text-sm font-semibold uppercase tracking-[0.18em] text-moss">WordPress</p>
      <h1 className="mt-3 font-serif text-5xl">Connect a site</h1>
      <p className="mt-4 text-mute">
        Enter the WordPress address. Only that address is saved in this browser. Sign-in tokens stay in memory.
      </p>
      <form onSubmit={(event) => void onSubmit(event)} className="mt-8 space-y-4 rounded-3xl border border-line bg-card p-6 shadow-card">
        <label className="field">
          <span>Site URL</span>
          <input
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder="https://example.com"
            inputMode="url"
            autoComplete="url"
            required
          />
        </label>
        {connected && !error && (
          <p className="text-sm text-mute">
            Connected to {connected.url}. REST links are {connected.mode === 'plain' ? 'plain (?rest_route=)' : 'pretty (/wp-json/)'}.
          </p>
        )}
        {error && (
          <p role="alert" className="rounded-2xl bg-claysoft px-4 py-3 text-sm text-clay">
            {error}
          </p>
        )}
        <button type="submit" className="btn-primary" disabled={pending}>
          {pending ? 'Checking…' : 'Connect'}
        </button>
      </form>
      <p className="mt-6 text-sm leading-relaxed text-mute">
        The site needs JuanMa JWT Auth Pro 1.3.0 and the Fieldnote plugin. On GitHub Pages the WordPress site must be HTTPS, and its CORS allow-list must include this page's origin with no path.
        {auth && (
          <>
            {' '}
            <Link to="/" className="text-moss hover:underline">
              Back to the catalog
            </Link>
          </>
        )}
      </p>
    </div>
  )
}
