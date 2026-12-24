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
import { notePreview } from './noteMeta'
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

    const input = within(dialog).getByLabelText('Нова нотатка')
    fireEvent.focus(input)
    fireEvent.change(input, { target: { value: '  Нова  ' } })
    fireEvent.submit(input.closest('form'))
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith('/worlds/1/notes/', {
        title: 'Нова',
        content: '',
        tags: 'крафт',
        color: '',
      }),
    )
  })

  it('«Докладніше» creates the note and opens it for writing in place', async () => {
    setup()
    await screen.findByText('Рецепти зілля')
    const created = { id: 9, world: 1, title: 'Чернетка', content: '', tags: '', color: '' }
    api.post.mockImplementation(() => {
      api.get.mockImplementation((url) =>
        Promise.resolve({ data: url.includes('/notes/') ? [created] : [] }),
      )
      return Promise.resolve({ data: created })
    })
    const input = screen.getByLabelText('Нова нотатка')
    fireEvent.focus(input)
    fireEvent.change(input, { target: { value: 'Чернетка' } })
    const details = screen.getByRole('button', { name: 'Докладніше' })
    fireEvent.pointerDown(details)
    fireEvent.click(details)
    const dialog = await screen.findByRole('dialog')
    const text = await within(dialog).findByRole('textbox', { name: 'Текст нотатки' })
    await waitFor(() => expect(document.activeElement).toBe(text))
    expect(within(dialog).queryByRole('button', { name: 'Створити' })).toBeNull()
    expect(api.post).toHaveBeenCalledTimes(1)
    expect(input.value).toBe('')
  })

  it('toggles pin with a PATCH', async () => {
    setup()
    await screen.findByText('Рецепти зілля')
    fireEvent.click(screen.getByRole('button', { name: 'Закріпити нотатку' }))
    await waitFor(() =>
      expect(api.patch).toHaveBeenCalledWith('/worlds/1/notes/1/', { is_pinned: true }),
    )
  })

  it('changes tags and colour in the panel of the open note', async () => {
    setup()
    fireEvent.click(await screen.findByText('Рецепти зілля'))
    const dialog = await screen.findByRole('dialog')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Теги й колір' }))
    fireEvent.click(await within(dialog).findByRole('button', { name: 'Смарагд' }))
    fireEvent.click(within(dialog).getByRole('button', { name: 'Видалити тег «крафт»' }))
    await waitFor(() =>
      expect(api.patch).toHaveBeenCalledWith('/worlds/1/notes/1/', {
        tags: 'зілля',
        color: '#52B788',
      }),
    )
  })

  it('shows a preview without markdown', () => {
    expect(notePreview('# План\n- **другий** [[Вежа|вежі]]\n- [ ] `код`')).toBe(
      'План · другий вежі · код',
    )
  })

  it('hides editing controls from viewers', async () => {
    setup('viewer')
    await screen.findByText('Рецепти зілля')
    expect(screen.queryByLabelText('Нова нотатка')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Видалити нотатку' })).toBeNull()
  })

  it('edits the open note in place', async () => {
    setup()
    fireEvent.click(screen.getByLabelText('Розгорнути картку'))
    const dialog = await screen.findByRole('dialog')
    fireEvent.click((await within(dialog).findAllByText('Рецепти зілля'))[0])
    const text = await within(dialog).findByRole('textbox', { name: 'Текст нотатки' })
    fireEvent.focus(text)
    text.textContent = 'Вогняний порошок'
    fireEvent.input(text)
    fireEvent.blur(text)
    await waitFor(() =>
      expect(api.patch).toHaveBeenCalledWith('/worlds/1/notes/1/', { content: 'Вогняний порошок' }),
    )
  })

  it('changes tags and colour below the note and keeps the note in place', async () => {
    setup()
    fireEvent.click(screen.getByLabelText('Розгорнути картку'))
    const dialog = await screen.findByRole('dialog')
    fireEvent.click((await within(dialog).findAllByText('Рецепти зілля'))[0])
    const text = await within(dialog).findByRole('textbox', { name: 'Текст нотатки' })
    const toggle = within(dialog).getByRole('button', { name: 'Теги й колір' })
    fireEvent.click(toggle)
    expect(text.isConnected).toBe(true)
    expect(within(dialog).queryByRole('button', { name: 'Зберегти' })).toBeNull()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Корал' }))
    fireEvent.click(within(dialog).getByRole('button', { name: 'Видалити тег «крафт»' }))
    await waitFor(() =>
      expect(api.patch).toHaveBeenCalledWith('/worlds/1/notes/1/', {
        tags: 'зілля',
        color: '#E07A5F',
      }),
    )
    expect(api.patch).toHaveBeenCalledTimes(1)

    // Esc згортає лише панель
    fireEvent.keyDown(toggle, { key: 'Escape' })
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    expect(screen.getByRole('dialog')).toBeTruthy()
  })

  it('adds a link from the bottom bar, viewers do not see it', async () => {
    setup('viewer')
    fireEvent.click(screen.getByLabelText('Розгорнути картку'))
    const dialog = await screen.findByRole('dialog')
    await within(dialog).findAllByText('Рецепти зілля')
    expect(within(dialog).queryByRole('button', { name: "Додати зв'язок" })).toBeNull()
    expect(within(dialog).queryByRole('button', { name: 'Теги й колір' })).toBeNull()
    cleanup()
    setup()
    fireEvent.click(screen.getByLabelText('Розгорнути картку'))
    fireEvent.click(await screen.findByRole('button', { name: "Додати зв'язок" }))
    expect(await screen.findByText('Обрати елемент')).toBeTruthy()
  })
})
