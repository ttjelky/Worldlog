// @vitest-environment jsdom
globalThis.IS_REACT_ACT_ENVIRONMENT = true
import { StrictMode } from 'react'
import { describe, it, expect, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import { segmentLocationText } from './locationSegments'
import ExpandableCard, { AutoOpen } from './ExpandableCard'
import { useExpandableCard } from './expandableCardContext'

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

describe('ExpandableCard mobile close and filters (A2)', () => {
  function Probe() {
    const { full, modal } = useExpandableCard()
    return (
      <div>
        <span>{modal ? 'MODAL' : 'CARD'}</span>
        {full && <span>FILTERS_VISIBLE</span>}
      </div>
    )
  }

  it('renders close button on mobile and enables full filters', () => {
    const origMatchMedia = window.matchMedia
    window.matchMedia = (q) => ({
      matches: q.includes('768px'),
      media: q,
      addEventListener: () => {},
      removeEventListener: () => {},
    })

    try {
      render(
        <ExpandableCard instant>
          <Probe />
        </ExpandableCard>,
      )

      fireEvent.click(screen.getByRole('button', { name: 'Розгорнути картку' }))
      expect(screen.getByRole('dialog')).not.toBeNull()
      expect(screen.getByText('FILTERS_VISIBLE')).not.toBeNull()
      expect(screen.queryByRole('button', { name: 'На весь екран' })).toBeNull()
      const closeBtn = screen.getByRole('button', { name: 'Закрити' })
      expect(closeBtn).not.toBeNull()

      fireEvent.click(closeBtn)
      expect(screen.queryByRole('dialog')).toBeNull()
      expect(document.body.style.overflow).toBe('')
    } finally {
      window.matchMedia = origMatchMedia
    }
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

  it('toggles fullscreen icon between expand and exit on desktop and hides close button', () => {
    const origMatchMedia = window.matchMedia
    window.matchMedia = () => ({
      matches: false,
      media: '',
      addEventListener: () => {},
      removeEventListener: () => {},
    })

    try {
      render(
        <ExpandableCard instant>
          <Probe />
        </ExpandableCard>,
      )

      fireEvent.click(screen.getByRole('button', { name: 'Розгорнути картку' }))
      const fullBtn = screen.getByRole('button', { name: 'На весь екран' })
      expect(screen.queryByRole('button', { name: 'Закрити' })).toBeNull()

      fireEvent.click(fullBtn)
      expect(screen.getByRole('button', { name: 'Згорнути з повного екрана' })).not.toBeNull()
      expect(screen.queryByRole('button', { name: 'Закрити' })).toBeNull()
    } finally {
      window.matchMedia = origMatchMedia
    }
  })
})
