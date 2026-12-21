interface ProgressStepProps {
  label: string
  number: number
  status?: 'waiting' | 'active' | 'complete' | 'failed'
  detail?: string
}

export function ProgressStep({ label, number, status = 'waiting', detail }: ProgressStepProps) {
  return (
    <li className="flex min-w-0 flex-1 flex-col items-center gap-2 text-center lg:flex-row lg:text-left">
      <span
        aria-hidden="true"
        className={`grid size-9 shrink-0 place-items-center rounded-full border text-sm font-bold tabular-nums ${
          status === 'complete' ? 'border-success bg-success text-paper' :
            status === 'failed' ? 'border-error text-error' :
              status === 'active' ? 'border-solid border-on-accent' : 'border-dashed border-step'
        }`}
      >
        {status === 'complete' ? '✓' : number}
      </span>
      <span className="text-xs leading-snug font-bold sm:text-sm">
        {label}
        {detail ? <span className="mt-1 block text-xs font-normal text-on-accent/80">{detail}</span> : null}
      </span>
    </li>
  )
}
