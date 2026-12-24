// @vitest-environment jsdom
globalThis.IS_REACT_ACT_ENVIRONMENT = true
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor, within, cleanup } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import api from '../../../../api'
import ExpandableCard from '../shared/ExpandableCard'
import UndoProvider from '../../../../shared/undo/UndoProvider'
import PlayersSection from './PlayersSection'

vi.mock('../../../../api', () => ({
  default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}))

const players = [
  { id: 1, world: 1, nickname: 'Грім', role_note: 'Воїн', status: 'alive', avatar: null },
  { id: 2, world: 1, nickname: 'Тінь', role_note: '', status: 'dead', avatar: null },
]

function mockApi() {
  api.get.mockImplementation((url) => {
    if (url.includes('/players/')) return Promise.resolve({ data: players })
    return Promise.resolve({ data: [] })
  })
}

function setup() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <MemoryRouter>
      <QueryClientProvider client={qc}>
        <UndoProvider>
          <ExpandableCard size="section">
            <PlayersSection worldId="1" accent="#a33" userRole="owner" />
          </ExpandableCard>
        </UndoProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  )
}

async function openSection() {
  fireEvent.click(screen.getByLabelText('Розгорнути картку'))
  return screen.findByRole('dialog')
}

describe('PlayersSection', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockApi()
  })
  afterEach(() => cleanup())

  it('shows status badge for non-alive players', async () => {
    setup()
    await waitFor(() => {
      expect(screen.getByText('Тінь')).not.toBeNull()
    })
    expect(screen.getByText('Загинув')).not.toBeNull()
  })

  it('opens one player, not the whole section, from a board row', async () => {
    setup()
    fireEvent.click(await screen.findByText('Грім'))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getAllByText('Грім').length).toBeGreaterThan(0)
    expect(within(dialog).queryByText('Тінь')).toBeNull()
  })

  it('status filter narrows the list', async () => {
    setup()
    const dialog = await openSection()
    fireEvent.click(within(dialog).getByRole('button', { name: /^Фільтри/ }))
    fireEvent.change(within(dialog).getByLabelText('Статус'), { target: { value: 'dead' } })
    await waitFor(() => {
      expect(within(dialog).queryByText('Грім')).toBeNull()
    })
    expect(within(dialog).getAllByText('Тінь').length).toBeGreaterThan(0)
  })

  it('replaces the photo with a click on the avatar', async () => {
    api.patch.mockResolvedValue({ data: {} })
    setup()
    const dialog = await openSection()
    fireEvent.click((await within(dialog).findAllByText('Грім'))[0])
    expect(within(dialog).getByRole('button', { name: 'Додати фото' })).toBeTruthy()
    const file = new File(['x'], 'a.png', { type: 'image/png' })
    fireEvent.change(within(dialog).getByLabelText('Обрати аватар'), { target: { files: [file] } })
    await waitFor(() => expect(api.patch).toHaveBeenCalled())
    expect(api.patch.mock.calls[0][1].get('avatar')).toBe(file)
  })

  it('creates a player and opens it in the same window', async () => {
    setup()
    const dialog = await openSection()
    api.post.mockResolvedValue({
      data: { id: 3, world: 1, nickname: 'Зоря', role_note: '', status: 'alive', avatar: null },
    })
    const input = within(dialog).getByLabelText('Новий персонаж')
    fireEvent.focus(input)
    const details = within(dialog).getByRole('button', { name: 'Докладніше' })
    expect(details.disabled).toBe(true)
    fireEvent.change(input, { target: { value: 'Зоря' } })
    fireEvent.click(details)
    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/worlds/1/players/', {
        nickname: 'Зоря',
        entity_type: 'player',
      })
    })
    await waitFor(() =>
      expect(
        document.activeElement.isContentEditable ||
          document.activeElement.getAttribute('contenteditable'),
      ).toBeTruthy(),
    )
    expect(screen.getAllByRole('dialog')).toHaveLength(1)
    expect(within(dialog).queryByRole('button', { name: 'Створити' })).toBeNull()
  })

  it('adds an NPC from the inline row without opening a window', async () => {
    setup()
    await screen.findByText('Грім')
    api.post.mockResolvedValue({ data: { id: 3 } })
    const input = screen.getByLabelText('Новий персонаж')
    fireEvent.focus(input)
    fireEvent.change(input, { target: { value: 'Коваль' } })
    fireEvent.click(screen.getByRole('button', { name: /^Тип персонажа/ }))
    fireEvent.click(screen.getByRole('button', { name: 'NPC' }))
    fireEvent.submit(input.closest('form'))
    await waitFor(() => expect(api.post).toHaveBeenCalled())
    expect(api.post.mock.calls[0][1]).toEqual({ nickname: 'Коваль', entity_type: 'npc' })
    expect(screen.queryByRole('dialog')).toBeNull()
    await waitFor(() => expect(input.value).toBe(''))
  })
})
