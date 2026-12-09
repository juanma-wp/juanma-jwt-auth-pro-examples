import { Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import { useSite } from './context/SiteContext'
import { Protected } from './components/Protected'
import { SessionGate, Shell } from './components/Shell'
import CatalogPage from './pages/CatalogPage'
import LoginPage from './pages/LoginPage'
import CoursePage from './pages/CoursePage'
import LessonPage from './pages/LessonPage'
import AccountPage from './pages/AccountPage'
import StudioPage from './pages/StudioPage'
import SettingsPage from './pages/SettingsPage'
import { Mark } from './components/Mark'

export default function App() {
  const site = useSite()
  if (site.phase === 'checking') return <SessionGate />
  if (site.phase !== 'ready' || !site.connection) {
    return (
      <div className="min-h-screen">
        <header className="border-b border-line/80">
          <div className="mx-auto flex max-w-6xl items-center gap-3 px-5 py-4">
            <Mark />
            <span className="font-serif text-2xl tracking-tight">Fieldnote</span>
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-5 py-10">
          <SettingsPage />
        </main>
      </div>
    )
  }
  return (
    <AuthProvider key={site.connection.url}>
      <ConnectedApp />
    </AuthProvider>
  )
}

function ConnectedApp() {
  const { ready } = useAuth()
  if (!ready) return <SessionGate />
  return (
    <Shell>
      <Routes>
        <Route path="/" element={<CatalogPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/courses/:courseId" element={<CoursePage />} />
        <Route path="/courses/:courseId/lessons/:lessonId" element={<LessonPage />} />
        <Route
          path="/account"
          element={
            <Protected>
              <AccountPage />
            </Protected>
          }
        />
        <Route
          path="/studio"
          element={
            <Protected>
              <StudioPage />
            </Protected>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Shell>
  )
}
