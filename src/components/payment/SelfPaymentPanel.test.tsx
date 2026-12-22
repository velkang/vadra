import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { QuoteResponse } from '../../payments/oneClick'
import type { PaymentServices } from '../../payments/usePaymentController'
import { FakeWallet } from '../../wallet/FakeWallet'
import { WalletProvider } from '../../wallet/WalletProvider'
import { SelfPaymentPanel } from './SelfPaymentPanel'

const recipient = '0x1234567890AbcdEF1234567890aBcdef12345678'
const quote: QuoteResponse = {
  quote: {
    amountInFormatted: '0.01',
    amountOutFormatted: '6.589738',
    timeEstimate: 460,
    refundFee: '32000',
    withdrawFee: '9966477110073234',
    deadline: '2026-12-22T06:00:00.000Z',
    depositAddress: 't1testdepositaddress',
  },
  quoteRequest: {} as QuoteResponse['quoteRequest'],
}

function renderPanel(
  wallet = new FakeWallet(),
  quoteFetcher = vi.fn().mockResolvedValue(quote),
  paymentServices?: Partial<PaymentServices>,
) {
  wallet.restoreResult = true
  render(
    <WalletProvider wallet={wallet}>
      <SelfPaymentPanel
        quoteFetcher={quoteFetcher}
        paymentServices={paymentServices}
        initialGasEnabled={false}
        freshnessReader={vi.fn().mockResolvedValue({ nonce: '0', bnbBalance: '0', usdtBalance: '0', fresh: true })}
      />
    </WalletProvider>,
  )
  return { wallet, quoteFetcher }
}

async function enterRecipient(user: ReturnType<typeof userEvent.setup>) {
  await user.type(await screen.findByLabelText('BSC recipient'), recipient)
}

