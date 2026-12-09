import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { ProbeSuccess } from '@wp-connect'
import { probeSite, rememberSite, savedOrDefaultUrl, setSite } from '../lib/site'

type SiteState = {
  phase: 'checking' | 'ready' | 'setup'
  connection: ProbeSuccess | null
  error: string | null
  draft: string
  connect: (input: string) => Promise<ProbeSuccess | null>
  adopt: (result: ProbeSuccess) => void
}

const SiteContext = createContext<SiteState | null>(null)

export function SiteProvider({ children }: { children: ReactNode }) {
  const [phase, setPhase] = useState<'checking' | 'ready' | 'setup'>('checking')
  const [connection, setConnection] = useState<ProbeSuccess | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [draft, setDraft] = useState('')

  useEffect(() => {
    const initial = savedOrDefaultUrl()
    setDraft(initial)
    if (!initial) {
      setPhase('setup')
      return
    }
    let cancelled = false
    probeSite(initial)
      .then((result) => {
        if (cancelled) return
        if (!result.ok) {
          setError(result.message)
          setPhase('setup')
          return
        }
        setSite(result)
        setConnection(result)
        setPhase('ready')
      })
      .catch(() => {
        if (cancelled) return
        setError('The WordPress check did not finish.')
        setPhase('setup')
      })
    return () => {
      cancelled = true
    }
  }, [])

  function adopt(result: ProbeSuccess) {
    rememberSite(result.url)
    setSite(result)
    setConnection(result)
    setDraft(result.url)
    setError(null)
    setPhase('ready')
  }

  async function connect(input: string): Promise<ProbeSuccess | null> {
    setError(null)
    const result = await probeSite(input)
    if (!result.ok) {
      setError(result.message)
      return null
    }
    adopt(result)
    return result
  }

  return <SiteContext.Provider value={{ phase, connection, error, draft, connect, adopt }}>{children}</SiteContext.Provider>
}

export function useSite(): SiteState {
  const value = useContext(SiteContext)
  if (!value) throw new Error('useSite must be used within SiteProvider')
  return value
}
