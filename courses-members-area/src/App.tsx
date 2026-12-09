import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import { Protected } from './components/Protected'
import { SessionGate, Shell } from './components/Shell'
import CatalogPage from './pages/CatalogPage'
import LoginPage from './pages/LoginPage'
import CoursePage from './pages/CoursePage'
import LessonPage from './pages/LessonPage'
import AccountPage from './pages/AccountPage'
import StudioPage from './pages/StudioPage'

export default function App() {
  const { ready } = useAuth()
  if (!ready) return <SessionGate />
  return (
    <Shell>
      <Routes>
        <Route path="/" element={<CatalogPage />} />
        <Route path="/login" element={<LoginPage />} />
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
