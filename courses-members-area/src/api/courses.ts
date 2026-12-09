import { api } from '../lib/api'
import { ApiError } from '../lib/errors'
import { wpRest } from '../lib/site'

export type Course = {
  id: number
  slug: string
  title: string
  summary: string
  level: string
  content: string
}

export type Lesson = {
  id: number
  parent: number
  title: string
  summary: string
  duration: string
  content: string
  canRead: boolean
  menuOrder: number
}

export type Tracking = {
  enrolled_courses: number[]
  completed_lessons: number[]
}

export type Me = {
  id: number
  name: string
  email: string
  description: string
  roles: string[]
  enrolledCourses: number[]
  completedLessons: number[]
}

type Rendered = { rendered?: string; raw?: string; protected?: boolean }
type WpRecord = Record<string, unknown>

function text(value: unknown): string {
  if (!value || typeof value !== 'object') return ''
  const rendered = value as Rendered
  return typeof rendered.rendered === 'string' ? rendered.rendered : ''
}

function plain(html: string): string {
  return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
}

function ids(value: unknown): number[] {
  if (!Array.isArray(value)) return []
  return value.map((item) => Number(item)).filter((item) => Number.isFinite(item) && item > 0)
}

function meta(record: WpRecord): WpRecord {
  return record.meta && typeof record.meta === 'object' ? (record.meta as WpRecord) : {}
}

export function mapCourse(value: unknown): Course {
  const row = (value ?? {}) as WpRecord
  const fields = meta(row)
  return {
    id: Number(row.id),
    slug: typeof row.slug === 'string' ? row.slug : '',
    title: plain(text(row.title)) || 'Course',
    summary: plain(text(row.excerpt)),
    level: typeof fields.fieldnote_level === 'string' ? fields.fieldnote_level : '',
    content: text(row.content),
  }
}

export function mapLesson(value: unknown): Lesson {
  const row = (value ?? {}) as WpRecord
  const fields = meta(row)
  const content = text(row.content)
  return {
    id: Number(row.id),
    parent: Number(row.parent ?? 0),
    title: plain(text(row.title)) || 'Lesson',
    summary: plain(text(row.excerpt)),
    duration: typeof fields.fieldnote_duration === 'string' ? fields.fieldnote_duration : '',
    content,
    canRead: row.fieldnote_can_read === true && content.trim() !== '',
    menuOrder: Number(row.menu_order ?? 0),
  }
}

export function mapMe(value: unknown): Me {
  const row = (value ?? {}) as WpRecord
  const fields = meta(row)
  const roles = Array.isArray(row.roles) ? row.roles.filter((role): role is string => typeof role === 'string') : []
  return {
    id: Number(row.id),
    name: typeof row.name === 'string' ? row.name : '',
    email: typeof row.email === 'string' ? row.email : '',
    description: typeof row.description === 'string' ? row.description : '',
    roles,
    enrolledCourses: ids(fields.fieldnote_enrolled_courses),
    completedLessons: ids(fields.fieldnote_completed_lessons),
  }
}

export function listCourses(): Promise<Course[]> {
  return api.get(wpRest('/wp/v2/courses', { per_page: 100, orderby: 'id', order: 'asc' })).then((value) =>
    (value as unknown[]).map(mapCourse),
  )
}

export function getCourse(id: number): Promise<Course> {
  return api.get(wpRest(`/wp/v2/courses/${id}`)).then(mapCourse)
}

export function listLessons(parent?: number): Promise<Lesson[]> {
  const query: Record<string, string | number> = { per_page: 100, orderby: 'menu_order', order: 'asc' }
  if (parent) query.parent = parent
  return api
    .get(wpRest('/wp/v2/lessons', query))
    .then((value) => (value as unknown[]).map(mapLesson).sort((a, b) => a.menuOrder - b.menuOrder || a.id - b.id))
}

export function getLesson(id: number): Promise<Lesson> {
  return api.get(wpRest(`/wp/v2/lessons/${id}`)).then(mapLesson)
}

export function getMe(): Promise<Me> {
  return api.get(wpRest('/wp/v2/users/me', { context: 'edit' })).then(mapMe)
}

export function updateMe(input: { name?: string; description?: string }): Promise<Me> {
  return api.post(wpRest('/wp/v2/users/me'), input).then(mapMe)
}

export function enroll(courseId: number): Promise<Tracking> {
  return api.post(wpRest(`/fieldnote/v1/courses/${courseId}/enroll`)).then((value) => value as Tracking)
}

export function completeLesson(id: number): Promise<Tracking> {
  return api.post(wpRest(`/fieldnote/v1/lessons/${id}/complete`)).then((value) => value as Tracking)
}

export function uncompleteLesson(id: number): Promise<Tracking> {
  return api.delete(wpRest(`/fieldnote/v1/lessons/${id}/complete`)).then((value) => value as Tracking)
}

export function createCourse(input: {
  title: string
  summary: string
  level: string
  lessonTitle: string
  lessonContent: string
  lessonDuration: string
}): Promise<Course> {
  return api
    .post(wpRest('/wp/v2/courses'), {
      title: input.title,
      excerpt: input.summary,
      content: input.summary,
      status: 'publish',
      meta: { fieldnote_level: input.level },
    })
    .then(mapCourse)
    .then(async (course) => {
      await api.post(wpRest('/wp/v2/lessons'), {
        title: input.lessonTitle,
        content: input.lessonContent,
        excerpt: input.lessonContent.slice(0, 140),
        status: 'publish',
        parent: course.id,
        menu_order: 1,
        meta: { fieldnote_duration: input.lessonDuration || '10 min' },
      })
      return course
    })
}

export function createLesson(
  courseId: number,
  input: { title: string; content: string; duration: string },
  order: number,
): Promise<Lesson> {
  return api
    .post(wpRest('/wp/v2/lessons'), {
      title: input.title,
      content: input.content,
      excerpt: input.content.slice(0, 140),
      status: 'publish',
      parent: courseId,
      menu_order: order,
      meta: { fieldnote_duration: input.duration || '10 min' },
    })
    .then(mapLesson)
}

export function errorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiError) return error.message
  if (error instanceof Error && error.message) return error.message
  return fallback
}

export function errorStatus(error: unknown): number | null {
  return error instanceof ApiError ? error.status : null
}
