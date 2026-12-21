import { SelfPaymentPanel } from '../components/payment/SelfPaymentPanel'
import type { getDryQuote } from '../payments/oneClick'

export function HomeRoute({ quoteFetcher }: { quoteFetcher?: typeof getDryQuote }) {
  return (
    <div>
      <div className="mb-8 max-w-2xl">
        <p className="text-xs font-bold tracking-widest text-muted uppercase">
          Fund my own address
        </p>
        <h1 className="mt-3 font-display text-4xl leading-tight sm:text-5xl">
          A clear crossing for shielded ZEC.
        </h1>
        <p className="mt-4 text-base leading-relaxed text-muted">
          Choose an amount and BNB Chain recipient, then get a read-only 1Click quote.
          No payment is sent at this stage.
        </p>
      </div>
      <SelfPaymentPanel quoteFetcher={quoteFetcher} />
    </div>
  )
}
