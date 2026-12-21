import { useCallback, useEffect, useReducer, useRef } from 'react'
import { useWallet } from '../wallet/wallet-context'
import { getUsdtPayout } from './bsc'
import {
  buildSelfQuoteRequest,
  buildPayQuoteRequest,
  buildGasQuoteRequest,
  getDryQuote,
  getOneClickStatus,
  submitDeposit,
} from './oneClick'
import { initialPaymentLeg, paymentLegReducer } from './paymentLeg'
import { getZcashTransaction, isShieldedFunding, shieldedRefundAmount } from './zcashExplorer'

export interface PaymentServices {
  quoteFetcher: typeof getDryQuote
  statusFetcher: typeof getOneClickStatus
  depositSubmitter: typeof submitDeposit
  payoutReader: typeof getUsdtPayout
  zcashReader: typeof getZcashTransaction
  pollIntervalMs: number
}

const defaultServices: PaymentServices = {
  quoteFetcher: getDryQuote,
  statusFetcher: getOneClickStatus,
  depositSubmitter: submitDeposit,
  payoutReader: getUsdtPayout,
  zcashReader: getZcashTransaction,
  pollIntervalMs: 10_000,
}

export function usePaymentController(services: PaymentServices = defaultServices, kind: 'usdt' | 'gas' | 'pay-link' = 'usdt') {
  const { state: wallet, send } = useWallet()
  const [state, dispatch] = useReducer(paymentLegReducer, initialPaymentLeg)
  const recipient = useRef('')

  const startPayment = useCallback(async (amount: string, bscRecipient: string) => {
    recipient.current = bscRecipient.trim()
    let liveQuote
    try {
      const request = kind === 'gas'
        ? buildGasQuoteRequest(bscRecipient, wallet.shieldedAddress, new Date(), false)
        : kind === 'pay-link'
          ? buildPayQuoteRequest(amount, bscRecipient, wallet.shieldedAddress, new Date(), false)
          : buildSelfQuoteRequest(
            amount,
            bscRecipient,
            wallet.shieldedAddress,
            new Date(),
            false,
          )
      liveQuote = await services.quoteFetcher(request)
      if (!liveQuote.quote.depositAddress) {
        throw new Error('1Click did not return a deposit address. No payment was sent.')
      }
    } catch (error) {
      dispatch({
        type: 'failed',
        error: error instanceof Error ? error.message : 'Could not create a live quote. No payment was sent.',
      })
      return
    }

    dispatch({
      type: 'quoted',
      depositAddress: liveQuote.quote.depositAddress,
      startedAt: Date.now(),
      timeEstimate: liveQuote.quote.timeEstimate,
    })
    dispatch({ type: 'approval-started' })

    let zcashTxId: string
    try {
      zcashTxId = await send({
        to: liveQuote.quote.depositAddress,
        amount: liveQuote.quote.amountInFormatted,
      })
    } catch {
      dispatch({ type: 'failed', error: 'Payment cancelled; nothing was sent.' })
      return
    }

    dispatch({ type: 'paid', zcashTxId })
    let submissionError: string | undefined
    try {
      await services.depositSubmitter(liveQuote.quote.depositAddress, zcashTxId)
    } catch (error) {
      submissionError = error instanceof Error ? error.message : undefined
    }
    dispatch({ type: 'processing', ...(submissionError ? { error: submissionError } : {}) })
  }, [kind, send, services, wallet.shieldedAddress])

  useEffect(() => {
    if (!state.zcashTxId || state.shieldedFunding !== 'pending') return
    let cancelled = false

    void services.zcashReader(state.zcashTxId).then((transaction) => {
      if (!cancelled) {
        dispatch({ type: 'funding-check', result: isShieldedFunding(transaction) ? 'verified' : 'failed' })
      }
    }).catch(() => {
      if (!cancelled) dispatch({ type: 'funding-check', result: 'unverified' })
    })

    return () => { cancelled = true }
  }, [services, state.shieldedFunding, state.zcashTxId])

  const trackingActive = ['paid', 'processing', 'stalled'].includes(state.status) ||
    (state.status === 'refunded' && state.refundVerification !== 'verified')

  useEffect(() => {
    if (!trackingActive || !state.depositAddress) return
    let cancelled = false

    const poll = async () => {
      try {
        const result = await services.statusFetcher(state.depositAddress!)
        if (cancelled) return
        dispatch({ type: 'status', result })
        if (
          result.status === 'REFUNDED' && result.destinationChainTxHash
        ) {
          try {
            const transaction = await services.zcashReader(result.destinationChainTxHash)
            if (!cancelled) {
              dispatch({
                type: 'refund-verified',
                txHash: result.destinationChainTxHash,
                amount: shieldedRefundAmount(transaction),
              })
            }
          } catch {
            if (!cancelled) dispatch({ type: 'refund-error' })
          }
        }
        if (result.status === 'SUCCESS' && result.destinationChainTxHash) {
          try {
            const payout = await services.payoutReader(
              result.destinationChainTxHash,
              recipient.current,
            )
            if (!cancelled) dispatch({ type: 'payout', payout })
          } catch (error) {
            if (!cancelled) {
              dispatch({
                type: 'tracking-error',
                error: error instanceof Error ? error.message : 'Could not verify the BSC payout.',
              })
            }
          }
        }
      } catch (error) {
        if (!cancelled) {
          dispatch({
            type: 'tracking-error',
            error: error instanceof Error ? error.message : 'Tracking failed. Retrying.',
          })
        }
      }
    }

    void poll()
    const timer = window.setInterval(() => void poll(), services.pollIntervalMs)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [services, state.depositAddress, state.status, trackingActive])

  return { state, startPayment }
}
