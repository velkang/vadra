import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { initialPaymentLeg, type PaymentLegState } from '../../payments/paymentLeg'
import { PaymentTrackingDetails } from './PaymentTrackingDetails'

const depositAddress = 't1ServiceDepositAddress'
const zcashTxId = 'a'.repeat(64)
const refundTxHash = 'b'.repeat(64)
const payoutTxHash = `0x${'c'.repeat(64)}`

function state(overrides: Partial<PaymentLegState>): PaymentLegState {
  return {
    ...initialPaymentLeg,
    status: 'processing',
    depositAddress,
    zcashTxId,
    shieldedFunding: 'pending',
    oneClickStatus: 'PROCESSING',
    ...overrides,
  }
}

describe('PaymentTrackingDetails', () => {
  it('shows pending and failed-closed shielded-funding checks', () => {
    const { rerender } = render(<PaymentTrackingDetails payment={state({})} />)
    expect(screen.getByText('Checking shielded funding…')).toBeVisible()
    rerender(<PaymentTrackingDetails payment={state({ shieldedFunding: 'unverified' })} />)
    expect(screen.getByText('Could not verify shielded funding.')).toBeVisible()
    expect(screen.queryByText('Paid from shielded funds ✓')).not.toBeInTheDocument()
  })

  it('keeps an incomplete deposit unresolved and continues tracking', () => {
    render(<PaymentTrackingDetails payment={state({ oneClickStatus: 'INCOMPLETE_DEPOSIT' })} />)
    expect(screen.getByText('Incomplete deposit. Tracking continues; no refund has been verified yet.')).toBeVisible()
    expect(screen.queryByText(/Refunded to/)).not.toBeInTheDocument()
  })

  it('shows a verified on-chain main refund and transaction, never the API estimate', () => {
    render(<PaymentTrackingDetails payment={state({
      status: 'refunded',
      oneClickStatus: 'REFUNDED',
      shieldedFunding: 'verified',
      refundVerification: 'verified',
      refundAmount: '0.00475',
      refundTxHash,
    })} />)
    expect(screen.getByText('Refunded to your shielded balance: 0.00475 ZEC')).toBeVisible()
    expect(screen.getByText(`Zcash refund transaction: ${refundTxHash}`)).toBeVisible()
  })

  it('distinguishes pending and unverified gas refunds without inventing an amount', () => {
    const { rerender } = render(<PaymentTrackingDetails kind="gas" payment={state({
      status: 'refunded', oneClickStatus: 'REFUNDED', refundVerification: 'pending', refundTxHash,
    })} />)
    expect(screen.getByText('Checking gas refund…')).toBeVisible()
    rerender(<PaymentTrackingDetails kind="gas" payment={state({
      status: 'refunded', oneClickStatus: 'REFUNDED', refundVerification: 'unverified', refundTxHash,
    })} />)
    expect(screen.getByText('Gas refund reported. Could not verify the shielded refund on-chain.')).toBeVisible()
    expect(screen.queryByText(/gas refunded to your shielded balance:/i)).not.toBeInTheDocument()
  })

  it('shows a verified gas refund independently on a public receipt', () => {
    render(<PaymentTrackingDetails kind="gas" receipt payment={state({
      status: 'refunded', oneClickStatus: 'REFUNDED', shieldedFunding: 'verified',
      refundVerification: 'verified', refundAmount: '0.00168', refundTxHash,
    })} />)
    expect(screen.getByText('Gas refunded to shielded balance: 0.00168 ZEC')).toBeVisible()
  })

  it('shows exact link payouts and retryable slow tracking', () => {
    const { rerender } = render(<PaymentTrackingDetails exactPayout payment={state({
      status: 'success', oneClickStatus: 'SUCCESS', shieldedFunding: 'verified',
      payoutTxHash, payoutAmount: '5',
    })} />)
    expect(screen.getByText('5 USDT payout verified on BNB Chain ✓')).toBeVisible()
    rerender(<PaymentTrackingDetails payment={state({ status: 'stalled' })} />)
    expect(screen.getByText('Taking longer than estimated. Tracking continues. Use the deposit address or receipt link to check later.')).toBeVisible()
  })
})
