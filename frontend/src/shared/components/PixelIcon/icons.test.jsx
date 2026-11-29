// @vitest-environment jsdom
globalThis.IS_REACT_ACT_ENVIRONMENT = true
import { describe, it, expect } from 'vitest'
import { render } from '@testing-library/react'
import { GLYPHS, GRID } from './glyphs'
import { glyphToPath } from './PixelIcon'
import * as icons from './icons'

describe('pixel glyphs', () => {
  it('every glyph is a strict 16×16 grid of "#" and "."', () => {
    for (const [name, rows] of Object.entries(GLYPHS)) {
      expect(rows.length, `${name}: rows`).toBe(GRID)
      rows.forEach((row, i) => {
        expect(row.length, `${name}: row ${i} width`).toBe(GRID)
        expect(/^[#.]+$/.test(row), `${name}: row ${i} chars`).toBe(true)
      })
      expect(rows.join('').includes('#'), `${name}: not empty`).toBe(true)
    }
  })

  it('merges horizontal runs into rectangles', () => {
    expect(glyphToPath(['.##.#'])).toBe('M1 0h2v1h-2zM4 0h1v1h-1z')
  })

  it('renders every exported icon as an svg with a path', () => {
    for (const [name, Icon] of Object.entries(icons)) {
      const { container, unmount } = render(<Icon fontSize="small" />)
      const svg = container.querySelector('svg')
      expect(svg, name).not.toBeNull()
      expect(svg.getAttribute('viewBox')).toBe(`0 0 ${GRID} ${GRID}`)
      expect(svg.querySelector('path')?.getAttribute('d')?.length, name).toBeGreaterThan(0)
      unmount()
    }
  })
})
