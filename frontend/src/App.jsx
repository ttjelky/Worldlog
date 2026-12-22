import { Suspense, lazy } from 'react'
import {
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useParams,
} from 'react-router-dom'
import { Button, LinearProgress } from '@mui/material'
import { auth } from './api'
import { useAuth } from './authContext'
import UndoProvider from './shared/undo/UndoProvider'
import FeedbackProvider from './shared/feedback/FeedbackProvider'
import { NotificationProvider } from './shared/notifications/NotificationProvider'
import ToastNotification from './shared/notifications/ToastNotification'
import ScrollToTop from './shared/components/ScrollToTop/ScrollToTop'

// Код-спліт за роутами: кожна сторінка вантажиться окремим чанком
const Landing = lazy(() => import('./features/landing/Landing'))
const Auth = lazy(() => import('./features/auth/Auth').then((m) => ({ default: m.Login })))
const Register = lazy(() => import('./features/auth/Auth').then((m) => ({ default: m.Register })))
const Dashboard = lazy(() => import('./features/dashboard/Dashboard'))
const MyWorlds = lazy(() => import('./features/myworlds/MyWorlds'))
const WorldDetail = lazy(() => import('./features/world/WorldDetail'))
const ProfilePage = lazy(() => import('./features/profile/ProfilePage'))
const NotFoundPage = lazy(() => import('./features/notfound/NotFoundPage'))
const FriendsPage = lazy(() => import('./features/friends/FriendsPage'))
const SearchPage = lazy(() => import('./features/search/SearchPage'))

function RouteFallback() {
  return <LinearProgress sx={{ position: 'fixed', top: 0, left: 0, right: 0, zIndex: 2000 }} />
}

function PrivateRoute({ children }) {
  const location = useLocation()
  const { user, hydrating, hydrationError, retryAuth, logout } = useAuth()

  if (hydrating)
    return <LinearProgress sx={{ position: 'fixed', top: 0, left: 0, right: 0, zIndex: 2000 }} />
  if (!auth.isAuthenticated()) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }
  if (hydrationError && !user) {
    return (
      <div
        role="alert"
        style={{
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 12,
          padding: 24,
          textAlign: 'center',
        }}
      >
        <h2 style={{ margin: 0 }}>Не вдалося завантажити профіль</h2>
        <p style={{ margin: 0, opacity: 0.75, maxWidth: 420 }}>
          Сервер тимчасово недоступний або зник інтернет. Спробуй повторити запит.
        </p>
        <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
          <Button variant="contained" onClick={retryAuth}>
            Спробувати ще
          </Button>
          <Button variant="outlined" onClick={logout}>
            Вийти
          </Button>
        </div>
      </div>
    )
  }
  return children
}

function PublicRoute({ children }) {
  const { hydrating } = useAuth()

  if (hydrating)
    return <LinearProgress sx={{ position: 'fixed', top: 0, left: 0, right: 0, zIndex: 2000 }} />
  if (auth.isAuthenticated()) {
    return <Navigate to="/app" replace />
  }
  return children
}

function AppLayout() {
  return (
    <NotificationProvider>
      <FeedbackProvider>
        <UndoProvider>
          <ToastNotification />
          <Outlet />
        </UndoProvider>
      </FeedbackProvider>
    </NotificationProvider>
  )
}

export default function App() {
  const navigate = useNavigate()
  const start = () => {
    if (auth.isAuthenticated()) navigate('/app')
    else navigate('/register')
  }
  const back = () => navigate(-1)

  return <AppRoutes start={start} back={back} />
}

function WorldDetailRoute({ onBack }) {
  const { worldId } = useParams()
  return <WorldDetail key={worldId} onBack={onBack} />
}

function PublicWorldRoute() {
  const { worldId } = useParams()
  const navigate = useNavigate()
  return (
    <FeedbackProvider>
      <UndoProvider>
        <WorldDetail key={worldId} onBack={() => navigate('/')} />
      </UndoProvider>
    </FeedbackProvider>
  )
}

function AppRoutes({ start, back }) {
  return (
    <>
      <a href="#main-content" className="skip-link">
        Перейти до вмісту
      </a>
      <ScrollToTop />
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route path="/" element={<Landing onStart={start} />} />
          <Route path="/worlds/:worldId" element={<PublicWorldRoute />} />
          <Route
            path="/login"
            element={
              <PublicRoute>
                <Auth />
              </PublicRoute>
            }
          />
          <Route
            path="/register"
            element={
              <PublicRoute>
                <Register />
              </PublicRoute>
            }
          />
          <Route
            path="/app"
            element={
              <PrivateRoute>
                <AppLayout />
              </PrivateRoute>
            }
          >
            <Route index element={<Dashboard />} />
            <Route path="worlds" element={<MyWorlds />} />
            <Route path="worlds/:worldId" element={<WorldDetailRoute onBack={back} />} />
            <Route path="friends" element={<FriendsPage />} />
            <Route path="search" element={<SearchPage />} />
            <Route path="profile" element={<ProfilePage />} />
            <Route path="profile/:username" element={<ProfilePage />} />
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </>
  )
}
