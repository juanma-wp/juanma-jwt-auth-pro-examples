import { FormEvent, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { createCourse, errorMessage, errorStatus } from '../api/courses'

export default function StudioPage() {
  const navigate = useNavigate()
  const [title, setTitle] = useState('')
  const [summary, setSummary] = useState('')
  const [level, setLevel] = useState('Studio')
  const [lessonTitle, setLessonTitle] = useState('')
  const [lessonContent, setLessonContent] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [status, setStatus] = useState<number | null>(null)
  const [pending, setPending] = useState(false)

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setPending(true)
    setError(null)
    setStatus(null)
    try {
      const course = await createCourse({
        title,
        summary,
        level,
        lessonTitle,
        lessonContent,
        lessonDuration: '10 min',
      })
      navigate(`/courses/${course.id}`)
    } catch (err) {
      setError(errorMessage(err, 'The course could not be created.'))
      setStatus(errorStatus(err))
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="mx-auto max-w-2xl">
      <p className="text-sm font-semibold uppercase tracking-[0.18em] text-moss">Studio</p>
      <h1 className="mt-3 font-serif text-5xl">Add a course</h1>
      <p className="mt-4 text-mute">This saves a course and its first lesson with the core REST API. Publishing requires a Teacher or Administrator account. “Studio” here is Fieldnote’s publishing form, separate from the WordPress Studio desktop app.</p>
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
          <p role="alert" className="rounded-2xl bg-claysoft px-4 py-3 text-sm text-clay">
            {status ? `${status} · ` : ''}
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
