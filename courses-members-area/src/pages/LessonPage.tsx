import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { completeLesson, enroll, errorMessage, getLesson, uncompleteLesson, type LessonDetail } from '../api/courses'
import { ApiError } from '../lib/errors'

export default function LessonPage() {
  const params = useParams()
  const courseId = Number(params.courseId)
  const lessonId = Number(params.lessonId)
  const [lesson, setLesson] = useState<LessonDetail | null>(null)
  const [error, setError] = useState<ApiError | null>(null)
  const [pending, setPending] = useState(false)

  function load() {
    setError(null)
    getLesson(lessonId)
      .then((next) => {
        setLesson(next)
        setError(null)
      })
      .catch((err: unknown) => {
        setLesson(null)
        setError(err instanceof ApiError ? err : new ApiError('This lesson could not be opened.', 0))
      })
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lessonId])

  async function toggle() {
    if (!lesson) return
    setPending(true)
    try {
      const next = lesson.completed ? await uncompleteLesson(lesson.id) : await completeLesson(lesson.id)
      setLesson(next)
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError(errorMessage(err, 'Progress could not be saved.'), 0))
    } finally {
      setPending(false)
    }
  }

  async function onEnroll() {
    setPending(true)
    try {
      await enroll(courseId)
      load()
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError(errorMessage(err, 'Enrollment failed.'), 0))
    } finally {
      setPending(false)
    }
  }

  if (error && !lesson) {
    const signedOut = error.status === 401
    const locked = error.status === 403
    return (
      <section className="mx-auto max-w-xl rounded-3xl border border-line bg-card p-8 shadow-card">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-clay">{error.status || 'Error'}</p>
        <h1 className="mt-3 font-serif text-4xl">{signedOut ? 'Sign in to read this lesson' : 'This lesson is locked'}</h1>
        <p className="mt-4 text-mute" role="alert">
          {error.message}
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          {signedOut && (
            <Link className="btn-primary" to={`/login?next=${encodeURIComponent(`/courses/${courseId}/lessons/${lessonId}`)}`}>
              Sign in
            </Link>
          )}
          {locked && (
            <button type="button" className="btn-primary" onClick={() => void onEnroll()} disabled={pending}>
              {pending ? 'Enrolling…' : 'Enroll and open'}
            </button>
          )}
          <Link className="btn-ghost" to={`/courses/${courseId}`}>
            Back to the course
          </Link>
        </div>
      </section>
    )
  }

  if (!lesson) return <p className="text-mute">Opening the lesson…</p>

  return (
    <article className="mx-auto max-w-2xl">
      <Link to={`/courses/${lesson.course_id}`} className="text-sm font-medium text-moss hover:underline">
        {lesson.course_title}
      </Link>
      <p className="mt-4 text-sm text-mute">{lesson.duration}</p>
      <h1 className="mt-2 font-serif text-5xl leading-tight">{lesson.title}</h1>
      <div className="prose-lesson mt-8 text-[1.05rem]" dangerouslySetInnerHTML={{ __html: lesson.content }} />
      {error && (
        <p role="alert" className="mt-6 text-sm text-clay">
          {error.message}
        </p>
      )}
      <div className="mt-10 flex flex-wrap items-center gap-3 border-t border-line pt-6">
        <button type="button" className={lesson.completed ? 'btn-secondary' : 'btn-primary'} onClick={() => void toggle()} disabled={pending}>
          {pending ? 'Saving…' : lesson.completed ? 'Mark as not done' : 'Mark complete'}
        </button>
        {lesson.previous_id && (
          <Link className="btn-ghost" to={`/courses/${lesson.course_id}/lessons/${lesson.previous_id}`}>
            Previous
          </Link>
        )}
        {lesson.next_id && (
          <Link className="btn-ghost" to={`/courses/${lesson.course_id}/lessons/${lesson.next_id}`}>
            Next lesson
          </Link>
        )}
      </div>
    </article>
  )
}
