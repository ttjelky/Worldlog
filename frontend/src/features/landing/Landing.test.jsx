// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import Landing from './Landing'
import { LAST_DAY, dayAt } from './dayPill'

const open = (onStart = vi.fn()) => {
  render(
    <MemoryRouter>
      <Landing onStart={onStart} />
    </MemoryRouter>,
  )
  return onStart
}

afterEach(cleanup)

describe('Landing', () => {
  it('кнопка старту запускає створення світу', () => {
    const onStart = open()
    fireEvent.click(screen.getAllByRole('button', { name: 'Створити світ' })[0])
    expect(onStart).toHaveBeenCalledOnce()
  })

  it('задачі можна відмічати', () => {
    open()
    const box = screen.getByRole('checkbox', { name: /Звести маяк/ })
    fireEvent.click(box)
    expect(box.checked).toBe(true)
  })

  it('посилання у вікі гортає книгу', () => {
    open()
    fireEvent.click(screen.getAllByRole('button', { name: /^Орден Маяка$/ })[0])
    expect(screen.getByRole('heading', { name: 'Орден Маяка' })).toBeTruthy()
  })

  it('дні йдуть від першого до останнього', () => {
    expect([dayAt(0), dayAt(1)]).toEqual([1, LAST_DAY])
  })
})
