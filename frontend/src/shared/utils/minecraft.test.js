import { describe, expect, it } from 'vitest'
import { formatTpCommand, toNetherCoords, toOverworldCoords } from './minecraft'

describe('minecraft utilities', () => {
  it('converts Overworld coordinates to Nether (floor / 8)', () => {
    expect(toNetherCoords(800, 64, -160)).toEqual({ x: 100, y: 64, z: -20 })
    expect(toNetherCoords(-1, 70, 7)).toEqual({ x: -1, y: 70, z: 0 })
  })

  it('converts Nether coordinates to Overworld (* 8)', () => {
    expect(toOverworldCoords(100, 64, -20)).toEqual({ x: 800, y: 64, z: -160 })
  })

  it('formats /tp command cleanly', () => {
    expect(formatTpCommand(120, 64, -350)).toBe('/tp @p 120 64 -350')
    expect(formatTpCommand(10, 64, 20, 'Steve')).toBe('/tp Steve 10 64 20')
  })
})
