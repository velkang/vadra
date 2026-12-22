import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import type { ReceiptServices } from '../payments/useReceiptController'
import { ReceiptRoute } from './ReceiptRoute'

const t04 = {
  deposit: 't1111111111111111111111111111111111',
  funding: '1111111111111111111111111111111111111111111111111111111111111111',
  payout: '0xdddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddd',
  recipient: '0xabCDEF1234567890ABcDEF1234567890aBCDeF12',
}
const t05 = {
  deposit: 't1222222222222222222222222222222222',
  funding: '2222222222222222222222222222222222222222222222222222222222222222',
  refund: '3333333333333333333333333333333333333333333333333333333333333333',
}

function renderReceipt(search: string, receiptServices: Partial<ReceiptServices>, gasReceiptServices?: Partial<ReceiptServices>) {
  return render(
    <MemoryRouter initialEntries={[`/r${search}`]}>
      <ReceiptRoute receiptServices={receiptServices} gasReceiptServices={gasReceiptServices} />
    </MemoryRouter>,
  )
}

describe('receipt route', () => {
  it('rebuilds the T04 success receipt from public data in a fresh view', async () => {
    const statusFetcher = vi.fn().mockResolvedValue({
      status: 'SUCCESS', updatedAt: '2026-12-19T14:23:58.000Z',
      amountInFormatted: '0.01', amountOutFormatted: '6.621052116173114126',
      recipient: t04.recipient, originChainTxHash: t04.funding, destinationChainTxHash: t04.payout,
    })
    const zcashReader = vi.fn().mockResolvedValue({ inputCount: 0, shieldedValueDelta: -1_003_000 })
    const payoutReader = vi.fn().mockResolvedValue({
      txHash: t04.payout, amount: '6.621052116173114126', amountBaseUnits: '6621052116173114126',
    })
    renderReceipt(`?d=${t04.deposit}`, { statusFetcher, zcashReader, payoutReader, pollIntervalMs: 60_000 })

    expect(await screen.findByText('USDT payout verified on BNB Chain ✓')).toBeVisible()
    expect(screen.getByText('Paid from shielded funds ✓')).toBeVisible()
    expect(screen.getByText(`Zcash transaction: ${t04.funding}`)).toBeVisible()
    expect(screen.getByText(`BSC transaction: ${t04.payout}`)).toBeVisible()
    expect(screen.getByText('6.621052116173114126 USDT verified')).toBeVisible()
    expect(screen.getByText("Your shielded balance, and your other payments inside Zcash's shielded pool.")).toBeVisible()
    expect(screen.getByText('Your shielded Zcash address. It is published as the refund address, even if nothing is refunded, and can link your payments to each other. Also public: the amount and time on both chains, the BSC recipient, and that NEAR Intents paid it. Amount and timing can link the two sides; round amounts help.')).toBeVisible()
    expect(payoutReader).toHaveBeenCalledWith(t04.payout, t04.recipient)
    expect(zcashReader).toHaveBeenCalledWith(t04.funding)
  })

  it('restores an independent BNB gas leg alongside the USDT receipt', async () => {
    const mainStatus = vi.fn().mockResolvedValue({
      status: 'SUCCESS', updatedAt: '2026-12-19T14:23:58.000Z',
      amountInFormatted: '0.01', recipient: t04.recipient,
      originChainTxHash: t04.funding, destinationChainTxHash: t04.payout,
    })
    const gasStatus = vi.fn().mockResolvedValue({
      status: 'SUCCESS', updatedAt: '2026-12-19T14:30:00.000Z',
      amountInFormatted: '0.002', recipient: t04.recipient,
      originChainTxHash: t05.funding, destinationChainTxHash: `0x${'b'.repeat(64)}`,
    })
    renderReceipt(`?d=${t04.deposit}&g=${t05.deposit}&z=${t04.funding}&gz=${t05.funding}`, {
      statusFetcher: mainStatus,
      zcashReader: vi.fn().mockResolvedValue({ inputCount: 0, shieldedValueDelta: -1_003_000 }),
      payoutReader: vi.fn().mockResolvedValue({ txHash: t04.payout, amount: '6.621052116173114126', amountBaseUnits: '6621052116173114126' }),
      pollIntervalMs: 60_000,
    }, {
      statusFetcher: gasStatus,
      zcashReader: vi.fn().mockResolvedValue({ inputCount: 0, shieldedValueDelta: -203_000 }),
      payoutReader: vi.fn().mockResolvedValue({ txHash: `0x${'b'.repeat(64)}`, amount: '0.00299', amountBaseUnits: '2990000000000000' }),
      pollIntervalMs: 60_000,
    })

    expect(await screen.findByText('0.00299 BNB verified on BNB Chain ✓')).toBeVisible()
    expect(screen.getByText('USDT payout verified on BNB Chain ✓')).toBeVisible()
    expect(screen.getByText('Gas paid from shielded funds ✓')).toBeVisible()
    expect(gasStatus).toHaveBeenCalledWith(t05.deposit)
  })

  it('rebuilds the exact T05 refund despite stale INCOMPLETE_DEPOSIT status', async () => {
    const statusFetcher = vi.fn().mockResolvedValue({
      status: 'INCOMPLETE_DEPOSIT', updatedAt: '2026-12-19T17:18:06.000Z',
      amountInFormatted: '0.01', recipient: t04.recipient,
    })
    const zcashReader = vi.fn().mockImplementation(async (hash: string) => hash === t05.funding
      ? { inputCount: 0, shieldedValueDelta: -503_000 }
      : { inputCount: 2, shieldedValueDelta: 475_000 })
    renderReceipt(`?d=${t05.deposit}&z=${t05.funding}&refund=${t05.refund}`, {
      statusFetcher, zcashReader, pollIntervalMs: 60_000,
    })

    expect(await screen.findByText('Refunded to shielded balance: 0.00475 ZEC')).toBeVisible()
    expect(screen.getByText('Paid from shielded funds ✓')).toBeVisible()
    expect(screen.getByText('1Click: INCOMPLETE DEPOSIT')).toBeVisible()
    expect(screen.getByText(`Zcash refund transaction: ${t05.refund}`)).toBeVisible()
    expect(zcashReader).toHaveBeenCalledWith(t05.funding)
    expect(zcashReader).toHaveBeenCalledWith(t05.refund)
  })

  it('keeps an incomplete deposit unresolved when refund evidence is absent', async () => {
    const statusFetcher = vi.fn().mockResolvedValue({
      status: 'INCOMPLETE_DEPOSIT', updatedAt: '2026-12-19T17:18:06.000Z', amountInFormatted: '0.01',
    })
    renderReceipt(`?d=${t05.deposit}&z=${t05.funding}`, {
      statusFetcher,
      zcashReader: vi.fn().mockResolvedValue({ inputCount: 0, shieldedValueDelta: -503_000 }),
      pollIntervalMs: 60_000,
    })

    expect(await screen.findByText('Incomplete deposit. Tracking continues; no refund has been verified yet.')).toBeVisible()
    expect(screen.queryByText(/Refunded to shielded balance:/)).not.toBeInTheDocument()
  })

  it('rejects malformed links without contacting external services', async () => {
    const statusFetcher = vi.fn()
    renderReceipt('?d=not-a-deposit', { statusFetcher })
    expect(await screen.findByRole('alert')).toHaveTextContent('needs a valid Zcash deposit address')
    expect(statusFetcher).not.toHaveBeenCalled()
  })
})
