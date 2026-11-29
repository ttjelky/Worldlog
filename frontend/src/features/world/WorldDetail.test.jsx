// @vitest-environment jsdom
globalThis.IS_REACT_ACT_ENVIRONMENT = true
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { fireEvent, render, screen, waitFor, cleanup } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import api from '../../api'
import FeedbackProvider from '../../shared/feedback/FeedbackProvider'
import UndoProvider from '../../shared/undo/UndoProvider'
import WorldDetail from './WorldDetail'

vi.mock('../../api', () => ({
  default: { get: vi.fn(), patch: vi.fn(), post: vi.fn(), delete: vi.fn() },
}))

vi.mock('../../auth', () => ({
  useAuth: () => ({ user: { id: 1, username: 'tester' } }),
}))

// Мокаємо важкі дочірні секції, щоб тестувати саме WorldDetail (RBAC + layout persistence).
vi.mock('./components/PlayersSection/PlayersSection', () => ({ default: () => <div>Players</div> }))
vi.mock('./components/LocationsSection/LocationsSection', () => ({ default: () => <div>Locations</div> }))
vi.mock('./components/TodosSection/TodosSection', () => ({ default: () => <div>Todos</div> }))
vi.mock('./components/HistorySection/HistorySection', () => ({ default: () => <div>History</div> }))
vi.mock('./components/NotesSection/NotesSection', () => ({ default: () => <div>Notes</div> }))
vi.mock('./components/ProjectsSection/ProjectsSection', () => ({ default: () => <div>Projects</div> }))
vi.mock('./components/BookmarksSection/BookmarksSection', () => ({ default: () => <div>Bookmarks</div> }))
vi.mock('./components/IdeasSection/IdeasSection', () => ({ default: () => <div>Ideas</div> }))
vi.mock('./components/WikiSection/WikiSection', () => ({ default: () => <div>Wiki</div> }))
vi.mock('./components/RelationshipsSection/RelationshipsSection', () => ({ default: () => <div>Relationships</div> }))

function makeWorld(id, role) {
  return {
    id,
    name: `Світ #${id}`,
    description: 'Опис',
    owner_username: 'owner',
    theme: 'sulfur_caves',
    current_user_role: role,
    players_count: 0,
    locations_count: 0,
    todos_count: 0,
    todos_done: 0,
    history_count: 0,
  }
}

function renderWorld(path, roleById) {
  api.get.mockImplementation((url) => {
    const m = url.match(/^\/worlds\/(\d+)\/$/)
    if (m) {
      const id = Number(m[1])
      return Promise.resolve({ data: makeWorld(id, roleById[id] || 'owner') })
    }
    return Promise.resolve({ data: [] })
  })

  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <MemoryRouter initialEntries={[path]}>
      <QueryClientProvider client={qc}>
        <FeedbackProvider>
          <UndoProvider>
            <Routes>
              <Route path="/app/worlds/:worldId" element={<WorldDetail />} />
            </Routes>
          </UndoProvider>
        </FeedbackProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  )
}

describe('WorldDetail RBAC & layout isolation', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    if (typeof window.ResizeObserver === 'undefined') {
      window.ResizeObserver = class {
        observe() {}
        unobserve() {}
        disconnect() {}
      }
    }
    if (!window.matchMedia) {
      window.matchMedia = () => ({
        matches: false,
        addEventListener: () => {},
        removeEventListener: () => {},
      })
    }
  })

  afterEach(() => {
    cleanup()
  })

  it('hides world settings button for editor role, shows it for owner', async () => {
    renderWorld('/app/worlds/1', { 1: 'editor' })
    await waitFor(() => {
      expect(screen.getByText('Світ #1')).not.toBeNull()
    })
    expect(screen.queryByRole('button', { name: 'Налаштування світу' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Сітка й картки' })).not.toBeNull()

    cleanup()

    renderWorld('/app/worlds/2', { 2: 'owner' })
    await waitFor(() => {
      expect(screen.getByText('Світ #2')).not.toBeNull()
    })
    expect(screen.getByRole('button', { name: 'Налаштування світу' })).not.toBeNull()
    expect(screen.getByRole('button', { name: 'Сітка й картки' })).not.toBeNull()
  })

  it('preserves separate localStorage layouts per worldId', async () => {
    const layoutA = {
      cards: [{ id: 'players', row: 1, hidden: true }],
      flexes: {},
      rowConfigs: { 0: 2, 1: 1 },
    }
    const layoutB = {
      cards: [{ id: 'players', row: 1, hidden: false }],
      flexes: {},
      rowConfigs: { 0: 2, 1: 2 },
    }
    localStorage.setItem('world-layout-1', JSON.stringify(layoutA))
    localStorage.setItem('world-layout-2', JSON.stringify(layoutB))

    renderWorld('/app/worlds/1', { 1: 'owner' })
    await waitFor(() => {
      expect(screen.getByText('Світ #1')).not.toBeNull()
    })
    expect(screen.queryByText('Players')).toBeNull()
    cleanup()

    renderWorld('/app/worlds/2', { 2: 'owner' })
    await waitFor(() => {
      expect(screen.getByText('Світ #2')).not.toBeNull()
    })
    expect(screen.getByText('Players')).not.toBeNull()

    // Переконуємося, що збережений лейаут світу #1 не перезаписався
    const savedA = JSON.parse(localStorage.getItem('world-layout-1'))
    expect(savedA.cards.find((c) => c.id === 'players').hidden).toBe(true)
  })

  it('renders all rows beyond row 7 when cards are laid out 1 per row (A5)', async () => {
    const singlePerRow = {
      cards: [
        { id: 'info', row: 0, hidden: false },
        { id: 'players', row: 1, hidden: false },
        { id: 'locations', row: 2, hidden: false },
        { id: 'todos', row: 3, hidden: false },
        { id: 'history', row: 4, hidden: false },
        { id: 'notes', row: 5, hidden: false },
        { id: 'projects', row: 6, hidden: false },
        { id: 'bookmarks', row: 7, hidden: false },
        { id: 'ideas', row: 8, hidden: false },
        { id: 'wiki', row: 9, hidden: false },
        { id: 'relationships', row: 10, hidden: false },
      ],
      flexes: {},
      rowConfigs: {},
    }
    localStorage.setItem('world-layout-3', JSON.stringify(singlePerRow))

    renderWorld('/app/worlds/3', { 3: 'owner' })
    await waitFor(() => {
      expect(screen.getByText('Світ #3')).not.toBeNull()
    })
    expect(screen.getByText('Bookmarks')).not.toBeNull()
    expect(screen.getByText('Wiki')).not.toBeNull()
    expect(screen.getByText('Relationships')).not.toBeNull()
  })

  it('jumps to section on Hero stat click', async () => {
    const scrollSpy = vi.fn()
    Element.prototype.scrollIntoView = scrollSpy

    renderWorld('/app/worlds/4', { 4: 'owner' })
    await waitFor(() => {
      expect(screen.getByText('Світ #4')).not.toBeNull()
    })

    const locStatBtn = screen.getByRole('button', { name: /Перейти до секції Локації/ })
    fireEvent.click(locStatBtn)
    expect(scrollSpy).toHaveBeenCalledTimes(1)
  })
})
