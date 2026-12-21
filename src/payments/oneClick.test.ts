import { describe, expect, it, vi } from 'vitest'
import { buildGasQuoteRequest, buildPayQuoteRequest, buildSelfQuoteRequest, getDryQuote, getOneClickStatus, submitDeposit } from './oneClick'

const recipient = '0x1234567890AbcdEF1234567890aBcdef12345678'
const shielded = 'u1testshieldedaddress'
const now = new Date('2026-12-19T06:00:00.000Z')
const recordedQuote = {
  quote: {
    amountIn: '1000000',
    amountInFormatted: '0.01',
    amountOut: '6589738000000000000',
    amountOutFormatted: '6.589738',
    minAmountOut: '6520830620000000000',
    timeEstimate: 460,
    refundFee: '32000',
    withdrawFee: '9966477110073234',
    depositAddress: null,
  },
}

describe('self-payment quote request', () => {
  it('builds an exact-input dry quote with a shielded origin-chain refund', () => {
    expect(buildSelfQuoteRequest('0.01', recipient, shielded, now)).toEqual({
      dry: true,
      swapType: 'EXACT_INPUT',
      slippageTolerance: 100,
      originAsset: 'nep141:zec.omft.near',
      depositType: 'ORIGIN_CHAIN',
      destinationAsset: 'nep141:bnb-0x55d398326f99059ff775485246999027b3197955.omdep.near',
      amount: '1000000',
      recipient,
      recipientType: 'DESTINATION_CHAIN',
      deadline: '2026-12-19T07:00:00.000Z',
      refundTo: shielded,
      refundType: 'ORIGIN_CHAIN',
    })
  })

  it.each([null, '', 't1transparentaddress'])('refuses to quote with refund address %s', (address) => {
    expect(() => buildSelfQuoteRequest('0.01', recipient, address, now)).toThrow(
      'Connect a Noir Shield account before requesting a quote.',
    )
  })

  it('validates recipient and amount before creating a request', () => {
    expect(() => buildSelfQuoteRequest('0.01', '0x123', shielded, now)).toThrow('valid BSC address')
    expect(() => buildSelfQuoteRequest('1.01', recipient, shielded, now)).toThrow('maximum payment is 1 ZEC')
  })
})

describe('pay-link quote request', () => {
  it('builds an exact-output USDT quote with shielded origin-chain refund', () => {
    expect(buildPayQuoteRequest('5', recipient, shielded, now)).toEqual({
      dry: true,
      swapType: 'EXACT_OUTPUT',
      slippageTolerance: 100,
      originAsset: 'nep141:zec.omft.near',
      depositType: 'ORIGIN_CHAIN',
      destinationAsset: 'nep141:bnb-0x55d398326f99059ff775485246999027b3197955.omdep.near',
      amount: '5000000000000000000',
      recipient,
      recipientType: 'DESTINATION_CHAIN',
      deadline: '2026-12-19T07:00:00.000Z',
      refundTo: shielded,
      refundType: 'ORIGIN_CHAIN',
    })
    expect(buildPayQuoteRequest('5', recipient, shielded, now, false).dry).toBe(false)
  })

  it('validates exact amount and refund account', () => {
    expect(() => buildPayQuoteRequest('10001', recipient, shielded, now)).toThrow('maximum request is 10,000 USDT')
    expect(() => buildPayQuoteRequest('5', recipient, null, now)).toThrow('Connect a Noir Shield account')
  })
})

describe('gas quote request', () => {
  it('uses exactly 0.002 ZEC to native BNB with the same recipient and shielded refund', () => {
    expect(buildGasQuoteRequest(recipient, shielded, now)).toEqual(expect.objectContaining({
      dry: true,
      swapType: 'EXACT_INPUT',
      amount: '200000',
      destinationAsset: 'nep141:bnb.omdep.near',
      recipient,
      refundTo: shielded,
      refundType: 'ORIGIN_CHAIN',
    }))
  })
})

