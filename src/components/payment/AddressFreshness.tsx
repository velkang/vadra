import { useEffect, useState } from 'react'
import { isBscAddress } from '../../payments/amount'
import { getBscAddressFreshness } from '../../payments/bscFreshness'

interface AddressFreshnessProps {
  address: string
  reader?: typeof getBscAddressFreshness
}

export function AddressFreshness({ address, reader = getBscAddressFreshness }: AddressFreshnessProps) {
  const [state, setState] = useState<'checking' | 'fresh' | 'used' | 'unavailable'>('checking')

  useEffect(() => {
    if (!isBscAddress(address)) return
    let cancelled = false
    void reader(address).then((result) => {
      if (!cancelled) setState(result.fresh ? 'fresh' : 'used')
    }).catch(() => {
      if (!cancelled) setState('unavailable')
    })
    return () => { cancelled = true }
  }, [address, reader])

  if (!isBscAddress(address)) return null
  return (
    <p className={`text-sm ${state === 'used' ? 'text-pending' : state === 'fresh' ? 'font-bold text-success' : 'text-muted'}`} role="status">
      {state === 'checking' ? 'Checking BSC address history…' :
        state === 'fresh' ? 'No history ✓' :
        state === 'used' ? 'Not a fresh address: this links your payment to its history. You may proceed.' :
        'Address history could not be checked. You can still proceed.'}
    </p>
  )
}
