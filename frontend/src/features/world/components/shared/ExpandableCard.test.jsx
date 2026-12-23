// @vitest-environment jsdom
globalThis.IS_REACT_ACT_ENVIRONMENT = true
import { StrictMode, useState } from 'react'
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import { segmentLocationText } from './locationSegments'
import ExpandableCard, { AutoOpen, ItemWindow } from './ExpandableCard'
import { useExpandableCard, useUnsavedGuard } from './expandableCardContext'

afterEach(() => {
  cleanup()
})

describe('segmentLocationText (A9 Unicode word boundaries)', () => {
  const locations = [
    { id: 1, name: 'База', category: 'base' },
    { id: 2, name: 'Яр', category: 'biome' },
    { id: 3, name: 'Дім', category: 'build' },
  ]

  it('does not match location names inside longer Ukrainian words', () => {
    const segs = segmentLocationText('Видобули базальт і навели порядок', locations)
    expect(segs.some((s) => s.type === 'loc')).toBe(false)
  })

  it('matches standalone location names with punctuation and case-insensitivity', () => {
    const segs = segmentLocationText('Наша база, старий дім і глибокий яр!', locations)
    const locs = segs.filter((s) => s.type === 'loc').map((s) => s.value)
    expect(locs).toEqual(['база', 'дім', 'яр'])
  })
})

describe('ExpandableCard window', () => {
  function Probe() {
    const { modal } = useExpandableCard()
    return <span>{modal ? 'MODAL' : 'CARD'}</span>
  }

  it('opens in one step and closes with the × button', () => {
    render(
      <ExpandableCard instant size="section">
        <Probe />
      </ExpandableCard>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Розгорнути картку' }))
    expect(screen.getByRole('dialog')).not.toBeNull()
    expect(screen.getByText('MODAL')).not.toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Закрити' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.body.style.overflow).toBe('')
  })

  it('keeps unsaved text until the user confirms', () => {
    function Draft() {
      const [text, setText] = useState('')
      useUnsavedGuard(text !== '')
      return <input aria-label="Чернетка" value={text} onChange={(e) => setText(e.target.value)} />
    }
    const onClose = vi.fn()
    render(
      <ItemWindow ariaLabel="Форма" onClose={onClose}>
        <Draft />
      </ItemWindow>,
    )
    fireEvent.change(screen.getByLabelText('Чернетка'), { target: { value: 'Замок' } })
    // Саме з поля: Esc має дійти до вікна крізь портал
    fireEvent.keyDown(screen.getByLabelText('Чернетка'), { key: 'Escape' })
    expect(screen.getByRole('alert').textContent).toContain('Є незбережені зміни')

    fireEvent.click(screen.getByRole('button', { name: 'Залишитись' }))
    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.getByLabelText('Чернетка').value).toBe('Замок')

    fireEvent.click(screen.getByRole('button', { name: 'Закрити' }))
    expect(screen.getByRole('alert')).not.toBeNull()
  })

  it('restores body scroll after closing AutoOpen modal under StrictMode', () => {
    render(
      <StrictMode>
        <ExpandableCard instant>
          <AutoOpen />
          <span>AutoContent</span>
        </ExpandableCard>
      </StrictMode>,
    )

    expect(screen.getByRole('dialog')).not.toBeNull()
    expect(document.body.style.overflow).toBe('hidden')

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.body.style.overflow).toBe('')
  })
})
