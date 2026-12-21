import { describe, expect, it } from 'vitest'
import { initialPaymentLeg, paymentLegReducer, type PaymentLegState } from './paymentLeg'

function paidState(): PaymentLegState {
  let state = paymentLegReducer(initialPaymentLeg, {
    type: 'quoted', depositAddress: 't1333333333333333333333333333333333',
    startedAt: Date.parse('2026-12-17T14:10:41.257Z'), timeEstimate: 460,
  })
  state = paymentLegReducer(state, { type: 'approval-started' })
  state = paymentLegReducer(state, {
    type: 'paid', zcashTxId: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
  })
  return paymentLegReducer(state, { type: 'processing' })
}

describe('main payment leg', () => {
  it('follows run 1 from payment through processing and chain-verified success', () => {
    let state = paidState()
    state = paymentLegReducer(state, {
      type: 'status',
      result: { status: 'PENDING_DEPOSIT', updatedAt: '2026-12-17T14:11:25.000Z' },
    })
    expect(state.status).toBe('processing')
    state = paymentLegReducer(state, {
      type: 'status',
      result: { status: 'PROCESSING', updatedAt: '2026-12-17T14:12:00.000Z' },
    })
    expect(state.oneClickStatus).toBe('PROCESSING')

    const payoutTxHash = '0xcccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc'
    state = paymentLegReducer(state, {
      type: 'status',
      result: {
        status: 'SUCCESS', updatedAt: '2026-12-17T14:13:46.000Z',
        amountOutFormatted: '6.58973804269270625', destinationChainTxHash: payoutTxHash,
      },
    })
    expect(state.status).toBe('processing')
    expect(state.payoutAmount).toBeNull()

    state = paymentLegReducer(state, {
      type: 'payout',
      payout: { txHash: payoutTxHash, amount: '6.58973804269270625', amountBaseUnits: '6589738042692706250' },
    })
    expect(state.status).toBe('success')
    expect(state.payoutAmount).toBe('6.58973804269270625')
  })

  it('keeps polling as stalled after the estimate', () => {
    const state = paymentLegReducer(paidState(), {
      type: 'status',
      result: { status: 'PROCESSING', updatedAt: '2026-12-17T14:30:00.000Z' },
    })
    expect(state.status).toBe('stalled')
  })

  it('maps REFUNDED to refunded', () => {
    const state = paymentLegReducer(paidState(), {
      type: 'status', result: { status: 'REFUNDED', updatedAt: '2026-12-17T14:13:46.000Z' },
    })
    expect(state.status).toBe('refunded')
  })

  it('keeps tracking an incomplete deposit without claiming a refund', () => {
    const state = paymentLegReducer(paidState(), {
      type: 'status', result: { status: 'INCOMPLETE_DEPOSIT', updatedAt: '2026-12-17T14:13:46.000Z' },
    })
    expect(state.status).toBe('processing')
    expect(state.oneClickStatus).toBe('INCOMPLETE_DEPOSIT')
    expect(state.refundVerification).toBeNull()
    expect(state.refundAmount).toBeNull()
  })

  it('tracks independent shielded-funding verification', () => {
    const state = paidState()
    expect(state.shieldedFunding).toBe('pending')
    expect(paymentLegReducer(state, { type: 'funding-check', result: 'verified' }).shieldedFunding).toBe('verified')
    expect(paymentLegReducer(state, { type: 'funding-check', result: 'failed' }).shieldedFunding).toBe('failed')
    expect(paymentLegReducer(state, { type: 'funding-check', result: 'unverified' }).shieldedFunding).toBe('unverified')
  })

  it('keeps a refund pending until its Zcash transaction and amount are verified', () => {
    const refundTxHash = 'ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff'
    let state = paymentLegReducer(paidState(), {
      type: 'status',
      result: { status: 'REFUNDED', updatedAt: '2026-12-17T14:13:46.000Z', destinationChainTxHash: refundTxHash },
    })
    expect(state.refundVerification).toBe('pending')
    expect(state.payoutTxHash).toBeNull()
    state = paymentLegReducer(state, { type: 'refund-verified', txHash: refundTxHash, amount: '0.00475' })
    expect(state.refundVerification).toBe('verified')
    expect(state.refundAmount).toBe('0.00475')
    expect(paymentLegReducer(state, { type: 'refund-error' }).refundVerification).toBe('unverified')
  })

  it('marks a refund without a transaction hash as unverified', () => {
    const state = paymentLegReducer(paidState(), {
      type: 'status', result: { status: 'REFUNDED', updatedAt: '2026-12-17T14:13:46.000Z' },
    })
    expect(state.refundVerification).toBe('unverified')
    expect(state.refundAmount).toBeNull()
  })

  it('maps terminal failure and preserves tracking errors without losing progress', () => {
    let state = paidState()
    state = paymentLegReducer(state, { type: 'tracking-error', error: 'RPC unavailable' })
    expect(state.status).toBe('processing')
    expect(state.zcashTxId).toMatch(/^aaaaaaaa/)
    state = paymentLegReducer(state, {
      type: 'status', result: { status: 'FAILED', updatedAt: '2026-12-17T14:13:46.000Z' },
    })
    expect(state.status).toBe('failed')
    expect(state.error).toBe('1Click marked this payment as failed.')
  })

  it('rejects invalid transition ordering and resets cleanly', () => {
    expect(paymentLegReducer(initialPaymentLeg, { type: 'paid', zcashTxId: 'unexpected' })).toBe(initialPaymentLeg)
    expect(paymentLegReducer(paidState(), { type: 'reset' })).toEqual(initialPaymentLeg)
  })
})
