// @vitest-environment jsdom
globalThis.IS_REACT_ACT_ENVIRONMENT = true
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor, cleanup, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import api from '../../../../api'
import ExpandableCard from '../shared/ExpandableCard'
import UndoProvider from '../../../../shared/undo/UndoProvider'
import NotesSection from './NotesSection'
import { cleanTitle, parseTags } from './noteMeta'

vi.mock('../../../../api', () => ({
  default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}))

const notes = [
  {
    id: 1,
    title: 'Рецепти зілля',
    content: 'Нетерський наріст',
    tags: 'зілля, крафт',
    color: '',
    is_pinned: false,
  },
  { id: 2, title: 'Правила сервера', content: '', tags: 'правила', color: '', is_pinned: true },
]

function setup(userRole = 'owner') {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <MemoryRouter>
      <QueryClientProvider client={qc}>
        <UndoProvider>
          <ExpandableCard size="section" showExpandBtn={false}>
            <NotesSection worldId="1" accent="#a33" userRole={userRole} />
          </ExpandableCard>
        </UndoProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  )
}

describe('noteMeta', () => {
  it('parses tags and cleans titles', () => {
    expect(parseTags(' a, ,b ')).toEqual(['a', 'b'])
    expect(parseTags('')).toEqual([])
    expect(cleanTitle('  Назва \n  в два рядки ')).toBe('Назва в два рядки')
  })
})

describe('NotesSection', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    api.get.mockImplementation((url) =>
      Promise.resolve({ data: url.includes('/notes/') ? notes.map((n) => ({ ...n })) : [] }),
    )
    api.post.mockResolvedValue({ data: { id: 3 } })
    api.patch.mockResolvedValue({ data: {} })
  })
  afterEach(() => cleanup())

  it('shows pinned notes first', async () => {
    setup()
    const pinned = await screen.findByText('Правила сервера')
    const regular = screen.getByText('Рецепти зілля')
    expect(pinned.compareDocumentPosition(regular) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('filters by tag and gives the active tag to a new note', async () => {
    setup()
    fireEvent.click(screen.getByLabelText('Розгорнути картку'))
    const dialog = await screen.findByRole('dialog')
    await within(dialog).findAllByText('Рецепти зілля')
    fireEvent.change(within(dialog).getByLabelText('Тег'), { target: { value: 'крафт' } })
    expect(within(dialog).queryByText('Правила сервера')).toBeNull()

    fireEvent.click(within(dialog).getByRole('button', { name: 'Нова нотатка' }))
    fireEvent.change(await within(dialog).findByLabelText('Назва нотатки'), {
      target: { value: '  Нова  ' },
    })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Створити' }))
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith('/worlds/1/notes/', {
        title: 'Нова',
        content: '',
        tags: 'крафт',
        color: '',
      }),
    )
  })

  it('toggles pin with a PATCH', async () => {
    setup()
    await screen.findByText('Рецепти зілля')
    fireEvent.click(screen.getByRole('button', { name: 'Закріпити нотатку' }))
    await waitFor(() =>
      expect(api.patch).toHaveBeenCalledWith('/worlds/1/notes/1/', { is_pinned: true }),
    )
  })

  it('edits a note in the modal', async () => {
    setup()
    await screen.findByText('Рецепти зілля')
    fireEvent.click(screen.getAllByRole('button', { name: 'Редагувати нотатку' })[1])
    const dialog = await screen.findByRole('dialog')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Колір' }))
    fireEvent.click(within(dialog).getByRole('button', { name: 'Смарагд' }))
    fireEvent.click(within(dialog).getByRole('button', { name: 'Видалити тег «крафт»' }))
    fireEvent.click(within(dialog).getByRole('button', { name: 'Зберегти' }))
    await waitFor(() =>
      expect(api.patch).toHaveBeenCalledWith('/worlds/1/notes/1/', {
        title: 'Рецепти зілля',
        content: 'Нетерський наріст',
        tags: 'зілля',
        color: '#52B788',
      }),
    )
  })

  it('hides editing controls from viewers', async () => {
    setup('viewer')
    await screen.findByText('Рецепти зілля')
    expect(screen.queryByRole('button', { name: 'Нова нотатка' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Редагувати нотатку' })).toBeNull()
  })
})
