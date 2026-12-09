import { FormEvent, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { createLesson, enroll, errorMessage, getCourse, type CourseDetail } from '../api/courses'
import { ProgressBar } from '../components/ProgressBar'
import { canManageRoles, useAuth } from '../context/AuthContext'

export default function CoursePage() {
  const { courseId } = useParams()
  const id = Number(courseId)
  const { user } = useAuth()
  const [course, setCourse] = useState<CourseDetail | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [lessonTitle, setLessonTitle] = useState('')
  const [lessonContent, setLessonContent] = useState('')
  const [lessonDuration, setLessonDuration] = useState('10 min')

  function load() {
    if (!Number.isFinite(id)) return
    getCourse(id)
      .then(setCourse)
      .catch((err: unknown) => setError(errorMessage(err, 'This course could not be opened.')))
  }

  useEffect(() => {
    load()
    // Reload when the signed-in user changes so enrollment state is current.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, user?.id])

  async function onEnroll() {
    setPending(true)
    setError(null)
    try {
      setCourse(await enroll(id))
    } catch (err) {
      setError(errorMessage(err, 'Enrollment failed.'))
    } finally {
      setPending(false)
    }
  }

  async function onAddLesson(event: FormEvent) {
    event.preventDefault()
    setPending(true)
    setError(null)
    try {
      await createLesson(id, { title: lessonTitle, content: lessonContent, duration: lessonDuration })
      setLessonTitle('')
      setLessonContent('')
      load()
    } catch (err) {
      setError(errorMessage(err, 'The lesson could not be added.'))
    } finally {
      setPending(false)
    }
  }

  if (!course && !error) {
    return <p className="text-mute">Opening the course…</p>
  }

  if (!course) {
    return (
      <p role="alert" className="text-clay">
        {error}
      </p>
    )
  }

  const manage = user ? canManageRoles(user.roles) : false

  return (
    <article className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div>
        <Link to="/" className="text-sm font-medium text-moss hover:underline">
          Catalog
        </Link>
        <p className="mt-4 text-xs font-semibold uppercase tracking-[0.16em] text-moss">{course.level}</p>
        <h1 className="mt-2 font-serif text-5xl leading-tight">{course.title}</h1>
        <p className="mt-4 max-w-2xl text-lg text-mute">{course.summary}</p>
        {course.description && (
          <div className="prose-lesson mt-6 max-w-2xl text-ink" dangerouslySetInnerHTML={{ __html: course.description }} />
        )}

        <ol className="mt-10 divide-y divide-line overflow-hidden rounded-3xl border border-line bg-card">
          {course.lessons.map((lesson, index) => (
            <li key={lesson.id}>
              <Link to={`/courses/${course.id}/lessons/${lesson.id}`} className="flex items-center gap-4 px-5 py-4 hover:bg-paper">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-paper font-serif text-ink">{index + 1}</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-medium text-ink">{lesson.title}</span>
                  <span className="block text-sm text-mute">{lesson.duration}</span>
                </span>
                {lesson.completed && <span className="text-sm font-medium text-moss">Done</span>}
              </Link>
            </li>
          ))}
          {course.lessons.length === 0 && <li className="px-5 py-6 text-mute">No lessons yet.</li>}
        </ol>
      </div>

      <aside className="h-fit space-y-4 rounded-3xl border border-line bg-card p-5 shadow-card">
        {course.enrolled ? (
          <ProgressBar value={course.progress} label={`${course.completed_count} of ${course.lesson_count} lessons`} />
        ) : (
          <p className="text-sm leading-relaxed text-mute">Enrollment keeps your progress with your account.</p>
        )}
        {!user && (
          <Link to={`/login?next=${encodeURIComponent(`/courses/${course.id}`)}`} className="btn-primary w-full">
            Sign in to study
          </Link>
        )}
        {user && !course.enrolled && !manage && (
          <button type="button" className="btn-primary w-full" onClick={() => void onEnroll()} disabled={pending}>
            {pending ? 'Enrolling…' : 'Enroll'}
          </button>
        )}
        {user && course.enrolled && course.lessons[0] && (
          <Link to={`/courses/${course.id}/lessons/${course.lessons.find((lesson) => !lesson.completed)?.id ?? course.lessons[0].id}`} className="btn-primary w-full">
            Continue
          </Link>
        )}
        {error && (
          <p role="alert" className="text-sm text-clay">
            {error}
          </p>
        )}
        {manage && (
          <form onSubmit={(event) => void onAddLesson(event)} className="space-y-3 border-t border-line pt-4">
            <p className="text-sm font-semibold text-ink">Add a lesson</p>
            <label className="field">
              <span>Title</span>
              <input value={lessonTitle} onChange={(event) => setLessonTitle(event.target.value)} required />
            </label>
            <label className="field">
              <span>Notes</span>
              <textarea value={lessonContent} onChange={(event) => setLessonContent(event.target.value)} required />
            </label>
            <label className="field">
              <span>Duration</span>
              <input value={lessonDuration} onChange={(event) => setLessonDuration(event.target.value)} />
            </label>
            <button type="submit" className="btn-secondary w-full" disabled={pending}>
              Publish lesson
            </button>
          </form>
        )}
      </aside>
    </article>
  )
}
