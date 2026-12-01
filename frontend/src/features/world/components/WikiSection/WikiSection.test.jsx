// @vitest-environment jsdom
globalThis.IS_REACT_ACT_ENVIRONMENT = true
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import api from '../../../../api'
import UndoProvider from '../../../../shared/undo/UndoProvider'
import FeedbackProvider from '../../../../shared/feedback/FeedbackProvider'
import WikiSection from './WikiSection'

vi.mock('../../../../api', () => ({
  default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}))

const pages = [
  {
    id: 1,
    world: 1,
    title: 'Дракон',
    page_type: 'character',
    emoji: '🧙',
    infobox: {},
    tags: '',
    world_date: '',
    content: 'Друг [[Замок]] і ворог [[Нова]]',
    created_at: '2026-01-01',
    updated_at: '2026-01-02',
  },
  {
    id: 2,
    world: 1,
    title: 'Замок',
    page_type: 'location',
    emoji: '',
    infobox: {},
    tags: '',
    world_date: '',
    content: 'Стародавня фортеця на півночі.',
    created_at: '2026-01-01',
    updated_at: '2026-01-01',
  },
]

function mockApi() {
  api.get.mockImplementation((url) => {
    if (url.includes('/wiki/')) return Promise.resolve({ data: pages.map((p) => ({ ...p })) })
    return Promise.resolve({ data: [] })
  })
}

function setup() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <MemoryRouter>
      <QueryClientProvider client={qc}>
        <UndoProvider>
          <FeedbackProvider>
            <WikiSection
              worldId="1"
              userRole="owner"
              world={{ name: 'Світ Елдер', owner_username: 'steve' }}
            />
          </FeedbackProvider>
        </UndoProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  )
}

describe('WikiSection (Minecraft Book)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockApi()
  })
  afterEach(() => cleanup())

  it('renders cover page and table of contents with dotted entries', async () => {
    setup()
    expect(screen.getByText('Світ Елдер')).not.toBeNull()
    expect(screen.getByText('Зміст:')).not.toBeNull()
    expect(await screen.findByText('Дракон')).not.toBeNull()
    expect(screen.getByText('Замок')).not.toBeNull()
  })

  it('warns about duplicate title and blocks save in inline book editor', async () => {
    setup()
    await screen.findByText('Дракон')
    fireEvent.click(screen.getByRole('button', { name: /Нова сторінка/ }))

    const titleEl = await screen.findByLabelText('Назва сторінки')
    titleEl.textContent = 'дракон'
    fireEvent.input(titleEl, {})

    await waitFor(() => {
      expect(screen.getByText('Сторінка з такою назвою вже існує — обери іншу.')).not.toBeNull()
    })
    expect(screen.getByRole('button', { name: 'Створити' }).disabled).toBe(true)
    expect(api.post).not.toHaveBeenCalled()
    expect(screen.queryByLabelText('Емодзі')).toBeNull()
    expect(screen.getByRole('group', { name: 'Тип сторінки' })).not.toBeNull()
  })

  it('opens article spread from TOC and creates page from a broken link with prefilled title', async () => {
    setup()
    fireEvent.click(await screen.findByRole('button', { name: 'Відкрити сторінку «Дракон»' }))

    // Розворот статті відкрився (є кнопка повернення до Змісту)
    await screen.findByRole('button', { name: 'Зміст' })
    fireEvent.click(screen.getByText('Нова'))

    const titleEl = await screen.findByLabelText('Назва сторінки')
    await waitFor(() => {
      expect(titleEl.textContent).toBe('Нова')
    })
  })

  it('flips between articles using bottom page corners', async () => {
    setup()
    fireEvent.click(await screen.findByRole('button', { name: 'Відкрити сторінку «Дракон»' }))
    await screen.findByRole('button', { name: 'Зміст' })

    // Перегортаємо правим куточком на наступну статтю («Замок»)
    fireEvent.click(screen.getByRole('button', { name: 'Наступна: Замок' }))
    expect(await screen.findByText('Стародавня фортеця на півночі.')).not.toBeNull()

    // Перегортаємо лівим куточком назад на «Дракон»
    fireEvent.click(screen.getByRole('button', { name: 'Попередня: Дракон' }))
    expect(await screen.findByText('Нова')).not.toBeNull()
  })
})
