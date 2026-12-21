import { keccak_256 } from '@noble/hashes/sha3.js'
import { decimalToBaseUnits, formatBaseUnits, isBscAddress, type AmountResult } from './amount'

const MAX_USDT_BASE_UNITS = 10_000n * 10n ** 18n

export interface PayLinkDetails {
  recipient: string
  amount: string
  note: string
}

export type PayLinkResult =
  | { ok: true; value: PayLinkDetails }
  | { ok: false; error: string }

export function parseUsdtAmount(value: string): AmountResult {
  const baseUnits = decimalToBaseUnits(value, 18)
  if (baseUnits === null) {
    return { ok: false, error: 'Enter a USDT amount with at most 18 decimal places.' }
  }
  const amount = BigInt(baseUnits)
  if (amount === 0n) return { ok: false, error: 'Enter an amount greater than zero.' }
  if (amount > MAX_USDT_BASE_UNITS) return { ok: false, error: 'The maximum request is 10,000 USDT.' }
  return { ok: true, value: formatBaseUnits(baseUnits, 18), baseUnits }
}

export function toChecksumAddress(value: string): string {
  const address = value.trim().toLowerCase()
  if (!isBscAddress(address)) throw new Error('Enter a valid BSC address: 0x followed by 40 hexadecimal characters.')
  const body = address.slice(2)
  const hash = Array.from(keccak_256(new TextEncoder().encode(body)), (byte) => byte.toString(16).padStart(2, '0')).join('')
  return `0x${Array.from(body, (character, index) =>
    /[a-f]/.test(character) && Number.parseInt(hash[index], 16) >= 8 ? character.toUpperCase() : character,
  ).join('')}`
}

export function hasValidBscChecksum(value: string): boolean {
  const address = value.trim()
  if (!isBscAddress(address)) return false
  const body = address.slice(2)
  if (body === body.toLowerCase() || body === body.toUpperCase()) return true
  return address === toChecksumAddress(address)
}

export function validatePayLinkDetails(recipient: string, amount: string, note: string): PayLinkResult {
  const normalizedRecipient = recipient.trim()
  if (!isBscAddress(normalizedRecipient)) {
    return { ok: false, error: 'Enter a valid BSC address: 0x followed by 40 hexadecimal characters.' }
  }
  if (!hasValidBscChecksum(normalizedRecipient)) {
    return { ok: false, error: 'The BSC address checksum is invalid. Check every character.' }
  }
  const parsedAmount = parseUsdtAmount(amount)
  if (!parsedAmount.ok) return parsedAmount
  if ([...note].length > 140) return { ok: false, error: 'The note must be 140 characters or fewer.' }
  return { ok: true, value: { recipient: normalizedRecipient, amount: parsedAmount.value, note } }
}

export function buildPayLink(origin: string, recipient: string, amount: string, note = ''): string {
  const result = validatePayLinkDetails(recipient, amount, note)
  if (!result.ok) throw new Error(result.error)
  const url = new URL('/pay', origin)
  url.searchParams.set('to', result.value.recipient)
  url.searchParams.set('usdt', result.value.amount)
  if (result.value.note) url.searchParams.set('note', result.value.note)
  return url.toString()
}

function singleParameter(parameters: URLSearchParams, key: string): string | null {
  const values = parameters.getAll(key)
  if (values.length > 1) throw new Error(`The payment link contains more than one ${key} parameter.`)
  return values[0] ?? null
}

export function parsePayLink(search: string): PayLinkResult {
  try {
    const parameters = new URLSearchParams(search)
    const recipient = singleParameter(parameters, 'to')
    const amount = singleParameter(parameters, 'usdt')
    const note = singleParameter(parameters, 'note') ?? ''
    if (recipient === null || amount === null) {
      return { ok: false, error: 'This payment link needs a BSC recipient and an exact USDT amount.' }
    }
    return validatePayLinkDetails(recipient, amount, note)
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'This payment link is invalid.' }
  }
}
