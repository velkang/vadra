import { describe, expect, it } from 'vitest'
import { buildPayLink, hasValidBscChecksum, parsePayLink, parseUsdtAmount, toChecksumAddress, validatePayLinkDetails } from './payLink'

const recipient = '0x1234567890AbcdEF1234567890aBcdef12345678'

describe('USDT request amounts', () => {
  it('normalizes exact amounts and supports 18 decimal places', () => {
    expect(parseUsdtAmount('5.5000')).toEqual({ ok: true, value: '5.5', baseUnits: '5500000000000000000' })
    expect(parseUsdtAmount('0.000000000000000001')).toEqual({
      ok: true, value: '0.000000000000000001', baseUnits: '1',
    })
    expect(parseUsdtAmount('10000').ok).toBe(true)
  })

  it.each(['', '0', '-1', '.5', '1.0000000000000000001', '10000.000000000000000001', '1e2'])('rejects invalid amount %s', (amount) => {
    expect(parseUsdtAmount(amount).ok).toBe(false)
  })
})

describe('BSC address checksums', () => {
  it('accepts checksummed, lowercase, and uppercase addresses', () => {
    expect(hasValidBscChecksum(recipient)).toBe(true)
    expect(hasValidBscChecksum(recipient.toLowerCase())).toBe(true)
    expect(hasValidBscChecksum(recipient.toUpperCase().replace('0X', '0x'))).toBe(true)
    expect(toChecksumAddress(recipient.toLowerCase())).toBe(recipient)
  })

  it('rejects a corrupted mixed-case checksum', () => {
    const corrupted = recipient.replace('A', 'a')
    expect(hasValidBscChecksum(corrupted)).toBe(false)
    expect(validatePayLinkDetails(corrupted, '5', '')).toEqual({
      ok: false, error: 'The BSC address checksum is invalid. Check every character.',
    })
  })
})

describe('payment links', () => {
  it('round trips recipient, normalized exact amount, and plain-text note', () => {
    const url = buildPayLink('https://vadra.pages.dev', recipient, '5.000', 'Invoice <b>#7</b> & lunch')
    expect(parsePayLink(new URL(url).search)).toEqual({
      ok: true,
      value: { recipient, amount: '5', note: 'Invoice <b>#7</b> & lunch' },
    })
    expect(parsePayLink('?to=0x1234567890AbcdEF1234567890aBcdef12345678&usdt=5')).toEqual({
      ok: true, value: { recipient, amount: '5', note: '' },
    })
  })

  it('rejects missing, malformed, oversized, and duplicate inputs', () => {
    expect(parsePayLink('')).toEqual({ ok: false, error: 'This payment link needs a BSC recipient and an exact USDT amount.' })
    expect(parsePayLink(`?to=0x123&usdt=5`).ok).toBe(false)
    expect(parsePayLink(`?to=${recipient}&usdt=0`).ok).toBe(false)
    expect(parsePayLink(`?to=${recipient}&usdt=10001`).ok).toBe(false)
    expect(parsePayLink(`?to=${recipient}&usdt=5&note=${'x'.repeat(141)}`).ok).toBe(false)
    expect(parsePayLink(`?to=${recipient}&usdt=5&usdt=6`).ok).toBe(false)
    expect(parsePayLink(`?to=${recipient}&to=${recipient}&usdt=5`).ok).toBe(false)
  })

  it('counts unicode characters and does not execute note markup', () => {
    expect(validatePayLinkDetails(recipient, '5', '🔒'.repeat(140)).ok).toBe(true)
    expect(validatePayLinkDetails(recipient, '5', '🔒'.repeat(141)).ok).toBe(false)
    const result = parsePayLink(`?to=${recipient}&usdt=5&note=${encodeURIComponent('<img src=x onerror=alert(1)>')}`)
    expect(result).toEqual({
      ok: true, value: { recipient, amount: '5', note: '<img src=x onerror=alert(1)>' },
    })
  })
})
