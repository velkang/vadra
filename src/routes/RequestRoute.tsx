import { useState, type FormEvent } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { buildPayLink, validatePayLinkDetails } from '../payments/payLink'

const inputClass = 'mt-1 w-full rounded border border-line bg-paper px-3 py-2 text-sm text-ink outline-none focus:border-accent'
const actionClass = 'inline-flex min-h-11 cursor-pointer items-center justify-center rounded-full bg-ink px-5 text-sm font-bold text-paper transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent active:opacity-75'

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
      <p className="text-xs font-bold tracking-widest text-muted uppercase">Request</p>
      <h1 className="mt-3 font-display text-4xl leading-tight sm:text-5xl">Request an exact USDT payment.</h1>
      <p className="mt-5 text-base leading-relaxed text-muted">
        Create an unsigned payment link. The payer uses shielded ZEC; you receive exactly the requested USDT on BNB Chain.
      </p>
      <form onSubmit={createLink} className="mt-8 grid gap-5 rounded border border-line bg-surface-raised p-5 sm:grid-cols-2">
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
        <section aria-labelledby="payment-link-title" className="mt-8 rounded border border-line bg-surface-raised p-5">
          <h2 id="payment-link-title" className="font-display text-3xl">Your payment link</h2>
          <p className="mt-3 break-all font-mono text-sm text-muted">{link}</p>
          <div className="mt-5 flex flex-wrap items-start gap-6">
            <div role="img" aria-label="Payment link QR code" className="rounded bg-white p-3">
              <QRCodeSVG value={link} size={180} level="M" marginSize={2} />
            </div>
            <div>
              <button type="button" className={actionClass} onClick={copyLink}>Copy payment link</button>
              <p className="mt-3 text-sm text-muted" role="status">
                {copyState === 'copied' ? 'Payment link copied.' : copyState === 'failed' ? 'Could not copy. Select the link above.' : 'Anyone with this link can view its payment details.'}
              </p>
            </div>
          </div>
        </section>
      ) : null}
    </section>
  )
}
