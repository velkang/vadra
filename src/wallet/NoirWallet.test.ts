import { describe, expect, it, vi } from 'vitest'
import { NoirWallet } from './NoirWallet'

function createAdapter() {
  return {
    detect: vi.fn().mockResolvedValue(true),
    connect: vi.fn().mockResolvedValue({
      transparent: '',
      shielded: 'u1testshieldedaddress',
      accounts: [],
    }),
    getBalance: vi.fn().mockResolvedValue({
      transparent: '0',
      shielded: '0.25',
      accounts: [],
    }),
    shieldedAddress: 'u1testshieldedaddress',
    signAndSendTransaction: vi.fn().mockResolvedValue('zcash-tx-id'),
  }
}

describe('NoirWallet', () => {
  it('detects, connects, and reads only the shielded balance and address', async () => {
    const adapter = createAdapter()
    const wallet = new NoirWallet(async () => adapter)

    expect(wallet.getShieldedAddress()).toBeNull()
    expect(await wallet.detect()).toBe(true)
    await wallet.connect()
    expect(wallet.getShieldedAddress()).toBe('u1testshieldedaddress')
    expect(await wallet.getShieldBalance()).toBe('0.25')
    expect(adapter.detect).toHaveBeenCalledOnce()
    expect(adapter.connect).toHaveBeenCalledOnce()
  })

  it('restores an approved session with the silent account request', async () => {
    const adapter = createAdapter()
    const wallet = new NoirWallet(async () => adapter)

    expect(await wallet.restore()).toBe(true)
    expect(adapter.connect).toHaveBeenCalledWith({ silent: true })
    expect(wallet.getShieldedAddress()).toBe('u1testshieldedaddress')
  })

  it('does not report a restored session when silent connection fails', async () => {
    const adapter = createAdapter()
    adapter.connect.mockRejectedValueOnce(new Error('not authorized'))
    const wallet = new NoirWallet(async () => adapter)

    expect(await wallet.restore()).toBe(false)
    expect(adapter.connect).toHaveBeenCalledWith({ silent: true })
  })

  it('always forces shielded funding when sending', async () => {
    const adapter = createAdapter()
    const wallet = new NoirWallet(async () => adapter)

    expect(await wallet.send({ to: 'u1recipient', amount: '0.01' })).toBe(
      'zcash-tx-id',
    )
    expect(adapter.signAndSendTransaction).toHaveBeenCalledWith({
      to: 'u1recipient',
      amount: '0.01',
      fundingSource: 'shielded',
    })
  })
})
