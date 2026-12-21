import { describe, expect, it, vi } from 'vitest'
import { getBnbPayout } from './bnb'

const txHash = `0x${'b'.repeat(64)}`
const recipient = '0xabCDEF1234567890ABcDEF1234567890aBCDeF12'

function successfulRpc(fetcher: ReturnType<typeof vi.fn>, value = `0x${(2990000000000000n).toString(16)}`) {
  fetcher.mockImplementation(async (_url, options) => {
    const request = JSON.parse(options.body as string)
    const result = request.method === 'eth_getTransactionByHash'
      ? { to: recipient, value }
      : { status: '0x1' }
    return new Response(JSON.stringify({ jsonrpc: '2.0', id: 1, result }))
  })
}

function omniBridgeRpc(fetcher: ReturnType<typeof vi.fn>, overrides: Record<string, unknown> = {}) {
  const amount = BigInt('2877737983579084').toString(16).padStart(64, '0')
  const recipientWord = recipient.slice(2).toLowerCase().padStart(64, '0')
  fetcher.mockImplementation(async (_url, options) => {
    const request = JSON.parse(options.body as string)
    const result = request.method === 'eth_getTransactionByHash'
      ? { to: '0x073c8a225c8cf9d3f9157f5c1a1dbe02407f5720', value: '0x0' }
      : {
        status: '0x1',
        logs: [{
          address: '0x073c8a225c8cf9d3f9157f5c1a1dbe02407f5720',
          topics: ['0x149a9b4894cd196e577373565ed775a142868c352c10f7a522ff7791bdc2fc3c'],
          data: `0x${'0'.repeat(64)}${amount}${recipientWord}${'0'.repeat(64)}`,
        }],
        ...overrides,
      }
    return new Response(JSON.stringify({ jsonrpc: '2.0', id: 1, result }))
  })
}

describe('BNB payout verification', () => {
  it('verifies the confirmed Omni Bridge native payout observed in the live gas leg', async () => {
    const fetcher = vi.fn()
    omniBridgeRpc(fetcher)
    await expect(getBnbPayout(txHash, recipient, fetcher)).resolves.toEqual({
      txHash, amount: '0.002877737983579084', amountBaseUnits: '2877737983579084',
    })
  })

  it('rejects spoofed bridge events and events for another recipient', async () => {
    const wrongContract = vi.fn()
    omniBridgeRpc(wrongContract, {
      logs: [{
        address: `0x${'1'.repeat(40)}`,
        topics: ['0x149a9b4894cd196e577373565ed775a142868c352c10f7a522ff7791bdc2fc3c'],
        data: `0x${'0'.repeat(63)}1${'0'.repeat(64)}`,
      }],
    })
    await expect(getBnbPayout(txHash, recipient, wrongContract)).rejects.toThrow('No matching BNB payout')

    const wrongRecipient = vi.fn()
    omniBridgeRpc(wrongRecipient, {
      logs: [{
        address: '0x073c8a225c8cf9d3f9157f5c1a1dbe02407f5720',
        topics: ['0x149a9b4894cd196e577373565ed775a142868c352c10f7a522ff7791bdc2fc3c'],
        data: `0x${'0'.repeat(63)}1${'1'.repeat(64)}`,
      }],
    })
    await expect(getBnbPayout(txHash, recipient, wrongRecipient)).rejects.toThrow('No matching BNB payout')
  })
  it('verifies a confirmed native transfer to the exact recipient', async () => {
    const fetcher = vi.fn()
    successfulRpc(fetcher)
    await expect(getBnbPayout(txHash, recipient, fetcher)).resolves.toEqual({
      txHash, amount: '0.00299', amountBaseUnits: '2990000000000000',
    })
    expect(fetcher).toHaveBeenCalledTimes(2)
  })

  it('rejects a transfer to another recipient', async () => {
    const fetcher = vi.fn()
    successfulRpc(fetcher)
    await expect(getBnbPayout(txHash, `0x${'1'.repeat(40)}`, fetcher)).rejects.toThrow('No matching BNB payout')
  })

  it('rejects failed, zero-value, and missing transactions', async () => {
    const failed = vi.fn()
    successfulRpc(failed)
    failed.mockImplementation(async (_url, options) => {
      const request = JSON.parse(options.body as string)
      const result = request.method === 'eth_getTransactionByHash'
        ? { to: recipient, value: '0x1' }
        : { status: '0x0' }
      return new Response(JSON.stringify({ result }))
    })
    await expect(getBnbPayout(txHash, recipient, failed)).rejects.toThrow('No matching BNB payout')

    const zero = vi.fn()
    successfulRpc(zero, '0x0')
    await expect(getBnbPayout(txHash, recipient, zero)).rejects.toThrow('No matching BNB payout')

    const missing = vi.fn().mockResolvedValue(new Response(JSON.stringify({ result: null })))
    await expect(getBnbPayout(txHash, recipient, missing)).rejects.toThrow('Could not read the BNB payout')
  })

  it('rejects invalid lookups and RPC failures without a false pass', async () => {
    await expect(getBnbPayout('invalid', recipient, vi.fn())).rejects.toThrow('Invalid BNB payout lookup')
    await expect(getBnbPayout(txHash, recipient, vi.fn().mockRejectedValue(new Error('offline'))))
      .rejects.toThrow('Could not read the BNB payout')
  })
})
