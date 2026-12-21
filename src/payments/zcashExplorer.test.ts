import { describe, expect, it, vi } from 'vitest'
import { getZcashTransaction, isShieldedFunding, shieldedRefundAmount } from './zcashExplorer'

const mainPaymentHash = '1111111111111111111111111111111111111111111111111111111111111111'
const refundHash = 'ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff'

function explorerResponse(hash: string, inputCount: number, shieldedValueDelta: number): Response {
  return {
    ok: true,
    json: async () => ({
      data: { [hash]: { transaction: { input_count: inputCount, shielded_value_delta: shieldedValueDelta } } },
    }),
  } as unknown as Response
}

describe('Zcash explorer verification', () => {
  it('recognizes the recorded zero-input shielded main payment', async () => {
    const fetcher = vi.fn().mockResolvedValue(explorerResponse(mainPaymentHash, 0, -1_003_000))
    const transaction = await getZcashTransaction(mainPaymentHash, fetcher)

    expect(transaction).toEqual({ hash: mainPaymentHash, inputCount: 0, shieldedValueDelta: -1_003_000 })
    expect(isShieldedFunding(transaction)).toBe(true)
    expect(fetcher).toHaveBeenCalledWith(`https://api.blockchair.com/zcash/dashboards/transaction/${mainPaymentHash}`)
  })

  it('rejects transparent-funded and non-negative-delta payments', () => {
    expect(isShieldedFunding({ hash: mainPaymentHash, inputCount: 1, shieldedValueDelta: -1_003_000 })).toBe(false)
    expect(isShieldedFunding({ hash: mainPaymentHash, inputCount: 0, shieldedValueDelta: 0 })).toBe(false)
  })

  it('derives the exact chain refund amount from the recorded positive shielded delta', async () => {
    const transaction = await getZcashTransaction(
      refundHash,
      vi.fn().mockResolvedValue(explorerResponse(refundHash, 2, 475_000)),
    )
    expect(shieldedRefundAmount(transaction)).toBe('0.00475')
  })

  it('does not derive a refund from a non-positive shielded delta', () => {
    expect(() => shieldedRefundAmount({ hash: refundHash, inputCount: 0, shieldedValueDelta: 0 })).toThrow(/No shielded value/)
    expect(() => shieldedRefundAmount({ hash: refundHash, inputCount: 0, shieldedValueDelta: -1 })).toThrow(/No shielded value/)
  })

  it('fails closed for an invalid transaction id', async () => {
    const fetcher = vi.fn()
    await expect(getZcashTransaction('not-a-transaction', fetcher)).rejects.toThrow('Invalid Zcash transaction id.')
    expect(fetcher).not.toHaveBeenCalled()
  })

  it('fails closed when the explorer is unavailable', async () => {
    await expect(getZcashTransaction(mainPaymentHash, vi.fn().mockRejectedValue(new Error('offline'))))
      .rejects.toThrow('Could not verify the Zcash transaction. The explorer is unavailable.')
  })

  it('fails closed for unreadable, unsuccessful, and malformed responses', async () => {
    const unreadable = { ok: true, json: async () => { throw new Error('bad JSON') } } as unknown as Response
    await expect(getZcashTransaction(mainPaymentHash, vi.fn().mockResolvedValue(unreadable)))
      .rejects.toThrow('unreadable response')

    const missing = { ok: false, json: async () => ({ data: {} }) } as Response
    await expect(getZcashTransaction(mainPaymentHash, vi.fn().mockResolvedValue(missing)))
      .rejects.toThrow('Try again later')

    const malformed = {
      ok: true,
      json: async () => ({ data: { [mainPaymentHash]: { transaction: { input_count: '0', shielded_value_delta: -1 } } } }),
    } as unknown as Response
    await expect(getZcashTransaction(mainPaymentHash, vi.fn().mockResolvedValue(malformed)))
      .rejects.toThrow('Try again later')
  })
})
