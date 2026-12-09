import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getMe, listCourses, listLessons, type Course, type Lesson, type Me } from '../api/courses'
import { errorMessage } from '../api/courses'
import { ProgressBar } from '../components/ProgressBar'
import { useAuth } from '../context/AuthContext'

function courseProgress(courseId: number, lessons: Lesson[], me: Me | null): { done: number; total: number } {
  const mine = lessons.filter((lesson) => lesson.parent === courseId)
  const done = mine.filter((lesson) => me?.completedLessons.includes(lesson.id)).length
  return { done, total: mine.length }
}

export default function CatalogPage() {
  const { user } = useAuth()
  const [courses, setCourses] = useState<Course[] | null>(null)
  const [lessons, setLessons] = useState<Lesson[]>([])
  const [me, setMe] = useState<Me | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    Promise.all([listCourses(), listLessons()])
      .then(([nextCourses, nextLessons]) => {
        if (cancelled) return
        setCourses(nextCourses)
        setLessons(nextLessons)
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(errorMessage(err, 'The catalog could not be loaded.'))
      })
    return () => {
      cancelled = true
    }
  }, [])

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

  return (
    <div className="space-y-12">
      <section className="max-w-3xl">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-moss">Members' studio</p>
        <h1 className="mt-3 font-serif text-5xl leading-tight text-ink sm:text-6xl">Courses for people who make things.</h1>
        <p className="mt-5 max-w-2xl text-lg leading-relaxed text-mute">
          Short practical lessons from working teachers. The reading list is public. Your place in it, and the lesson text, stay with your account.
        </p>
      </section>

      {error && (
        <p role="alert" className="rounded-2xl border border-clay/30 bg-claysoft px-4 py-3 text-clay">
          {error}
        </p>
      )}

      {courses === null && !error && <p className="text-mute">Loading the catalog…</p>}

      {courses && courses.length === 0 && (
        <p className="text-mute">The catalog is empty. A teacher can add the first course from the studio.</p>
      )}

      <ul className="grid gap-5 md:grid-cols-3">
        {(courses ?? []).map((course) => {
          const progress = courseProgress(course.id, lessons, me)
          const enrolled = me?.enrolledCourses.includes(course.id) ?? false
          return (
            <li key={course.id}>
              <Link
                to={`/courses/${course.id}`}
                className="flex h-full flex-col rounded-3xl border border-line bg-card p-6 shadow-card transition hover:-translate-y-0.5"
              >
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-moss">{course.level || 'Course'}</p>
                <h2 className="mt-3 font-serif text-2xl leading-snug text-ink">{course.title}</h2>
                <p className="mt-3 flex-1 text-sm leading-relaxed text-mute">{course.summary}</p>
                <p className="mt-6 text-sm text-ink">
                  {progress.total} {progress.total === 1 ? 'lesson' : 'lessons'}
                  {enrolled ? ' · enrolled' : ''}
                </p>
                {enrolled && progress.total > 0 && (
                  <div className="mt-3">
                    <ProgressBar value={progress.done / progress.total} label={`${progress.done} of ${progress.total} complete`} />
                  </div>
                )}
              </Link>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
