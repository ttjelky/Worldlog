import { describe, expect, it } from 'vitest'
import { avatarColor } from './avatarColor'

describe('avatarColor', () => {
  it('дає колір кожному імені й не змінює його', () => {
    for (const name of ['', 'Lisova', 'Mira_S', 'Оксана', 'a'.repeat(150)]) {
      expect(avatarColor(name)).toMatch(/^#[0-9A-F]{6}$/)
      expect(avatarColor(name)).toBe(avatarColor(name))
    }
  })

  it('розподіляє гравців по різних кольорах', () => {
    const colors = new Set(Array.from({ length: 200 }, (_, i) => avatarColor(`player${i}`)))
    expect(colors.size).toBe(10)
  })
})