describe('SelfPaymentPanel', () => {
  it('gets a dry quote and displays amounts, fees, time, and refund destination', async () => {
    const user = userEvent.setup()
    const { quoteFetcher } = renderPanel()
    await screen.findByText('Noir connected')
    expect(screen.getByText("Your shielded balance, and your other payments inside Zcash's shielded pool.")).toBeVisible()
    expect(screen.getByText('Your shielded Zcash address. It is published as the refund address, even if nothing is refunded, and can link your payments to each other. Also public: the amount and time on both chains, the BSC recipient, and that NEAR Intents paid it. Amount and timing can link the two sides; round amounts help.')).toBeVisible()
    await enterRecipient(user)
    await user.click(screen.getByRole('button', { name: 'Get dry quote' }))

    expect(await screen.findByText('6.589738 USDT')).toBeVisible()
    expect(screen.getByText('0.00032 ZEC')).toBeVisible()
    expect(screen.getByText('0.009966477110073234 USDT')).toBeVisible()
    expect(screen.getByText('About 8 min')).toBeVisible()
    expect(quoteFetcher).toHaveBeenCalledWith(expect.objectContaining({
      dry: true,
      swapType: 'EXACT_INPUT',
      refundTo: 'u1testshieldedaddress',
      refundType: 'ORIGIN_CHAIN',
      recipient,
    }))
    expect(screen.getByText('Refund destination: back to your shielded balance. Your shielded address will be public.')).toBeVisible()
    expect(screen.getByText(/Dry quote only/)).toBeVisible()
  })

  it('warns about a used recipient without blocking the dry quote', async () => {
    const user = userEvent.setup()
    const wallet = new FakeWallet()
    wallet.restoreResult = true
    const quoteFetcher = vi.fn().mockResolvedValue(quote)
    render(
      <WalletProvider wallet={wallet}>
        <SelfPaymentPanel
          quoteFetcher={quoteFetcher}
          freshnessReader={vi.fn().mockResolvedValue({ fresh: false })}
        />
      </WalletProvider>,
    )
    await screen.findByText('Noir connected')
    await enterRecipient(user)
    expect(await screen.findByText(/Not a fresh address/)).toBeVisible()
    const button = screen.getByRole('button', { name: 'Get dry quote' })
    expect(button).toBeEnabled()
    await user.click(button)
    expect(await screen.findByText('6.589738 USDT')).toBeVisible()
  })

  it('blocks an invalid recipient before calling 1Click', async () => {
    const user = userEvent.setup()
    const { quoteFetcher } = renderPanel()
    await screen.findByText('Noir connected')
    await user.type(screen.getByLabelText('BSC recipient'), '0x123')
    await user.click(screen.getByRole('button', { name: 'Get dry quote' }))

    expect(await screen.findByText(/Enter a valid BSC address/)).toBeVisible()
    expect(quoteFetcher).not.toHaveBeenCalled()
  })

  it('blocks amounts over 1 ZEC and amounts without room for the network fee', async () => {
    const user = userEvent.setup()
    const wallet = new FakeWallet()
    wallet.shieldBalance = '0.005'
    const { quoteFetcher } = renderPanel(wallet)
    await screen.findByText('Noir connected')
    expect(screen.getByRole('button', { name: 'Get dry quote' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Custom' }))
    await user.type(screen.getByLabelText('Custom ZEC amount'), '1.01')
    expect(screen.getByText('The maximum payment is 1 ZEC.')).toBeVisible()
    await user.clear(screen.getByLabelText('Custom ZEC amount'))
    await user.type(screen.getByLabelText('Custom ZEC amount'), '0.006')
    expect(screen.getAllByText(/Shield balance is too low/)).not.toHaveLength(0)
    expect(quoteFetcher).not.toHaveBeenCalled()
  })

  it('shows quote rejections and invalidates an old quote when details change', async () => {
    const user = userEvent.setup()
    const { quoteFetcher } = renderPanel()
    await screen.findByText('Noir connected')
    await enterRecipient(user)
    await user.click(screen.getByRole('button', { name: 'Get dry quote' }))
    expect(await screen.findByText('6.589738 USDT')).toBeVisible()
    await user.click(screen.getByRole('button', { name: '0.05 ZEC' }))
    expect(screen.queryByText('6.589738 USDT')).not.toBeInTheDocument()

    quoteFetcher.mockRejectedValueOnce(new Error('1Click rejected the quote: Amount is too low'))
    await user.click(screen.getByRole('button', { name: 'Get dry quote' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Amount is too low')
  })

  it('requires a connected Noir wallet before quoting', async () => {
    const wallet = new FakeWallet()
    wallet.restoreResult = false
    const quoteFetcher = vi.fn()
    render(
      <WalletProvider wallet={wallet}>
        <SelfPaymentPanel quoteFetcher={quoteFetcher} />
      </WalletProvider>,
    )

    expect(await screen.findByRole('button', { name: 'Connect Noir to quote' })).toBeDisabled()
    expect(quoteFetcher).not.toHaveBeenCalled()
  })
})

describe('main payment flow', () => {
  it('confirms, pays from Noir, submits the deposit, and verifies the BSC payout', async () => {
    const user = userEvent.setup()
    const wallet = new FakeWallet()
    const depositSubmitter = vi.fn().mockResolvedValue(undefined)
    const statusFetcher = vi.fn().mockResolvedValue({
      status: 'SUCCESS', updatedAt: new Date().toISOString(), destinationChainTxHash: `0x${'a'.repeat(64)}`,
    })
    const payoutReader = vi.fn().mockResolvedValue({
      txHash: `0x${'a'.repeat(64)}`, amount: '6.589738', amountBaseUnits: '6589738000000000000',
    })
    const zcashReader = vi.fn().mockResolvedValue({ inputCount: 0, shieldedValueDelta: -1_003_000 })
    const services = { depositSubmitter, statusFetcher, payoutReader, zcashReader, pollIntervalMs: 60_000 }
    const { quoteFetcher } = renderPanel(wallet, vi.fn().mockResolvedValue(quote), services)

    await screen.findByText('Noir connected')
    await user.type(screen.getByLabelText('BSC recipient'), recipient)
    await user.click(screen.getByRole('button', { name: 'Get dry quote' }))
    await user.click(await screen.findByRole('button', { name: 'Pay with Noir' }))
    expect(screen.getByRole('dialog', { name: 'Confirm this payment' })).toBeVisible()
    expect(screen.getByText('Back to your shielded balance. Your shielded address will be public.')).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Get live quote and continue' }))

    expect(await screen.findByText('USDT payout verified on BNB Chain ✓')).toBeVisible()
    expect(screen.getByText("Your shielded balance, and your other payments inside Zcash's shielded pool.")).toBeVisible()
    expect(screen.getByText('Your shielded Zcash address. It is published as the refund address, even if nothing is refunded, and can link your payments to each other. Also public: the amount and time on both chains, the BSC recipient, and that NEAR Intents paid it. Amount and timing can link the two sides; round amounts help.')).toBeVisible()
    expect(await screen.findByText('Paid from shielded funds ✓')).toBeVisible()
    expect(zcashReader).toHaveBeenCalledWith('fake-zcash-transaction')
    expect(wallet.sentRequests).toEqual([{ to: 't1testdepositaddress', amount: '0.01' }])
    expect(depositSubmitter).toHaveBeenCalledWith('t1testdepositaddress', 'fake-zcash-transaction')
    expect(payoutReader).toHaveBeenCalledWith(`0x${'a'.repeat(64)}`, recipient)
    expect(quoteFetcher).toHaveBeenLastCalledWith(expect.objectContaining({ dry: false }))
  })

  it('shows unverified shielded funding without blocking a verified BSC payout', async () => {
    const user = userEvent.setup()
    const services = {
      depositSubmitter: vi.fn().mockResolvedValue(undefined),
      statusFetcher: vi.fn().mockResolvedValue({
        status: 'SUCCESS', updatedAt: new Date().toISOString(), destinationChainTxHash: `0x${'a'.repeat(64)}`,
      }),
      payoutReader: vi.fn().mockResolvedValue({
        txHash: `0x${'a'.repeat(64)}`, amount: '6.589738', amountBaseUnits: '6589738000000000000',
      }),
      zcashReader: vi.fn().mockRejectedValue(new Error('Explorer unavailable')),
      pollIntervalMs: 60_000,
    }
    renderPanel(new FakeWallet(), vi.fn().mockResolvedValue(quote), services)

    await screen.findByText('Noir connected')
    await enterRecipient(user)
    await user.click(screen.getByRole('button', { name: 'Get dry quote' }))
    await user.click(await screen.findByRole('button', { name: 'Pay with Noir' }))
    await user.click(screen.getByRole('button', { name: 'Get live quote and continue' }))

    expect(await screen.findByText('Could not verify shielded funding.')).toBeVisible()
    expect(await screen.findByText('USDT payout verified on BNB Chain ✓')).toBeVisible()
    expect(screen.queryByText('Paid from shielded funds ✓')).not.toBeInTheDocument()
  })

  it('verifies the exact Zcash refund independently of the API-reported amount', async () => {
    const user = userEvent.setup()
    const refundHash = 'ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff'
    const zcashReader = vi.fn()
      .mockResolvedValueOnce({ inputCount: 0, shieldedValueDelta: -1_003_000 })
      .mockResolvedValueOnce({ inputCount: 2, shieldedValueDelta: 475_000 })
    const services = {
      depositSubmitter: vi.fn().mockResolvedValue(undefined),
      statusFetcher: vi.fn().mockResolvedValue({
        status: 'REFUNDED', updatedAt: new Date().toISOString(),
        refundedAmountFormatted: '0.00468', destinationChainTxHash: refundHash,
      }),
      zcashReader,
      pollIntervalMs: 60_000,
    }
    renderPanel(new FakeWallet(), vi.fn().mockResolvedValue(quote), services)

    await screen.findByText('Noir connected')
    await enterRecipient(user)
    await user.click(screen.getByRole('button', { name: 'Get dry quote' }))
    await user.click(await screen.findByRole('button', { name: 'Pay with Noir' }))
    await user.click(screen.getByRole('button', { name: 'Get live quote and continue' }))

    expect(await screen.findByText('Refunded to your shielded balance: 0.00475 ZEC')).toBeVisible()
    expect(screen.getByText(`Zcash refund transaction: ${refundHash}`)).toBeVisible()
    expect(screen.queryByText(/0\.00468/)).not.toBeInTheDocument()
    expect(zcashReader).toHaveBeenCalledWith(refundHash)
  })

  it('retains an unverified refund status without inventing an amount', async () => {
    const user = userEvent.setup()
    const services = {
      depositSubmitter: vi.fn().mockResolvedValue(undefined),
      statusFetcher: vi.fn().mockResolvedValue({
        status: 'REFUNDED', updatedAt: new Date().toISOString(), refundedAmountFormatted: '0.00468',
      }),
      zcashReader: vi.fn().mockResolvedValue({ inputCount: 0, shieldedValueDelta: -1_003_000 }),
      pollIntervalMs: 60_000,
    }
    renderPanel(new FakeWallet(), vi.fn().mockResolvedValue(quote), services)

    await screen.findByText('Noir connected')
    await enterRecipient(user)
    await user.click(screen.getByRole('button', { name: 'Get dry quote' }))
    await user.click(await screen.findByRole('button', { name: 'Pay with Noir' }))
    await user.click(screen.getByRole('button', { name: 'Get live quote and continue' }))

    expect(await screen.findByText('Refund reported. Could not verify the shielded refund on-chain.')).toBeVisible()
    expect(screen.queryByText(/Refunded to your shielded balance:/)).not.toBeInTheDocument()
  })

  it('requests two approvals and keeps independent USDT and BNB success states', async () => {
    const user = userEvent.setup()
    const wallet = new FakeWallet()
    wallet.restoreResult = true
    const gasQuote: QuoteResponse = {
      ...quote,
      quote: { ...quote.quote, amountInFormatted: '0.002', amountOutFormatted: '0.00299', depositAddress: 't1testgasdepositaddress' },
    }
    const quoteFetcher = vi.fn().mockImplementation(async (request) =>
      request.destinationAsset === 'nep141:bnb.omdep.near' ? gasQuote : quote)
    const mainServices = {
      depositSubmitter: vi.fn().mockResolvedValue(undefined),
      statusFetcher: vi.fn().mockResolvedValue({
        status: 'SUCCESS', updatedAt: new Date().toISOString(), destinationChainTxHash: `0x${'a'.repeat(64)}`,
      }),
      payoutReader: vi.fn().mockResolvedValue({
        txHash: `0x${'a'.repeat(64)}`, amount: '6.589738', amountBaseUnits: '6589738000000000000',
      }),
      zcashReader: vi.fn().mockResolvedValue({ inputCount: 0, shieldedValueDelta: -1_003_000 }),
      pollIntervalMs: 60_000,
    }
    const gasServices = {
      depositSubmitter: vi.fn().mockResolvedValue(undefined),
      statusFetcher: vi.fn().mockResolvedValue({
        status: 'SUCCESS', updatedAt: new Date().toISOString(), destinationChainTxHash: `0x${'b'.repeat(64)}`,
      }),
      payoutReader: vi.fn().mockResolvedValue({
        txHash: `0x${'b'.repeat(64)}`, amount: '0.00299', amountBaseUnits: '2990000000000000',
      }),
      zcashReader: vi.fn().mockResolvedValue({ inputCount: 0, shieldedValueDelta: -203_000 }),
      pollIntervalMs: 60_000,
    }
    render(
      <WalletProvider wallet={wallet}>
        <SelfPaymentPanel
          quoteFetcher={quoteFetcher}
          paymentServices={mainServices}
          gasServices={gasServices}
          freshnessReader={vi.fn().mockResolvedValue({ fresh: true })}
        />
      </WalletProvider>,
    )

    await screen.findByText('Noir connected')
    await enterRecipient(user)
    expect(screen.getByRole('checkbox', { checked: true })).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Get dry quote' }))
    expect(await screen.findByText('0.002 ZEC → 0.00299 BNB')).toBeVisible()
    await user.click(await screen.findByRole('button', { name: 'Pay with Noir' }))
    expect(screen.getByText('Two approvals in Noir')).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Get live quote and continue' }))

    expect(await screen.findByText('0.00299 BNB verified on BNB Chain ✓')).toBeVisible()
    expect(screen.getByText('USDT payout verified on BNB Chain ✓')).toBeVisible()
    expect(wallet.sentRequests).toEqual([
      { to: 't1testdepositaddress', amount: '0.01' },
      { to: 't1testgasdepositaddress', amount: '0.002' },
    ])
    expect(quoteFetcher).toHaveBeenCalledWith(expect.objectContaining({
      dry: false, destinationAsset: 'nep141:bnb.omdep.near', amount: '200000',
    }))
  })

  it('preserves USDT success when the gas leg is refunded', async () => {
    const user = userEvent.setup()
    const wallet = new FakeWallet()
    wallet.restoreResult = true
    const gasQuote: QuoteResponse = {
      ...quote,
      quote: { ...quote.quote, amountInFormatted: '0.002', amountOutFormatted: '0.00299', depositAddress: 't1testgasdepositaddress' },
    }
    const quoteFetcher = vi.fn().mockImplementation(async (request) =>
      request.destinationAsset === 'nep141:bnb.omdep.near' ? gasQuote : quote)
    const mainServices = {
      depositSubmitter: vi.fn().mockResolvedValue(undefined),
      statusFetcher: vi.fn().mockResolvedValue({ status: 'SUCCESS', updatedAt: new Date().toISOString(), destinationChainTxHash: `0x${'a'.repeat(64)}` }),
      payoutReader: vi.fn().mockResolvedValue({ txHash: `0x${'a'.repeat(64)}`, amount: '6.589738', amountBaseUnits: '6589738000000000000' }),
      zcashReader: vi.fn().mockResolvedValue({ inputCount: 0, shieldedValueDelta: -1_003_000 }),
      pollIntervalMs: 60_000,
    }
    const gasServices = {
      depositSubmitter: vi.fn().mockResolvedValue(undefined),
      statusFetcher: vi.fn().mockResolvedValue({ status: 'REFUNDED', updatedAt: new Date().toISOString(), destinationChainTxHash: `0x${'c'.repeat(64)}` }),
      zcashReader: vi.fn().mockResolvedValue({ inputCount: 2, shieldedValueDelta: 168_000 }),
      pollIntervalMs: 60_000,
    }
    render(
      <WalletProvider wallet={wallet}>
        <SelfPaymentPanel quoteFetcher={quoteFetcher} paymentServices={mainServices} gasServices={gasServices} freshnessReader={vi.fn().mockResolvedValue({ fresh: true })} />
      </WalletProvider>,
    )

    await screen.findByText('Noir connected')
    await enterRecipient(user)
    await user.click(screen.getByRole('button', { name: 'Get dry quote' }))
    await user.click(await screen.findByRole('button', { name: 'Pay with Noir' }))
    await user.click(screen.getByRole('button', { name: 'Get live quote and continue' }))

    expect(await screen.findByText('Gas refunded to your shielded balance: 0.00168 ZEC')).toBeVisible()
    expect(screen.getByText('USDT payout verified on BNB Chain ✓')).toBeVisible()
  })

  it('does not submit a deposit when Noir rejects the payment', async () => {
    const user = userEvent.setup()
    const wallet = new FakeWallet()
    vi.spyOn(wallet, 'send').mockRejectedValue(new Error('rejected'))
    const depositSubmitter = vi.fn()
    const statusFetcher = vi.fn()
    const services = { depositSubmitter, statusFetcher, pollIntervalMs: 60_000 }
    renderPanel(wallet, vi.fn().mockResolvedValue(quote), services)

    await screen.findByText('Noir connected')
    await user.type(screen.getByLabelText('BSC recipient'), recipient)
    await user.click(screen.getByRole('button', { name: 'Get dry quote' }))
    await user.click(await screen.findByRole('button', { name: 'Pay with Noir' }))
    await user.click(screen.getByRole('button', { name: 'Get live quote and continue' }))

    expect(await screen.findByText('Payment cancelled; nothing was sent.')).toBeVisible()
    expect(depositSubmitter).not.toHaveBeenCalled()
    expect(statusFetcher).not.toHaveBeenCalled()
  })
})

