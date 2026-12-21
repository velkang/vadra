import { formatBaseUnits } from './amount'

export interface ZcashTransaction {
  hash: string
  inputCount: number
  shieldedValueDelta: number
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

export function isShieldedFunding(transaction: ZcashTransaction): boolean {
  return transaction.inputCount === 0 && transaction.shieldedValueDelta < 0
}

export function shieldedRefundAmount(transaction: ZcashTransaction): string {
  if (transaction.shieldedValueDelta <= 0) {
    throw new Error('No shielded value entered the pool in this transaction.')
  }
  return formatBaseUnits(String(transaction.shieldedValueDelta), 8)
}

export async function getZcashTransaction(
  txHash: string,
  fetchImplementation: typeof fetch = fetch,
): Promise<ZcashTransaction> {
  if (!/^[0-9a-fA-F]{64}$/.test(txHash)) throw new Error('Invalid Zcash transaction id.')
  let response: Response
  try {
    response = await fetchImplementation(
      `https://api.blockchair.com/zcash/dashboards/transaction/${txHash}`,
    )
  } catch {
    throw new Error('Could not verify the Zcash transaction. The explorer is unavailable.')
  }

  let body: unknown
  try {
    body = await response.json()
  } catch {
    throw new Error('Could not verify the Zcash transaction. The explorer returned an unreadable response.')
  }
  const data = isRecord(body) && isRecord(body.data) ? body.data[txHash] : null
  const transaction = isRecord(data) && isRecord(data.transaction) ? data.transaction : null
  if (
    !response.ok || !transaction ||
    typeof transaction.input_count !== 'number' || !Number.isSafeInteger(transaction.input_count) ||
    typeof transaction.shielded_value_delta !== 'number' || !Number.isSafeInteger(transaction.shielded_value_delta)
  ) {
    throw new Error('Could not verify the Zcash transaction. Try again later.')
  }

  return {
    hash: txHash,
    inputCount: transaction.input_count,
    shieldedValueDelta: transaction.shielded_value_delta,
  }
}
