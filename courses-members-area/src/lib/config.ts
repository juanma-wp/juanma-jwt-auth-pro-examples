export const pagesBuild = import.meta.env.VITE_PAGES === 'true'

export const debugEnabled = import.meta.env.VITE_DEBUG === 'true'

/** Ask for a site by default. The Docker launcher supplies its wp-env URL explicitly. */
export const defaultWpBaseUrl = pagesBuild
  ? ''
  : (import.meta.env.VITE_WP_BASE_URL || '').replace(/\/$/, '')

export const siteStorageKey = 'fieldnote.wpUrl'

export const crossSiteLoginKey = 'fieldnote.crossSiteLogin'

/** Tab-scoped flag so a reload can still offer the passkey pairing prompt after Email OTP. */
export const emailOtpLoginKey = 'fieldnote.emailOtpLogin'

export const passkeyNudgeDismissedKey = 'fieldnote.passkeyNudgeDismissed'

export function debugLog(message: string, extra?: unknown): void {
  if (!debugEnabled) return
  if (extra === undefined) {
    console.info('[fieldnote]', message)
    return
  }
  console.info('[fieldnote]', message, extra)
}

export function appUrl(hashPath: string): string {
  const base = import.meta.env.BASE_URL
  const prefix = base.endsWith('/') ? base : `${base}/`
  const hash = hashPath.startsWith('#') ? hashPath : `#${hashPath.startsWith('/') ? '' : '/'}${hashPath}`
  return `${window.location.origin}${prefix}${hash}`
}
