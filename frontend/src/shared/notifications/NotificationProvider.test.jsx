// @vitest-environment jsdom
globalThis.IS_REACT_ACT_ENVIRONMENT = true
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor, cleanup, act } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import api from '../../api'
import { NotificationProvider } from './NotificationProvider'
import { useNotifications } from './notificationContext'

let mockUser = { id: 1, username: 'alice' }

vi.mock('../../api', () => ({
  default: { get: vi.fn(), post: vi.fn() },
}))

vi.mock('../../authContext', () => ({
  useAuth: () => ({ user: mockUser }),
}))

function Probe() {
  const { toasts, unreadCount, isLoading } = useNotifications()
  return (
    <div>
      <span data-testid="loading">{String(isLoading)}</span>
      <span data-testid="unread">{unreadCount}</span>
      <span data-testid="toasts">{toasts.map((t) => t.notification.message).join('|')}</span>
    </div>
  )
}

describe('NotificationProvider', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockUser = { id: 1, username: 'alice' }
  })

  afterEach(() => {
    cleanup()
  })

  it('shows live toast when initial unreadCount is 0 and a new notification arrives', async () => {
    let payload = []
    api.get.mockImplementation(() => Promise.resolve({ data: payload }))

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <MemoryRouter>
        <QueryClientProvider client={qc}>
          <NotificationProvider>
            <Probe />
          </NotificationProvider>
        </QueryClientProvider>
      </MemoryRouter>,
    )

    await waitFor(() => {
      expect(screen.getByTestId('loading').textContent).toBe('false')
    })
    expect(api.get).toHaveBeenCalledWith('/notifications/')
    expect(screen.getByTestId('toasts').textContent).toBe('')

    payload = [
      { id: 101, notification_type: 'friend_request', message: 'Новий запит', is_read: false },
    ]
    await act(async () => {
      await qc.invalidateQueries({ queryKey: ['notifications'] })
    })

    await waitFor(() => {
      expect(screen.getByTestId('toasts').textContent).toContain('Новий запит')
      expect(screen.getByTestId('unread').textContent).toBe('1')
    })
  })

  it('resets active toasts when current user changes', async () => {
    let payload = []
    api.get.mockImplementation(() => Promise.resolve({ data: payload }))
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })

    const { rerender } = render(
      <MemoryRouter>
        <QueryClientProvider client={qc}>
          <NotificationProvider>
            <Probe />
          </NotificationProvider>
        </QueryClientProvider>
      </MemoryRouter>,
    )

    await waitFor(() => {
      expect(screen.getByTestId('loading').textContent).toBe('false')
    })

    payload = [
      { id: 201, notification_type: 'friend_accepted', message: 'Друг прийняв', is_read: false },
    ]
    await act(async () => {
      await qc.invalidateQueries({ queryKey: ['notifications'] })
    })
    await waitFor(() => {
      expect(screen.getByTestId('toasts').textContent).toContain('Друг прийняв')
    })

    mockUser = { id: 2, username: 'bob' }
    rerender(
      <MemoryRouter>
        <QueryClientProvider client={qc}>
          <NotificationProvider>
            <Probe />
          </NotificationProvider>
        </QueryClientProvider>
      </MemoryRouter>,
    )

    await waitFor(() => {
      expect(screen.getByTestId('toasts').textContent).toBe('')
    })
  })
})
