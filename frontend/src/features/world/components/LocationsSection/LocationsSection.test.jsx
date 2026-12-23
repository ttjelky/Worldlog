// @vitest-environment jsdom
globalThis.IS_REACT_ACT_ENVIRONMENT = true
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor, within, cleanup } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import api from '../../../../api'
import { parseMinecraftCoords } from '../../../../shared/utils/minecraft'
import { stockLocationFor } from '../../../../shared/stockImages'
import ExpandableCard from '../shared/ExpandableCard'
import FeedbackProvider from '../../../../shared/feedback/FeedbackProvider'
import UndoProvider from '../../../../shared/undo/UndoProvider'
import LocationsSection from './LocationsSection'

vi.mock('../../../../api', () => ({
  default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}))

const mockObjectUrl = vi.fn(() => 'blob:mock-url')
const mockRevokeObjectUrl = vi.fn()

function mockApi(locations = []) {
  api.get.mockImplementation(() => Promise.resolve({ data: locations }))
  api.post.mockResolvedValue({ data: { id: 5 } })
  api.patch.mockResolvedValue({ data: { id: 1 } })
}

// Поля, крім назви, відкриваються кнопками «+ Координати», «+ Фото»…
const openField = async (name) => fireEvent.click(await screen.findByRole('button', { name }))

function setup({ userRole = 'owner', locations = [] } = {}) {
  mockApi(locations)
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
}

describe('parseMinecraftCoords', () => {
  it('parses F3+C execute tp command with dimension', () => {
    expect(
      parseMinecraftCoords('/execute in minecraft:the_nether run tp @s 120.45 64.1 -350.9 0 0'),
    ).toEqual({ x: 120, y: 64, z: -351, dimension: 'nether' })
  })

  it('parses plain triple and labeled coordinates', () => {
    expect(parseMinecraftCoords('120 64 -350')).toEqual({ x: 120, y: 64, z: -350 })
    expect(parseMinecraftCoords('X: -10, Y: 70, Z: 25')).toEqual({ x: -10, y: 70, z: 25 })
    expect(parseMinecraftCoords('not coords')).toBeNull()
  })
})

describe('stockLocationFor', () => {
  it('returns local Minecraft concept art paths', () => {
    const url = stockLocationFor('town', 42, 'overworld')
    expect(url).toMatch(/^\/location-covers\/.*\.jpg$/)
    expect(stockLocationFor('other', 1, 'nether')).toBe('/location-covers/nether-fortress.jpg')
  })
})

describe('LocationsSection editor & flows', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    globalThis.URL.createObjectURL = mockObjectUrl
    globalThis.URL.revokeObjectURL = mockRevokeObjectUrl
  })
  afterEach(() => cleanup())

  it('creates a location with plain input, default Y=64, and closes cleanly', async () => {
    setup()
    fireEvent.click(screen.getByLabelText('Розгорнути картку'))
    const dialog = await screen.findByRole('dialog')

    fireEvent.click(within(dialog).getByRole('button', { name: 'Нова локація' }))
    const nameInput = await screen.findByLabelText('Назва локації')
    expect(nameInput.tagName).toBe('INPUT')
    fireEvent.change(nameInput, { target: { value: 'Печера' } })

    fireEvent.click(screen.getByRole('button', { name: 'Створити' }))
    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/worlds/1/locations/', {
        name: 'Печера',
        description: '',
        category: 'other',
        dimension: 'overworld',
        x: 0,
        y: 64,
        z: 0,
      })
    })
  })

  it('supports Smart Paste of F3+C coordinates and shows live portal preview', async () => {
    setup()
    fireEvent.click(screen.getByRole('button', { name: 'Нова локація' }))
    await openField('Координати')
    const xInput = await screen.findByLabelText('Координата X')

    fireEvent.paste(xInput, {
      clipboardData: {
        getData: () => '/execute in minecraft:the_nether run tp @s 16.2 70.0 -32.4 0 0',
      },
    })

    expect(screen.getByLabelText('Координата X').value).toBe('16')
    expect(screen.getByLabelText('Координата Y').value).toBe('70')
    expect(screen.getByLabelText('Координата Z').value).toBe('-32')
    expect(screen.getByRole('button', { name: 'Незер' }).getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByText('128 / 70 / -256')).toBeTruthy()
  })

  it('does not submit form when pressing Enter in Z coordinate', async () => {
    setup()
    fireEvent.click(screen.getByRole('button', { name: 'Нова локація' }))
    const nameInput = await screen.findByLabelText('Назва локації')
    fireEvent.change(nameInput, { target: { value: 'База' } })

    await openField('Координати')
    const zInput = screen.getByLabelText('Координата Z')
    fireEvent.keyDown(zInput, { key: 'Enter' })

    expect(api.post).not.toHaveBeenCalled()
  })

  it('validates out-of-bounds coordinates inline and disables submit', async () => {
    setup()
    fireEvent.click(screen.getByRole('button', { name: 'Нова локація' }))
    fireEvent.change(await screen.findByLabelText('Назва локації'), { target: { value: 'Край' } })
    await openField('Координати')
    fireEvent.change(screen.getByLabelText('Координата X'), { target: { value: '40000000' } })

    expect(screen.getByRole('alert').textContent).toContain('±30 000 000')
    expect(screen.getByRole('button', { name: 'Створити' }).disabled).toBe(true)
  })

  it('closes creation modal even if photo upload fails after location creation (prevents duplicates)', async () => {
    setup()
    api.post
      .mockResolvedValueOnce({ data: { id: 99 } })
      .mockRejectedValueOnce({ response: { data: { detail: 'Upload failed' } } })

    fireEvent.click(screen.getByRole('button', { name: 'Нова локація' }))
    fireEvent.change(await screen.findByLabelText('Назва локації'), { target: { value: 'Форт' } })

    await openField('Фото')
    const fileInput = screen.getByLabelText('Обрати фото')
    const file = new File(['img'], 'shot.png', { type: 'image/png' })
    fireEvent.change(fileInput, { target: { files: [file] } })

    fireEvent.click(screen.getByRole('button', { name: 'Створити' }))

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledTimes(2)
    })
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Створити' })).toBeNull()
    })
  })

  it('asks for confirmation before discarding unsaved changes', async () => {
    setup()
    fireEvent.click(screen.getByRole('button', { name: 'Нова локація' }))
    fireEvent.change(await screen.findByLabelText('Назва локації'), {
      target: { value: 'Чернетка' },
    })

    fireEvent.click(screen.getByRole('button', { name: 'Скасувати' }))
    expect(screen.getByText(/Є незбережені зміни/)).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Залишитись' }))
    expect(screen.queryByText(/Є незбережені зміни/)).toBeNull()
    expect(screen.getByLabelText('Назва локації').value).toBe('Чернетка')
  })

  it('hides create/edit/delete controls for viewer role', async () => {
    setup({
      userRole: 'viewer',
      locations: [
        {
          id: 1,
          name: 'Спавн',
          description: '',
          x: 0,
          y: 64,
          z: 0,
          category: 'base',
          dimension: 'overworld',
          screenshots: [],
        },
      ],
    })

    expect(await screen.findByText('Спавн')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Нова локація' })).toBeNull()
    expect(screen.queryByLabelText('Редагувати локацію')).toBeNull()
    expect(screen.queryByLabelText('Видалити локацію')).toBeNull()
  })
})
