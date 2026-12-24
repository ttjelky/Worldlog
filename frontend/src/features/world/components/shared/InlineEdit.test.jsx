// @vitest-environment jsdom
globalThis.IS_REACT_ACT_ENVIRONMENT = true
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, render, screen, fireEvent, cleanup } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { InlineText, InlineTitle } from './InlineEdit'
import { hasMarkdown, sourceCaret } from './markdownCaret'

const locations = []

const wrap = (ui) => <QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>

const write = (label, text) => {
  const field = screen.getByRole('textbox', { name: label })
  fireEvent.focus(field)
  field.textContent = text
  fireEvent.input(field)
  return field
}

describe('InlineEdit', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => {
    cleanup()
    vi.useRealTimers()
  })

  it('saves the text once after a pause in typing', async () => {
    const onSave = vi.fn().mockResolvedValue()
    render(wrap(<InlineText label="Текст" value="а" locations={locations} onSave={onSave} />))
    write('Текст', 'аб')
    const field = write('Текст', 'абв')
    expect(onSave).not.toHaveBeenCalled()
    await act(() => vi.advanceTimersByTimeAsync(1000))
    fireEvent.blur(field)
    expect(onSave.mock.calls).toEqual([['абв']])
  })

  it('saves unfinished typing when the item is closed', () => {
    const onSave = vi.fn().mockResolvedValue()
    const { unmount } = render(
      wrap(<InlineText label="Текст" value="" locations={locations} onSave={onSave} />),
    )
    write('Текст', 'думка')
    unmount()
    expect(onSave.mock.calls).toEqual([['думка']])
  })

  it('never saves an empty title and brings the old one back', async () => {
    const onSave = vi.fn().mockResolvedValue()
    render(wrap(<InlineTitle label="Назва" value="Замок" locations={locations} onSave={onSave} />))
    const field = write('Назва', ' ')
    await act(() => vi.advanceTimersByTimeAsync(1000))
    await act(async () => fireEvent.blur(field))
    expect(onSave).not.toHaveBeenCalled()
    expect(field.textContent).toBe('Замок')
  })

  it('keeps the text after a failed save and tries again', async () => {
    const onSave = vi.fn().mockRejectedValueOnce(new Error()).mockResolvedValue()
    render(wrap(<InlineText label="Текст" value="а" locations={locations} onSave={onSave} />))
    const field = write('Текст', 'аб')
    await act(() => vi.advanceTimersByTimeAsync(1000))
    expect(field.textContent).toBe('аб')
    await act(async () => fireEvent.blur(field))
    expect(onSave.mock.calls).toEqual([['аб'], ['аб']])
  })

  it('is plain text for those who cannot edit', () => {
    render(wrap(<InlineText label="Текст" value="а" locations={locations} onSave={false} />))
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(screen.getByText('а')).toBeTruthy()
  })

  it('shows formatted text until it is clicked', () => {
    render(
      wrap(
        <InlineText
          markdown
          label="Текст"
          value="**важливо**"
          locations={locations}
          onSave={vi.fn()}
        />,
      ),
    )
    expect(screen.getByText('важливо').tagName).toBe('STRONG')
    fireEvent.click(screen.getByRole('button', { name: 'Текст: редагувати' }))
    expect(screen.getByRole('textbox').textContent).toBe('**важливо**')
  })
})

describe('markdownCaret', () => {
  it('recognises formatting', () => {
    expect(hasMarkdown('звичайний текст - і все')).toBe(false)
    expect(hasMarkdown('рядок\n- пункт')).toBe(true)
  })

  it('finds the clicked place in the source', () => {
    const text = 'раз\n- **два** три'
    expect(sourceCaret(text, 0, 'ра')).toBe(2)
    expect(text.slice(sourceCaret(text, 1, 'два т'))).toBe('ри')
    expect(text.slice(sourceCaret(text, 1, ''))).toBe('**два** три')
  })
})
