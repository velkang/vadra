interface ProgressStepProps {
  label: string
  number: number
  status?: 'waiting' | 'active' | 'complete' | 'failed'
  detail?: string
}

export function ProgressStep({ label, number, status = 'waiting', detail }: ProgressStepProps) {
  return (
    <li className="relative z-10 flex min-w-0 flex-1 flex-col items-center gap-2 text-center lg:flex-row lg:items-center lg:gap-3 lg:text-left">
      <span
        aria-hidden="true"
        className={`grid size-10 shrink-0 place-items-center rounded-full border text-sm font-bold tabular-nums transition-colors ${
          status === 'complete' ? 'border-success bg-success text-paper' :
            status === 'failed' ? 'border-error bg-accent text-error' :
              status === 'active' ? 'border-on-accent bg-on-accent/15 text-on-accent' : 'border-dashed border-step bg-accent text-on-accent/70'
        }`}
      >
        {status === 'complete' ? '✓' : number}
      </span>
      <span className="text-[11px] leading-snug font-bold sm:text-xs lg:text-sm">
        {label}
        {detail ? <span className="mt-1 block text-[11px] font-normal text-on-accent/80">{detail}</span> : null}
      </span>
    </li>
  )
}
