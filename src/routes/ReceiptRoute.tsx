import { useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { CopyReceiptLink } from '../components/payment/CopyReceiptLink'
import { PaymentLayout } from '../components/payment/PaymentLayout'
import { PaymentTrackingDetails } from '../components/payment/PaymentTrackingDetails'
import { getUsdtPayout } from '../payments/bsc'
import { getBnbPayout } from '../payments/bnb'
import { getOneClickStatus } from '../payments/oneClick'
import { parseReceiptQuery } from '../payments/receipt'
import { useReceiptController, type ReceiptServices } from '../payments/useReceiptController'
import { getZcashTransaction } from '../payments/zcashExplorer'

interface ReceiptRouteProps {
  receiptServices?: Partial<ReceiptServices>
  gasReceiptServices?: Partial<ReceiptServices>
}

function ReceiptRouteContent({ receiptServices: serviceOverrides, gasReceiptServices: gasServiceOverrides }: ReceiptRouteProps) {
  const [searchParams] = useSearchParams()
  const query = useMemo(() => {
    try {
      return { value: parseReceiptQuery(searchParams.toString()), error: null }
    } catch (error) {
      return { value: null, error: error instanceof Error ? error.message : 'This receipt link is invalid.' }
    }
  }, [searchParams])
  const services = useMemo<ReceiptServices>(() => ({
    statusFetcher: getOneClickStatus,
    payoutReader: getUsdtPayout,
    zcashReader: getZcashTransaction,
    pollIntervalMs: 10_000,
    ...serviceOverrides,
  }), [serviceOverrides])
  const { payment, recipient, amountIn, amountOut } = useReceiptController(query.value, services)
  const gasServices = useMemo<ReceiptServices>(() => ({
    statusFetcher: getOneClickStatus,
    payoutReader: getBnbPayout,
    zcashReader: getZcashTransaction,
    pollIntervalMs: 10_000,
    ...gasServiceOverrides,
  }), [gasServiceOverrides])
  const gasQuery = useMemo(() => query.value?.gasDepositAddress ? {
    depositAddress: query.value.gasDepositAddress,
    gasDepositAddress: null,
    gasZcashTxId: null,
    gasRefundTxHash: null,
    zcashTxId: query.value.gasZcashTxId,
    refundTxHash: query.value.gasRefundTxHash,
  } : null, [query.value])
  const { payment: gasPayment } = useReceiptController(gasQuery, gasServices)

  return (
    <div>
      <div className="mb-8 max-w-3xl sm:mb-10">
        <p className="flex items-center gap-3 text-xs font-bold tracking-[0.18em] text-accent-text uppercase before:h-px before:w-8 before:bg-accent before:content-['']">Receipt</p>
        <h1 className="mt-4 font-display text-5xl leading-[1.02] tracking-[-0.02em] text-balance sm:text-6xl">A verifiable payment record.</h1>
        <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted sm:text-lg">
          Read-only reconstruction from 1Click and public chain data. No wallet connection or approval is needed.
        </p>
      </div>
      {query.error ? (
        <p role="alert" className="rounded-xl border border-error bg-surface p-4 text-error">{query.error}</p>
      ) : (
        <>
          <div className="mb-4"><CopyReceiptLink url={window.location.href} /></div>
          <PaymentLayout
            payment={payment}
            gasPayment={gasQuery ? gasPayment : undefined}
            leftAmount={amountIn ?? '—'}
            leftUnit="ZEC"
            rightAmount={payment.payoutAmount ?? amountOut ?? '—'}
            rightUnit="USDT"
            left={
              <div className="space-y-2 text-sm">
                <p className="font-bold">Zcash payment</p>
                <p className="break-all text-muted">Deposit: {payment.depositAddress}</p>
                {payment.zcashTxId ? <p className="break-all">Zcash transaction: {payment.zcashTxId}</p> : null}
                {payment.shieldedFunding === 'pending' ? <p>Checking shielded funding…</p> : null}
                {payment.shieldedFunding === 'verified' ? <p className="font-bold text-success">Paid from shielded funds ✓</p> : null}
                {!payment.zcashTxId || payment.shieldedFunding === 'failed' || payment.shieldedFunding === 'unverified' ? (
                  <p className="text-pending">Could not verify shielded funding.</p>
                ) : null}
                {payment.status === 'refunded' ? (
                  <>
                    {payment.refundVerification === 'verified' ? (
                      <p className="font-bold text-success">Refunded to shielded balance: {payment.refundAmount} ZEC</p>
                    ) : payment.refundVerification === 'pending' ? (
                      <p>Checking shielded refund…</p>
                    ) : (
                      <p className="text-pending">Could not verify the shielded refund on-chain.</p>
                    )}
                    {payment.refundTxHash ? <p className="break-all">Zcash refund transaction: {payment.refundTxHash}</p> : null}
                  </>
                ) : null}
              </div>
            }
            right={
              <>
                <div className="space-y-2 text-sm">
                  <p className="font-bold">BNB Chain settlement</p>
                  {recipient ? <p className="break-all">Recipient: {recipient}</p> : null}
                  {payment.oneClickStatus ? <p>1Click: {payment.oneClickStatus.replaceAll('_', ' ')}</p> : <p>Loading 1Click status…</p>}
                  {payment.oneClickStatus === 'INCOMPLETE_DEPOSIT' && payment.status !== 'refunded' ? (
                    <p className="text-pending">Incomplete deposit. Tracking continues; no refund has been verified yet.</p>
                  ) : null}
                  {payment.payoutTxHash ? <p className="break-all">BSC transaction: {payment.payoutTxHash}</p> : null}
                  {payment.status === 'success' ? <p className="font-bold text-success">USDT payout verified on BNB Chain ✓</p> : null}
                  {payment.error ? <p className="text-error" role="alert">{payment.error}</p> : null}
                </div>
                {gasQuery ? <PaymentTrackingDetails payment={gasPayment} kind="gas" receipt /> : null}
              </>
            }
          />
        </>
      )}
    </div>
  )
}

export function ReceiptRoute(props: ReceiptRouteProps) {
  const [searchParams] = useSearchParams()
  return <ReceiptRouteContent key={searchParams.toString()} {...props} />
}
