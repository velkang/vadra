import { Outlet } from 'react-router-dom'
import { TopBar } from './TopBar'

export function AppLayout() {
  return (
    <div className="min-h-dvh bg-paper text-ink">
      <TopBar />
      <main className="mx-auto w-full max-w-6xl px-6 py-10 sm:py-14">
        <Outlet />
      </main>
      <footer className="mx-auto max-w-6xl px-6 pt-4 pb-10 text-sm leading-relaxed text-muted">
        Shielded ZEC → BNB Chain. No accounts. No backend.
      </footer>
    </div>
  )
}
