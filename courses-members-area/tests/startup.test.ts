import { afterEach, describe, expect, it, vi } from 'vitest'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.resetModules()
})

function emptyStorage() {
  vi.stubGlobal('localStorage', { getItem: () => null })
}

describe('choosing a WordPress setup', () => {
  it('lets a Studio developer enter a site instead of contacting an unstarted Docker site', async () => {
    vi.stubEnv('VITE_PAGES', 'false')
    vi.stubEnv('VITE_WP_BASE_URL', '')
    emptyStorage()
    const { savedOrDefaultUrl } = await import('../src/lib/site')
    expect(savedOrDefaultUrl()).toBe('')
  })

  it('uses the explicit URL supplied by the Docker launcher', async () => {
    vi.stubEnv('VITE_PAGES', 'false')
    vi.stubEnv('VITE_WP_BASE_URL', 'http://localhost:8888')
    emptyStorage()
    const { savedOrDefaultUrl } = await import('../src/lib/site')
    expect(savedOrDefaultUrl()).toBe('http://localhost:8888')
  })

  it('does not ship the developer backend URL in a published Pages build', async () => {
    vi.stubEnv('VITE_PAGES', 'true')
    vi.stubEnv('VITE_WP_BASE_URL', 'https://fieldnote.wp.local')
    emptyStorage()
    const { savedOrDefaultUrl } = await import('../src/lib/site')
    expect(savedOrDefaultUrl()).toBe('')
  })
})
