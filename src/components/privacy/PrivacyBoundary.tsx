interface PrivacyBoundaryProps {
  kind: 'hidden' | 'public'
}

const copy = {
  hidden: {
    title: 'Stays hidden',
    text: "Your shielded balance, and your other payments inside Zcash's shielded pool.",
  },
  public: {
    title: 'Stays public',
    text: 'Your shielded Zcash address. It is published as the refund address, even if nothing is refunded, and can link your payments to each other. Also public: the amount and time on both chains, the BSC recipient, and that NEAR Intents paid it. Amount and timing can link the two sides; round amounts help.',
  },
}

export function PrivacyBoundary({ kind }: PrivacyBoundaryProps) {
  const content = copy[kind]

  return (
    <aside className={`flex-1 rounded-xl border p-5 ${kind === 'hidden' ? 'border-accent/15 bg-accent-soft' : 'border-line/80 bg-surface-raised'}`}>
      <h2
        className={`flex items-center gap-2 text-[11px] font-bold tracking-[0.18em] uppercase ${kind === 'hidden' ? 'text-accent-text' : 'text-pending'}`}
      >
        {kind === 'hidden' ? (
          <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="m3 3 18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 4.2A10.8 10.8 0 0 1 12 4c5.5 0 9 8 9 8a17 17 0 0 1-2.1 3.2M6.6 6.6C4.2 8.2 3 12 3 12s3.5 8 9 8a9.8 9.8 0 0 0 4-.9" />
          </svg>
        ) : (
          <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 12s3.5-8 9-8 9 8 9 8-3.5 8-9 8-9-8-9-8Z" />
            <circle cx="12" cy="12" r="2.5" />
          </svg>
        )}
        {content.title}
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-ink sm:text-base">{content.text}</p>
    </aside>
  )
}
