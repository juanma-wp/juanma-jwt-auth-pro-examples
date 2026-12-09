import { api } from '../lib/api'
import { ApiError } from '../lib/errors'

export type CourseSummary = {
  id: number
  slug: string
  title: string
  summary: string
  level: string
  lesson_count: number
  enrolled: boolean
  completed_count: number
  progress: number
}

export type LessonOutline = {
  id: number
  title: string
  duration: string
  order: number
  completed: boolean
}

export type CourseDetail = CourseSummary & {
  description: string
  lessons: LessonOutline[]
  can_read: boolean
}

export type LessonDetail = {
  id: number
  course_id: number
  course_title: string
  title: string
  duration: string
  order: number
  content: string
  completed: boolean
  previous_id: number | null
  next_id: number | null
}

export type Profile = {
  id: number
  username: string
  email: string
  display_name: string
  description: string
  roles: string[]
  can_manage: boolean
  enrolled_count: number
  completed_count: number
}

export type StudioAccess = {
  ok: boolean
  message: string
}

function asCourseList(value: unknown): CourseSummary[] {
  return value as CourseSummary[]
}

export function listCourses(): Promise<CourseSummary[]> {
  return api.get('wp-json/fieldnote/v1/courses').then(asCourseList)
}

export function getCourse(id: number): Promise<CourseDetail> {
  return api.get(`wp-json/fieldnote/v1/courses/${id}`).then((value) => value as CourseDetail)
}

export function getLesson(id: number): Promise<LessonDetail> {
  return api.get(`wp-json/fieldnote/v1/lessons/${id}`).then((value) => value as LessonDetail)
}

export function enroll(id: number): Promise<CourseDetail> {
  return api.post(`wp-json/fieldnote/v1/courses/${id}/enroll`).then((value) => value as CourseDetail)
}

export function completeLesson(id: number): Promise<LessonDetail> {
  return api.post(`wp-json/fieldnote/v1/lessons/${id}/complete`).then((value) => value as LessonDetail)
}

export function uncompleteLesson(id: number): Promise<LessonDetail> {
  return api.delete(`wp-json/fieldnote/v1/lessons/${id}/complete`).then((value) => value as LessonDetail)
}

export function getProfile(): Promise<Profile> {
  return api.get('wp-json/fieldnote/v1/me').then((value) => value as Profile)
}

export function updateProfile(input: { display_name?: string; description?: string }): Promise<Profile> {
  return api.patch('wp-json/fieldnote/v1/me', input).then((value) => value as Profile)
}

export function getStudio(): Promise<StudioAccess> {
  return api.get('wp-json/fieldnote/v1/studio').then((value) => value as StudioAccess)
}

export function createCourse(input: {
  title: string
  summary: string
  level: string
  lesson_title: string
  lesson_content: string
  lesson_duration: string
}): Promise<CourseDetail> {
  return api.post('wp-json/fieldnote/v1/courses', input).then((value) => value as CourseDetail)
}

export function createLesson(courseId: number, input: { title: string; content: string; duration: string }): Promise<LessonDetail> {
  return api.post(`wp-json/fieldnote/v1/courses/${courseId}/lessons`, input).then((value) => value as LessonDetail)
}

export function errorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiError) return error.message
  if (error instanceof Error && error.message) return error.message
  return fallback
}
