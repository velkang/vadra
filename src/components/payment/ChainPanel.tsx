import type { ReactNode } from 'react'

interface ChainPanelProps {
  eyebrow: string
  title: string
  amount?: string
  unit?: string
  children: ReactNode
}

export function ChainPanel({
  eyebrow,
  title,
  amount = '—',
  unit,
  children,
}: ChainPanelProps) {
  return (
    <section className="flex min-w-0 flex-col rounded border border-line bg-surface p-6 sm:p-7">
      <p className="text-xs font-bold tracking-widest text-muted uppercase">
        {eyebrow}
      </p>
      <h2 className="mt-2 text-lg font-medium">{title}</h2>
      <p className="mt-8 font-display text-6xl leading-none break-words">
        {amount}{' '}
        {unit ? (
          <span className="font-display text-2xl text-muted italic">{unit}</span>
        ) : null}
      </p>
      <div className="mt-8 space-y-4 text-base leading-relaxed">{children}</div>
    </section>
  )
}
