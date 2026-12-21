import { formatBaseUnits, isBscAddress } from './amount'

const BSC_USDT_CONTRACT = '0x55d398326f99059ff775485246999027b3197955'
const TRANSFER_TOPIC = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef'

export interface UsdtPayout {
  txHash: string
  amount: string
  amountBaseUnits: string
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

export async function getUsdtPayout(
  txHash: string,
  recipient: string,
  fetchImplementation: typeof fetch = fetch,
): Promise<UsdtPayout> {
  if (!/^0x[0-9a-fA-F]{64}$/.test(txHash) || !isBscAddress(recipient)) {
    throw new Error('Invalid BSC payout lookup.')
  }

  let response: Response
  try {
    response = await fetchImplementation('https://bsc-dataseed.binance.org', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'eth_getTransactionReceipt',
        params: [txHash],
      }),
    })
  } catch {
    throw new Error('Could not read the BSC payout. Tracking will retry.')
  }

  let body: unknown
  try {
    body = await response.json()
  } catch {
    throw new Error('BSC returned an unreadable receipt. Tracking will retry.')
  }
  if (!response.ok || !isRecord(body) || !isRecord(body.result) || body.result.status !== '0x1') {
    throw new Error('The BSC payout transaction is not confirmed yet. Tracking will retry.')
  }

  const expectedRecipientTopic = `0x${recipient.trim().slice(2).toLowerCase().padStart(64, '0')}`
  const logs = Array.isArray(body.result.logs) ? body.result.logs : []
  let amountBaseUnits = 0n
  for (const log of logs) {
    if (!isRecord(log) || !Array.isArray(log.topics)) continue
    if (
      typeof log.address === 'string' &&
      log.address.toLowerCase() === BSC_USDT_CONTRACT &&
      log.topics[0] === TRANSFER_TOPIC &&
      typeof log.topics[2] === 'string' &&
      log.topics[2].toLowerCase() === expectedRecipientTopic &&
      typeof log.data === 'string' &&
      /^0x[0-9a-fA-F]{64}$/.test(log.data)
    ) {
      amountBaseUnits += BigInt(log.data)
    }
  }

  if (amountBaseUnits === 0n) {
    throw new Error('No USDT transfer to this recipient was found in the BSC transaction. Tracking will retry.')
  }

  return {
    txHash,
    amountBaseUnits: amountBaseUnits.toString(),
    amount: formatBaseUnits(amountBaseUnits.toString(), 18),
  }
}
