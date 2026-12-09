import { Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import { useSite } from './context/SiteContext'
import { Protected } from './components/Protected'
import { SessionGate, Shell } from './components/Shell'
import LoginPage from './pages/LoginPage'
import SettingsPage from './pages/SettingsPage'
import AccountPage from './pages/AccountPage'

export default function App() {
  const site = useSite()
  if (site.phase === 'checking') return <SessionGate />
  if (site.phase !== 'ready' || !site.connection) return <main className="mx-auto max-w-5xl px-5 py-10"><SettingsPage /></main>
  return <AuthProvider key={site.connection.url}><ConnectedApp /></AuthProvider>
}
function ConnectedApp() {
  const { ready } = useAuth()
  if (!ready) return <SessionGate />
  return <Shell><Routes>
    <Route path="/" element={<Protected><AccountPage /></Protected>} />
    <Route path="/login" element={<LoginPage />} />
    <Route path="/settings" element={<SettingsPage />} />
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes></Shell>
}
