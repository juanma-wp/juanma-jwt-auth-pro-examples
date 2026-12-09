/**
 * The only value this helper writes is the WordPress site URL.
 * Callers must not pass tokens, cookies, or user records.
 */
export function readSiteUrl(storage: Pick<Storage, 'getItem'>, key: string): string | null {
  const value = storage.getItem(key)
  if (!value) return null
  if (value.includes(' ') || value.startsWith('{') || value.startsWith('[')) return null
  return value
}

export function writeSiteUrl(storage: Pick<Storage, 'setItem'>, key: string, url: string): void {
  if (url.includes(' ') || url.startsWith('{') || url.startsWith('[')) {
    throw new Error('The site setting only stores a URL.')
  }
  storage.setItem(key, url)
}

export function clearSiteUrl(storage: Pick<Storage, 'removeItem'>, key: string): void {
  storage.removeItem(key)
}
