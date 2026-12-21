import { useEffect, useMemo, useRef, useState } from 'react'
import { buildGasQuoteRequest, buildPayQuoteRequest, getDryQuote, getOneClickStatus, submitDeposit, type QuoteResponse } from '../../payments/oneClick'
import { decimalToBaseUnits, formatBaseUnits } from '../../payments/amount'
import { getUsdtPayout } from '../../payments/bsc'
import { getBnbPayout } from '../../payments/bnb'
import { getZcashTransaction } from '../../payments/zcashExplorer'
import { buildReceiptUrl } from '../../payments/receipt'
import type { PayLinkDetails } from '../../payments/payLink'
import { usePaymentController, type PaymentServices } from '../../payments/usePaymentController'
import { useWallet } from '../../wallet/wallet-context'
import { WalletPanel } from '../wallet/WalletPanel'
import { PaymentLayout } from './PaymentLayout'
import { PaymentTrackingDetails } from './PaymentTrackingDetails'
import { CopyReceiptLink } from './CopyReceiptLink'

const actionClass = 'inline-flex min-h-11 cursor-pointer items-center justify-center rounded-full bg-ink px-5 text-sm font-bold text-paper transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent active:opacity-75 disabled:cursor-wait disabled:opacity-60'

interface LinkPaymentPanelProps {
  details: PayLinkDetails
  quoteFetcher?: typeof getDryQuote
  paymentServices?: Partial<PaymentServices>
  gasServices?: Partial<PaymentServices>
}

