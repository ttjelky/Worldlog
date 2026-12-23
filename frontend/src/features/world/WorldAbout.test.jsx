// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import WorldAbout from './WorldAbout'

const notify = vi.fn()
vi.mock('../../shared/feedback/feedbackContext', () => ({ useFeedback: () => ({ notify }) }))

describe('WorldAbout', () => {
  it('shows filled details on click and copies the seed', async () => {
    const writeText = vi.fn().mockResolvedValue()
    Object.assign(navigator, { clipboard: { writeText } })
    render(<WorldAbout world={{ seed: '-417', owner_username: 'Jelky', is_public: false }} />)
    expect(screen.queryByText('-417')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Про світ' }))
    expect(screen.getByText('Приватний')).toBeTruthy()
    expect(screen.queryByText('Сервер')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Скопіювати: Сід' }))
    expect(writeText).toHaveBeenCalledWith('-417')
    await vi.waitFor(() => expect(notify).toHaveBeenCalledWith('Сід скопійовано'))
  })
})
