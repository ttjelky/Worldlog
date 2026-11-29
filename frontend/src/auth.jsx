import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import api, { auth } from './api'

const AuthContext = createContext(null)

const PUBLIC_PATHS = ['/login', '/register', '/forgot-password', '/reset-password', '/verify-email']

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [hydrating, setHydrating] = useState(true)
  const [hydrationError, setHydrationError] = useState(false)
  const qc = useQueryClient()
  const navigate = useNavigate()
  const location = useLocation()

  // Примусовий вихід з api.js (refresh відхилено сервером 400/401):
  // гасимо юзера і кеш та перенаправляємо на /login через SPA-роутер.
  useEffect(() => {
    const onForceLogout = () => {
      auth.clearAuth()
      setUser(null)
      setHydrationError(false)
      qc.clear()
      const path = location.pathname || '/'
      const isPublic =
        path === '/' || PUBLIC_PATHS.some((p) => path === p || path.startsWith(p + '/'))
      if (!isPublic) {
        navigate('/login', { state: { from: location }, replace: true })
      }
    }
    window.addEventListener('worldlog:force-logout', onForceLogout)
    return () => window.removeEventListener('worldlog:force-logout', onForceLogout)
  }, [qc, navigate, location])

  const loadMe = useCallback(() => {
    if (!auth.isAuthenticated()) {
      auth.clearAuth()
      setUser(null)
      setHydrationError(false)
      setHydrating(false)
      return
    }
    setHydrating(true)
    setHydrationError(false)
    api
      .get('/me/')
      .then((res) => {
        setUser({
          id: res.data.id,
          username: res.data.username,
          email: res.data.email,
          display_name: res.data.display_name || '',
          bio: res.data.bio || '',
          avatar_url: res.data.avatar_url || null,
          cover_url: res.data.cover_url || null,
          date_joined: res.data.date_joined,
          worlds_count: res.data.worlds_count || 0,
          friends_count: res.data.friends_count || 0,
        })
        setHydrationError(false)
      })
      .catch((err) => {
        const status = err?.response?.status
        if (status === 401 || status === 403) {
          auth.clearAuth()
          setUser(null)
          setHydrationError(false)
        } else {
          setHydrationError(true)
        }
      })
      .finally(() => setHydrating(false))
  }, [])

  useEffect(() => {
    loadMe()
  }, [loadMe])

  const login = useCallback(async (email, password) => {
    const res = await api.post('/auth/token/', { email, password })
    auth.setAuth(res.data.access, res.data.refresh)
    const me = await api.get('/me/')
    setUser({
      id: me.data.id,
      username: me.data.username,
      email: me.data.email,
      display_name: me.data.display_name || '',
      bio: me.data.bio || '',
      avatar_url: me.data.avatar_url || null,
      cover_url: me.data.cover_url || null,
      date_joined: me.data.date_joined,
      worlds_count: me.data.worlds_count || 0,
      friends_count: me.data.friends_count || 0,
    })
    return me.data
  }, [])

  const register = useCallback(
    async (username, email, password) => {
      await api.post('/auth/register/', { username, email, password })
      return login(email, password)
    },
    [login],
  )

  const logout = useCallback(async () => {
    const refresh = auth.getRefresh()
    try {
      if (refresh) {
        await api.post('/auth/logout/', { refresh })
      }
    } catch {
      // best-effort — clear local state even if backend call fails
    }
    auth.clearAuth()
    setUser(null)
    setHydrationError(false)
    // Чистимо кеш, щоб наступний юзер на цьому браузері не бачив чужі дані.
    qc.clear()
  }, [qc])

  const updateUser = useCallback((newData) => {
    setUser((prev) => (prev ? { ...prev, ...newData } : null))
  }, [])

  const value = useMemo(
    () => ({
      user,
      login,
      register,
      logout,
      hydrating,
      hydrationError,
      retryAuth: loadMe,
      updateUser,
    }),
    [user, login, register, logout, hydrating, hydrationError, loadMe, updateUser],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  return useContext(AuthContext)
}
