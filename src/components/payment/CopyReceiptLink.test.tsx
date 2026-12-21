import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { CopyReceiptLink } from './CopyReceiptLink'

describe('CopyReceiptLink', () => {
  it('copies the complete receipt URL', async () => {
    const user = userEvent.setup()
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
    const url = 'https://vadra.pages.dev/r?d=t1111111111111111111111111111111111'
    render(<CopyReceiptLink url={url} />)

    await user.click(screen.getByRole('button', { name: 'Copy receipt link' }))
    expect(writeText).toHaveBeenCalledWith(url)
    expect(await screen.findByText('Receipt link copied.')).toBeVisible()
  })

  it('exposes the URL when clipboard access fails', async () => {
    const user = userEvent.setup()
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: vi.fn().mockRejectedValue(new Error('denied')) },
    })
    const url = 'https://vadra.pages.dev/r?d=t1111111111111111111111111111111111'
    render(<CopyReceiptLink url={url} />)

    await user.click(screen.getByRole('button', { name: 'Copy receipt link' }))
    expect(await screen.findByText(`Could not copy. Use this link: ${url}`)).toBeVisible()
  })
})
