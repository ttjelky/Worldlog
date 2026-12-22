// @vitest-environment jsdom
globalThis.IS_REACT_ACT_ENVIRONMENT = true
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup, act } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import api from '../../api'
import FeedbackProvider from '../feedback/FeedbackProvider'
import UndoProvider from './UndoProvider'
import { useUndo } from './undoContext'
import { UNDO_DELAY_MS } from './constants'

vi.mock('../../api', () => ({
  default: { delete: vi.fn() },
}))

function Trigger() {
  const { deleteItem } = useUndo()
  return (
    <div>
      <button
        type="button"
        onClick={() =>
          deleteItem({
            id: 1,
            url: '/worlds/1/epochs/1/',
            queryKeys: [['epochs', '1']],
            message: 'Розділ «I» видалено',
            // спеціально без nouns для перевірки fallback
          })
        }
      >
        Видалити без nouns
      </button>
      <button
        type="button"
        onClick={() =>
          deleteItem({
            id: 2,
            url: '/worlds/1/epochs/2/',
            queryKeys: [['epochs', '1']],
            message: 'Розділ «II» видалено',
            nouns: ['розділ', 'розділи', 'розділів'],
          })
        }
      >
        Видалити з nouns
      </button>
    </div>
  )
}

function setup() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  qc.setQueryData(['epochs', '1'], [{ id: 1 }, { id: 2 }])
  return render(
    <MemoryRouter>
      <QueryClientProvider client={qc}>
        <FeedbackProvider>
          <UndoProvider>
            <Trigger />
          </UndoProvider>
        </FeedbackProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  )
}

describe('UndoProvider', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
    cleanup()
  })

  it('handles grouped deletes safely even when nouns is missing', () => {
    api.delete.mockResolvedValue({})
    setup()

    fireEvent.click(screen.getByText('Видалити без nouns'))
    fireEvent.click(screen.getByText('Видалити з nouns'))

    expect(screen.getByText(/x1 елемент, x1 розділ видалено/)).not.toBeNull()
  })

  it('notifies user with error toast when DELETE rejects', async () => {
    api.delete.mockRejectedValueOnce(new Error('Network Error'))
    setup()

    fireEvent.click(screen.getByText('Видалити з nouns'))

    await act(async () => {
      vi.advanceTimersByTime(UNDO_DELAY_MS + 50)
      await Promise.resolve()
    })

    expect(api.delete).toHaveBeenCalledWith('/worlds/1/epochs/2/')
    expect(screen.getByText('Не вдалося видалити — зміни скасовано')).not.toBeNull()
  })
})
