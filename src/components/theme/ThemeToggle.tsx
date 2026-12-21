import { useTheme } from './theme-context'

export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme()
  const nextTheme = theme === 'dark' ? 'light' : 'dark'

  return (
    <button
      type="button"
      onClick={toggleTheme}
      className="min-h-11 cursor-pointer rounded-full border border-line px-4 text-sm font-bold text-ink transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent active:bg-surface-raised"
      aria-label={`Switch to ${nextTheme} theme`}
    >
      {nextTheme === 'dark' ? 'Dark' : 'Light'} mode
    </button>
  )
}
