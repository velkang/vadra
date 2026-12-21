interface PrivacyBoundaryProps {
  kind: 'hidden' | 'public'
}

const copy = {
  hidden: {
    title: 'Stays hidden',
    text: 'Which Zcash address paid. Your payment comes from your shielded balance, and refunds go back there.',
  },
  public: {
    title: 'Stays public',
    text: 'The amount and time on both chains, the BSC recipient, and that NEAR Intents paid it. Amount and timing can link the two sides; round amounts help.',
  },
}

export function PrivacyBoundary({ kind }: PrivacyBoundaryProps) {
  const content = copy[kind]

  return (
    <aside className="rounded border border-line bg-surface p-5">
      <h2
        className={`text-xs font-bold tracking-widest uppercase ${kind === 'hidden' ? 'text-success' : 'text-pending'}`}
      >
        {content.title}
      </h2>
      <p className="mt-2 text-base leading-relaxed text-muted">{content.text}</p>
    </aside>
  )
}
