// @vitest-environment jsdom
globalThis.IS_REACT_ACT_ENVIRONMENT = true
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ExpandableCardContext } from './expandableCardContext'
import { LocationViewerContext, useLocationViewer } from './locationViewerContext'

function Link() {
  const { openLocation } = useLocationViewer()
  return (
    <button type="button" onClick={() => openLocation({ id: 7 })}>
      Маяк
    </button>
  )
}

function setup({ modal, opened, guard = (action) => action() }) {
  const show = vi.fn(() => opened)
  const close = vi.fn()
  render(
    <LocationViewerContext.Provider value={{ openLocation: show }}>
      <ExpandableCardContext.Provider value={{ modal, close, guard }}>
        <Link />
      </ExpandableCardContext.Provider>
    </LocationViewerContext.Provider>,
  )
  fireEvent.click(screen.getByText('Маяк'))
  return { show, close }
}

describe('useLocationViewer', () => {
  afterEach(() => cleanup())

  it('закриває вікно, з якого переходять до локації', () => {
    const { show, close } = setup({ modal: true, opened: true })
    expect(show).toHaveBeenCalledWith({ id: 7 })
    expect(close).toHaveBeenCalled()
  })

  it('лишає вікно, коли локація показується поверх нього', () => {
    const { close } = setup({ modal: true, opened: false })
    expect(close).not.toHaveBeenCalled()
  })

  it('чекає на відповідь про незбережені зміни', () => {
    const { show, close } = setup({ modal: true, opened: true, guard: () => {} })
    expect(show).not.toHaveBeenCalled()
    expect(close).not.toHaveBeenCalled()
  })
})