describe('1Click client', () => {
  it('parses a recorded successful quote and sends the exact request', async () => {
    const request = buildSelfQuoteRequest('0.01', recipient, shielded, now)
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify(recordedQuote), { status: 200 }),
    )

    const result = await getDryQuote(request, fetchMock)
    expect(result.quote.amountOutFormatted).toBe('6.589738')
    expect(result.quote.refundFee).toBe('32000')
    expect(result.quoteRequest).toBe(request)
    expect(fetchMock).toHaveBeenCalledWith('https://1click.chaindefuser.com/v0/quote', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(request),
    })
  })

  it('shows a recorded 1Click rejection without inventing a quote', async () => {
    const request = buildSelfQuoteRequest('0.01', recipient, shielded, now)
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ message: 'Amount is too low' }), { status: 400 }),
    )

    await expect(getDryQuote(request, fetchMock)).rejects.toThrow(
      '1Click rejected the quote: Amount is too low Try another amount.',
    )
  })

  it('handles network failures and incomplete successful responses', async () => {
    const request = buildSelfQuoteRequest('0.01', recipient, shielded, now)
    await expect(getDryQuote(request, vi.fn().mockRejectedValue(new Error('offline')))).rejects.toThrow(
      '1Click could not be reached.',
    )
    await expect(
      getDryQuote(request, vi.fn().mockResolvedValue(new Response('{}', { status: 200 }))),
    ).rejects.toThrow('1Click rejected the quote')
    await expect(
      getDryQuote(request, vi.fn().mockResolvedValue(new Response('not json', { status: 200 }))),
    ).rejects.toThrow('unreadable response')
  })
})

describe('1Click payment tracking', () => {
  it('builds a live quote and retains its deposit address', async () => {
    const request = buildSelfQuoteRequest('0.01', recipient, shielded, now, false)
    expect(request.dry).toBe(false)
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({
      quote: { ...recordedQuote.quote, depositAddress: 't1333333333333333333333333333333333', deadline: '2026-12-20T06:00:00.000Z' },
    }), { status: 201 }))
    const response = await getDryQuote(request, fetchMock)
    expect(response.quote.depositAddress).toBe('t1333333333333333333333333333333333')
    expect(response.quote.deadline).toBe('2026-12-20T06:00:00.000Z')
  })

  it('submits the Zcash transaction for its deposit address', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(new Response('{}', { status: 201 }))
    await submitDeposit('t1deposit', 'zcash-tx', fetchMock)
    expect(fetchMock).toHaveBeenCalledWith('https://1click.chaindefuser.com/v0/deposit/submit', expect.objectContaining({
      method: 'POST', body: JSON.stringify({ txHash: 'zcash-tx', depositAddress: 't1deposit' }),
    }))
    fetchMock.mockResolvedValueOnce(new Response('{}', { status: 500 }))
    await expect(submitDeposit('t1deposit', 'zcash-tx', fetchMock)).rejects.toThrow('Tracking will continue')
  })

  it('parses run 1 SUCCESS with its destination transaction hash', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({
      status: 'SUCCESS', updatedAt: '2026-12-17T14:13:46.000Z',
      swapDetails: {
        amountOutFormatted: '6.58973804269270625',
        destinationChainTxHashes: [{ hash: '0xcccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc', explorerUrl: '' }],
      },
    }), { status: 200 }))
    await expect(getOneClickStatus('t1deposit', fetchMock)).resolves.toEqual({
      status: 'SUCCESS', updatedAt: '2026-12-17T14:13:46.000Z',
      amountOutFormatted: '6.58973804269270625',
      destinationChainTxHash: '0xcccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc',
    })
  })

  it('retains receipt reconstruction fields from the quote and origin chain', async () => {
    const originHash = '1111111111111111111111111111111111111111111111111111111111111111'
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({
      status: 'SUCCESS', updatedAt: '2026-12-19T14:23:58.000Z',
      swapDetails: { originChainTxHashes: [{ hash: originHash }] },
      quoteResponse: {
        quote: { amountInFormatted: '0.01' },
        quoteRequest: { recipient: '0xabCDEF1234567890ABcDEF1234567890aBCDeF12' },
      },
    }), { status: 200 }))
    await expect(getOneClickStatus('t1deposit', fetchMock)).resolves.toEqual({
      status: 'SUCCESS', updatedAt: '2026-12-19T14:23:58.000Z',
      amountInFormatted: '0.01', recipient: '0xabCDEF1234567890ABcDEF1234567890aBCDeF12',
      originChainTxHash: originHash,
    })
  })

  it('turns malformed status and submission network failures into retryable errors', async () => {
    await expect(getOneClickStatus('t1deposit', vi.fn().mockResolvedValue(new Response('{}')))).rejects.toThrow('Tracking will retry')
    await expect(getOneClickStatus('t1deposit', vi.fn().mockRejectedValue(new Error('offline')))).rejects.toThrow('Tracking will retry')
    await expect(submitDeposit('t1deposit', 'tx', vi.fn().mockRejectedValue(new Error('offline')))).rejects.toThrow('Tracking will retry')
  })
})
