import { formatBaseUnits, isBscAddress } from './amount'
import type { UsdtPayout } from './bsc'

const OMNI_BRIDGE_CONTRACT = '0x073c8a225c8cf9d3f9157f5c1a1dbe02407f5720'
const OMNI_BRIDGE_NATIVE_PAYOUT_TOPIC = '0x149a9b4894cd196e577373565ed775a142868c352c10f7a522ff7791bdc2fc3c'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

async function rpc(fetchImplementation: typeof fetch, method: string, params: unknown[]): Promise<unknown> {
  const response = await fetchImplementation('https://bsc-dataseed.binance.org', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  })
  const body: unknown = await response.json()
  if (!response.ok || !isRecord(body) || body.result === null || body.result === undefined) {
    throw new Error('The BNB payout is not confirmed yet. Tracking will retry.')
  }
  return body.result
}

export async function getBnbPayout(
  txHash: string,
  recipient: string,
  fetchImplementation: typeof fetch = fetch,
): Promise<UsdtPayout> {
  if (!/^0x[0-9a-fA-F]{64}$/.test(txHash) || !isBscAddress(recipient)) {
    throw new Error('Invalid BNB payout lookup.')
  }

  let transaction: unknown
  let receipt: unknown
  try {
    ;[transaction, receipt] = await Promise.all([
      rpc(fetchImplementation, 'eth_getTransactionByHash', [txHash]),
      rpc(fetchImplementation, 'eth_getTransactionReceipt', [txHash]),
    ])
  } catch {
    throw new Error('Could not read the BNB payout. Tracking will retry.')
  }
  if (!isRecord(transaction) || !isRecord(receipt) || receipt.status !== '0x1') {
    throw new Error('No matching BNB payout to this recipient was found. Tracking will retry.')
  }

  const normalizedRecipient = recipient.trim().toLowerCase()
  let amountBaseUnits = 0n
  if (
    typeof transaction.to === 'string' && transaction.to.toLowerCase() === normalizedRecipient &&
    typeof transaction.value === 'string' && /^0x[0-9a-fA-F]+$/.test(transaction.value)
  ) {
    amountBaseUnits = BigInt(transaction.value)
  }

  // Native BNB leaves no ERC-20 Transfer log. The Omni Bridge used by 1Click
  // emits this event after its successful native transfer instead.
  const expectedRecipientWord = `0x${normalizedRecipient.slice(2).padStart(64, '0')}`
  const logs = Array.isArray(receipt.logs) ? receipt.logs : []
  for (const log of logs) {
    if (
      !isRecord(log) || !Array.isArray(log.topics) ||
      typeof log.address !== 'string' || log.address.toLowerCase() !== OMNI_BRIDGE_CONTRACT ||
      log.topics[0] !== OMNI_BRIDGE_NATIVE_PAYOUT_TOPIC ||
      typeof log.data !== 'string' || !/^0x[0-9a-fA-F]{192}/.test(log.data) ||
      log.data.slice(2, 66) !== '0'.repeat(64)
    ) continue
    const amountWord = `0x${log.data.slice(66, 130)}`
    const recipientWord = `0x${log.data.slice(130, 194)}`
    if (recipientWord.toLowerCase() === expectedRecipientWord) {
      amountBaseUnits += BigInt(amountWord)
    }
  }

  if (amountBaseUnits <= 0n) {
    throw new Error('No matching BNB payout to this recipient was found. Tracking will retry.')
  }

  return { txHash, amount: formatBaseUnits(amountBaseUnits.toString(), 18), amountBaseUnits: amountBaseUnits.toString() }
}
