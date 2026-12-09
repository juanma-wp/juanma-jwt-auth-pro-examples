import { FormEvent, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { createCourse, errorMessage, getStudio } from '../api/courses'
import { ApiError } from '../lib/errors'

export default function StudioPage() {
  const navigate = useNavigate()
  const [allowed, setAllowed] = useState<boolean | null>(null)
  const [forbidden, setForbidden] = useState<ApiError | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [title, setTitle] = useState('')
  const [summary, setSummary] = useState('')
  const [level, setLevel] = useState('Studio')
  const [lessonTitle, setLessonTitle] = useState('')
  const [lessonContent, setLessonContent] = useState('')

  useEffect(() => {
    let cancelled = false
    getStudio()
      .then(() => {
        if (!cancelled) setAllowed(true)
      })
      .catch((err: unknown) => {
        if (cancelled) return
        if (err instanceof ApiError && (err.status === 403 || err.status === 401)) {
          setForbidden(err)
          setAllowed(false)
          return
        }
        setError(errorMessage(err, 'The studio could not be opened.'))
        setAllowed(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setPending(true)
    setError(null)
    try {
      const course = await createCourse({
        title,
        summary,
        level,
        lesson_title: lessonTitle,
        lesson_content: lessonContent,
        lesson_duration: '10 min',
      })
      navigate(`/courses/${course.id}`)
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setForbidden(err)
        setAllowed(false)
      } else {
        setError(errorMessage(err, 'The course could not be created.'))
      }
    } finally {
      setPending(false)
    }
  }

  if (allowed === null && !error) return <p className="text-mute">Opening the studio…</p>

  if (forbidden) {
    return (
      <section className="mx-auto max-w-xl rounded-3xl border border-line bg-card p-8 shadow-card">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-clay">{forbidden.status}</p>
        <h1 className="mt-3 font-serif text-4xl">Students study. Instructors publish.</h1>
        <p className="mt-4 text-mute" role="alert">
          {forbidden.message}
        </p>
      </section>
    )
  }

  if (!allowed) {
    return (
      <p role="alert" className="text-clay">
        {error}
      </p>
    )
  }

  return (
    <div className="mx-auto max-w-2xl">
      <p className="text-sm font-semibold uppercase tracking-[0.18em] text-moss">Studio</p>
      <h1 className="mt-3 font-serif text-5xl">Add a course</h1>
      <p className="mt-4 text-mute">It appears in the catalog as soon as you publish it, with the first lesson attached.</p>
      <form onSubmit={(event) => void onSubmit(event)} className="mt-8 space-y-4 rounded-3xl border border-line bg-card p-6 shadow-card">
        <label className="field">
          <span>Course title</span>
          <input value={title} onChange={(event) => setTitle(event.target.value)} required />
        </label>
        <label className="field">
          <span>Summary</span>
          <textarea value={summary} onChange={(event) => setSummary(event.target.value)} required />
        </label>
        <label className="field">
          <span>Level</span>
          <input value={level} onChange={(event) => setLevel(event.target.value)} />
        </label>
        <label className="field">
          <span>First lesson</span>
          <input value={lessonTitle} onChange={(event) => setLessonTitle(event.target.value)} required />
        </label>
        <label className="field">
          <span>Lesson notes</span>
          <textarea value={lessonContent} onChange={(event) => setLessonContent(event.target.value)} required />
        </label>
        {error && (
          <p role="alert" className="text-sm text-clay">
            {error}
          </p>
        )}
        <button type="submit" className="btn-primary" disabled={pending}>
          {pending ? 'Publishing…' : 'Publish course'}
        </button>
      </form>
    </div>
  )
}
