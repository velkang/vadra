import { describe, expect, it } from 'vitest'
import { buildReceiptUrl, parseReceiptQuery } from './receipt'

const deposit = 't1111111111111111111111111111111111'
const gasDeposit = 't1222222222222222222222222222222222'
const funding = '1111111111111111111111111111111111111111111111111111111111111111'
const refund = '3333333333333333333333333333333333333333333333333333333333333333'

describe('receipt links', () => {
  it('round trips deposit, gas, funding, and refund identifiers', () => {
    const url = buildReceiptUrl('https://vadra.pages.dev', {
      depositAddress: deposit,
      gasDepositAddress: gasDeposit,
      gasZcashTxId: funding,
      gasRefundTxHash: refund,
      zcashTxId: funding,
      refundTxHash: refund,
    })
    expect(parseReceiptQuery(new URL(url).search)).toEqual({
      depositAddress: deposit,
      gasDepositAddress: gasDeposit,
      gasZcashTxId: funding,
      gasRefundTxHash: refund,
      zcashTxId: funding,
      refundTxHash: refund,
    })
  })

  it('accepts a deposit-only receipt', () => {
    expect(parseReceiptQuery(`?d=${deposit}`)).toEqual({
      depositAddress: deposit,
      gasDepositAddress: null,
      gasZcashTxId: null,
      gasRefundTxHash: null,
      zcashTxId: null,
      refundTxHash: null,
    })
  })

  it.each([
    ['', 'needs a valid Zcash deposit address'],
    ['?d=invalid', 'needs a valid Zcash deposit address'],
    [`?d=${deposit}&g=invalid`, 'gas deposit address'],
    [`?d=${deposit}&z=invalid`, 'Zcash transaction id'],
    [`?d=${deposit}&refund=invalid`, 'refund transaction id'],
    [`?d=${deposit}&d=${gasDeposit}`, 'more than one d parameter'],
  ])('rejects malformed query %s', (search, message) => {
    expect(() => parseReceiptQuery(search)).toThrow(message)
  })
})
