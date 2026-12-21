import type { OneClickStatusResult } from './oneClick'
import type { UsdtPayout } from './bsc'

export type PaymentLegStatus =
  | 'idle'
  | 'quoted'
  | 'awaiting_approval'
  | 'paid'
  | 'processing'
  | 'success'
  | 'refunded'
  | 'failed'
  | 'stalled'

export interface PaymentLegState {
  status: PaymentLegStatus
  depositAddress: string | null
  zcashTxId: string | null
  oneClickStatus: string | null
  payoutTxHash: string | null
  payoutAmount: string | null
  shieldedFunding: 'pending' | 'verified' | 'failed' | 'unverified' | null
  refundTxHash: string | null
  refundAmount: string | null
  refundVerification: 'pending' | 'verified' | 'unverified' | null
  error: string | null
  startedAt: number | null
  timeEstimate: number | null
}

export const initialPaymentLeg: PaymentLegState = {
  status: 'idle',
  depositAddress: null,
  zcashTxId: null,
  oneClickStatus: null,
  payoutTxHash: null,
  payoutAmount: null,
  shieldedFunding: null,
  refundTxHash: null,
  refundAmount: null,
  refundVerification: null,
  error: null,
  startedAt: null,
  timeEstimate: null,
}

export type PaymentLegAction =
  | { type: 'quoted'; depositAddress: string; startedAt: number; timeEstimate: number }
  | { type: 'approval-started' }
  | { type: 'paid'; zcashTxId: string }
  | { type: 'funding-check'; result: 'verified' | 'failed' | 'unverified' }
  | { type: 'refund-verified'; txHash: string; amount: string }
  | { type: 'refund-error' }
  | { type: 'processing'; error?: string }
  | { type: 'status'; result: OneClickStatusResult }
  | { type: 'payout'; payout: UsdtPayout }
  | { type: 'failed'; error: string }
  | { type: 'tracking-error'; error: string }
  | { type: 'reset' }

export function paymentLegReducer(
  state: PaymentLegState,
  action: PaymentLegAction,
): PaymentLegState {
  switch (action.type) {
    case 'quoted':
      return {
        ...initialPaymentLeg,
        status: 'quoted',
        depositAddress: action.depositAddress,
        startedAt: action.startedAt,
        timeEstimate: action.timeEstimate,
      }
    case 'approval-started':
      return state.status === 'quoted' ? { ...state, status: 'awaiting_approval', error: null } : state
    case 'paid':
      return state.status === 'awaiting_approval'
        ? { ...state, status: 'paid', zcashTxId: action.zcashTxId, shieldedFunding: 'pending', error: null }
        : state
    case 'funding-check':
      return state.zcashTxId && state.shieldedFunding === 'pending'
        ? { ...state, shieldedFunding: action.result }
        : state
    case 'refund-verified':
      return state.status === 'refunded' && state.refundTxHash === action.txHash
        ? { ...state, refundAmount: action.amount, refundVerification: 'verified' }
        : state
    case 'refund-error':
      return state.status === 'refunded' ? { ...state, refundVerification: 'unverified' } : state
    case 'processing':
      return state.status === 'paid' || state.status === 'processing'
        ? { ...state, status: 'processing', error: action.error ?? null }
        : state
    case 'status': {
      if (!['paid', 'processing', 'stalled'].includes(state.status)) return state
      const { result } = action
      if (result.status === 'REFUNDED') {
        const refundTxHash = result.destinationChainTxHash ?? state.refundTxHash
        return {
          ...state,
          status: 'refunded',
          oneClickStatus: result.status,
          refundTxHash,
          refundVerification: refundTxHash ? 'pending' : 'unverified',
          error: null,
        }
      }
      if (result.status === 'FAILED') {
        return { ...state, status: 'failed', oneClickStatus: result.status, error: '1Click marked this payment as failed.' }
      }
      const stalled = state.startedAt !== null && state.timeEstimate !== null &&
        Date.parse(result.updatedAt) - state.startedAt > state.timeEstimate * 1000
      return {
        ...state,
        status: result.status === 'SUCCESS' ? 'processing' : stalled ? 'stalled' : 'processing',
        oneClickStatus: result.status,
        payoutTxHash: result.destinationChainTxHash ?? state.payoutTxHash,
        error: null,
      }
    }
    case 'payout':
      return state.payoutTxHash === action.payout.txHash
        ? { ...state, status: 'success', payoutAmount: action.payout.amount, error: null }
        : state
    case 'failed':
      return { ...state, status: 'failed', error: action.error }
    case 'tracking-error':
      return ['paid', 'processing', 'stalled'].includes(state.status)
        ? { ...state, error: action.error }
        : state
    case 'reset':
      return initialPaymentLeg
  }
}
