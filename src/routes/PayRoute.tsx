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
      <div className="mb-8 max-w-2xl">
        <p className="text-xs font-bold tracking-widest text-muted uppercase">Pay a link</p>
        <h1 className="mt-3 font-display text-4xl leading-tight sm:text-5xl">Pay from your shielded balance.</h1>
        <p className="mt-4 text-base leading-relaxed text-muted">
          Review the exact USDT amount and recipient before requesting a read-only quote.
        </p>
      </div>
      {result.ok ? (
        <LinkPaymentPanel key={search} details={result.value} quoteFetcher={quoteFetcher} paymentServices={paymentServices} gasServices={gasServices} />
      ) : (
        <section className="max-w-2xl rounded border border-error bg-surface-raised p-5" role="alert">
          <h2 className="font-display text-2xl">This payment link is invalid.</h2>
          <p className="mt-3 text-sm text-error">{result.error}</p>
          <p className="mt-3 text-sm text-muted">No wallet connection or payment has been started.</p>
          <Link to="/request" className="mt-5 inline-flex min-h-11 items-center rounded-full bg-ink px-5 text-sm font-bold text-paper">Create a payment link</Link>
        </section>
      )}
    </div>
  )
}
