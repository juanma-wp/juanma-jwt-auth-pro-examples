import { FormEvent, useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import { EmailOtpSignIn } from '../components/EmailOtpSignIn'
import { safeNext } from '../components/Protected'
import { PasskeySignIn } from '../components/PasskeySignIn'
import { useAuth } from '../context/AuthContext'
import { appUrl } from '../lib/config'
import { passwordLoginErrorMessage } from '../lib/email-otp'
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
  const { user, login, loginWithPasskey, loginWithEmailOtp } = useAuth()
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
      setError(passwordLoginErrorMessage(err))
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="grid items-start gap-10 lg:grid-cols-[1.1fr_0.9fr]">
      <section>
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-moss">Sign in</p>
        <h1 className="mt-3 font-serif text-5xl leading-tight">Your place in the studio.</h1>
        <p className="mt-5 max-w-xl text-lg leading-relaxed text-mute">
          Lesson progress stays with your WordPress account. Restoring sign-in after a reload requires your browser to allow the refresh cookie.
        </p>
        <p className="mt-8">
          <Link to="/" className="text-sm font-medium text-moss underline-offset-4 hover:underline">
            Back to the catalog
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
        <p className="mb-4 text-sm text-mute">Use a WordPress username and password from the site you connected, or sign in with an email code or a passkey. Studio’s automatic WP Admin login does not supply a password; set one in Users → Profile if needed.</p>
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
        <EmailOtpSignIn loginWithEmailOtp={loginWithEmailOtp} />
        <PasskeySignIn loginWithPasskey={loginWithPasskey} />
        <p className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-sm">
          <a className="font-medium text-moss underline-offset-4 hover:underline" href={wpLoginUrl('register', 'registered=1')}>
            Create account
          </a>
          <a className="font-medium text-moss underline-offset-4 hover:underline" href={wpLoginUrl('lostpassword', 'checkemail=1')}>
            Forgot password?
          </a>
        </p>

        <aside className="mt-6 rounded-2xl border border-dashed border-line bg-paper px-4 py-3 text-sm text-mute">
          <p className="font-semibold text-ink">Docker-only demo accounts</p>
          <p className="mt-1">Created by npm run demo for the Docker site. They do not exist on Studio or your own WordPress site.</p>
          <dl className="mt-3 space-y-2">
            <div>
              <dt className="text-xs uppercase tracking-wide">Student</dt>
              <dd className="font-medium text-ink">maya · studio-maya-demo · maya@fieldnote.local</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide">Instructor</dt>
              <dd className="font-medium text-ink">elena · studio-elena-demo · elena@fieldnote.local</dd>
            </div>
          </dl>
        </aside>
      </div>
    </div>
  )
}
