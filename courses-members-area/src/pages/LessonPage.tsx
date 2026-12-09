import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { completeLesson, enroll, errorMessage, getLesson, getMe, uncompleteLesson, type Lesson, type Me } from '../api/courses'
import { ApiError } from '../lib/errors'
import { useAuth } from '../context/AuthContext'

export default function LessonPage() {
  const params = useParams()
  const courseId = Number(params.courseId)
  const lessonId = Number(params.lessonId)
  const { user } = useAuth()
  const [lesson, setLesson] = useState<Lesson | null>(null)
  const [me, setMe] = useState<Me | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  function loadLesson() {
    getLesson(lessonId)
      .then(setLesson)
      .catch((err: unknown) => setError(errorMessage(err, 'This lesson could not be opened.')))
  }

  useEffect(() => {
    loadLesson()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lessonId])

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

  async function onEnroll() {
    setPending(true)
    setError(null)
    try {
      const tracking = await enroll(courseId)
      setMe((current) =>
        current
          ? { ...current, enrolledCourses: tracking.enrolled_courses, completedLessons: tracking.completed_lessons }
          : current,
      )
      loadLesson()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : errorMessage(err, 'Enrollment failed.'))
    } finally {
      setPending(false)
    }
  }

  async function toggle() {
    if (!lesson || !me) return
    setPending(true)
    setError(null)
    try {
      const done = me.completedLessons.includes(lesson.id)
      const tracking = done ? await uncompleteLesson(lesson.id) : await completeLesson(lesson.id)
      setMe({ ...me, enrolledCourses: tracking.enrolled_courses, completedLessons: tracking.completed_lessons })
    } catch (err) {
      setError(err instanceof ApiError ? `${err.status} · ${err.message}` : errorMessage(err, 'Progress could not be saved.'))
    } finally {
      setPending(false)
    }
  }

  if (!lesson && !error) return <p className="text-mute">Opening the lesson…</p>
  if (!lesson) {
    return (
      <p role="alert" className="text-clay">
        {error}
      </p>
    )
  }

  const done = me?.completedLessons.includes(lesson.id) ?? false

  return (
    <article className="mx-auto max-w-2xl">
      <Link to={`/courses/${courseId || lesson.parent}`} className="text-sm font-medium text-moss hover:underline">
        Back to the course
      </Link>
      <p className="mt-4 text-sm text-mute">{lesson.duration}</p>
      <h1 className="mt-2 font-serif text-5xl leading-tight">{lesson.title}</h1>
      {lesson.canRead ? (
        <div className="prose-lesson mt-8 text-[1.05rem]" dangerouslySetInnerHTML={{ __html: lesson.content }} />
      ) : (
        <section className="mt-8 rounded-3xl border border-line bg-card p-6 shadow-card">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-clay">Lesson text withheld</p>
          <p className="mt-3 text-mute">
            WordPress would send this published lesson to anyone. Fieldnote removes the body unless you are enrolled in the course, or you teach.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            {!user && (
              <Link className="btn-primary" to={`/login?next=${encodeURIComponent(`/courses/${courseId}/lessons/${lessonId}`)}`}>
                Sign in
              </Link>
            )}
            {user && (
              <button type="button" className="btn-primary" onClick={() => void onEnroll()} disabled={pending}>
                {pending ? 'Enrolling…' : 'Enroll and open'}
              </button>
            )}
          </div>
        </section>
      )}
      {error && (
        <p role="alert" className="mt-6 text-sm text-clay">
          {error}
        </p>
      )}
      {lesson.canRead && (
        <div className="mt-10 flex flex-wrap items-center gap-3 border-t border-line pt-6">
          <button type="button" className={done ? 'btn-secondary' : 'btn-primary'} onClick={() => void toggle()} disabled={pending || !user}>
            {pending ? 'Saving…' : done ? 'Mark as not done' : 'Mark complete'}
          </button>
        </div>
      )}
    </article>
  )
}
