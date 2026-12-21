import { useWallet } from '../../wallet/wallet-context'

const actionClass =
  'inline-flex min-h-11 cursor-pointer items-center justify-center rounded-full bg-ink px-5 text-sm font-bold text-paper transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent active:opacity-75 disabled:cursor-wait disabled:opacity-60'

export function WalletPanel() {
  const { state, connect, detect } = useWallet()

  if (state.status === 'connected' || state.status === 'reading-balance') {
    return (
      <div>
        <p className="text-xs font-bold tracking-widest text-muted uppercase">
          Shield balance
        </p>
        <p className="mt-1 font-bold text-success">Noir connected</p>
        {state.status === 'reading-balance' ? (
          <p className="mt-3 text-muted" role="status">
            Reading Shield balance…
          </p>
        ) : (
          <p className="mt-3 text-2xl tabular-nums" aria-label="Shield balance">
            {state.shieldBalance} <span className="text-base text-muted">ZEC</span>
          </p>
        )}
        <p className="mt-3 text-sm break-all text-muted">
          Shield account {state.shieldedAddress?.slice(0, 12)}…
        </p>
      </div>
    )
  }

  return (
    <div>
      <p className="text-xs font-bold tracking-widest text-muted uppercase">
        Shield balance
      </p>
      {state.status === 'detecting' || state.status === 'connecting' ? (
        <p className="mt-2 text-muted" role="status">
          {state.status === 'detecting'
            ? 'Looking for Noir Wallet…'
            : 'Connecting to Noir Wallet…'}
        </p>
      ) : null}
      {state.status === 'idle' ? (
        <>
          <p className="mt-2">Noir Wallet is ready.</p>
          <button type="button" className={`${actionClass} mt-4`} onClick={connect}>
            Connect Noir
          </button>
        </>
      ) : null}
      {state.status === 'missing' ? (
        <a
          href="https://zknoir.com"
          target="_blank"
          rel="noreferrer"
          className={`${actionClass} mt-4`}
        >
          Install Noir Wallet
        </a>
      ) : null}
      {state.status === 'locked' || state.status === 'no-shielded-address' ? (
        <button type="button" className={`${actionClass} mt-4`} onClick={connect}>
          Reconnect Noir
        </button>
      ) : null}
      {state.status === 'error' ? (
        <button
          type="button"
          className={`${actionClass} mt-4`}
          onClick={state.shieldedAddress ? connect : detect}
        >
          Try again
        </button>
      ) : null}
      {state.status === 'file-protocol' ? (
        <button type="button" className={`${actionClass} mt-4`} onClick={detect}>
          Check again
        </button>
      ) : null}
      {state.message ? (
        <p className="mt-3 text-sm leading-relaxed text-error" role="alert">
          {state.message}
        </p>
      ) : null}
      {state.status === 'no-shielded-address' ? (
        <p className="mt-2 text-sm text-muted">Payment is blocked without a u1 address.</p>
      ) : null}
    </div>
  )
}
