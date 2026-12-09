import { probeWordPress, readSiteUrl, toRestUrl, writeSiteUrl, type ProbeResult, type SiteTarget } from '@wp-connect'
import { defaultWpBaseUrl, siteStorageKey } from './config'

export const fieldnoteRequirements = [
  { namespace: 'jwt/v1', label: 'JuanMa JWT Auth Pro' },
  { namespace: 'fieldnote/v1', label: 'Fieldnote' },
]

let current: SiteTarget | null = null

export function getSite(): SiteTarget | null {
  return current
}

export function setSite(site: SiteTarget | null): void {
  current = site
}

export function savedOrDefaultUrl(): string {
  if (typeof localStorage === 'undefined') return defaultWpBaseUrl
  return readSiteUrl(localStorage, siteStorageKey) ?? defaultWpBaseUrl
}

export function rememberSite(url: string): void {
  writeSiteUrl(localStorage, siteStorageKey, url)
}

export function wpRest(route: string, query?: Record<string, string | number>): string {
  if (!current) throw new Error('No WordPress site is connected.')
  return toRestUrl(current, route, query)
}

export function probeSite(input: string): Promise<ProbeResult> {
  return probeWordPress(input, {
    pageProtocol: window.location.protocol,
    pageOrigin: window.location.origin,
    requirements: fieldnoteRequirements,
  })
}
