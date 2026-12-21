import type { NoirZcashWalletAdapter } from '@rhea-finance/zcash-wallet-adapter/noir-wallet'
import type { ShieldedPaymentRequest, Wallet } from './Wallet'

type NoirAdapter = Pick<
  NoirZcashWalletAdapter,
  | 'detect'
  | 'connect'
  | 'getBalance'
  | 'shieldedAddress'
  | 'signAndSendTransaction'
>

type AdapterFactory = () => Promise<NoirAdapter>

async function createAdapter(): Promise<NoirAdapter> {
  const { NoirZcashWalletAdapter: Adapter } = await import(
    '@rhea-finance/zcash-wallet-adapter/noir-wallet'
  )

  return new Adapter({ network: 'mainnet', detectionTimeout: 10_000 })
}

export class NoirWallet implements Wallet {
  private adapter: NoirAdapter | null = null
  private adapterPromise: Promise<NoirAdapter> | null = null
  private readonly adapterFactory: AdapterFactory

  constructor(adapterFactory: AdapterFactory = createAdapter) {
    this.adapterFactory = adapterFactory
  }

  private getAdapter(): Promise<NoirAdapter> {
    this.adapterPromise ??= this.adapterFactory().then((adapter) => {
      this.adapter = adapter
      return adapter
    })
    return this.adapterPromise
  }

  async detect(): Promise<boolean> {
    return (await this.getAdapter()).detect()
  }

  async connect(): Promise<void> {
    await (await this.getAdapter()).connect()
  }

  async restore(): Promise<boolean> {
    try {
      await (await this.getAdapter()).connect({ silent: true })
      return true
    } catch {
      return false
    }
  }

  getShieldedAddress(): string | null {
    return this.adapter?.shieldedAddress ?? null
  }

  async getShieldBalance(): Promise<string> {
    const balance = await (await this.getAdapter()).getBalance()
    return balance.shielded
  }

  async send(request: ShieldedPaymentRequest): Promise<string> {
    return (await this.getAdapter()).signAndSendTransaction({
      ...request,
      fundingSource: 'shielded',
    })
  }
}
