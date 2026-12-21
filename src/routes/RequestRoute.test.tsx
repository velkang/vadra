import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { RequestRoute } from './RequestRoute'

const recipient = '0x1234567890AbcdEF1234567890aBcdef12345678'

describe('RequestRoute', () => {
  it('creates, displays, copies, and encodes an exact-USDT payment link as a QR code', async () => {
    const user = userEvent.setup()
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    render(<RequestRoute />)
    await user.type(screen.getByLabelText('Your BSC address'), recipient)
    await user.clear(screen.getByLabelText(/^Exact USDT amount/))
    await user.type(screen.getByLabelText(/^Exact USDT amount/), '5.000')
    await user.type(screen.getByLabelText(/^Optional note/), 'Invoice <b>#7</b> & lunch')
    await user.click(screen.getByRole('button', { name: 'Create payment link' }))

    const link = `http://localhost:3000/pay?to=${recipient}&usdt=5&${new URLSearchParams({ note: 'Invoice <b>#7</b> & lunch' })}`
    expect(screen.getByText(link)).toBeVisible()
    expect(screen.getByRole('img', { name: 'Payment link QR code' })).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Copy payment link' }))
    expect(writeText).toHaveBeenCalledWith(link)
    expect(await screen.findByText('Payment link copied.')).toBeVisible()
  })

  it('shows amount, note, and address validation without creating a link', async () => {
    const user = userEvent.setup()
    render(<RequestRoute />)
    await user.type(screen.getByLabelText('Your BSC address'), '0x123')
    await user.clear(screen.getByLabelText(/^Exact USDT amount/))
    await user.type(screen.getByLabelText(/^Exact USDT amount/), '0')
    await user.click(screen.getByRole('button', { name: 'Create payment link' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('valid BSC address')

    await user.clear(screen.getByLabelText('Your BSC address'))
    await user.type(screen.getByLabelText('Your BSC address'), recipient)
    await user.click(screen.getByRole('button', { name: 'Create payment link' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('greater than zero')

    await user.clear(screen.getByLabelText(/^Exact USDT amount/))
    await user.type(screen.getByLabelText(/^Exact USDT amount/), '10001')
    await user.click(screen.getByRole('button', { name: 'Create payment link' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('maximum request is 10,000 USDT')
    expect(screen.queryByRole('img', { name: 'Payment link QR code' })).not.toBeInTheDocument()
  })
})
