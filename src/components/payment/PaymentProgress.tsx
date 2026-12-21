import type { PaymentLegState } from '../../payments/paymentLeg'
import { ProgressStep } from './ProgressStep'

const stages = ['Zcash payment', 'NEAR 1Click', 'BNB Chain payout']

export function PaymentProgress({ payment, payoutUnit = 'USDT' }: { payment?: PaymentLegState; payoutUnit?: 'USDT' | 'BNB' }) {
  const zcashComplete = Boolean(payment?.zcashTxId)
  const nearComplete = payment?.status === 'success'
  const failed = payment?.status === 'failed' || payment?.status === 'refunded'
  const statuses = [
    zcashComplete ? 'complete' : payment?.status === 'awaiting_approval' ? 'active' : failed ? 'failed' : 'waiting',
    nearComplete ? 'complete' : zcashComplete && !failed ? 'active' : failed ? 'failed' : 'waiting',
    payment?.status === 'success' ? 'complete' : payment?.payoutTxHash ? 'active' : 'waiting',
  ] as const
  const details = [
    payment?.zcashTxId ? 'Sent from Shield' : payment?.status === 'awaiting_approval' ? 'Approve in Noir' : undefined,
    payment?.status === 'stalled' ? 'Taking longer; still tracking' : payment?.oneClickStatus?.replaceAll('_', ' ') ?? undefined,
    payment?.status === 'success' ? `${payment.payoutAmount} ${payoutUnit} verified` : undefined,
  ]

  return (
    <section
      aria-label="Payment progress"
      className="flex min-w-0 flex-row items-stretch justify-center gap-3 rounded bg-accent p-4 text-on-accent lg:flex-col lg:justify-between lg:p-5"
    >
      <p className="sr-only">Payment stages</p>
      <ol className="flex w-full flex-row items-center justify-around gap-2 lg:flex-col lg:items-stretch lg:justify-center lg:gap-8">
        {stages.map((stage, index) => (
          <ProgressStep
            key={stage}
            label={stage}
            number={index + 1}
            status={statuses[index]}
            detail={details[index]}
          />
        ))}
      </ol>
    </section>
  )
}
