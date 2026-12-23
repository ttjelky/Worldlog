// @vitest-environment jsdom
globalThis.IS_REACT_ACT_ENVIRONMENT = true
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor, within, cleanup } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import api from '../../../../api'
import { todayLocal } from '../../../../shared/utils/dates'
import ExpandableCard from '../shared/ExpandableCard'
import UndoProvider from '../../../../shared/undo/UndoProvider'
import HistorySection from './HistorySection'
import { eventCoords } from './historyMeta'

vi.mock('../../../../api', () => ({
  default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}))

const epochs = [
  { id: 1, name: 'Перші дні', start_date: '2026-01-01', end_date: '2026-02-01', events_count: 1 },
  { id: 2, name: 'Кам’яний вік', start_date: '2026-02-01', end_date: null, is_active: true },
]
const events = [
  { id: 1, epoch: 1, title: 'Висадка', date: '2026-01-02', event_type: 'other' },
  { id: 2, epoch: 2, title: 'Дракон', date: '2026-03-02', event_type: 'boss', is_important: true },
]

function setup() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <MemoryRouter>
      <QueryClientProvider client={qc}>
        <UndoProvider>
          <ExpandableCard size="section" showExpandBtn={false}>
            <HistorySection worldId="1" accent="#a33" userRole="owner" />
          </ExpandableCard>
        </UndoProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  )
}

describe('eventCoords', () => {
  it('accepts three integers or nothing', () => {
    const form = (x, y, z) => ({ coord_x: x, coord_y: y, coord_z: z })
    expect(eventCoords(form('', '', ''))).toEqual([null, null, null])
    expect(eventCoords(form('1', '64', '-3'))).toEqual([1, 64, -3])
    expect(eventCoords(form('0', '', ''))).toBeNull()
    expect(eventCoords(form('1.5', '2', '3'))).toBeNull()
  })
})

describe('HistorySection', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    api.get.mockImplementation((url) =>
      Promise.resolve({
        data: url.includes('/history/') ? events : url.includes('/epochs/') ? epochs : [],
      }),
    )
    api.post.mockResolvedValue({ data: { id: 7 } })
  })
  afterEach(() => cleanup())

  it('writes a new event into the active chapter', async () => {
    setup()
    await screen.findByText('Дракон')
    fireEvent.click(screen.getByRole('button', { name: 'Нова подія' }))
    fireEvent.change(await screen.findByLabelText('Заголовок події'), {
      target: { value: 'Повінь' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Створити' }))
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(
        '/worlds/1/history/',
        expect.objectContaining({
          title: 'Повінь',
          date: todayLocal(),
          event_type: 'other',
          epoch: 2,
          coord_x: null,
          game_day: null,
        }),
      ),
    )
  })

  it('filters events and hides empty chapters', async () => {
    setup()
    await screen.findByText('Дракон')
    fireEvent.click(screen.getByLabelText('Розгорнути картку'))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByRole('heading', { name: 'Перші дні' })).toBeTruthy()

    fireEvent.click(within(dialog).getByRole('button', { name: /^Фільтри/ }))
    fireEvent.click(within(dialog).getByRole('button', { name: 'Важливі' }))
    expect(within(dialog).queryByText('Висадка')).toBeNull()
    expect(within(dialog).queryByRole('heading', { name: 'Перші дні' })).toBeNull()
    expect(within(dialog).getByText('Знайдено 1 з 2')).toBeTruthy()
  })
})
