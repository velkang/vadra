import { isBscAddress, parseZecAmount } from './amount'
import { parseUsdtAmount } from './payLink'

export const ZEC_ASSET = 'nep141:zec.omft.near'
export const BSC_USDT_ASSET =
  'nep141:bnb-0x55d398326f99059ff775485246999027b3197955.omdep.near'
export const BSC_BNB_ASSET = 'nep141:bnb.omdep.near'

export interface QuoteRequest {
  dry: boolean
  swapType: 'EXACT_INPUT' | 'EXACT_OUTPUT'
  slippageTolerance: number
  originAsset: typeof ZEC_ASSET
  depositType: 'ORIGIN_CHAIN'
  destinationAsset: typeof BSC_USDT_ASSET | typeof BSC_BNB_ASSET
  amount: string
  recipient: string
  recipientType: 'DESTINATION_CHAIN'
  deadline: string
  refundTo: string
  refundType: 'ORIGIN_CHAIN'
}

export interface QuoteDetails {
  amountInFormatted: string
  amountOutFormatted: string
  timeEstimate: number
  refundFee: string
  withdrawFee: string
  deadline?: string
  depositAddress?: string
}

export interface QuoteResponse {
  quote: QuoteDetails
  quoteRequest: QuoteRequest
}

export function buildGasQuoteRequest(
  recipient: string,
  shieldedAddress: string | null,
  now = new Date(),
  dry = true,
): QuoteRequest {
  return {
    ...buildSelfQuoteRequest('0.002', recipient, shieldedAddress, now, dry),
    destinationAsset: BSC_BNB_ASSET,
  }
}

export function buildPayQuoteRequest(
  usdtAmount: string,
  recipient: string,
  shieldedAddress: string | null,
  now = new Date(),
  dry = true,
): QuoteRequest {
  if (!shieldedAddress?.startsWith('u1')) {
    throw new QuoteRequestError('Connect a Noir Shield account before requesting a quote.')
  }
  if (!isBscAddress(recipient)) {
    throw new QuoteRequestError('Enter a valid BSC address: 0x followed by 40 hexadecimal characters.')
  }
  const parsedAmount = parseUsdtAmount(usdtAmount)
  if (!parsedAmount.ok) throw new QuoteRequestError(parsedAmount.error)
  return {
    dry,
    swapType: 'EXACT_OUTPUT',
    slippageTolerance: 100,
    originAsset: ZEC_ASSET,
    depositType: 'ORIGIN_CHAIN',
    destinationAsset: BSC_USDT_ASSET,
    amount: parsedAmount.baseUnits,
    recipient: recipient.trim(),
    recipientType: 'DESTINATION_CHAIN',
    deadline: new Date(now.getTime() + 60 * 60 * 1000).toISOString(),
    refundTo: shieldedAddress,
    refundType: 'ORIGIN_CHAIN',
  }
}

export class QuoteRequestError extends Error {}

