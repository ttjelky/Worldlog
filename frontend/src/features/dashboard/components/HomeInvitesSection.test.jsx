// @vitest-environment jsdom
globalThis.IS_REACT_ACT_ENVIRONMENT = true
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor, cleanup } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import api from '../../../api'
import { HomeInvitesSection } from './HomeInvitesSection'

vi.mock('../../../api', () => ({
  default: { get: vi.fn() },
}))

describe('HomeInvitesSection', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  afterEach(() => {
    cleanup()
  })

  it('requests /world-access-requests/mine/ without double /api/ prefix', async () => {
    api.get.mockResolvedValueOnce({
      data: [
        {
          id: 10,
          world: 5,
          world_name: 'Смарагдова Долина',
          world_owner_username: 'owner1',
          created_at: '2026-03-01T12:00:00Z',
        },
      ],
    })

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <MemoryRouter>
        <QueryClientProvider client={qc}>
          <HomeInvitesSection />
        </QueryClientProvider>
      </MemoryRouter>,
    )

    await waitFor(() => {
      expect(screen.getByText('Мої запити на доступ')).not.toBeNull()
      expect(screen.getByText('Смарагдова Долина')).not.toBeNull()
    })
    expect(api.get).toHaveBeenCalledWith('/world-access-requests/mine/')
  })
})
