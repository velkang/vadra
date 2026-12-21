import { Link } from 'react-router-dom'

export function NotFoundRoute() {
  return (
    <section className="max-w-2xl">
      <p className="text-xs font-bold tracking-widest text-muted uppercase">
        Not found
      </p>
      <h1 className="mt-3 font-display text-4xl">This page does not exist.</h1>
      <p className="mt-4 text-base text-muted">
        Return to the main payment screen.
      </p>
      <Link
        to="/"
        className="mt-8 inline-flex min-h-11 items-center rounded-full bg-ink px-5 text-sm font-bold text-paper hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
      >
        Go home
      </Link>
    </section>
  )
}
