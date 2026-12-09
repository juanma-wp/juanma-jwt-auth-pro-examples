export const wpBaseUrl = (import.meta.env.VITE_WP_BASE_URL || 'http://localhost:8888').replace(/\/$/, '')

export const debugEnabled = import.meta.env.VITE_DEBUG === 'true'

export function debugLog(message: string, extra?: unknown): void {
  if (!debugEnabled) return
  if (extra === undefined) {
    console.info('[fieldnote]', message)
    return
  }
  console.info('[fieldnote]', message, extra)
}
