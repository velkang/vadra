import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { FakeWallet } from '../wallet/FakeWallet'
import { WalletProvider } from '../wallet/WalletProvider'
import { PayRoute } from './PayRoute'

const recipient = '0x1234567890AbcdEF1234567890aBcdef12345678'

function renderAt(path: string) {
  const wallet = new FakeWallet()
  wallet.restoreResult = true
  render(<MemoryRouter initialEntries={[path]}><WalletProvider wallet={wallet}><PayRoute /></WalletProvider></MemoryRouter>)
}

describe('PayRoute', () => {
  it('renders validated recipient, exact amount, and note without executing markup', async () => {
    const note = '<img src=x onerror=alert(1)> Invoice & lunch'
    renderAt(`/pay?to=${recipient}&usdt=5&note=${encodeURIComponent(note)}`)
    expect(await screen.findByText(/Invoice & lunch/)).toBeVisible()
    expect(screen.getByText(new RegExp(recipient))).toBeVisible()
    expect(document.querySelector('img')).toBeNull()
    expect(screen.getByRole('checkbox')).not.toBeChecked()
  })

  it.each([
    '/pay',
    '/pay?to=0x123&usdt=5',
    `/pay?to=${recipient}&usdt=0`,
    `/pay?to=${recipient}&usdt=10001`,
    `/pay?to=${recipient}&usdt=5&note=${'x'.repeat(141)}`,
    `/pay?to=${recipient}&usdt=5&usdt=6`,
  ])('rejects invalid untrusted input %s without starting the payment UI', (path) => {
    renderAt(path)
    expect(screen.getByRole('alert')).toHaveTextContent('payment link')
    expect(screen.queryByRole('button', { name: /quote/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
  })
})
