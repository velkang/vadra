import type { PaymentLegState } from '../../payments/paymentLeg'

interface PaymentTrackingDetailsProps {
  payment: PaymentLegState
  kind?: 'main' | 'gas'
  exactPayout?: boolean
  receipt?: boolean
}

export function PaymentTrackingDetails({
  payment,
  kind = 'main',
  exactPayout = false,
  receipt = false,
}: PaymentTrackingDetailsProps) {
  const gas = kind === 'gas'
  const depositLabel = gas ? 'Gas deposit' : 'Deposit'
  const zcashLabel = gas ? 'Gas Zcash transaction' : 'Zcash transaction'
  const oneClickLabel = gas ? 'Gas 1Click' : '1Click'
  const refundOwner = receipt ? 'shielded balance' : 'your shielded balance'

  return (
    <div className={`space-y-2 text-sm ${gas ? 'rounded-xl border border-line/80 bg-surface-raised p-4' : 'border-t border-line/80 pt-4'}`}>
      <p className="font-bold">{gas ? `BNB gas ${receipt ? 'receipt' : 'tracking'}` : 'Main payment tracking'}</p>
      {gas && !receipt ? <p>Second payment: 0.002 ZEC → BNB</p> : null}
      {payment.depositAddress ? <p className="break-all text-muted">{depositLabel}: {payment.depositAddress}</p> : null}
      {payment.zcashTxId ? <p className="break-all">{zcashLabel}: {payment.zcashTxId}</p> : null}
      {payment.shieldedFunding === 'pending' ? <p>Checking {gas ? 'gas ' : ''}shielded funding…</p> : null}
      {payment.shieldedFunding === 'verified' ? <p className="font-bold text-success">{gas ? 'Gas paid' : 'Paid'} from shielded funds ✓</p> : null}
      {payment.shieldedFunding === 'failed' || payment.shieldedFunding === 'unverified' ? <p className="text-pending">Could not verify {gas ? 'gas ' : ''}shielded funding.</p> : null}
      {payment.oneClickStatus ? <p>{oneClickLabel}: {payment.oneClickStatus.replaceAll('_', ' ')}</p> : null}
      {payment.oneClickStatus === 'INCOMPLETE_DEPOSIT' && payment.status !== 'refunded' ? <p className="text-pending">Incomplete deposit. Tracking continues; no refund has been verified yet.</p> : null}
      {payment.status === 'stalled' ? <p className="text-pending">Taking longer than estimated. Tracking continues. Use the deposit address or receipt link to check later.</p> : null}
      {payment.payoutTxHash ? <p className="break-all">{gas ? 'Gas BSC transaction' : 'BSC transaction'}: {payment.payoutTxHash}</p> : null}
      {payment.status === 'success' ? <p className="font-bold text-success">{gas ? `${payment.payoutAmount} BNB verified on BNB Chain ✓` : exactPayout ? `${payment.payoutAmount} USDT payout verified on BNB Chain ✓` : 'USDT payout verified on BNB Chain ✓'}</p> : null}
      {payment.status === 'refunded' ? (
        <div className="space-y-1">
          {payment.refundVerification === 'verified' ? (
            <p className="font-bold text-success">{gas ? `Gas refunded to ${refundOwner}` : `Refunded to ${refundOwner}`}: {payment.refundAmount} ZEC</p>
          ) : payment.refundVerification === 'pending' ? (
            <p>Checking {gas ? 'gas refund' : 'shielded refund'}…</p>
          ) : (
            <p className="text-pending">{gas ? 'Gas refund' : 'Refund'} reported. Could not verify the shielded refund on-chain.</p>
          )}
          {payment.refundTxHash ? <p className="break-all">{gas ? 'Gas Zcash refund transaction' : 'Zcash refund transaction'}: {payment.refundTxHash}</p> : null}
        </div>
      ) : null}
      {payment.error ? <p className="text-error" role="alert">{gas ? 'Gas leg: ' : ''}{payment.error}</p> : null}
    </div>
  )
}
