// @vitest-environment jsdom
globalThis.IS_REACT_ACT_ENVIRONMENT = true
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { fireEvent, render, screen, waitFor, cleanup } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import api from '../../api'
import FeedbackProvider from '../../shared/feedback/FeedbackProvider'
import UndoProvider from '../../shared/undo/UndoProvider'
import WorldEditDialog from './WorldEditDialog'

vi.mock('../../api', () => ({
  default: { get: vi.fn(), patch: vi.fn(), post: vi.fn(), delete: vi.fn() },
}))

const mockWorld = {
  id: 42,
  name: 'Аметистова долина',
  description: 'Наш головний сервер',
  seed: '123456789',
  start_date: '2026-01-10',
  game_version: '1.21.4',
  server_address: 'play.example.com',
  is_public: false,
  theme: 'sulfur_caves',
  stock_cover: '',
  cover_image_url: null,
}

function renderDialog(props = {}) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const onClose = props.onClose || vi.fn()
  const onPreviewTheme = props.onPreviewTheme || vi.fn()

  render(
    <MemoryRouter>
      <QueryClientProvider client={qc}>
        <FeedbackProvider>
          <UndoProvider>
            <WorldEditDialog
              open
              onClose={onClose}
              world={mockWorld}
              worldId={42}
              onPreviewTheme={onPreviewTheme}
              {...props}
            />
          </UndoProvider>
        </FeedbackProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  )

  return { onClose, onPreviewTheme }
}

describe('WorldEditDialog & ThemeSelector', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    api.patch.mockResolvedValue({ data: { ...mockWorld } })
  })

  afterEach(() => {
    cleanup()
  })

  it('switches tabs via click and keyboard arrows and previews themes live', () => {
    const onPreviewTheme = vi.fn()
    const onClose = vi.fn()
    renderDialog({ onPreviewTheme, onClose })

    const generalTab = screen.getByRole('tab', { name: 'Основне' })
    const themeTab = screen.getByRole('tab', { name: 'Тема' })
    const coverTab = screen.getByRole('tab', { name: 'Обкладинка' })

    expect(generalTab.getAttribute('aria-selected')).toBe('true')
    expect(screen.getByRole('button', { name: 'Зберегти' }).hasAttribute('disabled')).toBe(true)

    // Keyboard navigation from Основне -> Тема
    fireEvent.keyDown(generalTab, { key: 'ArrowDown' })
    expect(themeTab.getAttribute('aria-selected')).toBe('true')

    // Pick a different biome and check live preview callback + preview badge
    const amethystRadio = screen.getByRole('radio', { name: /Аметистовий кристал/i })
    fireEvent.click(amethystRadio)
    expect(onPreviewTheme).toHaveBeenCalledWith('amethyst')
    expect(screen.getByText('Прев’ю')).not.toBeNull()
    expect(screen.getByRole('button', { name: 'Зберегти' }).hasAttribute('disabled')).toBe(false)

    // Switch to Cover tab
    fireEvent.click(coverTab)
    expect(coverTab.getAttribute('aria-selected')).toBe('true')
    expect(screen.getByRole('group', { name: 'Готові обкладинки' })).not.toBeNull()

    // Canceling resets live preview
    fireEvent.click(screen.getByRole('button', { name: 'Скасувати' }))
    expect(onPreviewTheme).toHaveBeenCalledWith(null)
    expect(onClose).toHaveBeenCalled()
  })

  it('submits updated general fields, public switch, theme, and stock cover via PATCH', async () => {
    const onClose = vi.fn()
    const onPreviewTheme = vi.fn()
    renderDialog({ onClose, onPreviewTheme })

    // Toggle public switch
    const publicSwitch = screen.getByLabelText(/Публічний світ/i)
    fireEvent.click(publicSwitch)

    // Choose theme
    fireEvent.click(screen.getByRole('tab', { name: 'Тема' }))
    fireEvent.click(screen.getByRole('radio', { name: /Палац випробувань/i }))

    // Choose stock cover
    fireEvent.click(screen.getByRole('tab', { name: 'Обкладинка' }))
    fireEvent.click(screen.getByRole('button', { name: 'Моховий ліс' }))

    // Submit form
    fireEvent.click(screen.getByRole('button', { name: 'Зберегти' }))

    await waitFor(() => {
      expect(api.patch).toHaveBeenCalledWith(
        '/worlds/42/',
        expect.objectContaining({
          name: 'Аметистова долина',
          is_public: true,
          theme: 'trial_palace',
          stock_cover: 'ancient-ruins',
        }),
      )
    })

    expect(onPreviewTheme).toHaveBeenCalledWith(null)
    expect(onClose).toHaveBeenCalled()
  })

  it('opens confirmation dialog from Danger Zone before deleting world', () => {
    renderDialog()

    fireEvent.click(screen.getByRole('button', { name: 'Видалити світ' }))
    expect(screen.getByText('Видалити світ?')).not.toBeNull()
  })
})
