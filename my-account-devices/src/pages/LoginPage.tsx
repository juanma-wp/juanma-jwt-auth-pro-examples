import { FormEvent, useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import { safeNext } from '../components/Protected'
import { useAuth } from '../context/AuthContext'
import { appUrl } from '../lib/config'
import { isApiError } from '../lib/errors'
import { getSite } from '../lib/site'

function wpLoginUrl(action: 'register' | 'lostpassword', next: string): string {
  const site = getSite()
  const base = site ? site.url : ''
  const redirectTo = appUrl(`/login?${next}`)
  const params = new URLSearchParams({
    action,
    redirect_to: redirectTo,
  })
  return `${base}/wp-login.php?${params.toString()}`
}

export default function LoginPage() {
  const { user, login } = useAuth()
  const connectedSite = getSite()
  const [params] = useSearchParams()
  const next = safeNext(params.get('next'))
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const registered = params.get('registered') === '1'
  const resetRequested = params.get('checkemail') === '1'

  if (user) return <Navigate to={next} replace />

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setPending(true)
    setError(null)
    try {
      await login(username.trim(), password)
    } catch (err) {
      setError(isApiError(err) ? err.message : 'Sign-in failed')
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="grid items-start gap-10 lg:grid-cols-[1.1fr_0.9fr]">
      <section>
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-moss">Sign in</p>
        <h1 className="mt-3 font-serif text-5xl leading-tight">Your account, your devices.</h1>
        <p className="mt-5 max-w-xl text-lg leading-relaxed text-mute">
          Use a WordPress user from the site you just connected. For Studio, enter the username and password you chose when creating that site. Studio’s automatic wp-admin login does not sign you in here.
        </p>
        <p className="mt-8">
          <Link to="/" className="text-sm font-medium text-moss underline-offset-4 hover:underline">
            Back to account
          </Link>
        </p>
      </section>

      <div className="rounded-3xl border border-line bg-card p-6 shadow-card sm:p-8">
        {registered && (
          <p className="mb-4 rounded-2xl border border-line bg-paper px-4 py-3 text-sm text-ink" role="status">
            Account created. The email contains a link to set your password on WordPress. After that, sign in here.
          </p>
        )}
        {resetRequested && (
          <p className="mb-4 rounded-2xl border border-line bg-paper px-4 py-3 text-sm text-ink" role="status">
            If an account matches, WordPress sent a reset link. That link opens wp-login.php to choose a new password. Then sign in here.
          </p>
        )}
        <p className="mb-3 break-all text-sm text-mute">WordPress site: <strong>{connectedSite?.url}</strong></p>
        <p className="mb-5 text-sm text-mute">Use your own Studio WordPress credentials. The harbor / harbor-local-demo sample account exists only on the optional Docker site.</p>
        <form onSubmit={(event) => void onSubmit(event)} className="space-y-4">
          <label className="field">
            <span>Username</span>
            <input
              name="username"
              autoComplete="username"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              required
            />
          </label>
          <label className="field">
            <span>Password</span>
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </label>
          {error && (
            <p role="alert" className="rounded-xl bg-claysoft px-3 py-2 text-sm text-clay">
              {error}
            </p>
          )}
          <button type="submit" className="btn-primary w-full" disabled={pending}>
            {pending ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
        <p className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-sm">
          <a className="font-medium text-moss underline-offset-4 hover:underline" href={wpLoginUrl('register', 'registered=1')}>
            Create account
          </a>
          <a className="font-medium text-moss underline-offset-4 hover:underline" href={wpLoginUrl('lostpassword', 'checkemail=1')}>
            Forgot password?
          </a>
        </p>
        <p className="mt-3 text-sm text-mute">Create account requires registration enabled in WordPress. Password reset requires working email delivery on that site. Neither is needed if you already know your local WordPress password.</p>

      </div>
    </div>
  )
}
