import type { ReactNode } from 'react'
import type { PaymentLegState } from '../../payments/paymentLeg'
import { PrivacyBoundary } from '../privacy/PrivacyBoundary'
import { ChainPanel } from './ChainPanel'
import { PaymentProgress } from './PaymentProgress'

interface PaymentLayoutProps {
  left: ReactNode
  right: ReactNode
  leftAmount?: string
  leftUnit?: string
  rightAmount?: string
  rightUnit?: string
  payment?: PaymentLegState
  gasPayment?: PaymentLegState
}

export function PaymentLayout({
  left,
  right,
  leftAmount,
  leftUnit,
  rightAmount,
  rightUnit,
  payment,
  gasPayment,
}: PaymentLayoutProps) {
  return (
    <div className="grid min-w-0 items-stretch gap-5 lg:grid-cols-[minmax(0,1fr)_190px_minmax(0,1fr)] xl:grid-cols-[minmax(0,1fr)_220px_minmax(0,1fr)]">
      <div className="flex min-w-0 flex-col gap-4">
        <ChainPanel
          eyebrow="Your side · Zcash"
          title="You pay"
          amount={leftAmount}
          unit={leftUnit}
        >
          {left}
        </ChainPanel>
        <PrivacyBoundary kind="hidden" />
      </div>
      <div className="flex min-w-0 flex-col gap-4">
        <PaymentProgress payment={payment} />
        {gasPayment ? <PaymentProgress payment={gasPayment} payoutUnit="BNB" /> : null}
      </div>
      <div className="flex min-w-0 flex-col gap-4">
        <ChainPanel
          eyebrow="Their side · BNB Chain"
          title="They receive"
          amount={rightAmount}
          unit={rightUnit}
        >
          {right}
        </ChainPanel>
        <PrivacyBoundary kind="public" />
      </div>
    </div>
  )
}
