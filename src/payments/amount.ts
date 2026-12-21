const MAX_ZEC_ZATOSHIS = 100_000_000n

export type AmountResult =
  | { ok: true; value: string; baseUnits: string }
  | { ok: false; error: string }

export function decimalToBaseUnits(value: string, decimals: number): string | null {
  const normalized = value.trim()
  if (!/^(?:0|[1-9]\d*)(?:\.\d+)?$/.test(normalized)) return null

  const [whole, fraction = ''] = normalized.split('.')
  if (fraction.length > decimals) return null
  return (BigInt(whole) * 10n ** BigInt(decimals) + BigInt(fraction.padEnd(decimals, '0') || '0')).toString()
}

export function formatBaseUnits(value: string, decimals: number): string {
  if (!/^\d+$/.test(value)) throw new Error('Invalid base-unit amount')
  const padded = value.padStart(decimals + 1, '0')
  const whole = padded.slice(0, -decimals)
  const fraction = padded.slice(-decimals).replace(/0+$/, '')
  return fraction ? `${whole}.${fraction}` : whole
}

export function parseZecAmount(value: string): AmountResult {
  const baseUnits = decimalToBaseUnits(value, 8)
  if (baseUnits === null) {
    return { ok: false, error: 'Enter a ZEC amount with at most 8 decimal places.' }
  }

  const zatoshis = BigInt(baseUnits)
  if (zatoshis === 0n) return { ok: false, error: 'Enter an amount greater than zero.' }
  if (zatoshis > MAX_ZEC_ZATOSHIS) {
    return { ok: false, error: 'The maximum payment is 1 ZEC.' }
  }

  return { ok: true, value: formatBaseUnits(baseUnits, 8), baseUnits }
}

export function isBscAddress(value: string): boolean {
  return /^0x[0-9a-fA-F]{40}$/.test(value.trim())
}