export function LinkPaymentPanel({ details, quoteFetcher = getDryQuote, paymentServices: overrides, gasServices: gasOverrides }: LinkPaymentPanelProps) {
  const { state: wallet } = useWallet()
  const [quote, setQuote] = useState<QuoteResponse | null>(null)
  const [gasEnabled, setGasEnabled] = useState(false)
  const [gasQuote, setGasQuote] = useState<QuoteResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [gasQuoteError, setGasQuoteError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [starting, setStarting] = useState(false)
  const revision = useRef(0)
  const services = useMemo<PaymentServices>(() => ({
    quoteFetcher,
    statusFetcher: getOneClickStatus,
    depositSubmitter: submitDeposit,
    payoutReader: getUsdtPayout,
    zcashReader: getZcashTransaction,
    pollIntervalMs: 10_000,
    ...overrides,
  }), [quoteFetcher, overrides])
  const gasServices = useMemo<PaymentServices>(() => ({
    quoteFetcher,
    statusFetcher: getOneClickStatus,
    depositSubmitter: submitDeposit,
    payoutReader: getBnbPayout,
    zcashReader: getZcashTransaction,
    pollIntervalMs: 10_000,
    ...gasOverrides,
  }), [quoteFetcher, gasOverrides])
  const { state: payment, startPayment } = usePaymentController(services, 'pay-link')
  const { state: gasPayment, startPayment: startGasPayment } = usePaymentController(gasServices, 'gas')
  const paymentActive = !['idle', 'failed'].includes(payment.status) ||
    (gasEnabled && !['idle', 'failed'].includes(gasPayment.status))

  useEffect(() => {
    if (gasEnabled && payment.status === 'success' && gasPayment.status === 'idle') {
      void startGasPayment('0.002', details.recipient)
    }
  }, [details.recipient, gasEnabled, gasPayment.status, payment.status, startGasPayment])

  function invalidateQuote() {
    revision.current += 1
    setQuote(null)
    setGasQuote(null)
    setGasQuoteError(null)
    setError(null)
    setLoading(false)
  }

  async function requestQuote() {
    invalidateQuote()
    const currentRevision = revision.current
    if (wallet.status !== 'connected') {
      setError('Connect Noir before requesting a quote.')
      return
    }
    setLoading(true)
    try {
      const result = await quoteFetcher(buildPayQuoteRequest(details.amount, details.recipient, wallet.shieldedAddress))
      if (currentRevision === revision.current) setQuote(result)
      if (gasEnabled) {
        try {
          const gasResult = await quoteFetcher(buildGasQuoteRequest(details.recipient, wallet.shieldedAddress))
          if (currentRevision === revision.current) setGasQuote(gasResult)
        } catch (gasError) {
          if (currentRevision === revision.current) setGasQuoteError(gasError instanceof Error ? gasError.message : 'The gas quote failed.')
        }
      }
    } catch (quoteError) {
      if (currentRevision === revision.current) setError(quoteError instanceof Error ? quoteError.message : 'The quote failed. Try again.')
    } finally {
      if (currentRevision === revision.current) setLoading(false)
    }
  }

  async function confirmPayment() {
    setStarting(true)
    setConfirming(false)
    await startPayment(details.amount, details.recipient)
    setStarting(false)
  }

  const balance = wallet.shieldBalance ? decimalToBaseUnits(wallet.shieldBalance, 8) : null
  const insufficientBalance = Boolean(quote && balance !== null &&
    BigInt(quote.quote.amountInFormatted ? decimalToBaseUnits(quote.quote.amountInFormatted, 8) ?? '0' : '0') +
      (gasEnabled ? 200_000n : 0n) >= BigInt(balance))

  return (
    <>
      <PaymentLayout
        payment={payment}
        gasPayment={gasEnabled && gasPayment.status !== 'idle' ? gasPayment : undefined}
        leftAmount={quote?.quote.amountInFormatted}
        leftUnit="ZEC"
        rightAmount={payment.payoutAmount ?? details.amount}
        rightUnit="USDT"
        left={
          <>
            <WalletPanel />
            <label className="flex items-start gap-3 text-sm">
              <input
                type="checkbox"
                checked={gasEnabled}
                disabled={paymentActive || starting}
                onChange={(event) => { invalidateQuote(); setGasEnabled(event.target.checked) }}
                className="mt-1 size-4"
              />
              <span>Include 0.002 ZEC for BNB gas at the recipient. This requires a second Noir approval.</span>
            </label>
            <p className="text-muted">Refund destination: back to your shielded balance.</p>
          </>
        }
        right={
          <>
            <p className="text-xs font-bold tracking-widest text-muted uppercase">They receive, exactly</p>
            <p className="break-all font-mono text-sm"><span className="font-bold">Recipient:</span> {details.recipient}</p>
            {details.note ? <p className="whitespace-pre-wrap break-words text-sm"><span className="font-bold">Note:</span> {details.note}</p> : null}
            <button type="button" className={actionClass} onClick={requestQuote} disabled={loading || wallet.status !== 'connected' || paymentActive || starting}>
              {loading ? 'Getting dry quote…' : wallet.status === 'connected' ? 'Get dry quote' : 'Connect Noir to quote'}
            </button>
            {error ? <p className="text-sm text-error" role="alert">{error}</p> : null}
            {quote ? (
              <dl className="space-y-2 rounded border border-line bg-paper p-4 text-sm">
                <div className="flex justify-between gap-3"><dt className="text-muted">You pay</dt><dd>{quote.quote.amountInFormatted} ZEC</dd></div>
                <div className="flex justify-between gap-3"><dt className="text-muted">They receive, exactly</dt><dd>{details.amount} USDT</dd></div>
                <div className="flex justify-between gap-3"><dt className="text-muted">Withdraw fee</dt><dd>{formatBaseUnits(quote.quote.withdrawFee, 18)} USDT</dd></div>
                <div className="flex justify-between gap-3"><dt className="text-muted">Refund fee</dt><dd>{formatBaseUnits(quote.quote.refundFee, 8)} ZEC</dd></div>
                <div className="flex justify-between gap-3"><dt className="text-muted">Estimated time</dt><dd>About {Math.max(1, Math.ceil(quote.quote.timeEstimate / 60))} min</dd></div>
                {gasEnabled && gasQuote ? <div className="flex justify-between gap-3"><dt className="text-muted">Gas leg</dt><dd>{gasQuote.quote.amountInFormatted} ZEC → {gasQuote.quote.amountOutFormatted} BNB</dd></div> : null}
              </dl>
            ) : null}
            {gasQuoteError ? <p className="text-sm text-pending" role="alert">{gasQuoteError} Untick gas to continue without it.</p> : null}
            {insufficientBalance ? <p className="text-sm text-error" role="alert">Your Shield balance is too low for this quote and the Zcash network fee.</p> : null}
            {quote && !paymentActive ? (
              <button type="button" className={actionClass} onClick={() => setConfirming(true)} disabled={starting || insufficientBalance || (gasEnabled && !gasQuote)}>
                {starting ? 'Preparing live quote…' : payment.status === 'failed' ? 'Retry with Noir' : 'Pay with Noir'}
              </button>
            ) : null}
            {payment.error && !payment.depositAddress ? <p className="text-sm text-error" role="alert">{payment.error}</p> : null}
            {payment.depositAddress ? <CopyReceiptLink url={buildReceiptUrl(window.location.origin, {
              depositAddress: payment.depositAddress,
              zcashTxId: payment.zcashTxId,
              refundTxHash: payment.refundTxHash,
              gasDepositAddress: gasEnabled ? gasPayment.depositAddress : null,
              gasZcashTxId: gasEnabled ? gasPayment.zcashTxId : null,
              gasRefundTxHash: gasEnabled ? gasPayment.refundTxHash : null,
            })} /> : null}
            {payment.depositAddress ? <PaymentTrackingDetails payment={payment} exactPayout /> : null}
            {gasEnabled && gasPayment.status !== 'idle' ? <PaymentTrackingDetails payment={gasPayment} kind="gas" /> : null}
            {!paymentActive ? <p className="text-muted">Dry quote only until you confirm. Noir will ask before anything is sent.</p> : null}
          </>
        }
      />
      {confirming ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-ink/50 p-4" role="presentation">
          <section role="dialog" aria-modal="true" aria-labelledby="confirm-link-payment-title" className="w-full max-w-lg rounded border border-line bg-surface p-6 text-ink shadow-xl">
            <h2 id="confirm-link-payment-title" className="font-display text-3xl">Confirm this payment</h2>
            <dl className="mt-5 space-y-3 text-sm">
              <div><dt className="font-bold">They receive, exactly</dt><dd>{details.amount} USDT</dd></div>
              <div><dt className="font-bold">Estimated ZEC payment</dt><dd>{quote?.quote.amountInFormatted} ZEC from your Shield balance</dd></div>
              <div><dt className="font-bold">BSC recipient</dt><dd className="break-all font-mono">{details.recipient}</dd></div>
              {details.note ? <div><dt className="font-bold">Note</dt><dd className="whitespace-pre-wrap break-words">{details.note}</dd></div> : null}
              <div><dt className="font-bold">Refund destination</dt><dd>Back to your shielded balance</dd></div>
              {gasEnabled ? <div><dt className="font-bold">Two approvals in Noir</dt><dd>First the exact-USDT payment, then 0.002 ZEC for BNB gas after the USDT payout is verified.</dd></div> : null}
            </dl>
            <p className="mt-5 text-sm text-muted">Vadra will request fresh live quotes, then Noir will ask you to approve each exact Zcash payment. Nothing is sent before that approval.</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <button type="button" className={actionClass} onClick={confirmPayment} autoFocus>Get live quote and continue</button>
              <button type="button" className="min-h-11 cursor-pointer rounded-full border border-line px-5 text-sm font-bold" onClick={() => setConfirming(false)}>Cancel</button>
            </div>
          </section>
        </div>
      ) : null}
    </>
  )
}
