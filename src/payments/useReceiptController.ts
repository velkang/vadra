import { useEffect, useState } from 'react'
import { getUsdtPayout } from './bsc'
import { getOneClickStatus } from './oneClick'
import { initialPaymentLeg } from './paymentLeg'
import type { PaymentLegState } from './paymentLeg'
import type { ReceiptQuery } from './receipt'
import { getZcashTransaction, isShieldedFunding, shieldedRefundAmount } from './zcashExplorer'

export interface ReceiptServices {
  statusFetcher: typeof getOneClickStatus
  payoutReader: typeof getUsdtPayout
  zcashReader: typeof getZcashTransaction
  pollIntervalMs: number
}

const defaultServices: ReceiptServices = {
  statusFetcher: getOneClickStatus,
  payoutReader: getUsdtPayout,
  zcashReader: getZcashTransaction,
  pollIntervalMs: 10_000,
}

export function useReceiptController(query: ReceiptQuery | null, services: ReceiptServices = defaultServices) {
  const [payment, setPayment] = useState<PaymentLegState>(() => query ? {
    ...initialPaymentLeg,
    status: 'processing',
    depositAddress: query.depositAddress,
    zcashTxId: query.zcashTxId,
    shieldedFunding: query.zcashTxId ? 'pending' : null,
    refundTxHash: query.refundTxHash,
    refundVerification: query.refundTxHash ? 'pending' : null,
  } : initialPaymentLeg)
  const [recipient, setRecipient] = useState<string | null>(null)
  const [amountIn, setAmountIn] = useState<string | null>(null)
  const [amountOut, setAmountOut] = useState<string | null>(null)

  useEffect(() => {
    if (!query) return
    let cancelled = false
    let polling = false
    let terminal = false
    let lastFundingHash: string | null = null
    let lastFundingStatus: PaymentLegState['shieldedFunding'] = null
    let currentRecipient: string | null = null

    const poll = async () => {
      if (cancelled || polling || terminal) return
      polling = true
      try {
        const result = await services.statusFetcher(query.depositAddress)
        if (cancelled) return
        currentRecipient = result.recipient ?? currentRecipient
        setRecipient(currentRecipient)
        setAmountIn(result.amountInFormatted ?? null)
        setAmountOut(result.amountOutFormatted ?? null)

        const fundingHash = query.zcashTxId ?? result.originChainTxHash ?? null
        let funding: PaymentLegState['shieldedFunding'] = fundingHash ? 'pending' : null
        if (fundingHash && fundingHash !== lastFundingHash) {
          try {
            const transaction = await services.zcashReader(fundingHash)
            funding = isShieldedFunding(transaction) ? 'verified' : 'failed'
          } catch {
            funding = 'unverified'
          }
          lastFundingStatus = funding
          if (funding !== 'unverified') lastFundingHash = fundingHash
        } else if (fundingHash === lastFundingHash) {
          funding = lastFundingStatus
        }
        if (cancelled) return

        const base: PaymentLegState = {
          ...initialPaymentLeg,
          status: 'processing',
          depositAddress: query.depositAddress,
          zcashTxId: fundingHash,
          shieldedFunding: funding,
          oneClickStatus: result.status,
        }

        if (result.status === 'FAILED') {
          terminal = true
          setPayment({ ...base, status: 'failed', error: '1Click marked this payment as failed.' })
          return
        }

        if (result.status === 'SUCCESS') {
          if (!result.destinationChainTxHash || !currentRecipient) {
            setPayment({ ...base, error: '1Click succeeded, but the BSC payout could not be verified yet.' })
            return
          }
          try {
            const payout = await services.payoutReader(result.destinationChainTxHash, currentRecipient)
            if (!cancelled) {
              terminal = true
              setPayment({
                ...base,
                status: 'success',
                payoutTxHash: payout.txHash,
                payoutAmount: payout.amount,
              })
            }
          } catch (error) {
            if (!cancelled) {
              setPayment({
                ...base,
                payoutTxHash: result.destinationChainTxHash,
                error: error instanceof Error ? error.message : 'Could not verify the BSC payout.',
              })
            }
          }
          return
        }

        const refundHash = query.refundTxHash ??
          (result.status === 'REFUNDED' ? result.destinationChainTxHash : null)
        if (result.status === 'REFUNDED' || refundHash) {
          if (!refundHash) {
            setPayment({ ...base, status: 'refunded', refundVerification: 'unverified' })
            return
          }
          try {
            const transaction = await services.zcashReader(refundHash)
            const amount = shieldedRefundAmount(transaction)
            if (!cancelled) {
              terminal = true
              setPayment({
                ...base,
                status: 'refunded',
                refundTxHash: refundHash,
                refundAmount: amount,
                refundVerification: 'verified',
              })
            }
          } catch {
            if (!cancelled) {
              setPayment({
                ...base,
                status: 'refunded',
                refundTxHash: refundHash,
                refundVerification: 'unverified',
              })
            }
          }
          return
        }

        setPayment(base)
      } catch (error) {
        if (!cancelled) {
          setPayment((current) => ({
            ...current,
            error: error instanceof Error ? error.message : 'Receipt tracking failed. Retrying.',
          }))
        }
      } finally {
        polling = false
      }
    }

    void poll()
    const timer = window.setInterval(() => void poll(), services.pollIntervalMs)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [query, services])

  return { payment, recipient, amountIn, amountOut }
}
