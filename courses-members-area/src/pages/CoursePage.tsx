import { FormEvent, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  createLesson,
  enroll,
  errorMessage,
  errorStatus,
  getCourse,
  getMe,
  listLessons,
  type Course,
  type Lesson,
  type Me,
} from '../api/courses'
import { ProgressBar } from '../components/ProgressBar'
import { canManageRoles, useAuth } from '../context/AuthContext'

export default function CoursePage() {
  const { courseId } = useParams()
  const id = Number(courseId)
  const { user } = useAuth()
  const [course, setCourse] = useState<Course | null>(null)
  const [lessons, setLessons] = useState<Lesson[]>([])
  const [me, setMe] = useState<Me | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [status, setStatus] = useState<number | null>(null)
  const [pending, setPending] = useState(false)
  const [lessonTitle, setLessonTitle] = useState('')
  const [lessonContent, setLessonContent] = useState('')
  const [lessonDuration, setLessonDuration] = useState('10 min')

  function load() {
    if (!Number.isFinite(id)) return
    Promise.all([getCourse(id), listLessons(id)])
      .then(([nextCourse, nextLessons]) => {
        setCourse(nextCourse)
        setLessons(nextLessons)
      })
      .catch((err: unknown) => {
        setError(errorMessage(err, 'This course could not be opened.'))
        setStatus(errorStatus(err))
      })
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  useEffect(() => {
    if (!user) {
      setMe(null)
      return
    }
    let cancelled = false
    getMe()
      .then((next) => {
        if (!cancelled) setMe(next)
      })
      .catch(() => {
        if (!cancelled) setMe(null)
      })
    return () => {
      cancelled = true
    }
  }, [user?.id])

  const enrolled = me?.enrolledCourses.includes(id) ?? false
  const done = lessons.filter((lesson) => me?.completedLessons.includes(lesson.id)).length
  const manage = user ? canManageRoles(user.roles) : false

  async function onEnroll() {
    setPending(true)
    setError(null)
    try {
      const tracking = await enroll(id)
      setMe((current) =>
        current
          ? { ...current, enrolledCourses: tracking.enrolled_courses, completedLessons: tracking.completed_lessons }
          : current,
      )
    } catch (err) {
      setError(errorMessage(err, 'Enrollment failed.'))
      setStatus(errorStatus(err))
    } finally {
      setPending(false)
    }
  }

  async function onAddLesson(event: FormEvent) {
    event.preventDefault()
    setPending(true)
    setError(null)
    setStatus(null)
    try {
      await createLesson(id, { title: lessonTitle, content: lessonContent, duration: lessonDuration }, lessons.length + 1)
      setLessonTitle('')
      setLessonContent('')
      load()
    } catch (err) {
      setError(errorMessage(err, 'The lesson could not be added.'))
      setStatus(errorStatus(err))
    } finally {
      setPending(false)
    }
  }

  if (!course && !error) return <p className="text-mute">Opening the course…</p>
  if (!course) {
    return (
      <p role="alert" className="text-clay">
        {status ? `${status} · ` : ''}
        {error}
      </p>
    )
  }

  return (
    <article className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div>
        <Link to="/" className="text-sm font-medium text-moss hover:underline">
          Catalog
        </Link>
        <p className="mt-4 text-xs font-semibold uppercase tracking-[0.16em] text-moss">{course.level || 'Course'}</p>
        <h1 className="mt-2 font-serif text-5xl leading-tight">{course.title}</h1>
        <p className="mt-4 max-w-2xl text-lg text-mute">{course.summary}</p>
        {course.content && (
          <div className="prose-lesson mt-6 max-w-2xl text-ink" dangerouslySetInnerHTML={{ __html: course.content }} />
        )}
        <ol className="mt-10 divide-y divide-line overflow-hidden rounded-3xl border border-line bg-card">
          {lessons.map((lesson, index) => (
            <li key={lesson.id}>
              <Link to={`/courses/${course.id}/lessons/${lesson.id}`} className="flex items-center gap-4 px-5 py-4 hover:bg-paper">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-paper font-serif text-ink">{index + 1}</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-medium text-ink">{lesson.title}</span>
                  <span className="block text-sm text-mute">{lesson.duration}</span>
                </span>
                {me?.completedLessons.includes(lesson.id) && <span className="text-sm font-medium text-moss">Done</span>}
              </Link>
            </li>
          ))}
          {lessons.length === 0 && <li className="px-5 py-6 text-mute">No lessons yet.</li>}
        </ol>
      </div>
      <aside className="h-fit space-y-4 rounded-3xl border border-line bg-card p-5 shadow-card">
        {enrolled && lessons.length > 0 ? (
          <ProgressBar value={done / lessons.length} label={`${done} of ${lessons.length} lessons`} />
        ) : (
          <p className="text-sm leading-relaxed text-mute">
            Titles are public. The lesson text is sent only after you enroll, or if you teach.
          </p>
        )}
        {!user && (
          <Link to={`/login?next=${encodeURIComponent(`/courses/${course.id}`)}`} className="btn-primary w-full">
            Sign in to enroll
          </Link>
        )}
        {user && !enrolled && !manage && (
          <button type="button" className="btn-primary w-full" onClick={() => void onEnroll()} disabled={pending}>
            {pending ? 'Enrolling…' : 'Enroll'}
          </button>
        )}
        {user && (enrolled || manage) && lessons[0] && (
          <Link
            to={`/courses/${course.id}/lessons/${lessons.find((lesson) => !me?.completedLessons.includes(lesson.id))?.id ?? lessons[0].id}`}
            className="btn-primary w-full"
          >
            Continue
          </Link>
        )}
        {error && (
          <p role="alert" className="text-sm text-clay">
            {status ? `${status} · ` : ''}
            {error}
          </p>
        )}
        {user && (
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
