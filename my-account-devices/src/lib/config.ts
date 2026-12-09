export const pagesBuild = import.meta.env.VITE_PAGES === 'true'

export const debugEnabled = import.meta.env.VITE_DEBUG === 'true'

/** Empty on the GitHub Pages build, so the settings screen asks for a site. Local dev uses wp-env. */
export const defaultWpBaseUrl = pagesBuild
  ? ''
  : (import.meta.env.VITE_WP_BASE_URL || 'http://localhost:8890').replace(/\/$/, '')

export const siteStorageKey = 'harbor.wpUrl'

export const crossSiteLoginKey = 'harbor.crossSiteLogin'

export function debugLog(message: string, extra?: unknown): void {
  if (!debugEnabled) return
  if (extra === undefined) {
    console.info('[harbor]', message)
    return
  }
  console.info('[harbor]', message, extra)
}

export function appUrl(hashPath: string): string {
  const base = import.meta.env.BASE_URL
  const prefix = base.endsWith('/') ? base : `${base}/`
  const hash = hashPath.startsWith('#') ? hashPath : `#${hashPath.startsWith('/') ? '' : '/'}${hashPath}`
  return `${window.location.origin}${prefix}${hash}`
}
