// @vitest-environment jsdom
globalThis.IS_REACT_ACT_ENVIRONMENT = true
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor, within, cleanup } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import api from '../../../../api'
import ExpandableCard from '../shared/ExpandableCard'
import UndoProvider from '../../../../shared/undo/UndoProvider'
import ProjectsSection from './ProjectsSection'

vi.mock('../../../../api', () => ({
  default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}))

const projects = [
  {
    id: 1,
    world: 1,
    title: 'Фортеця',
    description: '',
    due_date: null,
    todos_count: 2,
    todos_done: 2,
    progress: 100,
    created_at: '2026-01-01',
  },
  {
    id: 2,
    world: 1,
    title: 'Міст',
    description: '',
    due_date: null,
    todos_count: 1,
    todos_done: 0,
    progress: 0,
    created_at: '2026-01-02',
  },
]

function mockApi() {
  api.get.mockImplementation((url) => {
    if (url.includes('/projects/')) return Promise.resolve({ data: projects })
    return Promise.resolve({ data: [] })
  })
}

function setup() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <MemoryRouter>
      <QueryClientProvider client={qc}>
        <UndoProvider>
          <ExpandableCard size="section" showExpandBtn={false}>
            <ProjectsSection worldId="1" accent="#a33" userRole="owner" />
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

describe('ProjectsSection filters', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockApi()
  })
  afterEach(() => cleanup())

  it('status filter narrows the list', async () => {
    setup()
    const dialog = await openSection()
    expect(within(dialog).queryByPlaceholderText('Знайти проєкт')).not.toBeNull()

    fireEvent.change(within(dialog).getByLabelText('Статус'), { target: { value: 'completed' } })
    await waitFor(() => {
      expect(within(dialog).queryByText('Міст')).toBeNull()
    })
    expect(within(dialog).getAllByText('Фортеця').length).toBeGreaterThan(0)

    fireEvent.change(within(dialog).getByLabelText('Статус'), { target: { value: '' } })
    await waitFor(() => {
      expect(within(dialog).getAllByText('Міст').length).toBeGreaterThan(0)
    })
  })

  it('search filters the list in the window', async () => {
    setup()
    const dialog = await openSection()
    fireEvent.change(within(dialog).getByPlaceholderText('Знайти проєкт'), {
      target: { value: 'міст' },
    })
    await waitFor(() => {
      expect(within(dialog).queryByText('Фортеця')).toBeNull()
    })
    expect(within(dialog).getAllByText('Міст').length).toBeGreaterThan(0)
  })
})
