import { isBscAddress } from './amount'

const BSC_USDT_CONTRACT = '0x55d398326f99059ff775485246999027b3197955'

export interface BscAddressFreshness {
  nonce: string
  bnbBalance: string
  usdtBalance: string
  fresh: boolean
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function readQuantity(value: unknown): bigint {
  if (typeof value !== 'string' || !/^0x[0-9a-f]+$/.test(value)) {
    throw new Error('BSC returned an invalid address-history response.')
  }
  return BigInt(value)
}

export async function getBscAddressFreshness(
  address: string,
  fetchImplementation: typeof fetch = fetch,
): Promise<BscAddressFreshness> {
  const normalized = address.trim()
  if (!isBscAddress(normalized)) throw new Error('Enter a valid BSC address before checking its history.')
  const paddedAddress = normalized.slice(2).toLowerCase().padStart(64, '0')

  let response: Response
  try {
    response = await fetchImplementation('https://bsc-dataseed.binance.org', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify([
        { jsonrpc: '2.0', id: 1, method: 'eth_getTransactionCount', params: [normalized, 'latest'] },
        { jsonrpc: '2.0', id: 2, method: 'eth_getBalance', params: [normalized, 'latest'] },
        {
          jsonrpc: '2.0', id: 3, method: 'eth_call',
          params: [{ to: BSC_USDT_CONTRACT, data: `0x70a08231${paddedAddress}` }, 'latest'],
        },
      ]),
    })
  } catch {
    throw new Error('Could not check BSC address history. You can still continue.')
  }

  let body: unknown
  try {
    body = await response.json()
  } catch {
    throw new Error('Could not check BSC address history. You can still continue.')
  }
  if (!response.ok || !Array.isArray(body)) {
    throw new Error('Could not check BSC address history. You can still continue.')
  }

  try {
    const results = new Map(body.map((entry) => [isRecord(entry) ? entry.id : null, entry]))
    const nonceEntry = results.get(1)
    const balanceEntry = results.get(2)
    const usdtEntry = results.get(3)
    const nonce = readQuantity(isRecord(nonceEntry) ? nonceEntry.result : null)
    const bnbBalance = readQuantity(isRecord(balanceEntry) ? balanceEntry.result : null)
    const usdtBalance = readQuantity(isRecord(usdtEntry) ? usdtEntry.result : null)
    return {
      nonce: nonce.toString(),
      bnbBalance: bnbBalance.toString(),
      usdtBalance: usdtBalance.toString(),
      fresh: nonce === 0n && bnbBalance === 0n && usdtBalance === 0n,
    }
  } catch {
    throw new Error('Could not check BSC address history. You can still continue.')
  }
}
