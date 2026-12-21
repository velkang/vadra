import type { ShieldedPaymentRequest, Wallet } from './Wallet'

export class FakeWallet implements Wallet {
  detected = true
  restoreResult = false
  shieldedAddress: string | null = 'u1testshieldedaddress'
  shieldBalance = '0.125'
  connectError: Error | null = null
  balanceError: Error | null = null
  detectionError: Error | null = null
  connectRequest: (() => Promise<void>) | null = null
  balanceRequest: (() => Promise<string>) | null = null
  sentRequests: ShieldedPaymentRequest[] = []

  async detect(): Promise<boolean> {
    if (this.detectionError) throw this.detectionError
    return this.detected
  }

  async connect(): Promise<void> {
    if (this.connectError) throw this.connectError
    await this.connectRequest?.()
  }

  async restore(): Promise<boolean> {
    return this.restoreResult
  }

  getShieldedAddress(): string | null {
    return this.shieldedAddress
  }

  async getShieldBalance(): Promise<string> {
    if (this.balanceError) throw this.balanceError
    return (await this.balanceRequest?.()) ?? this.shieldBalance
  }

  async send(request: ShieldedPaymentRequest): Promise<string> {
    this.sentRequests.push(request)
    return 'fake-zcash-transaction'
  }
}
