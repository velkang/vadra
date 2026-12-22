import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { QuoteResponse } from '../../payments/oneClick'
import type { PaymentServices } from '../../payments/usePaymentController'
import { FakeWallet } from '../../wallet/FakeWallet'
import { WalletProvider } from '../../wallet/WalletProvider'
import { LinkPaymentPanel } from './LinkPaymentPanel'

const details = {
  recipient: '0x1234567890AbcdEF1234567890aBcdef12345678',
  amount: '5',
  note: 'Invoice <img src=x onerror=alert(1)>',
}
const quote: QuoteResponse = {
  quote: {
    amountInFormatted: '0.00752311',
    amountOutFormatted: '5',
    timeEstimate: 120,
    refundFee: '32000',
    withdrawFee: '10000000000000000',
    depositAddress: 't1testdepositaddress',
  },
  quoteRequest: {} as QuoteResponse['quoteRequest'],
}

function renderPanel(wallet = new FakeWallet(), quoteFetcher = vi.fn().mockResolvedValue(quote), services?: Partial<PaymentServices>) {
  wallet.restoreResult = true
  render(<WalletProvider wallet={wallet}><LinkPaymentPanel details={details} quoteFetcher={quoteFetcher} paymentServices={services} /></WalletProvider>)
  return { wallet, quoteFetcher }
}

describe('LinkPaymentPanel', () => {
  it('quotes the exact requested USDT with gas unticked and renders note markup as text', async () => {
    const user = userEvent.setup()
    const { quoteFetcher } = renderPanel()
    await screen.findByText('Noir connected')
    expect(screen.getByText("Your shielded balance, and your other payments inside Zcash's shielded pool.")).toBeVisible()
    expect(screen.getByText('Your shielded Zcash address. It is published as the refund address, even if nothing is refunded, and can link your payments to each other. Also public: the amount and time on both chains, the BSC recipient, and that NEAR Intents paid it. Amount and timing can link the two sides; round amounts help.')).toBeVisible()
    expect(screen.getByRole('checkbox')).not.toBeChecked()
    expect(screen.getByText(/Invoice <img/)).toBeVisible()
    expect(document.querySelector('img')).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Get dry quote' }))

    expect(await screen.findByText('0.00752311 ZEC')).toBeVisible()
    expect(screen.getAllByText('5 USDT').length).toBeGreaterThan(0)
    expect(quoteFetcher).toHaveBeenCalledWith(expect.objectContaining({
      dry: true,
      swapType: 'EXACT_OUTPUT',
      amount: '5000000000000000000',
      recipient: details.recipient,
      refundTo: 'u1testshieldedaddress',
    }))
    expect(screen.getByText('About 2 min')).toBeVisible()
  })

  it('blocks a quote that exceeds the Shield balance', async () => {
    const user = userEvent.setup()
    const wallet = new FakeWallet()
    wallet.shieldBalance = '0.007'
    renderPanel(wallet)
    await screen.findByText('Noir connected')
    await user.click(screen.getByRole('button', { name: 'Get dry quote' }))
    expect(await screen.findByText(/Shield balance is too low/)).toBeVisible()
    expect(screen.getByRole('button', { name: 'Pay with Noir' })).toBeDisabled()
  })

  it('uses a fresh exact-output live quote and verifies the exact payout', async () => {
    const user = userEvent.setup()
    const wallet = new FakeWallet()
    const depositSubmitter = vi.fn().mockResolvedValue(undefined)
    const statusFetcher = vi.fn().mockResolvedValue({
      status: 'SUCCESS', updatedAt: new Date().toISOString(), destinationChainTxHash: `0x${'a'.repeat(64)}`,
    })
    const payoutReader = vi.fn().mockResolvedValue({ txHash: `0x${'a'.repeat(64)}`, amount: '5', amountBaseUnits: '5000000000000000000' })
    const zcashReader = vi.fn().mockResolvedValue({ inputCount: 0, shieldedValueDelta: -756000 })
    const { quoteFetcher } = renderPanel(wallet, vi.fn().mockResolvedValue(quote), {
      depositSubmitter, statusFetcher, payoutReader, zcashReader, pollIntervalMs: 60_000,
    })
    await screen.findByText('Noir connected')
    await user.click(screen.getByRole('button', { name: 'Get dry quote' }))
    await user.click(await screen.findByRole('button', { name: 'Pay with Noir' }))
    expect(screen.getByRole('dialog')).toHaveTextContent('They receive, exactly5 USDT')
    await user.click(screen.getByRole('button', { name: 'Get live quote and continue' }))

    expect(await screen.findByText('5 USDT payout verified on BNB Chain ✓')).toBeVisible()
    expect(screen.getByText("Your shielded balance, and your other payments inside Zcash's shielded pool.")).toBeVisible()
    expect(screen.getByText('Your shielded Zcash address. It is published as the refund address, even if nothing is refunded, and can link your payments to each other. Also public: the amount and time on both chains, the BSC recipient, and that NEAR Intents paid it. Amount and timing can link the two sides; round amounts help.')).toBeVisible()
    expect(quoteFetcher).toHaveBeenLastCalledWith(expect.objectContaining({ dry: false, swapType: 'EXACT_OUTPUT' }))
    expect(wallet.sentRequests).toEqual([{ to: 't1testdepositaddress', amount: '0.00752311' }])
    expect(depositSubmitter).toHaveBeenCalledWith('t1testdepositaddress', 'fake-zcash-transaction')
    expect(payoutReader).toHaveBeenCalledWith(`0x${'a'.repeat(64)}`, details.recipient)
  })

  it('uses the same verified on-chain refund details as self-payment mode', async () => {
    const user = userEvent.setup()
    const refundHash = 'ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff'
    const zcashReader = vi.fn()
      .mockResolvedValueOnce({ inputCount: 0, shieldedValueDelta: -756_000 })
      .mockResolvedValueOnce({ inputCount: 2, shieldedValueDelta: 475_000 })
    renderPanel(new FakeWallet(), vi.fn().mockResolvedValue(quote), {
      depositSubmitter: vi.fn().mockResolvedValue(undefined),
      statusFetcher: vi.fn().mockResolvedValue({
        status: 'REFUNDED', updatedAt: new Date().toISOString(), destinationChainTxHash: refundHash,
      }),
      zcashReader,
      pollIntervalMs: 60_000,
    })
    await screen.findByText('Noir connected')
    await user.click(screen.getByRole('button', { name: 'Get dry quote' }))
    await user.click(await screen.findByRole('button', { name: 'Pay with Noir' }))
    await user.click(screen.getByRole('button', { name: 'Get live quote and continue' }))

    expect(await screen.findByText('Refunded to your shielded balance: 0.00475 ZEC')).toBeVisible()
    expect(screen.getByText(`Zcash refund transaction: ${refundHash}`)).toBeVisible()
    expect(screen.getByText('Your shielded Zcash address. It is published as the refund address, even if nothing is refunded, and can link your payments to each other. Also public: the amount and time on both chains, the BSC recipient, and that NEAR Intents paid it. Amount and timing can link the two sides; round amounts help.')).toBeVisible()
  })
})
