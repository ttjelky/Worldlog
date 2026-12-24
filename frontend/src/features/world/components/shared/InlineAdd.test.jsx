// @vitest-environment jsdom
globalThis.IS_REACT_ACT_ENVIRONMENT = true
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import ExpandableCard from './ExpandableCard'
import InlineAdd from './InlineAdd'

const type = (value) => {
  const input = screen.getByLabelText('Нова річ')
  input.focus()
  fireEvent.change(input, { target: { value } })
  return input
}

function setup(props) {
  const onAdd = vi.fn()
  render(<InlineAdd label="Нова річ" onAdd={onAdd} {...props} />)
  return onAdd
}

describe('InlineAdd', () => {
  afterEach(() => cleanup())

  it('adds on Enter, clears the row and keeps the focus for the next item', () => {
    const onAdd = vi.fn((_values, done) => done())
    setup({ onAdd })
    const input = type('  Перша   річ ')
    fireEvent.submit(input.closest('form'))
    expect(onAdd).toHaveBeenCalledWith({ title: 'Перша річ' }, expect.any(Function))
    expect(input.value).toBe('')
    expect(document.activeElement).toBe(input)
  })

  it('keeps the text until it is really saved', () => {
    const onAdd = setup()
    const input = type('Річ')
    fireEvent.pointerDown(document.body)
    expect(onAdd).toHaveBeenCalledWith({ title: 'Річ' }, expect.any(Function))
    expect(input.value).toBe('Річ')
  })

  it('never adds an empty title', () => {
    const onAdd = setup()
    const input = type('   ')
    fireEvent.submit(input.closest('form'))
    fireEvent.pointerDown(document.body)
    expect(onAdd).not.toHaveBeenCalled()
  })

  it('cancels with Escape without closing the window around it', () => {
    const onAdd = vi.fn()
    render(
      <ExpandableCard expandedContent={<InlineAdd label="Нова річ" onAdd={onAdd} />}>
        <p>Картка</p>
      </ExpandableCard>,
    )
    fireEvent.click(screen.getByLabelText('Розгорнути картку'))
    const input = type('Річ')
    fireEvent.keyDown(input, { key: 'Escape' })
    expect(input.value).toBe('')
    expect(screen.getByRole('dialog')).toBeTruthy()
    fireEvent.pointerDown(document.body)
    expect(onAdd).not.toHaveBeenCalled()
  })
})
