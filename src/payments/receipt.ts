export interface ReceiptQuery {
  depositAddress: string
  gasDepositAddress: string | null
  gasZcashTxId: string | null
  gasRefundTxHash: string | null
  zcashTxId: string | null
  refundTxHash: string | null
}

const DEPOSIT_PATTERN = /^t1[1-9A-HJ-NP-Za-km-z]{33}$/
const TX_PATTERN = /^[0-9a-fA-F]{64}$/

function singleParameter(parameters: URLSearchParams, key: string): string | null {
  const values = parameters.getAll(key)
  if (values.length > 1) throw new Error(`The receipt link contains more than one ${key} parameter.`)
  return values[0]?.trim() || null
}

export function parseReceiptQuery(search: string): ReceiptQuery {
  const parameters = new URLSearchParams(search)
  const depositAddress = singleParameter(parameters, 'd')
  const gasDepositAddress = singleParameter(parameters, 'g')
  const gasZcashTxId = singleParameter(parameters, 'gz')
  const gasRefundTxHash = singleParameter(parameters, 'grefund')
  const zcashTxId = singleParameter(parameters, 'z')
  const refundTxHash = singleParameter(parameters, 'refund')

  if (!depositAddress || !DEPOSIT_PATTERN.test(depositAddress)) {
    throw new Error('This receipt link needs a valid Zcash deposit address in its d parameter.')
  }
  if (gasDepositAddress && !DEPOSIT_PATTERN.test(gasDepositAddress)) {
    throw new Error('The gas deposit address in this receipt link is invalid.')
  }
  if (zcashTxId && !TX_PATTERN.test(zcashTxId)) {
    throw new Error('The Zcash transaction id in this receipt link is invalid.')
  }
  if (refundTxHash && !TX_PATTERN.test(refundTxHash)) {
    throw new Error('The Zcash refund transaction id in this receipt link is invalid.')
  }
  if (gasZcashTxId && !TX_PATTERN.test(gasZcashTxId)) {
    throw new Error('The gas Zcash transaction id in this receipt link is invalid.')
  }
  if (gasRefundTxHash && !TX_PATTERN.test(gasRefundTxHash)) {
    throw new Error('The gas Zcash refund transaction id in this receipt link is invalid.')
  }

  return { depositAddress, gasDepositAddress, gasZcashTxId, gasRefundTxHash, zcashTxId, refundTxHash }
}

export function buildReceiptUrl(origin: string, query: Omit<ReceiptQuery, 'gasDepositAddress'> & { gasDepositAddress?: string | null }): string {
  const url = new URL('/r', origin)
  url.searchParams.set('d', query.depositAddress)
  if (query.gasDepositAddress) url.searchParams.set('g', query.gasDepositAddress)
  if (query.gasZcashTxId) url.searchParams.set('gz', query.gasZcashTxId)
  if (query.gasRefundTxHash) url.searchParams.set('grefund', query.gasRefundTxHash)
  if (query.zcashTxId) url.searchParams.set('z', query.zcashTxId)
  if (query.refundTxHash) url.searchParams.set('refund', query.refundTxHash)
  return url.toString()
}
