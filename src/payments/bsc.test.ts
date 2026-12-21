import { describe, expect, it, vi } from 'vitest'
import { getUsdtPayout } from './bsc'

const txHash = '0xcccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc'
const recipient = '0xfEDCBA0987654321FeDcbA0987654321fedCBA09'
const recordedReceipt = {
  jsonrpc: '2.0',
  id: 1,
  result: {
    status: '0x1',
    transactionHash: txHash,
    logs: [
      {
        address: '0x55d398326f99059ff775485246999027b3197955',
        topics: [
          '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
          '0x000000000000000000000000073c8a225c8cf9d3f9157f5c1a1dbe02407f5720',
          '0x000000000000000000000000fedcba0987654321fedcba0987654321fedcba09',
        ],
        data: '0x0000000000000000000000000000000000000000000000005b7373d5fd939fca',
      },
    ],
  },
}

function fetchWith(body: unknown, status = 200) {
  return vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify(body), { status }))
}

describe('BSC USDT payout reader', () => {
  it('verifies run 1 payout from the recipient USDT Transfer log', async () => {
    const fetchMock = fetchWith(recordedReceipt)
    await expect(getUsdtPayout(txHash, recipient, fetchMock)).resolves.toEqual({
      txHash,
      amountBaseUnits: '6589738042692706250',
      amount: '6.58973804269270625',
    })
    expect(fetchMock).toHaveBeenCalledWith('https://bsc-dataseed.binance.org', expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_getTransactionReceipt', params: [txHash] }),
    }))
  })

  it('does not accept a successful receipt without a transfer to the recipient', async () => {
    const wrongRecipient = '0x0000000000000000000000000000000000000001'
    await expect(getUsdtPayout(txHash, wrongRecipient, fetchWith(recordedReceipt))).rejects.toThrow(
      'No USDT transfer to this recipient',
    )
  })

  it('keeps an unconfirmed or unavailable payout pending', async () => {
    await expect(getUsdtPayout(txHash, recipient, fetchWith({ result: null }))).rejects.toThrow('not confirmed yet')
    await expect(getUsdtPayout(txHash, recipient, fetchWith(recordedReceipt, 500))).rejects.toThrow('not confirmed yet')
    await expect(getUsdtPayout(txHash, recipient, vi.fn().mockRejectedValue(new Error('offline')))).rejects.toThrow('Tracking will retry')
  })

  it('rejects invalid lookup inputs before making a request', async () => {
    const fetchMock = fetchWith(recordedReceipt)
    await expect(getUsdtPayout('bad', recipient, fetchMock)).rejects.toThrow('Invalid BSC payout lookup')
    await expect(getUsdtPayout(txHash, 'bad', fetchMock)).rejects.toThrow('Invalid BSC payout lookup')
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
