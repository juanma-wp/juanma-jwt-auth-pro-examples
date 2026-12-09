export const pagesBuild = import.meta.env.VITE_PAGES === 'true'

export const debugEnabled = import.meta.env.VITE_DEBUG === 'true'

/** Empty on the GitHub Pages build, so the settings screen asks for a site. Local dev uses wp-env. */
export const defaultWpBaseUrl = pagesBuild
  ? ''
  : (import.meta.env.VITE_WP_BASE_URL || 'http://localhost:8888').replace(/\/$/, '')

export const siteStorageKey = 'fieldnote.wpUrl'

export const crossSiteLoginKey = 'fieldnote.crossSiteLogin'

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
