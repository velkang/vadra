import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ThemeProvider } from './ThemeProvider'
import { ThemeToggle } from './ThemeToggle'

function renderToggle() {
  return render(
    <ThemeProvider>
      <ThemeToggle />
    </ThemeProvider>,
  )
}

describe('theme behaviour', () => {
  it('defaults to light when the system prefers light', () => {
    renderToggle()
    expect(document.documentElement).not.toHaveClass('dark')
    expect(screen.getByRole('button', { name: 'Switch to dark theme' })).toBeVisible()
  })

  it('restores the explicit dark preference applied before first paint', () => {
    document.documentElement.classList.add('dark')
    renderToggle()
    expect(document.documentElement).toHaveClass('dark')
    expect(screen.getByRole('button', { name: 'Switch to light theme' })).toBeVisible()
  })

  it('toggles and persists an explicit preference', async () => {
    const user = userEvent.setup()
    renderToggle()
    await user.click(screen.getByRole('button', { name: 'Switch to dark theme' }))
    expect(document.documentElement).toHaveClass('dark')
    expect(window.localStorage.getItem('vadra-theme')).toBe('dark')
    await user.click(screen.getByRole('button', { name: 'Switch to light theme' }))
    expect(document.documentElement).not.toHaveClass('dark')
    expect(window.localStorage.getItem('vadra-theme')).toBe('light')
  })

  it('follows system changes only without an explicit preference', async () => {
    let listener: ((event: MediaQueryListEvent) => void) | undefined
    const media = {
      matches: false,
      media: '(prefers-color-scheme: dark)',
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn((_: string, callback: (event: MediaQueryListEvent) => void) => {
        listener = callback
      }),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }
    vi.mocked(window.matchMedia).mockReturnValue(media as unknown as MediaQueryList)
    const user = userEvent.setup()
    renderToggle()

    await act(async () => {
      listener?.({ matches: true } as MediaQueryListEvent)
    })
    expect(document.documentElement).toHaveClass('dark')

    await user.click(screen.getByRole('button', { name: 'Switch to light theme' }))
    await act(async () => {
      listener?.({ matches: true } as MediaQueryListEvent)
    })
    expect(document.documentElement).not.toHaveClass('dark')
  })
})
