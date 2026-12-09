export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly hint: string

  constructor(message: string, status: number, code = 'http_error', hint = '') {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.hint = hint
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError
}

export function readErrorBody(body: unknown, fallback: string): { message: string; code: string; hint: string } {
  if (!body || typeof body !== 'object') {
    return { message: fallback, code: 'http_error', hint: '' }
  }
  const record = body as Record<string, unknown>
  const message = typeof record.message === 'string' && record.message ? record.message : fallback
  const code = typeof record.code === 'string' && record.code ? record.code : 'http_error'
  const data = record.data && typeof record.data === 'object' ? (record.data as Record<string, unknown>) : null
  const hint = data && typeof data.hint === 'string' ? data.hint : ''
  return { message, code, hint }
}
