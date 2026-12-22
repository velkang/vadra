import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import App from './App'
import { FakeWallet } from './wallet/FakeWallet'

function renderAt(path: string) {
  window.history.replaceState({}, '', path)
  return render(<App wallet={new FakeWallet()} />)
}

describe('application routes', () => {
  it.each([
    ['/', 'A clear crossing for shielded ZEC.'],
    ['/pay', 'Pay from your shielded balance.'],
    ['/request', 'Request an exact USDT payment.'],
    ['/r', 'A verifiable payment record.'],
  ])('renders %s directly', (path, heading) => {
    renderAt(path)
    expect(screen.getByRole('heading', { name: heading, level: 1 })).toBeVisible()
  })

  it('rejects invalid pay-link query parameters without rendering payment details', () => {
    renderAt('/pay?to=0x123&usdt=5&note=test')
    expect(screen.queryByText('0x123')).not.toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('valid BSC address')
    expect(screen.queryByText('NEAR 1Click')).not.toBeInTheDocument()
  })

  it('rejects an invalid receipt query without showing tracking stages', () => {
    renderAt('/r?d=deposit&g=gas')
    expect(screen.getByRole('alert')).toHaveTextContent('needs a valid Zcash deposit address')
    expect(screen.queryByText('NEAR 1Click')).not.toBeInTheDocument()
  })

  it('navigates to the request screen', async () => {
    const user = userEvent.setup()
    renderAt('/')
    await user.click(screen.getByRole('link', { name: 'Request a payment' }))
    expect(
      screen.getByRole('heading', { name: 'Request an exact USDT payment.' }),
    ).toBeVisible()
  })

  it('returns home from the request screen', async () => {
    const user = userEvent.setup()
    renderAt('/request')
    await user.click(screen.getByRole('link', { name: 'Vadra' }))
    expect(
      screen.getByRole('heading', { name: 'A clear crossing for shielded ZEC.' }),
    ).toBeVisible()
  })

  it('renders an intentional not-found route and returns home', async () => {
    const user = userEvent.setup()
    renderAt('/missing')
    expect(screen.getByText('This page does not exist.')).toBeVisible()
    await user.click(screen.getByRole('link', { name: 'Go home' }))
    expect(
      screen.getByRole('heading', { name: 'A clear crossing for shielded ZEC.' }),
    ).toBeVisible()
  })
})

describe('payment shell', () => {
  it('shows the three progress stages and exact privacy copy', () => {
    renderAt('/')
    expect(screen.getByText('Zcash payment')).toBeVisible()
    expect(screen.getByText('NEAR 1Click')).toBeVisible()
    expect(screen.getByText('BNB Chain payout')).toBeVisible()
    expect(
      screen.getByText(
        "Your shielded balance, and your other payments inside Zcash's shielded pool.",
      ),
    ).toBeVisible()
    expect(
      screen.getByText(
        'Your shielded Zcash address. It is published as the refund address, even if nothing is refunded, and can link your payments to each other. Also public: the amount and time on both chains, the BSC recipient, and that NEAR Intents paid it. Amount and timing can link the two sides; round amounts help.',
      ),
    ).toBeVisible()
  })

  it('does not show fake connected or successful payment states', async () => {
    renderAt('/')
    expect(await screen.findByText('Noir Wallet is ready.')).toBeVisible()
    expect(screen.queryByText('Noir connected')).not.toBeInTheDocument()
    expect(screen.queryByText('Paid from shielded funds ✓')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Pay with Noir' })).not.toBeInTheDocument()
  })
})
