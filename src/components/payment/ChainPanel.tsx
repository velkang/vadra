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
    <section className="panel-shadow flex min-w-0 flex-1 flex-col rounded-2xl border border-line/80 bg-surface p-5 sm:p-7">
      <div className="flex items-center justify-between gap-4">
        <p className="text-[11px] font-bold tracking-[0.18em] text-muted uppercase">
          {eyebrow}
        </p>
        <span aria-hidden="true" className="h-px w-8 bg-line" />
      </div>
      <h2 className="mt-3 text-base font-medium text-muted">{title}</h2>
      <p className="mt-6 font-display text-5xl leading-none tracking-tight break-words tabular-nums sm:mt-8 sm:text-6xl">
        {amount}{' '}
        {unit ? (
          <span className="font-display text-2xl text-muted italic">{unit}</span>
        ) : null}
      </p>
      <div className="mt-7 space-y-4 border-t border-line/80 pt-6 text-base leading-relaxed sm:mt-8">{children}</div>
    </section>
  )
}
