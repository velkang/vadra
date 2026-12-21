export interface ShieldedPaymentRequest {
  to: string
  amount: string
}

export interface Wallet {
  detect: () => Promise<boolean>
  connect: () => Promise<void>
  restore: () => Promise<boolean>
  getShieldedAddress: () => string | null
  getShieldBalance: () => Promise<string>
  send: (request: ShieldedPaymentRequest) => Promise<string>
}
