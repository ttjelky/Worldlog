// @vitest-environment jsdom
globalThis.IS_REACT_ACT_ENVIRONMENT = true
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor, within, cleanup } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import api from '../../../../api'
import ExpandableCard from '../shared/ExpandableCard'
import UndoProvider from '../../../../shared/undo/UndoProvider'
import FeedbackProvider from '../../../../shared/feedback/FeedbackProvider'
import IdeasSection from './IdeasSection'

vi.mock('../../../../api', () => ({
  default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}))

const ideas = [
  { id: 1, world: 1, title: 'Портал', content: 'Магічний портал', status: 'open', votes: 0 },
  { id: 2, world: 1, title: 'Міст', content: '', status: 'rejected', votes: 5 },
]

function mockApi() {
  api.get.mockImplementation((url) => {
    if (url.includes('/ideas/')) return Promise.resolve({ data: ideas.map((t) => ({ ...t })) })
    return Promise.resolve({ data: [] })
  })
  api.post.mockResolvedValue({ data: {} })
}

function setup() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <MemoryRouter>
      <QueryClientProvider client={qc}>
        <UndoProvider>
          <FeedbackProvider>
            <ExpandableCard size="section" showExpandBtn={false}>
              <IdeasSection worldId="1" accent="#a33" userRole="owner" />
            </ExpandableCard>
          </FeedbackProvider>
        </UndoProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  )
}

async function openSection() {
  fireEvent.click(screen.getByLabelText('Розгорнути картку'))
  return screen.findByRole('dialog')
}

describe('IdeasSection', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockApi()
    localStorage.clear()
  })
  afterEach(() => cleanup())

  it('votes and unvotes an idea', async () => {
    let voted = false
    api.get.mockImplementation((url) => {
      if (url.includes('/ideas/')) {
        return Promise.resolve({
          data: ideas.map((x) => (x.id === 1 ? { ...x, voted_by_me: voted } : { ...x })),
        })
      }
      return Promise.resolve({ data: [] })
    })
    api.post.mockImplementation((url) => {
      if (url.endsWith('/vote/')) voted = true
      if (url.endsWith('/unvote/')) voted = false
      return Promise.resolve({ data: {} })
    })

    setup()
    const dialog = await openSection()
    const voteBtn = await within(dialog).findByRole('button', { name: 'Голосувати за ідею' })

    fireEvent.click(voteBtn)
    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/worlds/1/ideas/1/vote/')
    })

    const unvoteBtn = await within(dialog).findByRole('button', { name: 'Прибрати голос' })
    fireEvent.click(unvoteBtn)
    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/worlds/1/ideas/1/unvote/')
    })
  })

  it('status filter narrows the list', async () => {
    setup()
    const dialog = await openSection()
    fireEvent.click(within(dialog).getByRole('button', { name: /^Фільтри/ }))
    fireEvent.change(within(dialog).getByLabelText('Статус'), { target: { value: 'rejected' } })
    await waitFor(() => {
      expect(within(dialog).queryByText('Портал')).toBeNull()
    })
    expect(within(dialog).getAllByText('Міст').length).toBeGreaterThan(0)
  })

  it('sorts by votes in top mode', async () => {
    setup()
    const dialog = await openSection()
    await within(dialog).findAllByText('Портал')
    fireEvent.click(within(dialog).getByRole('button', { name: /^Фільтри/ }))
    const order = () =>
      within(dialog)
        .getAllByRole('button', { name: /^(Портал|Міст)/ })
        .map((el) => el.textContent.match(/^(Портал|Міст)/)[0])
    // Обидві ідеї без дати, тож спочатку йде та, що першою прийшла
    expect(order()).toEqual(['Портал', 'Міст'])
    const sort = within(dialog).getByLabelText('Порядок')
    fireEvent.change(sort, { target: { value: 'top' } })
    expect(order()).toEqual(['Міст', 'Портал'])
    fireEvent.change(sort, { target: { value: 'new' } })
    expect(order()).toEqual(['Портал', 'Міст'])
  })

  it('changes status from the details', async () => {
    setup()
    const dialog = await openSection()
    fireEvent.click(await within(dialog).findByRole('button', { name: 'Ще дії' }))
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Прийняти ідею' }))
    await waitFor(() => {
      expect(api.patch).toHaveBeenCalledWith('/worlds/1/ideas/1/', { status: 'accepted' })
    })
  })
})
