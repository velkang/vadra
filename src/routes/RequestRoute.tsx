import { useState, type FormEvent } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { buildPayLink, validatePayLinkDetails } from '../payments/payLink'

const inputClass = 'form-input mt-2 text-sm'
const actionClass = 'button-primary'

export function RequestRoute() {
  const [recipient, setRecipient] = useState('')
  const [amount, setAmount] = useState('5')
  const [note, setNote] = useState('')
  const [link, setLink] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle')

  function invalidate() {
    setLink(null)
    setError(null)
    setCopyState('idle')
  }

  function createLink(event: FormEvent) {
    event.preventDefault()
    invalidate()
    const result = validatePayLinkDetails(recipient, amount, note)
    if (!result.ok) {
      setError(result.error)
      return
    }
    setLink(buildPayLink(window.location.origin, recipient, amount, note))
  }

  async function copyLink() {
    if (!link) return
    try {
      await navigator.clipboard.writeText(link)
      setCopyState('copied')
    } catch {
      setCopyState('failed')
    }
  }

  return (
    <section className="max-w-3xl">
      <p className="flex items-center gap-3 text-xs font-bold tracking-[0.18em] text-accent-text uppercase before:h-px before:w-8 before:bg-accent before:content-['']">Request</p>
      <h1 className="mt-4 font-display text-5xl leading-[1.02] tracking-[-0.02em] text-balance sm:text-6xl">Request an exact USDT payment.</h1>
      <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted sm:text-lg">
        Create an unsigned payment link. The payer uses shielded ZEC; you receive exactly the requested USDT on BNB Chain.
      </p>
      <form onSubmit={createLink} className="panel-shadow mt-8 grid gap-5 rounded-2xl border border-line/80 bg-surface p-5 sm:grid-cols-2 sm:p-7">
        <label className="text-sm font-bold sm:col-span-2" htmlFor="request-recipient">
          Your BSC address
          <input
            id="request-recipient"
            className={`${inputClass} font-mono`}
            value={recipient}
            onChange={(event) => { invalidate(); setRecipient(event.target.value) }}
            placeholder="0x…"
            autoComplete="off"
            spellCheck={false}
          />
        </label>
        <label className="text-sm font-bold" htmlFor="request-amount">
          Exact USDT amount
          <input
            id="request-amount"
            className={inputClass}
            value={amount}
            onChange={(event) => { invalidate(); setAmount(event.target.value) }}
            inputMode="decimal"
          />
          <span className="mt-1 block font-normal text-muted">Greater than zero, maximum 10,000 USDT.</span>
        </label>
        <label className="text-sm font-bold" htmlFor="request-note">
          Optional note
          <textarea
            id="request-note"
            className={`${inputClass} min-h-24 resize-y`}
            value={note}
            onChange={(event) => { invalidate(); setNote(event.target.value) }}
            maxLength={140}
            placeholder="Invoice, order, or purpose"
          />
          <span className="mt-1 block font-normal text-muted">{[...note].length}/140 characters. Displayed as plain text.</span>
        </label>
        {error ? <p className="text-sm text-error sm:col-span-2" role="alert">{error}</p> : null}
        <div className="sm:col-span-2">
          <button type="submit" className={actionClass}>Create payment link</button>
        </div>
      </form>
      {link ? (
        <section aria-labelledby="payment-link-title" className="panel-shadow mt-8 rounded-2xl border border-line/80 bg-surface p-5 sm:p-7">
          <p className="text-[11px] font-bold tracking-[0.18em] text-accent-text uppercase">Ready to share</p>
          <h2 id="payment-link-title" className="mt-2 font-display text-3xl">Your payment link</h2>
          <p className="mt-4 break-all rounded-xl bg-paper p-4 font-mono text-xs leading-relaxed text-muted sm:text-sm">{link}</p>
          <div className="mt-6 flex flex-wrap items-start gap-6">
            <div role="img" aria-label="Payment link QR code" className="rounded-xl bg-white p-3 shadow-sm">
              <QRCodeSVG value={link} size={180} level="M" marginSize={2} />
            </div>
            <div className="flex min-h-48 flex-col justify-center">
              <button type="button" className={actionClass} onClick={copyLink}>Copy payment link</button>
              <p className="mt-3 max-w-xs text-sm text-muted" role="status">
                {copyState === 'copied' ? 'Payment link copied.' : copyState === 'failed' ? 'Could not copy. Select the link above.' : 'Anyone with this link can view its payment details.'}
              </p>
            </div>
          </div>
        </section>
      ) : null}
    </section>
  )
}
