import { createContext, useContext } from 'react'
import type { ShieldedPaymentRequest } from './Wallet'

export type WalletStatus =
  | 'detecting'
  | 'idle'
  | 'connecting'
  | 'reading-balance'
  | 'connected'
  | 'missing'
  | 'locked'
  | 'file-protocol'
  | 'no-shielded-address'
  | 'error'

export interface WalletState {
  status: WalletStatus
  shieldBalance: string | null
  shieldedAddress: string | null
  message: string | null
}

interface WalletContextValue {
  state: WalletState
  connect: () => Promise<void>
  detect: () => Promise<void>
  send: (request: ShieldedPaymentRequest) => Promise<string>
}

export const WalletContext = createContext<WalletContextValue | null>(null)

export function useWallet() {
  const context = useContext(WalletContext)

  if (!context) {
    throw new Error('useWallet must be used within WalletProvider')
  }

  return context
}
