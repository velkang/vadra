import { useEffect, useMemo, useRef, useState } from 'react'
import { decimalToBaseUnits, formatBaseUnits, parseZecAmount } from '../../payments/amount'
import { getDryQuote, getOneClickStatus, submitDeposit, type QuoteResponse } from '../../payments/oneClick'
import { buildGasQuoteRequest, buildSelfQuoteRequest } from '../../payments/oneClick'
import { getUsdtPayout } from '../../payments/bsc'
import { getBnbPayout } from '../../payments/bnb'
import { getZcashTransaction } from '../../payments/zcashExplorer'
import { buildReceiptUrl } from '../../payments/receipt'
import type { getBscAddressFreshness } from '../../payments/bscFreshness'
import { CopyReceiptLink } from './CopyReceiptLink'
import { AddressFreshness } from './AddressFreshness'
import { usePaymentController, type PaymentServices } from '../../payments/usePaymentController'
import { useWallet } from '../../wallet/wallet-context'
import { WalletPanel } from '../wallet/WalletPanel'
import { PaymentLayout } from './PaymentLayout'
import { PaymentTrackingDetails } from './PaymentTrackingDetails'

const PRESETS = ['0.01', '0.05', '0.1', '0.25']
const inputClass =
  'w-full rounded border border-line bg-paper px-3 py-2 font-mono text-sm text-ink outline-none focus:border-accent disabled:opacity-60'
const actionClass =
  'inline-flex min-h-11 cursor-pointer items-center justify-center rounded-full bg-ink px-5 text-sm font-bold text-paper transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent active:opacity-75 disabled:cursor-wait disabled:opacity-60'

interface SelfPaymentPanelProps {
  quoteFetcher?: typeof getDryQuote
  paymentServices?: Partial<PaymentServices>
  freshnessReader?: typeof getBscAddressFreshness
  gasServices?: Partial<PaymentServices>
  initialGasEnabled?: boolean
}

