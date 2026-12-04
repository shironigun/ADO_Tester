import { BrowserRouter } from 'react-router-dom'
import { Box, CircularProgress } from '@mui/material'
import AppRoutes from './routes/AppRoutes'
import { AuthProvider, useAuth } from './app/AuthContext'
import LoginPage from './pages/LoginPage'
import { lazy, Suspense } from 'react'
import { DEMO_ACTIVE, DEMO_SETTING } from './demo/mode'

// VITE_DEMO=only builds have no backend: until the visitor opens the demo, show the landing page.
const DemoLanding = DEMO_SETTING === 'only' ? lazy(() => import('./demo/DemoLanding')) : null

// Login gate: block the app until the auth state is known and (if required) the user is signed in.
function AuthGate() {
  const { session, loading } = useAuth()

  if (loading || !session) {
    return (
      <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}>
        <CircularProgress />
      </Box>
    )
  }

  if (session.authRequired && !session.authenticated) {
    return <LoginPage />
  }

  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  )
}

// App shell: auth gate wraps the router. The route table lives in routes/AppRoutes (F4).
export default function App() {
  if (DemoLanding && !DEMO_ACTIVE) {
    return <Suspense fallback={null}><DemoLanding /></Suspense>
  }
  return (
    <AuthProvider>
      <AuthGate />
    </AuthProvider>
  )
}
