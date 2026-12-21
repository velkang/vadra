import { SelfPaymentPanel } from '../components/payment/SelfPaymentPanel'
import type { getDryQuote } from '../payments/oneClick'

export function HomeRoute({ quoteFetcher }: { quoteFetcher?: typeof getDryQuote }) {
  return (
    <div>
      <div className="mb-8 max-w-3xl sm:mb-10">
        <p className="flex items-center gap-3 text-xs font-bold tracking-[0.18em] text-accent-text uppercase before:h-px before:w-8 before:bg-accent before:content-['']">
          Fund my own address
        </p>
        <h1 className="mt-4 max-w-3xl font-display text-5xl leading-[1.02] tracking-[-0.02em] text-balance sm:text-6xl lg:text-7xl">
          A clear crossing for shielded ZEC.
        </h1>
        <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted sm:text-lg">
          Choose an amount and BNB Chain recipient, then get a read-only 1Click quote.
          No payment is sent at this stage.
        </p>
      </div>
      <SelfPaymentPanel quoteFetcher={quoteFetcher} />
    </div>
  )
}
