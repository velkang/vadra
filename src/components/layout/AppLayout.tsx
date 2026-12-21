import { Outlet } from 'react-router-dom'
import { TopBar } from './TopBar'

export function AppLayout() {
  return (
    <div className="min-h-dvh text-ink">
      <TopBar />
      <main className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8 lg:py-16">
        <Outlet />
      </main>
      <footer className="mx-auto flex w-full max-w-7xl flex-col gap-2 px-4 pt-6 pb-8 text-sm leading-relaxed text-muted sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:pb-10 lg:px-8">
        <p>Shielded ZEC → BNB Chain.</p>
        <p>No accounts. No backend. Mainnet.</p>
      </footer>
    </div>
  )
}
