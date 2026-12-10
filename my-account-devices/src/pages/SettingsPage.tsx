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
  const frontendOrigin = window.location.origin

  return (
    <div className="mx-auto max-w-xl">
      <p className="text-sm font-semibold uppercase tracking-[0.18em] text-moss">WordPress</p>
      <h1 className="mt-3 font-serif text-5xl">Connect a site</h1>
      <p className="mt-4 text-mute">
        Enter the WordPress address. Only that address is saved in this browser. Sign-in tokens stay in memory.
      </p>
      <section aria-label="Before connecting" className="mt-6 space-y-3 text-sm text-mute">
        <p>
          First time? Use WordPress Studio on this computer and follow the{' '}
          <a className="font-medium text-moss underline" href="https://jwt-auth-pro.juanma.codes/blog/build-my-account-connected-devices-with-jwt-auth-pro/#quick-start" target="_blank" rel="noreferrer">Studio quick start</a>.
          The published demo needs no Node.js or Docker.
        </p>
        <ol className="list-decimal space-y-2 pl-5">
          <li>Start your Studio site with a custom .local domain and HTTPS. Open it directly and finish trusting its certificate.</li>
          <li>Install and activate JuanMa JWT Auth Pro 1.3.0. In its JWT Settings, generate and save a signing secret.</li>
          <li>In Settings → JuanMa JWT Auth Pro → General Settings → CORS Allowed Origins, add this exact origin and save: <code className="break-all font-semibold text-ink">{frontendOrigin}</code></li>
        </ol>
        <p>Keep Studio running. If the browser requests local-network access, allow it for this demo. You will sign in with a WordPress user from that site.</p>
      </section>
      <form onSubmit={(event) => void onSubmit(event)} className="mt-8 space-y-4 rounded-3xl border border-line bg-card p-6 shadow-card">
        <label className="field">
          <span>Site URL</span>
          <input
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder="https://harbor.wp.local"
            aria-describedby="site-url-help"
            inputMode="url"
            autoComplete="url"
            required
          />
          <span id="site-url-help" className="text-sm font-normal text-mute">Your WordPress site root, for example https://harbor.wp.local. Leave off /wp-admin and /wp-json/.</span>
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
        An existing WordPress site also works if you can install the plugin and configure its secret and CORS. Only the site address is saved; tokens stay out of browser storage. A failed reload after sign-in can mean the browser blocked the cross-site refresh cookie.
        {auth && (
          <>
            {' '}
            <Link to="/" className="text-moss hover:underline">
              Back to account
            </Link>
          </>
        )}
      </p>
    </div>
  )
}
