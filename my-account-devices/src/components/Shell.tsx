import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export function Shell({ children }: { children: React.ReactNode }) {
  const { user, logout, cookieNotice, dismissCookieNotice } = useAuth()
  return <div className="min-h-screen">
    <header className="border-b border-line"><nav className="mx-auto flex max-w-5xl items-center gap-6 px-5 py-5" aria-label="Main">
      <Link to="/" className="mr-auto font-serif text-3xl">Harbor</Link>
      <Link to="/">Account & devices</Link><Link to="/settings">WordPress</Link>
      {user && <button className="btn-ghost" onClick={() => void logout()}>Sign out</button>}
    </nav></header>
    <main className="mx-auto max-w-5xl px-5 py-10">
      {cookieNotice && <aside role="status" className="mb-6 rounded-xl border border-line p-4">{cookieNotice} <button onClick={dismissCookieNotice}>Dismiss</button></aside>}
      {children}
    </main>
  </div>
}
export function SessionGate() {
  return <main className="grid min-h-screen place-items-center" aria-busy="true">Checking your connection…</main>
}
