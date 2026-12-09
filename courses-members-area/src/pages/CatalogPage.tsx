import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { listCourses, errorMessage, type CourseSummary } from '../api/courses'
import { ProgressBar } from '../components/ProgressBar'
import { useAuth } from '../context/AuthContext'

export default function CatalogPage() {
  const { user } = useAuth()
  const [courses, setCourses] = useState<CourseSummary[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    listCourses()
      .then((items) => {
        if (!cancelled) setCourses(items)
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(errorMessage(err, 'The catalog could not be loaded.'))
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
          Short practical lessons from working instructors. Study at the bench, keep your place, and come back when the work allows.
        </p>
      </section>

      {error && (
        <p role="alert" className="rounded-2xl border border-clay/30 bg-claysoft px-4 py-3 text-clay">
          {error}
        </p>
      )}

      {courses === null && !error && <p className="text-mute">Loading the catalog…</p>}

      {courses && courses.length === 0 && (
        <p className="text-mute">The catalog is empty. An instructor can add the first course from the studio.</p>
      )}

      <ul className="grid gap-5 md:grid-cols-3">
        {(courses ?? []).map((course) => (
          <li key={course.id}>
            <Link
              to={`/courses/${course.id}`}
              className="flex h-full flex-col rounded-3xl border border-line bg-card p-6 shadow-card transition hover:-translate-y-0.5"
            >
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-moss">{course.level || 'Course'}</p>
              <h2 className="mt-3 font-serif text-2xl leading-snug text-ink">{course.title}</h2>
              <p className="mt-3 flex-1 text-sm leading-relaxed text-mute">{course.summary}</p>
              <p className="mt-6 text-sm text-ink">
                {course.lesson_count} {course.lesson_count === 1 ? 'lesson' : 'lessons'}
                {course.enrolled ? ' · enrolled' : ''}
              </p>
              {course.enrolled && (
                <div className="mt-3">
                  <ProgressBar
                    value={course.progress}
                    label={`${course.completed_count} of ${course.lesson_count} complete`}
                  />
                </div>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
