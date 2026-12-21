import { Link, useSearchParams } from 'react-router-dom'
import { LinkPaymentPanel } from '../components/payment/LinkPaymentPanel'
import { parsePayLink } from '../payments/payLink'
import type { getDryQuote } from '../payments/oneClick'
import type { PaymentServices } from '../payments/usePaymentController'

export function PayRoute({ quoteFetcher, paymentServices, gasServices }: {
  quoteFetcher?: typeof getDryQuote
  paymentServices?: Partial<PaymentServices>
  gasServices?: Partial<PaymentServices>
}) {
  const [parameters] = useSearchParams()
  const search = parameters.toString()
  const result = parsePayLink(search)

  return (
    <div>
      <div className="mb-8 max-w-3xl sm:mb-10">
        <p className="flex items-center gap-3 text-xs font-bold tracking-[0.18em] text-accent-text uppercase before:h-px before:w-8 before:bg-accent before:content-['']">Pay a link</p>
        <h1 className="mt-4 font-display text-5xl leading-[1.02] tracking-[-0.02em] text-balance sm:text-6xl">Pay from your shielded balance.</h1>
        <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted sm:text-lg">
          Review the exact USDT amount and recipient before requesting a read-only quote.
        </p>
      </div>
      {result.ok ? (
        <LinkPaymentPanel key={search} details={result.value} quoteFetcher={quoteFetcher} paymentServices={paymentServices} gasServices={gasServices} />
      ) : (
        <section className="max-w-2xl rounded-2xl border border-error bg-surface p-6" role="alert">
          <h2 className="font-display text-2xl">This payment link is invalid.</h2>
          <p className="mt-3 text-sm text-error">{result.error}</p>
          <p className="mt-3 text-sm text-muted">No wallet connection or payment has been started.</p>
          <Link to="/request" className="button-primary mt-5">Create a payment link</Link>
        </section>
      )}
    </div>
  )
}
