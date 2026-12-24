// @vitest-environment jsdom
globalThis.IS_REACT_ACT_ENVIRONMENT = true
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor, cleanup, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import api from '../../../../api'
import UndoProvider from '../../../../shared/undo/UndoProvider'
import { tomorrowLocal } from '../../../../shared/utils/dates'
import TodosSection from './TodosSection'

vi.mock('../../../../api', () => ({
  default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}))

const todos = [
  {
    id: 1,
    world: 1,
    project: null,
    title: 'Побудувати базу',
    is_done: false,
    priority: 'medium',
    order: 0,
  },
  {
    id: 2,
    world: 1,
    project: null,
    title: 'Знайти діаманти',
    is_done: true,
    priority: 'high',
    order: 1,
  },
]

function mockApi() {
  api.get.mockImplementation((url) => {
    if (url.includes('/todos/')) return Promise.resolve({ data: todos.map((t) => ({ ...t })) })
    return Promise.resolve({ data: [] })
  })
  api.post.mockResolvedValue({
    data: {
      id: 3,
      title: 'Нова ціль',
      priority: 'high',
      due_date: tomorrowLocal(),
      is_done: false,
    },
  })
}

function setup() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <MemoryRouter>
      <QueryClientProvider client={qc}>
        <UndoProvider>
          <TodosSection worldId="1" accent="#a33" userRole="owner" />
        </UndoProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  )
}

describe('TodosSection', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockApi()
  })
  afterEach(() => cleanup())

  it('renders todos without drag-and-drop, without relationships button, and without "+" add button', async () => {
    setup()
    await waitFor(() => {
      expect(screen.getByText('Побудувати базу')).toBeTruthy()
    })

    // No "+" add button in header
    expect(screen.queryByRole('button', { name: 'Нова задача' })).toBeNull()
    // No relationships button on tasks
    expect(screen.queryByRole('button', { name: "Зв'язки" })).toBeNull()
    // No draggable rows
    expect(document.querySelector('[draggable="true"]')).toBeNull()
  })

  it('keeps the composer as the first row of the scrolled list', async () => {
    setup()
    const row = (await screen.findByText('Побудувати базу')).closest('[data-motion-id]')
    const composer = screen.getByLabelText('Нова задача').closest('form')
    expect(composer.parentElement).toBe(row.parentElement)
    expect(composer.parentElement.firstElementChild).toBe(composer)
  })

  it('leaves a just finished todo in place before moving it to the finished ones', async () => {
    let done = false
    api.get.mockImplementation((url) =>
      Promise.resolve({
        data: url.includes('/todos/')
          ? todos.map((t) => ({ ...t, is_done: t.is_done || done }))
          : [],
      }),
    )
    api.patch.mockImplementation(() => {
      done = true
      return Promise.resolve({ data: {} })
    })
    setup()
    await screen.findByText('Побудувати базу')
    expect(screen.getByRole('button', { name: /Виконані \(1\)/ })).toBeTruthy()
    fireEvent.click(screen.getByRole('checkbox', { name: /Побудувати базу/ }))
    await waitFor(() => expect(api.patch).toHaveBeenCalled())
    expect(screen.getByText('Побудувати базу')).toBeTruthy()
    await waitFor(() => expect(screen.queryByText('Побудувати базу')).toBeNull(), {
      timeout: 2000,
    })
    expect(screen.getByRole('button', { name: /Виконані \(2\)/ })).toBeTruthy()
  })

  it('creates a todo inline with priority and deadline dropdowns', async () => {
    setup()
    await waitFor(() => {
      expect(screen.getByText('Побудувати базу')).toBeTruthy()
    })

    const input = screen.getByLabelText('Нова задача')
    fireEvent.focus(input)
    fireEvent.change(input, { target: { value: 'Перемогти дракона' } })

    // Select deadline via dropdown
    fireEvent.click(screen.getByRole('button', { name: /^Обрати дедлайн/ }))
    fireEvent.click(screen.getByRole('button', { name: /Завтра/ }))

    // Select priority via dropdown
    fireEvent.click(screen.getByRole('button', { name: /^Обрати пріоритет/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Терміновий' }))

    // Submit
    fireEvent.click(screen.getByRole('button', { name: 'Додати' }))

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/worlds/1/todos/', {
        title: 'Перемогти дракона',
        description: '',
        priority: 'urgent',
        due_date: tomorrowLocal(),
        is_done: false,
      })
    })
  })

  it('auto-submits typed todo when clicking outside the composer (excluding deadline/priority popovers)', async () => {
    setup()
    await waitFor(() => {
      expect(screen.getByText('Побудувати базу')).toBeTruthy()
    })

    const input = screen.getByLabelText('Нова задача')
    fireEvent.focus(input)
    fireEvent.change(input, { target: { value: 'Зібрати дерево' } })

    // Opening and choosing priority should NOT trigger outside-click submit
    fireEvent.click(screen.getByRole('button', { name: /^Обрати пріоритет/ }))
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Високий' }))
    fireEvent.click(screen.getByRole('button', { name: 'Високий' }))
    expect(api.post).not.toHaveBeenCalled()

    // Clicking outside the composer submits the todo
    fireEvent.pointerDown(document.body)

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/worlds/1/todos/', {
        title: 'Зібрати дерево',
        description: '',
        priority: 'high',
        due_date: null,
        is_done: false,
      })
    })
  })

  it('counts every todo, including those inside projects', async () => {
    api.get.mockImplementation((url) =>
      Promise.resolve({
        data: url.includes('/todos/')
          ? [...todos, { ...todos[0], id: 9, project: 4, title: 'Дах вежі', is_done: true }]
          : [],
      }),
    )
    setup()
    fireEvent.click(await screen.findByRole('button', { name: 'Виконані (2)' }))
    expect(screen.getByText('Дах вежі')).toBeTruthy()
    expect(screen.getByText('2/3')).toBeTruthy()
  })

  it('opens a todo on click and edits it in place', async () => {
    api.patch.mockResolvedValue({ data: { id: 1 } })
    setup()
    fireEvent.click(await screen.findByText('Побудувати базу'))
    const dialog = await screen.findByRole('dialog')
    expect(api.patch).not.toHaveBeenCalled()
    const title = within(dialog).getByRole('textbox', { name: 'Назва задачі' })
    fireEvent.focus(title)
    if (title.isContentEditable || title.hasAttribute('contenteditable')) {
      title.textContent = 'База 2'
      fireEvent.input(title)
    } else fireEvent.change(title, { target: { value: 'База 2' } })
    fireEvent.blur(title)
    await waitFor(() =>
      expect(api.patch).toHaveBeenCalledWith('/worlds/1/todos/1/', { title: 'База 2' }),
    )
  })

  it('completes a todo only with the checkbox', async () => {
    api.patch.mockResolvedValue({ data: { id: 1 } })
    setup()
    fireEvent.click(await screen.findByRole('checkbox', { name: 'Виконано: Побудувати базу' }))
    await waitFor(() =>
      expect(api.patch).toHaveBeenCalledWith('/worlds/1/todos/1/', { is_done: true }),
    )
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('keeps finished todos folded until asked', async () => {
    setup()
    await screen.findByText('Побудувати базу')
    expect(screen.queryByText('Знайти діаманти')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Виконані (1)' }))
    expect(screen.getByText('Знайти діаманти')).toBeTruthy()
  })
})
