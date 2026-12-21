import { describe, expect, it } from 'vitest'
import { decimalToBaseUnits, formatBaseUnits, isBscAddress, parseZecAmount } from './amount'

describe('payment amounts', () => {
  it.each([
    ['0.01', '1000000'],
    ['0.00000001', '1'],
    ['1', '100000000'],
  ])('parses %s ZEC with exact 8-decimal precision', (amount, baseUnits) => {
    expect(parseZecAmount(amount)).toEqual({ ok: true, value: amount, baseUnits })
  })

  it.each(['0', '-0.1', '1.00000001', '0.000000001', '1.1', 'abc', ''])('rejects invalid amount %s', (amount) => {
    expect(parseZecAmount(amount).ok).toBe(false)
  })

  it('parses and formats USDT with exact 18-decimal precision', () => {
    expect(decimalToBaseUnits('5', 18)).toBe('5000000000000000000')
    expect(decimalToBaseUnits('0.0000000000000000001', 18)).toBeNull()
    expect(formatBaseUnits('5000000000000000000', 18)).toBe('5')
    expect(formatBaseUnits('9966477110073234', 18)).toBe('0.009966477110073234')
  })

  it('validates the BSC address shape without altering it', () => {
    expect(isBscAddress('0x1234567890AbcdEF1234567890aBcdef12345678')).toBe(true)
    expect(isBscAddress(' 0x1234567890abcdef1234567890abcdef12345678 ')).toBe(true)
    expect(isBscAddress('0x123')).toBe(false)
    expect(isBscAddress('0xGG34567890AbcdEF1234567890aBcdef12345678')).toBe(false)
  })
})