export function SelfPaymentPanel({
  quoteFetcher = getDryQuote,
  paymentServices: serviceOverrides,
  freshnessReader,
  gasServices: gasServiceOverrides,
  initialGasEnabled = true,
}: SelfPaymentPanelProps) {
  const { state: wallet } = useWallet()
  const [amount, setAmount] = useState('0.01')
  const [custom, setCustom] = useState(false)
  const [recipient, setRecipient] = useState('')
  const [quote, setQuote] = useState<QuoteResponse | null>(null)
  const [gasEnabled, setGasEnabled] = useState(initialGasEnabled)
  const [gasQuote, setGasQuote] = useState<QuoteResponse | null>(null)
  const [gasQuoteError, setGasQuoteError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const requestRevision = useRef(0)
  const [confirming, setConfirming] = useState(false)
  const [starting, setStarting] = useState(false)
  const paymentServices = useMemo<PaymentServices>(() => ({
    quoteFetcher,
    statusFetcher: getOneClickStatus,
    depositSubmitter: submitDeposit,
    payoutReader: getUsdtPayout,
    zcashReader: getZcashTransaction,
    pollIntervalMs: 10_000,
    ...serviceOverrides,
  }), [quoteFetcher, serviceOverrides])
  const { state: payment, startPayment } = usePaymentController(paymentServices)
  const gasPaymentServices = useMemo<PaymentServices>(() => ({
    quoteFetcher,
    statusFetcher: getOneClickStatus,
    depositSubmitter: submitDeposit,
    payoutReader: getBnbPayout,
    zcashReader: getZcashTransaction,
    pollIntervalMs: 10_000,
    ...gasServiceOverrides,
  }), [quoteFetcher, gasServiceOverrides])
  const { state: gasPayment, startPayment: startGasPayment } = usePaymentController(gasPaymentServices, 'gas')
  const paymentActive = !['idle', 'failed'].includes(payment.status) ||
    (gasEnabled && !['idle', 'failed'].includes(gasPayment.status))

  useEffect(() => {
    if (gasEnabled && payment.status === 'success' && gasPayment.status === 'idle') {
      void startGasPayment('0.002', recipient)
    }
  }, [gasEnabled, gasPayment.status, payment.status, recipient, startGasPayment])
  const parsedAmount = parseZecAmount(amount)
  const balance = wallet.shieldBalance ? decimalToBaseUnits(wallet.shieldBalance, 8) : null
  const requiredBaseUnits = parsedAmount.ok
    ? BigInt(parsedAmount.baseUnits) + (gasEnabled ? 200_000n : 0n)
    : 0n
  const insufficientBalance = Boolean(
    parsedAmount.ok && balance !== null && requiredBaseUnits >= BigInt(balance),
  )

  function invalidateQuote() {
    requestRevision.current += 1
    setQuote(null)
    setGasQuote(null)
    setGasQuoteError(null)
    setError(null)
    setLoading(false)
  }

  function selectAmount(value: string, isCustom = false) {
    invalidateQuote()
    setCustom(isCustom)
    setAmount(value)
  }

  async function requestQuote() {
    invalidateQuote()
    const revision = requestRevision.current
    if (wallet.status !== 'connected') {
      setError('Connect Noir before requesting a quote.')
      return
    }
    if (insufficientBalance) {
      setError('Your Shield balance is too low. Choose a smaller amount and leave room for the Zcash network fee.')
      return
    }

    let request
    try {
      request = buildSelfQuoteRequest(amount, recipient, wallet.shieldedAddress)
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Check the payment details.')
      return
    }

    setLoading(true)
    try {
      const result = await quoteFetcher(request)
      if (revision === requestRevision.current) setQuote(result)
      if (gasEnabled) {
        try {
          const gasResult = await quoteFetcher(buildGasQuoteRequest(recipient, wallet.shieldedAddress))
          if (revision === requestRevision.current) setGasQuote(gasResult)
        } catch (gasError) {
          if (revision === requestRevision.current) {
            setGasQuoteError(gasError instanceof Error ? gasError.message : 'The gas quote failed. You can proceed without gas.')
          }
        }
      }
    } catch (quoteError) {
      if (revision === requestRevision.current) {
        setError(quoteError instanceof Error ? quoteError.message : 'The quote failed. Try again.')
      }
    } finally {
      if (revision === requestRevision.current) setLoading(false)
    }
  }

  async function confirmPayment() {
    setStarting(true)
    setConfirming(false)
    await startPayment(amount, recipient)
    setStarting(false)
  }

  return (
    <>
    <PaymentLayout
      payment={payment}
      gasPayment={gasEnabled && gasPayment.status !== 'idle' ? gasPayment : undefined}
      leftAmount={parsedAmount.ok ? parsedAmount.value : '—'}
      leftUnit="ZEC"
      rightAmount={payment.payoutAmount ?? quote?.quote.amountOutFormatted}
      rightUnit="USDT"
      left={
        <>
          <WalletPanel />
          <fieldset disabled={paymentActive || starting}>
            <legend className="text-xs font-bold tracking-widest text-muted uppercase">
              Amount
            </legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  aria-pressed={!custom && amount === preset}
                  onClick={() => selectAmount(preset)}
                  className="min-h-10 cursor-pointer rounded-full border border-line px-3 text-sm font-bold aria-pressed:bg-ink aria-pressed:text-paper"
                >
                  {preset} ZEC
                </button>
              ))}
              <button
                type="button"
                aria-pressed={custom}
                onClick={() => selectAmount('', true)}
                className="min-h-10 cursor-pointer rounded-full border border-line px-3 text-sm font-bold aria-pressed:bg-ink aria-pressed:text-paper"
              >
                Custom
              </button>
            </div>
            {custom ? (
              <label className="mt-3 block text-sm">
                Custom ZEC amount
                <input
                  className={`${inputClass} mt-1`}
                  value={amount}
                  onChange={(event) => selectAmount(event.target.value, true)}
                  inputMode="decimal"
                  autoFocus
                  aria-describedby="amount-guidance"
                />
              </label>
            ) : null}
            <p id="amount-guidance" className="mt-2 text-sm text-muted">
              Odd amounts are easier to match across chains. Maximum 1 ZEC.
            </p>
            {custom && !parsedAmount.ok ? (
              <p className="text-sm text-error" role="alert">{parsedAmount.error}</p>
            ) : null}
          </fieldset>
          {insufficientBalance ? (
            <p className="text-sm text-error" role="alert">
              Your Shield balance is too low. Choose a smaller amount and leave room for the Zcash network fee.
            </p>
          ) : null}
          <label className="flex items-start gap-3 text-sm">
            <input
              type="checkbox"
              checked={gasEnabled}
              disabled={paymentActive || starting}
              onChange={(event) => {
                invalidateQuote()
                setGasEnabled(event.target.checked)
              }}
              className="mt-1 size-4"
            />
            <span>Include 0.002 ZEC for BNB gas at the same recipient. This requires a second Noir approval.</span>
          </label>
          <p className="text-muted">Refund destination: back to your shielded balance.</p>
        </>
      }
      right={
        <>
          <label className="block text-xs font-bold tracking-widest text-muted uppercase" htmlFor="bsc-recipient">
            BSC recipient
          </label>
          <input
            id="bsc-recipient"
            className={inputClass}
            value={recipient}
            onChange={(event) => {
              invalidateQuote()
              setRecipient(event.target.value)
            }}
            placeholder="0x…"
            autoComplete="off"
            spellCheck={false}
            disabled={paymentActive || starting}
            aria-describedby="recipient-guidance"
          />
          <p id="recipient-guidance" className="text-sm break-all text-muted">
            Enter the BNB Chain address that should receive USDT.
          </p>
          <AddressFreshness key={recipient.trim()} address={recipient.trim()} reader={freshnessReader} />
          <button
            type="button"
            className={actionClass}
            onClick={requestQuote}
            disabled={loading || wallet.status !== 'connected' || insufficientBalance || paymentActive || starting}
          >
            {loading ? 'Getting dry quote…' : wallet.status === 'connected' ? 'Get dry quote' : 'Connect Noir to quote'}
          </button>
          {error ? <p className="text-sm text-error" role="alert">{error}</p> : null}
          {quote ? (
            <dl className="space-y-2 rounded border border-line bg-paper p-4 text-sm">
              <div className="flex justify-between gap-3"><dt className="text-muted">You pay</dt><dd>{quote.quote.amountInFormatted} ZEC</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted">They receive</dt><dd>{quote.quote.amountOutFormatted} USDT</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted">Withdraw fee</dt><dd>{formatBaseUnits(quote.quote.withdrawFee, 18)} USDT</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted">Refund fee</dt><dd>{formatBaseUnits(quote.quote.refundFee, 8)} ZEC</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted">Estimated time</dt><dd>About {Math.max(1, Math.ceil(quote.quote.timeEstimate / 60))} min</dd></div>
              {gasEnabled && gasQuote ? <div className="flex justify-between gap-3"><dt className="text-muted">Gas leg</dt><dd>{gasQuote.quote.amountInFormatted} ZEC → {gasQuote.quote.amountOutFormatted} BNB</dd></div> : null}
            </dl>
          ) : null}
          {gasEnabled && gasQuoteError ? <p className="text-sm text-pending" role="alert">{gasQuoteError} You can proceed without gas by unticking the gas option.</p> : null}
          {quote && !paymentActive ? (
            <button
              type="button"
              className={actionClass}
              onClick={() => setConfirming(true)}
              disabled={starting || wallet.status !== 'connected' || (gasEnabled && !gasQuote)}
            >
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
          {payment.depositAddress ? <PaymentTrackingDetails payment={payment} /> : null}
          {gasEnabled && gasPayment.status !== 'idle' ? <PaymentTrackingDetails payment={gasPayment} kind="gas" /> : null}
          {!paymentActive ? <p className="text-muted">Dry quote only until you confirm. Noir will ask before anything is sent.</p> : null}
        </>
      }
    />
    {confirming ? (
      <div className="fixed inset-0 z-50 grid place-items-center bg-ink/50 p-4" role="presentation">
        <section role="dialog" aria-modal="true" aria-labelledby="confirm-payment-title" className="w-full max-w-lg rounded border border-line bg-surface p-6 text-ink shadow-xl">
          <h2 id="confirm-payment-title" className="font-display text-3xl">Confirm this payment</h2>
          <dl className="mt-5 space-y-3 text-sm">
            <div><dt className="font-bold">Amount</dt><dd>{parsedAmount.ok ? parsedAmount.value : amount} ZEC from your Shield balance</dd></div>
            <div><dt className="font-bold">BSC recipient</dt><dd className="break-all font-mono">{recipient}</dd></div>
            <div><dt className="font-bold">Refund destination</dt><dd>Back to your shielded balance</dd></div>
            {gasEnabled ? <div><dt className="font-bold">Two approvals in Noir</dt><dd>First the USDT payment, then 0.002 ZEC for BNB gas after the USDT payout is verified.</dd></div> : null}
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
