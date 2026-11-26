import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import api from '../../api'
import { useAuth } from '../../auth'
import { queryKeys } from '../api/queryKeys'

const NotificationContext = createContext(null)

export function NotificationProvider({ children }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [toasts, setToasts] = useState([])
  const seenIdsRef = useRef(new Set())
  const hydratedRef = useRef(false)

  const { data: notifications = [], isSuccess, isLoading } = useQuery({
    queryKey: queryKeys.notifications(),
    queryFn: () => api.get('/notifications/').then((r) => r.data),
    enabled: !!user,
    refetchInterval: 15000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  })

  const addToast = useCallback((notification) => {
    const id = `toast-${notification.id}-${Date.now()}`
    setToasts((prev) => [
      ...prev,
      {
        id,
        notification,
        visible: true,
      },
    ])

    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
    }, 4500)
  }, [])

  // При зміні користувача скидаємо стан переглянутих сповіщень і активні тости.
  useEffect(() => {
    seenIdsRef.current = new Set()
    hydratedRef.current = false
    setToasts([])
  }, [user?.id])

  useEffect(() => {
    if (!isSuccess) return

    if (!hydratedRef.current) {
      notifications.forEach((n) => seenIdsRef.current.add(n.id))
      hydratedRef.current = true
      return
    }

    const newOnes = notifications.filter(
      (n) => !n.is_read && !seenIdsRef.current.has(n.id),
    )

    notifications.forEach((n) => seenIdsRef.current.add(n.id))
    newOnes.forEach((n) => addToast(n))
  }, [notifications, isSuccess, addToast])

  const dismissToast = useCallback((toastId) => {
    setToasts((prev) => prev.filter((t) => t.id !== toastId))
  }, [])

  const markAsRead = useCallback(
    async (notificationId) => {
      try {
        await api.post(`/notifications/${notificationId}/read/`)
        qc.invalidateQueries({ queryKey: queryKeys.notifications() })
      } catch {
        // best-effort
      }
    },
    [qc],
  )

  const markAllAsRead = useCallback(async () => {
    try {
      await api.post('/notifications/read-all/')
      qc.invalidateQueries({ queryKey: queryKeys.notifications() })
    } catch {
      // best-effort
    }
  }, [qc])

  const navigateToRequest = useCallback(
    (notification) => {
      markAsRead(notification.id)
      if (notification.notification_type === 'friend_request' || notification.notification_type === 'friend_accepted') {
        navigate('/app/friends?tab=requests')
      } else if (
        (notification.notification_type === 'world_access_accepted' ||
          notification.notification_type === 'world_access_request') &&
        notification.world_id
      ) {
        navigate(`/app/worlds/${notification.world_id}`)
      } else if (notification.notification_type.startsWith('world_access')) {
        navigate('/app/worlds')
      } else {
        navigate('/app/worlds')
      }
    },
    [navigate, markAsRead],
  )

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.is_read).length,
    [notifications],
  )

  const value = useMemo(
    () => ({
      toasts,
      dismissToast,
      navigateToRequest,
      markAsRead,
      markAllAsRead,
      unreadCount,
      notifications,
      isLoading,
    }),
    [
      toasts,
      dismissToast,
      navigateToRequest,
      markAsRead,
      markAllAsRead,
      unreadCount,
      notifications,
      isLoading,
    ],
  )

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  )
}

export function useNotifications() {
  return useContext(NotificationContext)
}