export function buildSelfQuoteRequest(
  amount: string,
  recipient: string,
  shieldedAddress: string | null,
  now = new Date(),
  dry = true,
): QuoteRequest {
  if (!shieldedAddress?.startsWith('u1')) {
    throw new QuoteRequestError('Connect a Noir Shield account before requesting a quote.')
  }
  if (!isBscAddress(recipient)) {
    throw new QuoteRequestError('Enter a valid BSC address: 0x followed by 40 hexadecimal characters.')
  }

  const parsedAmount = parseZecAmount(amount)
  if (!parsedAmount.ok) throw new QuoteRequestError(parsedAmount.error)

  return {
    dry,
    swapType: 'EXACT_INPUT',
    slippageTolerance: 100,
    originAsset: ZEC_ASSET,
    depositType: 'ORIGIN_CHAIN',
    destinationAsset: BSC_USDT_ASSET,
    amount: parsedAmount.baseUnits,
    recipient: recipient.trim(),
    recipientType: 'DESTINATION_CHAIN',
    deadline: new Date(now.getTime() + 60 * 60 * 1000).toISOString(),
    refundTo: shieldedAddress,
    refundType: 'ORIGIN_CHAIN',
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function readString(record: Record<string, unknown>, key: string): string {
  if (typeof record[key] !== 'string') throw new Error('1Click returned an incomplete quote.')
  return record[key]
}

export async function getDryQuote(
  request: QuoteRequest,
  fetchImplementation: typeof fetch = fetch,
): Promise<QuoteResponse> {
  let response: Response
  try {
    response = await fetchImplementation('https://1click.chaindefuser.com/v0/quote', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(request),
    })
  } catch {
    throw new Error('1Click could not be reached. Check your connection and try again.')
  }

  let body: unknown
  try {
    body = await response.json()
  } catch {
    throw new Error('1Click returned an unreadable response. Try again.')
  }

  if (!response.ok || !isRecord(body) || !isRecord(body.quote)) {
    const message = isRecord(body) && typeof body.message === 'string'
      ? body.message
      : `Quote request failed (${response.status}).`
    throw new Error(`1Click rejected the quote: ${message} Try another amount.`)
  }

  const quote = body.quote
  const timeEstimate = quote.timeEstimate
  if (typeof timeEstimate !== 'number' || !Number.isFinite(timeEstimate)) {
    throw new Error('1Click returned an incomplete quote.')
  }

  return {
    quote: {
      amountInFormatted: readString(quote, 'amountInFormatted'),
      amountOutFormatted: readString(quote, 'amountOutFormatted'),
      timeEstimate,
      refundFee: readString(quote, 'refundFee'),
      withdrawFee: readString(quote, 'withdrawFee'),
      ...(typeof quote.deadline === 'string' ? { deadline: quote.deadline } : {}),
      ...(typeof quote.depositAddress === 'string' ? { depositAddress: quote.depositAddress } : {}),
    },
    quoteRequest: request,
  }
}

export type OneClickStatus =
  | 'PENDING_DEPOSIT'
  | 'PROCESSING'
  | 'SUCCESS'
  | 'REFUNDED'
  | 'INCOMPLETE_DEPOSIT'
  | 'FAILED'

export interface OneClickStatusResult {
  status: OneClickStatus
  updatedAt: string
  amountInFormatted?: string
  amountOutFormatted?: string
  recipient?: string
  originChainTxHash?: string
  destinationChainTxHash?: string
}

const statuses = new Set<OneClickStatus>([
  'PENDING_DEPOSIT',
  'PROCESSING',
  'SUCCESS',
  'REFUNDED',
  'INCOMPLETE_DEPOSIT',
  'FAILED',
])

async function readJsonResponse(response: Response, fallback: string): Promise<unknown> {
  try {
    return await response.json()
  } catch {
    throw new Error(fallback)
  }
}

export async function submitDeposit(
  depositAddress: string,
  txHash: string,
  fetchImplementation: typeof fetch = fetch,
): Promise<void> {
  let response: Response
  try {
    response = await fetchImplementation('https://1click.chaindefuser.com/v0/deposit/submit', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ txHash, depositAddress }),
    })
  } catch {
    throw new Error('The Zcash payment was sent, but 1Click deposit submission failed. Tracking will retry.')
  }
  if (!response.ok) {
    throw new Error(`The Zcash payment was sent, but 1Click deposit submission failed (${response.status}). Tracking will continue.`)
  }
}

export async function getOneClickStatus(
  depositAddress: string,
  fetchImplementation: typeof fetch = fetch,
): Promise<OneClickStatusResult> {
  let response: Response
  try {
    response = await fetchImplementation(
      `https://1click.chaindefuser.com/v0/status?depositAddress=${encodeURIComponent(depositAddress)}`,
    )
  } catch {
    throw new Error('Could not read 1Click status. Tracking will retry.')
  }
  const body = await readJsonResponse(response, '1Click returned an unreadable status. Tracking will retry.')
  if (!response.ok || !isRecord(body) || typeof body.status !== 'string' || !statuses.has(body.status as OneClickStatus)) {
    throw new Error('Could not read 1Click status. Tracking will retry.')
  }

  const swapDetails = isRecord(body.swapDetails) ? body.swapDetails : null
  const destinationHashes = swapDetails && Array.isArray(swapDetails.destinationChainTxHashes)
    ? swapDetails.destinationChainTxHashes
    : []
  const firstDestination = destinationHashes[0]
  const destinationChainTxHash = isRecord(firstDestination) && typeof firstDestination.hash === 'string'
    ? firstDestination.hash
    : undefined
  const originHashes = swapDetails && Array.isArray(swapDetails.originChainTxHashes)
    ? swapDetails.originChainTxHashes
    : []
  const firstOrigin = originHashes[0]
  const originChainTxHash = isRecord(firstOrigin) && typeof firstOrigin.hash === 'string'
    ? firstOrigin.hash
    : undefined
  const quoteResponse = isRecord(body.quoteResponse) ? body.quoteResponse : null
  const quote = quoteResponse && isRecord(quoteResponse.quote) ? quoteResponse.quote : null
  const quoteRequest = quoteResponse && isRecord(quoteResponse.quoteRequest) ? quoteResponse.quoteRequest : null

  return {
    status: body.status as OneClickStatus,
    updatedAt: typeof body.updatedAt === 'string' ? body.updatedAt : '',
    ...(quote && typeof quote.amountInFormatted === 'string'
      ? { amountInFormatted: quote.amountInFormatted }
      : {}),
    ...(swapDetails && typeof swapDetails.amountOutFormatted === 'string'
      ? { amountOutFormatted: swapDetails.amountOutFormatted }
      : {}),
    ...(quoteRequest && typeof quoteRequest.recipient === 'string'
      ? { recipient: quoteRequest.recipient }
      : {}),
    ...(originChainTxHash ? { originChainTxHash } : {}),
    ...(destinationChainTxHash ? { destinationChainTxHash } : {}),
  }
}
