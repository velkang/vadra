import { describe, expect, it, vi } from 'vitest'
import { getBnbPayout } from './bnb'
import { getUsdtPayout } from './bsc'
import { getBscAddressFreshness } from './bscFreshness'
import {
  buildGasQuoteRequest,
  buildPayQuoteRequest,
  buildSelfQuoteRequest,
  getDryQuote,
  getOneClickStatus,
  submitDeposit,
} from './oneClick'
import { getZcashTransaction } from './zcashExplorer'

const userTransparentAddress = 't1UserTransparentAddressMustNeverLeaveTheWallet'
const serviceDepositAddress = 't1ServiceOwnedDepositAddress'
const shieldedAddress = 'u1testshieldedaddress'
const recipient = '0x1234567890AbcdEF1234567890aBcdef12345678'
const zcashTxId = 'a'.repeat(64)
const bscTxHash = `0x${'b'.repeat(64)}`

function recordingFetch(response: Response) {
  const calls: Array<{ url: string; body: string }> = []
  const fetchMock = vi.fn<typeof fetch>().mockImplementation(async (input, init) => {
    calls.push({ url: String(input), body: String(init?.body ?? '') })
    return response.clone()
  })
  return { calls, fetchMock }
}

function expectNoUserTransparentAddress(calls: Array<{ url: string; body: string }>) {
  expect(calls.length).toBeGreaterThan(0)
  for (const call of calls) {
    expect(`${call.url}\n${call.body}`).not.toContain(userTransparentAddress)
    expect(`${call.url}\n${call.body}`).not.toContain('t1UserTransparent')
  }
}

describe('outgoing request privacy boundary', () => {
  it('refuses every quote type when the user refund account is transparent', () => {
    expect(() => buildSelfQuoteRequest('0.01', recipient, userTransparentAddress)).toThrow('Shield account')
    expect(() => buildPayQuoteRequest('5', recipient, userTransparentAddress)).toThrow('Shield account')
    expect(() => buildGasQuoteRequest(recipient, userTransparentAddress)).toThrow('Shield account')
  })

  it('sends only the u1 refund account in self, exact-output, and gas quotes', async () => {
    const { calls, fetchMock } = recordingFetch(new Response(JSON.stringify({ quote: {
      amountInFormatted: '0.01', amountOutFormatted: '6', timeEstimate: 120,
      refundFee: '32000', withdrawFee: '1',
    } })))
    const requests = [
      buildSelfQuoteRequest('0.01', recipient, shieldedAddress),
      buildPayQuoteRequest('5', recipient, shieldedAddress),
      buildGasQuoteRequest(recipient, shieldedAddress),
    ]
    for (const request of requests) await getDryQuote(request, fetchMock)
    expect(calls).toHaveLength(3)
    for (const call of calls) {
      expect(call.body).toContain(shieldedAddress)
      expect(call.body).toContain('"refundType":"ORIGIN_CHAIN"')
    }
    expectNoUserTransparentAddress(calls)
  })

  it('uses only service deposit addresses and public transaction hashes for tracking', async () => {
    const { calls, fetchMock } = recordingFetch(new Response(JSON.stringify({ status: 'PROCESSING' })))
    await getOneClickStatus(serviceDepositAddress, fetchMock)
    await submitDeposit(serviceDepositAddress, zcashTxId, fetchMock)
    await expect(getZcashTransaction(zcashTxId, fetchMock)).rejects.toThrow('Could not verify')
    expect(calls[0]?.url).toContain(serviceDepositAddress)
    expectNoUserTransparentAddress(calls)
  })

  it('sends only BSC recipients and transaction hashes to BSC RPC', async () => {
    const successfulReceipt = new Response(JSON.stringify({ result: { status: '0x1', logs: [] } }))
    const usdt = recordingFetch(successfulReceipt)
    await expect(getUsdtPayout(bscTxHash, recipient, usdt.fetchMock)).rejects.toThrow('No USDT transfer')
    expectNoUserTransparentAddress(usdt.calls)

    const freshness = recordingFetch(new Response(JSON.stringify([
      { id: 1, result: '0x0' }, { id: 2, result: '0x0' }, { id: 3, result: '0x0' },
    ])))
    await getBscAddressFreshness(recipient, freshness.fetchMock)
    expectNoUserTransparentAddress(freshness.calls)

    const bnb = recordingFetch(new Response(JSON.stringify({ result: { status: '0x1', logs: [] } })))
    await expect(getBnbPayout(bscTxHash, recipient, bnb.fetchMock)).rejects.toThrow()
    expectNoUserTransparentAddress(bnb.calls)
  })
})
