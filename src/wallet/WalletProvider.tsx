import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { NoirWallet } from './NoirWallet'
import type { Wallet } from './Wallet'
import { WalletContext, type WalletState } from './wallet-context'

const initialState: WalletState = {
  status: 'detecting',
  shieldBalance: null,
  shieldedAddress: null,
  message: null,
}

interface WalletProviderProps {
  children: ReactNode
  wallet?: Wallet
  pageProtocol?: string
  connectionTimeoutMs?: number
  balanceTimeoutMs?: number
}

class WalletRequestTimeoutError extends Error {}

async function withTimeout<T>(request: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new WalletRequestTimeoutError()), timeoutMs)
  })

  try {
    return await Promise.race([request, timeout])
  } finally {
    clearTimeout(timer)
  }
}

export function WalletProvider({
  children,
  wallet,
  pageProtocol = window.location.protocol,
  connectionTimeoutMs = 30_000,
  balanceTimeoutMs = 30_000,
}: WalletProviderProps) {
  const client = useMemo(() => wallet ?? new NoirWallet(), [wallet])
  const [state, setState] = useState<WalletState>(initialState)

  const readConnectedWallet = useCallback(async () => {
    const shieldedAddress = client.getShieldedAddress()

    if (!shieldedAddress?.startsWith('u1')) {
      setState({
        ...initialState,
        status: 'no-shielded-address',
        message: 'Open the Shield account in Noir and reconnect.',
      })
      return
    }

    setState({
      status: 'reading-balance',
      shieldBalance: null,
      shieldedAddress,
      message: null,
    })

    try {
      const shieldBalance = await withTimeout(
        client.getShieldBalance(),
        balanceTimeoutMs,
      )
      setState({
        status: 'connected',
        shieldBalance,
        shieldedAddress,
        message: null,
      })
    } catch (error) {
      setState({
        status: 'error',
        shieldBalance: null,
        shieldedAddress,
        message:
          error instanceof WalletRequestTimeoutError
            ? 'Noir connected, but the Shield balance request timed out. Try again.'
            : 'Noir connected, but the Shield balance could not be read. Try again.',
      })
    }
  }, [balanceTimeoutMs, client])

  const detect = useCallback(async () => {
    if (pageProtocol === 'file:') {
      setState({
        ...initialState,
        status: 'file-protocol',
        message: 'Open this page over https, then reconnect Noir.',
      })
      return
    }

    let detected: boolean
    try {
      detected = await client.detect()
    } catch {
      setState({
        ...initialState,
        status: 'error',
        message: 'Noir could not be detected. Reload the page and try again.',
      })
      return
    }

    try {
      if (!detected) {
        setState({
          ...initialState,
          status: 'missing',
          message: 'Install Noir Wallet for Chrome, then reopen this page.',
        })
        return
      }

      setState({ ...initialState, status: 'idle' })
      const restored = await withTimeout(client.restore(), connectionTimeoutMs)
      if (restored) await readConnectedWallet()
    } catch {
      setState({
        ...initialState,
        status: 'idle',
        message: null,
      })
    }
  }, [client, connectionTimeoutMs, pageProtocol, readConnectedWallet])

  const connect = useCallback(async () => {
    setState((current) => ({
      ...current,
      status: 'connecting',
      message: 'Approve the connection in Noir Wallet.',
    }))

    try {
      await withTimeout(client.connect(), connectionTimeoutMs)
    } catch (error) {
      const timedOut = error instanceof WalletRequestTimeoutError
      setState({
        ...initialState,
        status: 'locked',
        message: timedOut
          ? 'Noir did not respond to the connection request. Check the extension, then try again.'
          : 'Unlock Noir Wallet and approve the connection, then try again.',
      })
      return
    }

    await readConnectedWallet()
  }, [client, connectionTimeoutMs, readConnectedWallet])

  useEffect(() => {
    const detectionTimer = window.setTimeout(() => void detect(), 0)
    return () => window.clearTimeout(detectionTimer)
  }, [detect])

  const value = useMemo(
    () => ({ state, connect, detect, send: client.send.bind(client) }),
    [state, connect, detect, client],
  )

  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>
}
