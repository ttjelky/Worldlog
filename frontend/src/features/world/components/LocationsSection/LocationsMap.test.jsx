// @vitest-environment jsdom
globalThis.IS_REACT_ACT_ENVIRONMENT = true
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor, within, cleanup } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import api from '../../../../api'
import ExpandableCard from '../shared/ExpandableCard'
import FeedbackProvider from '../../../../shared/feedback/FeedbackProvider'
import UndoProvider from '../../../../shared/undo/UndoProvider'
import LocationsSection from './LocationsSection'

vi.mock('../../../../api', () => ({
  default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}))

const place = (id, name, x, z, extra = {}) => ({
  id,
  name,
  x,
  y: 64,
  z,
  category: 'base',
  dimension: 'overworld',
  screenshots: [],
  ...extra,
})

async function openMap(userRole = 'owner') {
  const lists = {
    '/locations/': [
      place(1, 'База', 0, 0),
      place(2, 'Маяк', 900, 0),
      place(3, 'Фортеця', 40, 40, { dimension: 'nether' }),
    ],
  }
  api.get.mockImplementation((url) =>
    Promise.resolve({ data: Object.entries(lists).find(([end]) => url.endsWith(end))?.[1] ?? [] }),
  )
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <MemoryRouter>
      <QueryClientProvider client={qc}>
        <FeedbackProvider>
          <UndoProvider>
            <ExpandableCard size="section" showExpandBtn={false}>
              <LocationsSection worldId="1" accent="#a33" userRole={userRole} />
            </ExpandableCard>
          </UndoProvider>
        </FeedbackProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  )
  await screen.findAllByText('База')
  fireEvent.click(screen.getByRole('button', { name: 'Мапа світу' }))
  await screen.findByRole('application')
  return within(screen.getByRole('dialog'))
}

describe('Мапа світу', () => {
  beforeEach(() => {
    localStorage.clear()
    // jsdom не рахує розмітку, а без розміру полотно не малюється
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1200)
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(800)
  })
  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
  })

  it('показує місця лише вибраного виміру', async () => {
    const dialog = await openMap()
    expect(dialog.getAllByRole('button', { name: /^База/ }).length).toBeGreaterThan(0)
    expect(dialog.queryByRole('button', { name: /^Фортеця/ })).toBeNull()
    fireEvent.click(dialog.getByRole('button', { name: 'Незер' }))
    expect((await dialog.findAllByRole('button', { name: /^Фортеця/ })).length).toBeGreaterThan(0)
    expect(dialog.queryByRole('button', { name: /^Маяк, / })).toBeNull()
  })

  it('знаходить точку за координатами й відкриває там форму', async () => {
    const dialog = await openMap()
    fireEvent.change(dialog.getByLabelText('Знайти на мапі'), { target: { value: '500 -200' } })
    fireEvent.click(dialog.getByRole('button', { name: /^Перейти до/ }))
    fireEvent.click(await dialog.findByRole('button', { name: 'Нова локація тут' }))
    expect((await dialog.findByLabelText('Координата X')).value).toBe('500')
    expect(dialog.getByLabelText('Координата Z').value).toBe('-200')
    // Скасування повертає на мапу, а не в список
    fireEvent.click(dialog.getByRole('button', { name: 'Скасувати' }))
    await waitFor(() => expect(screen.getByRole('application')).toBeTruthy())
  })

  it('глядач міряє відстані, але не створює локацій', async () => {
    const dialog = await openMap('viewer')
    expect(dialog.getByRole('button', { name: 'Лінійка' })).toBeTruthy()
    fireEvent.change(dialog.getByLabelText('Знайти на мапі'), { target: { value: '500 -200' } })
    fireEvent.click(dialog.getByRole('button', { name: /^Перейти до/ }))
    expect(await dialog.findByRole('button', { name: 'Виміряти звідси' })).toBeTruthy()
    expect(dialog.queryByRole('button', { name: 'Нова локація тут' })).toBeNull()
  })
})
