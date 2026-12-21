import { describe, expect, it, vi } from 'vitest'
import { getBscAddressFreshness } from './bscFreshness'

const address = '0xabCDEF1234567890ABcDEF1234567890aBCDeF12'

function rpcResponse(nonce: string, bnbBalance: string, usdtBalance: string, status = 200): Response {
  return new Response(JSON.stringify([
    { jsonrpc: '2.0', id: 1, result: nonce },
    { jsonrpc: '2.0', id: 2, result: bnbBalance },
    { jsonrpc: '2.0', id: 3, result: usdtBalance },
  ]), { status })
}

describe('BSC address freshness', () => {
  it('passes only when nonce, BNB, and USDT balances are all zero', async () => {
    const fetcher = vi.fn().mockResolvedValue(rpcResponse('0x0', '0x0', '0x0'))
    await expect(getBscAddressFreshness(address, fetcher)).resolves.toEqual({
      nonce: '0', bnbBalance: '0', usdtBalance: '0', fresh: true,
    })
    const [, options] = fetcher.mock.calls[0]
    const requests = JSON.parse(options.body as string)
    expect(requests.map((request: { method: string }) => request.method)).toEqual([
      'eth_getTransactionCount', 'eth_getBalance', 'eth_call',
    ])
    expect(requests[2].params[0].data).toBe(`0x70a08231${address.slice(2).toLowerCase().padStart(64, '0')}`)
  })

  it.each([
    ['0x1', '0x0', '0x0'],
    ['0x0', '0xde0b6b3a7640000', '0x0'],
    ['0x0', '0x0', '0x5b7373d5fd939fca'],
  ])('warns when any history value is nonzero', async (nonce, bnb, usdt) => {
    const result = await getBscAddressFreshness(address, vi.fn().mockResolvedValue(rpcResponse(nonce, bnb, usdt)))
    expect(result.fresh).toBe(false)
    expect(result.nonce).toBe(BigInt(nonce).toString())
    expect(result.bnbBalance).toBe(BigInt(bnb).toString())
    expect(result.usdtBalance).toBe(BigInt(usdt).toString())
  })

  it('accepts the zero-padded 32-byte value returned by USDT balanceOf', async () => {
    const result = await getBscAddressFreshness(address, vi.fn().mockResolvedValue(rpcResponse(
      '0x2a', '0x1234', '0x0000000000000000000000000000000000000000000000000de0b6b3a7640000',
    )))
    expect(result.fresh).toBe(false)
    expect(result.usdtBalance).toBe('1000000000000000000')
  })

  it('does not block when the RPC is unreachable or unsuccessful', async () => {
    await expect(getBscAddressFreshness(address, vi.fn().mockRejectedValue(new Error('offline'))))
      .rejects.toThrow('You can still continue')
    await expect(getBscAddressFreshness(address, vi.fn().mockResolvedValue(rpcResponse('0x0', '0x0', '0x0', 500))))
      .rejects.toThrow('You can still continue')
  })

  it('fails closed on unreadable or malformed RPC data', async () => {
    await expect(getBscAddressFreshness(address, vi.fn().mockResolvedValue(new Response('not json'))))
      .rejects.toThrow('You can still continue')
    await expect(getBscAddressFreshness(address, vi.fn().mockResolvedValue(new Response('{}'))))
      .rejects.toThrow('You can still continue')
    await expect(getBscAddressFreshness(address, vi.fn().mockResolvedValue(rpcResponse('invalid', '0x0', '0x0'))))
      .rejects.toThrow('You can still continue')
  })

  it('rejects an invalid address before making an RPC request', async () => {
    const fetcher = vi.fn()
    await expect(getBscAddressFreshness('0x123', fetcher)).rejects.toThrow('valid BSC address')
    expect(fetcher).not.toHaveBeenCalled()
  })
})
