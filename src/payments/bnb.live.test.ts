/// <reference types="node" />

import { describe, expect, it } from 'vitest'
import { getBnbPayout } from './bnb'

const enabled = process.env.VADRA_LIVE_BNB_PAYOUT === '1'

describe('opt-in live BNB payout verification', () => {
  it.skipIf(!enabled)('verifies the T08 Omni Bridge native BNB payout', async () => {
    await expect(getBnbPayout(
      '0xc6f89b0d34e7e63d2ab6c8274c96ae1b6cfc2cf7e5d3ef065c489cbd88a01e41',
      '0xf2ecE089acf54E182C25f2bf50e7C45C80Afa835',
    )).resolves.toEqual({
      txHash: '0xc6f89b0d34e7e63d2ab6c8274c96ae1b6cfc2cf7e5d3ef065c489cbd88a01e41',
      amount: '0.002877737983579084',
      amountBaseUnits: '2877737983579084',
    })
  }, 30_000)
})
