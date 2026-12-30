import { useState } from 'react'
import { BrowserRouter, Route, Routes, useNavigate } from 'react-router-dom'
import { useMotionHover } from './lib/useMotionHover'
import AuthGate from './components/AuthGate'
import Shell from './components/Shell'
import UploadApplicationModal from './components/UploadApplicationModal'
import Dashboard from './pages/Dashboard'
import Applications from './pages/Applications'
import Verification from './pages/Verification'
import Workflows from './pages/Workflows'
import Documents from './pages/Documents'
import Reports from './pages/Reports'
import Team from './pages/Team'
import Settings from './pages/Settings'
import { AppProvider, useApp } from './context/AppContext'

function AppRoutes() {
  useMotionHover()
  const [uploadOpen, setUploadOpen] = useState(false)
  const navigate = useNavigate()
  const { authChecked, showAuthScreen, setShowAuthScreen, theme, setTheme, apiHealth, handleAuthenticated } = useApp()

  if (!authChecked) {
    return (
      <div className="grid min-h-screen place-items-center p-6">
        <div className="card w-64 space-y-3">
          <div className="docorg-skeleton h-5 w-32" />
          <div className="docorg-skeleton h-4 w-48" />
        </div>
      </div>
    )
  }

  if (showAuthScreen) {
    return (
      <AuthGate
        theme={theme}
        setTheme={setTheme}
        apiOnline={apiHealth.ok}
        onAuthenticated={handleAuthenticated}
        onEnterDemo={() => setShowAuthScreen(false)}
      />
    )
  }

  return (
    <>
      <Routes>
        <Route element={<Shell onOpenUpload={() => setUploadOpen(true)} />}>
          <Route index element={<Dashboard />} />
          <Route path="applications" element={<Applications onOpenUpload={() => setUploadOpen(true)} />} />
          <Route path="verification" element={<Verification />} />
          <Route path="workflows" element={<Workflows />} />
          <Route path="documents" element={<Documents />} />
          <Route path="reports" element={<Reports />} />
          <Route path="team" element={<Team />} />
          <Route path="settings" element={<Settings />} />
        </Route>
      </Routes>

      <UploadApplicationModal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onCreated={() => navigate('/verification')}
      />
    </>
  )
}

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AppProvider>
  )
}
