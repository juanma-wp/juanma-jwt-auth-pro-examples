export class ApiError extends Error {
  readonly status: number
  readonly code: string

  constructor(message: string, status: number, code = 'http_error') {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError
}

export function readErrorBody(body: unknown, fallback: string): { message: string; code: string } {
  if (!body || typeof body !== 'object') {
    return { message: fallback, code: 'http_error' }
  }
  const record = body as Record<string, unknown>
  const message = typeof record.message === 'string' && record.message ? record.message : fallback
  const code = typeof record.code === 'string' && record.code ? record.code : 'http_error'
  return { message, code }
}
