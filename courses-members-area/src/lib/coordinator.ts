export type TokenBundle = {
  accessToken: string
  expiresIn: number
}

export type RefreshLock = {
  request<T>(name: string, callback: () => Promise<T>): Promise<T>
}

export type RefreshChannel = {
  postMessage(data: unknown): void
  addEventListener(type: 'message', listener: (event: { data: unknown }) => void): void
  removeEventListener(type: 'message', listener: (event: { data: unknown }) => void): void
}

export type AccessTokenSource = {
  getAccessToken(): string | null
  refresh(): Promise<string>
}

const REFRESH_LOCK = 'fieldnote-jwt-refresh'

type TokenState = {
  accessToken: string
  expiresAt: number
}

type CoordinatorOptions = {
  refresh: () => Promise<TokenBundle>
  locks?: RefreshLock
  channel?: RefreshChannel | null
  now?: () => number
  log?: (message: string, extra?: unknown) => void
}

/**
 * How long to wait before asking for a new access token.
 * The delay stays positive for short-lived tokens.
 */
export function refreshDelayMs(expiresInSeconds: number): number {
  const skew = Math.min(60, Math.max(10, expiresInSeconds * 0.1))
  return Math.max(5, expiresInSeconds - skew) * 1000
}

/**
 * In-memory access token plus a single in-flight refresh.
 *
 * Refresh tokens rotate. Two overlapping refresh calls present the same
 * cookie, and the second receives 401 invalid_refresh_token. A Web Lock
 * holds the refresh for every tab of this origin. The tab that wins
 * broadcasts the new access token so the waiting tab does not refresh again.
 */
export function createAuthCoordinator(options: CoordinatorOptions): AccessTokenSource & {
  setSession(bundle: TokenBundle): void
  forgetLocal(): void
  signOutLocal(): void
  subscribe(listener: () => void): () => void
  dispose(): void
} {
  const now = options.now ?? (() => Date.now())
  const log = options.log ?? (() => undefined)
  let token: TokenState | null = null
  let version = 0
  let inflight: Promise<string> | null = null
  let timer: ReturnType<typeof setTimeout> | null = null
  const listeners = new Set<() => void>()

  function emit(): void {
    listeners.forEach((listener) => listener())
  }

  function clearTimer(): void {
    if (timer) clearTimeout(timer)
    timer = null
  }

  function schedule(): void {
    clearTimer()
    if (!token) return
    const expiresIn = Math.max(0, (token.expiresAt - now()) / 1000)
    timer = setTimeout(() => {
      void refresh().catch(() => {
        forgetLocal()
      })
    }, refreshDelayMs(expiresIn))
    const nodeTimer = timer as unknown as { unref?: () => void }
    nodeTimer.unref?.()
  }

  function adopt(bundle: TokenBundle, broadcast: boolean): void {
    token = {
      accessToken: bundle.accessToken,
      expiresAt: now() + bundle.expiresIn * 1000,
    }
    version += 1
    schedule()
    emit()
    if (!broadcast || !options.channel) return
    options.channel.postMessage({
      type: 'token',
      accessToken: bundle.accessToken,
      expiresAt: token.expiresAt,
    })
  }

  function forgetLocal(): void {
    token = null
    version += 1
    clearTimer()
    emit()
  }

  function signOutLocal(): void {
    forgetLocal()
    options.channel?.postMessage({ type: 'logout' })
  }

  function onChannelMessage(event: { data: unknown }): void {
    const data = event.data
    if (!data || typeof data !== 'object') return
    const message = data as Record<string, unknown>
    if (message.type === 'logout') {
      forgetLocal()
      return
    }
    if (message.type !== 'token' || typeof message.accessToken !== 'string') return
    if (typeof message.expiresAt !== 'number') return
    if (message.accessToken === token?.accessToken) return
    const expiresIn = Math.round((message.expiresAt - now()) / 1000)
    if (expiresIn <= 5) return
    log('adopted access token from another tab')
    adopt({ accessToken: message.accessToken, expiresIn }, false)
  }

  options.channel?.addEventListener('message', onChannelMessage)

  async function runRefresh(seen: number): Promise<string> {
    const exec = async (): Promise<string> => {
      if (version !== seen && token && token.expiresAt - now() > 15_000) {
        log('refresh skipped; another tab already rotated the cookie')
        return token.accessToken
      }
      const bundle = await options.refresh()
      adopt(bundle, true)
      log('refresh stored a new access token')
      return bundle.accessToken
    }
    if (options.locks) return options.locks.request(REFRESH_LOCK, exec)
    return exec()
  }

  function refresh(): Promise<string> {
    if (!inflight) {
      const seen = version
      inflight = runRefresh(seen).finally(() => {
        inflight = null
      })
    }
    return inflight
  }

  return {
    getAccessToken: () => token?.accessToken ?? null,
    refresh,
    setSession: (bundle) => adopt(bundle, true),
    forgetLocal,
    signOutLocal,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    dispose() {
      clearTimer()
      options.channel?.removeEventListener('message', onChannelMessage)
      listeners.clear()
    },
  }
}
