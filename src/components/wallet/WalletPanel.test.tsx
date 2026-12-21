import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { FakeWallet } from '../../wallet/FakeWallet'
import { WalletProvider } from '../../wallet/WalletProvider'
import { WalletPanel } from './WalletPanel'

function renderWallet(
  wallet: FakeWallet,
  pageProtocol = 'https:',
  timeouts: { connectionTimeoutMs?: number; balanceTimeoutMs?: number } = {},
) {
  return render(
    <WalletProvider wallet={wallet} pageProtocol={pageProtocol} {...timeouts}>
      <WalletPanel />
    </WalletProvider>,
  )
}

describe('WalletPanel', () => {
  it('connects Noir and displays the Shield balance', async () => {
    const user = userEvent.setup()
    const wallet = new FakeWallet()
    wallet.shieldBalance = '0.12345678'
    renderWallet(wallet)

    await user.click(await screen.findByRole('button', { name: 'Connect Noir' }))
    expect(await screen.findByText('Noir connected')).toBeVisible()
    expect(screen.getByLabelText('Shield balance')).toHaveTextContent(
      '0.12345678 ZEC',
    )
    expect(screen.getByText('Shield account u1testshield…')).toBeVisible()
  })

  it('restores an approved Noir session without requesting approval again', async () => {
    const wallet = new FakeWallet()
    wallet.restoreResult = true
    const connectSpy = vi.spyOn(wallet, 'connect')
    const restoreSpy = vi.spyOn(wallet, 'restore')
    renderWallet(wallet)

    expect(await screen.findByText('Noir connected')).toBeVisible()
    expect(screen.getByLabelText('Shield balance')).toHaveTextContent('0.125 ZEC')
    expect(restoreSpy).toHaveBeenCalledOnce()
    expect(connectSpy).not.toHaveBeenCalled()
  })

  it('shows a successful connection while the Shield balance is pending', async () => {
    const user = userEvent.setup()
    const wallet = new FakeWallet()
    let resolveBalance!: (balance: string) => void
    wallet.balanceRequest = () =>
      new Promise<string>((resolve) => {
        resolveBalance = resolve
      })
    renderWallet(wallet)

    await user.click(await screen.findByRole('button', { name: 'Connect Noir' }))
    expect(await screen.findByText('Noir connected')).toBeVisible()
    expect(screen.getByText('Reading Shield balance…')).toBeVisible()
    expect(screen.queryByText('Connecting to Noir Wallet…')).not.toBeInTheDocument()

    resolveBalance('0.5')
    expect(await screen.findByLabelText('Shield balance')).toHaveTextContent('0.5 ZEC')
  })

  it('times out an unresolved Shield balance request and offers a retry', async () => {
    const user = userEvent.setup()
    const wallet = new FakeWallet()
    wallet.balanceRequest = () => new Promise<string>(() => {})
    renderWallet(wallet, 'https:', { balanceTimeoutMs: 10 })

    await user.click(await screen.findByRole('button', { name: 'Connect Noir' }))
    expect(
      await screen.findByText(
        'Noir connected, but the Shield balance request timed out. Try again.',
      ),
    ).toBeVisible()
    expect(screen.getByRole('button', { name: 'Try again' })).toBeVisible()
    expect(screen.queryByLabelText('Shield balance')).not.toBeInTheDocument()
  })

  it('times out an unresolved connection request and offers reconnection', async () => {
    const user = userEvent.setup()
    const wallet = new FakeWallet()
    wallet.connectRequest = () => new Promise<void>(() => {})
    renderWallet(wallet, 'https:', { connectionTimeoutMs: 10 })

    await user.click(await screen.findByRole('button', { name: 'Connect Noir' }))
    expect(
      await screen.findByText(
        'Noir did not respond to the connection request. Check the extension, then try again.',
      ),
    ).toBeVisible()
    expect(screen.getByRole('button', { name: 'Reconnect Noir' })).toBeVisible()
  })

  it('shows installation steps when Noir is missing', async () => {
    const wallet = new FakeWallet()
    wallet.detected = false
    renderWallet(wallet)

    expect(await screen.findByRole('link', { name: 'Install Noir Wallet' })).toHaveAttribute(
      'href',
      'https://zknoir.com',
    )
    expect(
      screen.getByText('Install Noir Wallet for Chrome, then reopen this page.'),
    ).toBeVisible()
  })

  it('shows unlock steps when connection is rejected or locked', async () => {
    const user = userEvent.setup()
    const wallet = new FakeWallet()
    wallet.connectError = new Error('locked')
    renderWallet(wallet)

    await user.click(await screen.findByRole('button', { name: 'Connect Noir' }))
    expect(
      await screen.findByText(
        'Unlock Noir Wallet and approve the connection, then try again.',
      ),
    ).toBeVisible()
    expect(screen.getByRole('button', { name: 'Reconnect Noir' })).toBeVisible()
  })

  it('blocks payment without a u1 shielded address', async () => {
    const user = userEvent.setup()
    const wallet = new FakeWallet()
    wallet.shieldedAddress = null
    renderWallet(wallet)

    await user.click(await screen.findByRole('button', { name: 'Connect Noir' }))
    expect(
      await screen.findByText('Open the Shield account in Noir and reconnect.'),
    ).toBeVisible()
    expect(screen.getByText('Payment is blocked without a u1 address.')).toBeVisible()
  })

  it('shows the https instruction on file protocol', async () => {
    renderWallet(new FakeWallet(), 'file:')
    expect(
      await screen.findByText('Open this page over https, then reconnect Noir.'),
    ).toBeVisible()
    expect(screen.getByRole('button', { name: 'Check again' })).toBeVisible()
  })

  it('shows a detection failure and retries detection', async () => {
    const user = userEvent.setup()
    const wallet = new FakeWallet()
    const detectSpy = vi.spyOn(wallet, 'detect')
    wallet.detectionError = new Error('detection failed')
    renderWallet(wallet)

    expect(
      await screen.findByText('Noir could not be detected. Reload the page and try again.'),
    ).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(detectSpy).toHaveBeenCalledTimes(2)
  })

  it('shows a balance-read failure without displaying a balance', async () => {
    const user = userEvent.setup()
    const wallet = new FakeWallet()
    wallet.balanceError = new Error('balance unavailable')
    renderWallet(wallet)

    await user.click(await screen.findByRole('button', { name: 'Connect Noir' }))
    expect(
      await screen.findByText(
        'Noir connected, but the Shield balance could not be read. Try again.',
      ),
    ).toBeVisible()
    expect(screen.queryByLabelText('Shield balance')).not.toBeInTheDocument()
  })
})
