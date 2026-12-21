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
        className="button-primary mt-8"
      >
        Go home
      </Link>
    </section>
  )
}
