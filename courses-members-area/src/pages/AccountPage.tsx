import { FormEvent, useEffect, useState } from 'react'
import { errorMessage, getMe, updateMe, type Me } from '../api/courses'
import { PasskeyManager } from '../components/PasskeyManager'
import { roleLabel, useAuth } from '../context/AuthContext'

export default function AccountPage() {
  const { user, logout } = useAuth()
  const [profile, setProfile] = useState<Me | null>(null)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  useEffect(() => {
    let cancelled = false
    getMe()
      .then((next) => {
        if (cancelled) return
        setProfile(next)
        setName(next.name)
        setDescription(next.description)
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(errorMessage(err, 'Your account could not be loaded.'))
      })
    return () => {
      cancelled = true
    }
  }, [])

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setPending(true)
    setMessage(null)
    setError(null)
    try {
      const next = await updateMe({ name, description })
      setProfile(next)
      setMessage('Saved.')
    } catch (err) {
      setError(errorMessage(err, 'The profile could not be saved.'))
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="mx-auto max-w-xl">
      <p className="text-sm font-semibold uppercase tracking-[0.18em] text-moss">Account</p>
      <h1 className="mt-3 font-serif text-5xl">{profile?.name || user?.displayName}</h1>
      <p className="mt-2 text-mute">
        {roleLabel(profile?.roles ?? user?.roles ?? [])}
        {profile
          ? ` · ${profile.enrolledCourses.length} enrolled · ${profile.completedLessons.length} ${profile.completedLessons.length === 1 ? 'lesson' : 'lessons'} marked complete`
          : ''}
      </p>
      <p className="mt-4 text-sm text-mute">
        Progress is stored on your WordPress user, not in this browser. It is separate from the sign-in token, which stays in memory.
      </p>
      <form onSubmit={(event) => void onSubmit(event)} className="mt-8 space-y-4 rounded-3xl border border-line bg-card p-6 shadow-card">
        <label className="field">
          <span>Name</span>
          <input value={name} onChange={(event) => setName(event.target.value)} required />
        </label>
        <label className="field">
          <span>Email</span>
          <input value={profile?.email ?? user?.email ?? ''} readOnly />
        </label>
        <label className="field">
          <span>Bio</span>
          <textarea value={description} onChange={(event) => setDescription(event.target.value)} />
        </label>
        {message && <p className="text-sm text-moss">{message}</p>}
        {error && (
          <p role="alert" className="text-sm text-clay">
            {error}
          </p>
        )}
        <div className="flex flex-wrap gap-3">
          <button type="submit" className="btn-primary" disabled={pending}>
            {pending ? 'Saving…' : 'Save profile'}
          </button>
          <button type="button" className="btn-ghost" onClick={() => void logout()}>
            Sign out
          </button>
        </div>
      </form>
      <PasskeyManager />
    </div>
  )
}
