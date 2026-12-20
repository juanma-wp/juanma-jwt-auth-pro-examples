import { FormEvent, useEffect, useState } from 'react'
import {
  OTP_REQUEST_SENT_MESSAGE,
  OTP_RESEND_COOLDOWN_SECONDS,
  emailOtpErrorMessage,
  normalizeOtpCode,
  remainingCooldownSeconds,
  requestEmailOtp,
} from '../lib/email-otp'

export function EmailOtpSignIn({ loginWithEmailOtp }: { loginWithEmailOtp: (email: string, code: string) => Promise<void> }) {
  const [step, setStep] = useState<'request' | 'verify'>('request')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [cooldownStartedAt, setCooldownStartedAt] = useState<number | null>(null)
  const [now, setNow] = useState(() => Date.now())

  const remaining = cooldownStartedAt === null ? 0 : remainingCooldownSeconds(cooldownStartedAt, now)

  useEffect(() => {
    if (cooldownStartedAt === null || remaining <= 0) return
    const timer = window.setInterval(() => setNow(Date.now()), 250)
    return () => window.clearInterval(timer)
  }, [cooldownStartedAt, remaining])

  async function sendCode() {
    setPending(true)
    setError(null)
    try {
      const result = await requestEmailOtp(email)
      setNotice(result.message || OTP_REQUEST_SENT_MESSAGE)
      setStep('verify')
      setCode('')
      const started = Date.now()
      setCooldownStartedAt(started)
      setNow(started)
    } catch (err) {
      setError(emailOtpErrorMessage(err))
    } finally {
      setPending(false)
    }
  }

  async function onRequest(event: FormEvent) {
    event.preventDefault()
    await sendCode()
  }

  async function onVerify(event: FormEvent) {
    event.preventDefault()
    setPending(true)
    setError(null)
    try {
      await loginWithEmailOtp(email.trim(), normalizeOtpCode(code))
    } catch (err) {
      setError(emailOtpErrorMessage(err))
    } finally {
      setPending(false)
    }
  }

  function useDifferentEmail() {
    setStep('request')
    setCode('')
    setNotice(null)
    setError(null)
    setCooldownStartedAt(null)
  }

  return (
    <div className="mt-6 border-t border-line pt-6" data-testid="email-otp-sign-in">
      <p className="text-sm font-semibold text-ink">Sign in with an email code</p>
      <p className="mt-1 text-sm text-mute">
        A one-time code is emailed to an existing account. The request never says whether that address is registered.
      </p>
      {step === 'request' ? (
        <form onSubmit={(event) => void onRequest(event)} className="mt-4 space-y-4">
          <label className="field">
            <span>Email</span>
            <input
              name="otp-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
              data-testid="otp-email"
            />
          </label>
          {error && (
            <p role="alert" className="rounded-xl bg-claysoft px-3 py-2 text-sm text-clay">
              {error}
            </p>
          )}
          <button type="submit" className="btn-secondary w-full" disabled={pending} data-testid="otp-send">
            {pending ? 'Sending…' : 'Send sign-in code'}
          </button>
        </form>
      ) : (
        <form onSubmit={(event) => void onVerify(event)} className="mt-4 space-y-4">
          <p className="rounded-2xl border border-line bg-paper px-4 py-3 text-sm text-ink" role="status" data-testid="otp-sent-notice">
            {notice || OTP_REQUEST_SENT_MESSAGE}
          </p>
          <label className="field">
            <span>Sign-in code</span>
            <input
              name="otp-code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]*"
              value={code}
              onChange={(event) => setCode(event.target.value)}
              required
              data-testid="otp-code"
            />
          </label>
          {error && (
            <p role="alert" className="rounded-xl bg-claysoft px-3 py-2 text-sm text-clay">
              {error}
            </p>
          )}
          <button type="submit" className="btn-primary w-full" disabled={pending} data-testid="otp-verify">
            {pending ? 'Checking the code…' : 'Verify and sign in'}
          </button>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              className="btn-ghost"
              disabled={pending || remaining > 0}
              onClick={() => void sendCode()}
              data-testid="otp-resend"
            >
              {remaining > 0 ? `Resend in ${remaining}s` : 'Resend code'}
            </button>
            <button type="button" className="text-sm font-medium text-moss underline-offset-4 hover:underline" onClick={useDifferentEmail}>
              Use a different email
            </button>
          </div>
          <p className="text-xs text-mute">You can request another code after {OTP_RESEND_COOLDOWN_SECONDS} seconds.</p>
        </form>
      )}
    </div>
  )
}
