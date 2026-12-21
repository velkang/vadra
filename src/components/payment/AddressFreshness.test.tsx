import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { AddressFreshness } from './AddressFreshness'

const address = '0xabCDEF1234567890ABcDEF1234567890aBCDeF12'

describe('AddressFreshness', () => {
  it('shows the fresh-address badge', async () => {
    render(<AddressFreshness address={address} reader={vi.fn().mockResolvedValue({ fresh: true })} />)
    expect(screen.getByText('Checking BSC address history…')).toBeVisible()
    expect(await screen.findByText('No history ✓')).toBeVisible()
  })

  it('warns about history without blocking the user', async () => {
    render(<AddressFreshness address={address} reader={vi.fn().mockResolvedValue({ fresh: false })} />)
    expect(await screen.findByText('Not a fresh address: this links your payment to its history. You may proceed.')).toBeVisible()
  })

  it('shows a non-blocking unavailable state on RPC failure', async () => {
    render(<AddressFreshness address={address} reader={vi.fn().mockRejectedValue(new Error('RPC unavailable'))} />)
    expect(await screen.findByText('Address history could not be checked. You can still proceed.')).toBeVisible()
    expect(screen.queryByText('No history ✓')).not.toBeInTheDocument()
  })

  it('does not query or render a badge for an incomplete address', () => {
    const reader = vi.fn()
    const { container } = render(<AddressFreshness address="0x123" reader={reader} />)
    expect(container).toBeEmptyDOMElement()
    expect(reader).not.toHaveBeenCalled()
  })
})
