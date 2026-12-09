import { describe, expect, it } from 'vitest'
import { readClaims } from '../src/lib/jwt'
import { createAuthCoordinator, refreshDelayMs, type RefreshChannel } from '../src/lib/coordinator'

function token(payload: Record<string, unknown>): string {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url')
  return `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.${body}.sig`
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function createLock() {
  let chain = Promise.resolve()
  return {
    request<T>(_name: string, callback: () => Promise<T>): Promise<T> {
      const run = chain.then(() => callback())
      chain = run.then(
        () => undefined,
        () => undefined,
      )
      return run
    },
  }
}

function createBus() {
  const ports: Array<(data: unknown) => void> = []
  return function open(): RefreshChannel {
    const listeners = new Set<(event: { data: unknown }) => void>()
    const deliver = (data: unknown) => {
      listeners.forEach((listener) => listener({ data }))
    }
    ports.push(deliver)
    return {
      postMessage(data: unknown) {
        ports.forEach((port) => {
          if (port !== deliver) port(data)
        })
      },
      addEventListener(_type: 'message', listener: (event: { data: unknown }) => void) {
        listeners.add(listener)
      },
      removeEventListener(_type: 'message', listener: (event: { data: unknown }) => void) {
        listeners.delete(listener)
      },
    }
  }
}

describe('access token claims', () => {
  it('reads the user id from sub', () => {
    const claims = readClaims(
      token({
        iss: 'wp-rest-auth-jwt',
        sub: '4',
        iat: 1_700_000_000,
        exp: 1_700_003_600,
        jti: 'abc',
        roles: ['student'],
      }),
    )
    expect(claims?.sub).toBe('4')
    expect(claims?.iss).toBe('wp-rest-auth-jwt')
    expect(claims?.roles).toEqual(['student'])
  })

  it('does not treat a legacy data.user.id payload as the subject', () => {
    const claims = readClaims(token({ data: { user: { id: 4 } } }))
    expect(claims?.sub).toBeNull()
  })
})

describe('refresh scheduling', () => {
  it('keeps a positive delay for short-lived tokens', () => {
    expect(refreshDelayMs(3600)).toBe(3_540_000)
    expect(refreshDelayMs(30)).toBe(20_000)
    expect(refreshDelayMs(5)).toBe(5_000)
  })
})

describe('refresh coordination', () => {
  it('shares one refresh across parallel callers in the same tab', async () => {
    let calls = 0
    const auth = createAuthCoordinator({
      refresh: async () => {
        calls += 1
        await delay(40)
        return { accessToken: 'fresh', expiresIn: 3600 }
      },
    })
    const tokens = await Promise.all([auth.refresh(), auth.refresh(), auth.refresh()])
    expect(tokens).toEqual(['fresh', 'fresh', 'fresh'])
    expect(calls).toBe(1)
    auth.dispose()
  })

  it('lets a failed refresh be tried again', async () => {
    let calls = 0
    const auth = createAuthCoordinator({
      refresh: async () => {
        calls += 1
        throw new Error('invalid_refresh_token')
      },
    })
    await expect(auth.refresh()).rejects.toThrow('invalid_refresh_token')
    await expect(auth.refresh()).rejects.toThrow('invalid_refresh_token')
    expect(calls).toBe(2)
    auth.dispose()
  })

  it('serializes two tabs and shares the rotated access token', async () => {
    const lock = createLock()
    const open = createBus()
    let calls = 0
    let inFlight = 0
    let maxInFlight = 0
    const refresh = async () => {
      inFlight += 1
      maxInFlight = Math.max(maxInFlight, inFlight)
      await delay(40)
      inFlight -= 1
      calls += 1
      return { accessToken: `token-${calls}`, expiresIn: 3600 }
    }
    const first = createAuthCoordinator({ refresh, locks: lock, channel: open() })
    const second = createAuthCoordinator({ refresh, locks: lock, channel: open() })
    const [a, b] = await Promise.all([first.refresh(), second.refresh()])
    expect(maxInFlight).toBe(1)
    expect(calls).toBe(1)
    expect(a).toBe('token-1')
    expect(b).toBe('token-1')
    expect(second.getAccessToken()).toBe('token-1')
    first.signOutLocal()
    expect(second.getAccessToken()).toBeNull()
    first.dispose()
    second.dispose()
  })

  it('does not overlap refreshes when tabs only share a lock', async () => {
    const lock = createLock()
    let calls = 0
    let inFlight = 0
    let maxInFlight = 0
    const refresh = async () => {
      inFlight += 1
      maxInFlight = Math.max(maxInFlight, inFlight)
      await delay(30)
      inFlight -= 1
      calls += 1
      return { accessToken: `token-${calls}`, expiresIn: 3600 }
    }
    const first = createAuthCoordinator({ refresh, locks: lock })
    const second = createAuthCoordinator({ refresh, locks: lock })
    await Promise.all([first.refresh(), second.refresh()])
    expect(maxInFlight).toBe(1)
    expect(calls).toBe(2)
    first.dispose()
    second.dispose()
  })
})
