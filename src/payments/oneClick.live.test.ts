/// <reference types="node" />

import { describe, expect, it } from 'vitest'
import { buildPayQuoteRequest, buildSelfQuoteRequest, getDryQuote } from './oneClick'

const enabled = process.env.VADRA_LIVE_QUOTE === '1'
const refundAddress = process.env.VADRA_TEST_REFUND_ADDRESS

describe('opt-in live 1Click dry quote', () => {
  it.skipIf(!enabled)('quotes 0.01 ZEC without creating a live payment', async () => {
    if (!refundAddress) throw new Error('Set VADRA_TEST_REFUND_ADDRESS to your u1 Shield address.')
    const request = buildSelfQuoteRequest(
      '0.01',
      '0xAA55241D7c1d4736d6E303d36dedC7C6aaDe9Bc8',
      refundAddress,
    )
    const response = await getDryQuote(request)

    expect(response.quote.amountInFormatted).toBe('0.01')
    expect(Number(response.quote.amountOutFormatted)).toBeGreaterThan(0)
    expect(response.quoteRequest.dry).toBe(true)
    expect(response.quoteRequest.refundType).toBe('ORIGIN_CHAIN')
    expect(response.quoteRequest.refundTo).toBe(refundAddress)
  }, 30_000)
  it.skipIf(!enabled)('quotes exactly 5 USDT out without creating a live payment', async () => {
    if (!refundAddress) throw new Error('Set VADRA_TEST_REFUND_ADDRESS to your u1 Shield address.')
    const request = buildPayQuoteRequest(
      '5',
      '0xAA55241D7c1d4736d6E303d36dedC7C6aaDe9Bc8',
      refundAddress,
    )
    const response = await getDryQuote(request)

    expect(Number(response.quote.amountOutFormatted)).toBe(5)
    expect(Number(response.quote.amountInFormatted)).toBeGreaterThan(0)
    expect(response.quoteRequest.dry).toBe(true)
    expect(response.quoteRequest.swapType).toBe('EXACT_OUTPUT')
    expect(response.quoteRequest.refundType).toBe('ORIGIN_CHAIN')
    expect(response.quoteRequest.refundTo).toBe(refundAddress)
  }, 30_000)
})
