import { Link } from 'react-router-dom'
import { ThemeToggle } from '../theme/ThemeToggle'

export function TopBar() {
  return (
    <header className="border-b border-line">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-5">
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <Link
            to="/"
            className="font-display text-3xl text-ink focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
          >
            Vadra
          </Link>
          <span className="text-xs font-bold tracking-wide text-muted uppercase">
            Shielded ZEC → BNB Chain
          </span>
        </div>
        <nav className="flex items-center gap-3" aria-label="Main navigation">
          <Link
            to="/request"
            className="flex min-h-11 items-center rounded-full px-3 text-sm font-bold text-ink underline decoration-line underline-offset-4 transition-colors hover:decoration-ink focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
          >
            Request a payment
          </Link>
          <ThemeToggle />
        </nav>
      </div>
    </header>
  )
}
