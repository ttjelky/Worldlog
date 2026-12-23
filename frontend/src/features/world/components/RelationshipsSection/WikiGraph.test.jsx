// @vitest-environment jsdom
globalThis.IS_REACT_ACT_ENVIRONMENT = true
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor, within, cleanup } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import api from '../../../../api'
import WikiGraph from './WikiGraph'

vi.mock('../../../../api', () => ({
  default: { get: vi.fn() },
}))

const graph = {
  nodes: [
    { id: 1, type: 'character', title: 'Грім', emoji: '🧙' },
    { id: 2, type: 'character', title: 'Тінь', emoji: '🧙' },
  ],
  edges: [{ source: 1, target: 2, kind: 'rel', label: '' }],
}

const LAYOUT_KEY = 'worldlog:graph-layout:1'

function mockApi() {
  api.get.mockImplementation((url) => {
    if (url.includes('/wiki/graph/')) {
      return Promise.resolve({ data: JSON.parse(JSON.stringify(graph)) })
    }
    return Promise.resolve({ data: [] })
  })
}

function setup(onOpen) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <WikiGraph worldId="1" onOpen={onOpen ?? (() => {})} />
    </QueryClientProvider>,
  )
}

describe('WikiGraph', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockApi()
    localStorage.clear()
    if (typeof window.ResizeObserver === 'undefined') {
      window.ResizeObserver = class {
        observe() {}
        unobserve() {}
        disconnect() {}
      }
    }
  })
  afterEach(() => cleanup())

  const click = (node) => {
    fireEvent.pointerDown(node, { button: 0, clientX: 100, clientY: 100 })
    fireEvent.pointerUp(window)
  }

  it('click selects a node, the panel opens it and lists its links', async () => {
    const onOpen = vi.fn()
    setup(onOpen)
    click(await screen.findByRole('button', { name: /^Грім, персонаж/ }))
    expect(onOpen).not.toHaveBeenCalled()
    const panel = screen.getByRole('complementary', { name: 'Звʼязки: Грім' })
    fireEvent.click(within(panel).getByRole('button', { name: 'Відкрити сторінку' }))
    expect(onOpen).toHaveBeenCalledWith(expect.objectContaining({ id: 1 }))
    fireEvent.click(within(panel).getByRole('button', { name: /Тінь/ }))
    expect(screen.getByRole('complementary', { name: 'Звʼязки: Тінь' })).not.toBeNull()
  })

  it('keyboard: Enter selects, second Enter opens, Escape clears', async () => {
    const onOpen = vi.fn()
    setup(onOpen)
    const node = await screen.findByRole('button', { name: /^Грім, персонаж/ })
    fireEvent.keyDown(node, { key: 'Enter' })
    expect(node.getAttribute('aria-pressed')).toBe('true')
    fireEvent.keyDown(node, { key: 'Enter' })
    expect(onOpen).toHaveBeenCalledTimes(1)
    fireEvent.keyDown(node, { key: 'Escape' })
    expect(node.getAttribute('aria-pressed')).toBe('false')
  })

  it('type filter hides other nodes', async () => {
    api.get.mockResolvedValue({
      data: { nodes: [...graph.nodes, { id: 'todo:5', type: 'todo', title: 'Міст' }], edges: [] },
    })
    setup()
    fireEvent.click(await screen.findByRole('button', { name: /^Задача/ }))
    expect(document.querySelectorAll('[data-node]').length).toBe(1)
  })

  it('saves node positions after dragging', async () => {
    const { container } = setup()
    const node = await waitFor(() => {
      const el = container.querySelector('[data-node]')
      expect(el).not.toBeNull()
      return el
    })

    fireEvent.pointerDown(node, { button: 0, clientX: 100, clientY: 100 })
    fireEvent.pointerMove(window, { clientX: 160, clientY: 130 })
    fireEvent.pointerUp(window)

    const saved = JSON.parse(localStorage.getItem(LAYOUT_KEY))
    expect(saved).not.toBeNull()
    expect(Object.keys(saved).sort()).toEqual(['1', '2'])
    expect(saved['1']).toMatchObject({ x: expect.any(Number), y: expect.any(Number) })
  })

  it('reset button clears saved layout', async () => {
    localStorage.setItem(LAYOUT_KEY, JSON.stringify({ 1: { x: 10, y: 20 } }))
    setup()
    await waitFor(() => {
      expect(screen.getByLabelText('Скинути розташування')).not.toBeNull()
    })
    fireEvent.click(screen.getByLabelText('Скинути розташування'))
    expect(localStorage.getItem(LAYOUT_KEY)).toBeNull()
  })
})
