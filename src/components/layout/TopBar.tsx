import { Link } from 'react-router-dom'
import { ThemeToggle } from '../theme/ThemeToggle'

export function TopBar() {
  return (
    <header className="border-b border-line/80 bg-paper/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-4 sm:px-6 sm:py-5 lg:px-8">
        <div className="flex items-center gap-3 sm:gap-5">
          <Link
            to="/"
            className="focus-ring flex items-center gap-2.5 rounded-sm text-ink"
          >
            <svg aria-hidden="true" viewBox="0 0 32 36" className="h-8 w-7 text-accent-text" fill="none">
              <path d="M16 2 29 7v9c0 8.2-5.2 14.5-13 18C8.2 30.5 3 24.2 3 16V7L16 2Z" stroke="currentColor" strokeWidth="1.8" />
              <path d="m10 22 5-6 3 3 5-7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span className="font-display text-3xl leading-none tracking-tight">Vadra</span>
          </Link>
          <span className="hidden text-[11px] font-bold tracking-[0.16em] text-muted uppercase lg:inline">
            Shielded ZEC → BNB Chain
          </span>
        </div>
        <nav className="flex items-center gap-1.5 sm:gap-3" aria-label="Main navigation">
          <Link
            to="/request"
            aria-label="Request a payment"
            className="focus-ring flex min-h-11 items-center rounded-full px-3 text-sm font-bold text-ink transition-colors hover:bg-surface-raised"
          >
            <span className="sm:hidden">Request</span>
            <span className="hidden sm:inline">Request a payment</span>
          </Link>
          <ThemeToggle />
        </nav>
      </div>
    </header>
  )
}
