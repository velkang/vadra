# Vadra

**Pay anyone on BNB Chain from shielded ZEC.**

Vadra connects Noir Wallet's Shield account to NEAR Intents 1Click. A payer can fund a BNB Chain address with USDT or open an exact-USDT payment link created by someone else. An optional second payment supplies native BNB for gas. Every payment has a public, read-only receipt that reconstructs its Zcash, 1Click, and BNB Chain legs.

Live application: **https://vadrafinance.velkan.xyz/**
Track: **Shielded Labs × NoirWallet — Bringing ZEC to BNB Chain**
Repository licence: **MIT**

> Vadra is experimental hackathon software. It uses mainnet assets. Review the recipient and every Noir approval carefully, start small, and read the privacy boundary below. Vadra does not provide end-to-end privacy.

## What works

- Connect Noir Wallet, read the Shield balance, and require a `u1` shielded account.
- **Fund my own address:** pay a chosen ZEC amount and receive USDT on BNB Chain.
- **Request a payment:** create a link and QR code for an exact USDT amount, BSC recipient, and optional plain-text note.
- **Pay a link:** use an `EXACT_OUTPUT` quote so the recipient gets the exact requested USDT amount.
- **Optional BNB gas:** make a second 0.002 ZEC payment for native BNB at the same recipient. Gas defaults on for self-funding and off for pay links.
- **Track each leg independently:** Zcash transaction and shielded-funding check, 1Click status, and recipient-specific BSC payout verification.
- **Verify refunds on chain:** display the Zcash refund transaction and actual shielded amount, not 1Click's potentially under-reported amount.
- **Resume with a receipt:** reconstruct a payment from public service and chain data without connecting Noir.
- Warn when a self-funding recipient already has BSC history. Pay links intentionally do not perform this freshness check.

## How it works

1. Vadra gets a dry quote so the user can review the amount, fees, and time estimate.
2. After an explicit in-page confirmation, Vadra requests a fresh live quote. Refunds are always `ORIGIN_CHAIN` to the wallet's `u1` address; quote construction refuses a transparent user refund address.
3. Noir asks the user to approve a payment to the **service-created 1Click deposit address** with `fundingSource: 'shielded'`. That deposit address is not the user's transparent address.
4. Vadra submits the Zcash transaction hash to 1Click and tracks the swap.
5. The BSC payout is verified from chain data: USDT `Transfer` logs for USDT, and direct value or the expected Omni Bridge payout event for native BNB.
6. A receipt link retains the public deposit addresses and, where needed, Zcash transaction hashes so the record can be reconstructed later.

No private key, seed, or secret is available to the app. Noir signs; Vadra only requests approval.

## Privacy boundary

The product displays this exact boundary before and after payment and on receipts:

**STAYS HIDDEN**
Your shielded balance, and your other payments inside Zcash's shielded pool.

**STAYS PUBLIC**
Your shielded Zcash address. It is published as the refund address, even if nothing is refunded, and can link your payments to each other. Also public: the amount and time on both chains, the BSC recipient, and that NEAR Intents paid it. Amount and timing can link the two sides; round amounts help.

Vadra has **no backend, accounts, database, analytics, or payment-state persistence**. Only the explicit light/dark theme preference is stored locally. Payment links and receipts reconstruct state from URLs and public services.

The browser directly contacts 1Click, Blockchair, and the public BSC RPC. **Those services see the visitor's IP address, as directly contacted web services normally do.** Cloudflare Pages serves the static application. Pay-link notes remain plain text in the link and are not sent on chain.

The transparent `t1` addresses visible in tracking and receipt URLs are service-created quote deposit addresses. They are already public on Zcash and are not transparent addresses belonging to the payer. However, anyone with a deposit address can look up the payer's shielded refund address through 1Click. It is also recorded publicly on NEAR.

## Known limits

- This is not end-to-end privacy. Your shielded refund address is public and is the same for every payment unless your wallet changes it. Amounts, timing, the BSC recipient, and NEAR Intents' payout can also link activity.
- **Hinkal landing is excluded.** In the 2026-12-17 prototype, Hinkal refused to shield the 1Click payout because it “did not meet the required risk criteria.” A second, confounded test from a used wallet was also refused. Vadra therefore pays an ordinary BSC address and does not claim a privacy-pool landing.
- 1Click can be slow or report stale/incomplete states. Vadra keeps tracking and fails closed when an explorer or chain read cannot verify a claim.
- A deliberate underpayment test was refunded on chain while 1Click still reported `INCOMPLETE_DEPOSIT`; terminal refund handling must not rely exclusively on that status.
- Only Noir Wallet's browser extension is supported. Other Zcash wallets, BSC-to-ZEC return swaps, amount splitting, timing jitter, privacy pools, and destination tokens other than USDT/BNB are out of scope.
- Self-funding accepts at most 1 ZEC; payment links accept at most 10,000 USDT and notes up to 140 characters.
- The repository is MIT-licensed. The licence terms of the external `@rhea-finance/zcash-wallet-adapter` package still require confirmation from its maintainers before submission.

## Requirements

- Node.js **22.12 or newer**
- pnpm **10**
- Noir Wallet with a Shield account for payments

No browser download, local database, API key, or backend is required.

## Run locally

```bash
pnpm install --frozen-lockfile
pnpm dev
```

Open the URL printed by Vite. To select a port:

```bash
pnpm dev --port 7100
```

Use HTTP on localhost or HTTPS on a deployed site. Noir does not operate from `file://` pages.

## Quality checks

```bash
pnpm test
pnpm test:coverage
pnpm lint
pnpm build
```

The test suite uses Vitest, jsdom, fakes, and recorded responses. Coverage thresholds are 80% for statements, branches, functions, and lines.

Latest verification gate: **160 default tests passed**, three opt-in live tests skipped, **90.89% statements / 84.98% branches / 94.90% functions / 92.58% lines**, zero lint warnings, and a successful production build.

Optional read-only mainnet regressions:

```bash
VADRA_LIVE_QUOTE=1 \
VADRA_TEST_REFUND_ADDRESS='u1…your Shield address…' \
pnpm exec vitest run src/payments/oneClick.live.test.ts

VADRA_LIVE_BNB_PAYOUT=1 \
pnpm exec vitest run src/payments/bnb.live.test.ts
```

The quote test sets `dry: true`: it does not create a deposit address, submit a deposit, request a signature, or send funds. Never put a seed phrase or private key in an environment variable or file.

## Cloudflare Pages deployment

Build settings:

- Build command: `pnpm build`
- Output directory: `dist`
- Node version: 22.12 or newer

Command-line deployment:

```bash
pnpm test:coverage
pnpm lint
pnpm build
pnpm dlx wrangler pages deploy dist --project-name vadra --branch main --commit-dirty=true
```

`public/_redirects` provides SPA route fallback. `public/_headers` sets the Content Security Policy and related response headers. Production is deployed at **https://vadrafinance.velkan.xyz/**; `vadra.pages.dev` remains the Cloudflare Pages alias.

## Mainnet evidence

All payment transactions were authorized and sent by the builder. Chain reads independently verified the funding and payout amounts.

| Run | Purpose | Zcash transaction | Result |
|---|---|---|---|
| Prototype run 1 · 2026-12-17 | Initial crossing | [`38b18180…cfb0`](https://blockchair.com/zcash/transaction/38b18180c351eac0dc5e0f111db5eae1b876dbdcd9f3a87821107a32f971cfb0) · 0 transparent inputs | 1Click SUCCESS; BSC [`0xc1c8bea8…0372c`](https://bscscan.com/tx/0xc1c8bea82f5137e5912f82e093228d9b87de221dcd27ccac307ad87eaff0372c) · **6.589738 USDT** |
| Prototype run 2 · 2026-12-17 | Deliberate underpayment refund | Refund [`9009a417…4d43`](https://blockchair.com/zcash/transaction/9009a4174b6dd29f0e392d81ee038f37d90491eb114951183800e6dc9a024d43) | **0.00475 ZEC received shielded**; 1Click reported 0.00468 |
| T04 · 2026-12-19 | Application self-payment | [`e880e8b8…d8c4f`](https://blockchair.com/zcash/transaction/e880e8b85886521214cca2e3953c5f6262d2becc906f6a5270b0429e2cdd8c4f) · 0 transparent inputs | BSC [`0x7f5ba793…3cc6`](https://bscscan.com/tx/0x7f5ba793c280b445a588729cc0c327995ce1e95acf40b5c860e942e5a4393cc6) · **6.621052116173114126 USDT** |
| T05 · 2026-12-19 | Application underpayment/refund | Funding [`7630fbf2…71ea06`](https://blockchair.com/zcash/transaction/7630fbf2e9e678d83d96d0ebe5d8057ae303621ab35b988d2eec88486071ea06); refund [`adeff45e…2a9005`](https://blockchair.com/zcash/transaction/adeff45e384d12c5b8e5c24d2bd933bcf2d1df8cf4fbf55e75b139d5192a9005) | **0.00475 ZEC refunded to Noir**, verified on chain |
| T08 main · 2026-12-21 | Self-payment with gas | [`416f60bb…242b8`](https://blockchair.com/zcash/transaction/416f60bb003ab721de1531e41ebf0f717ed31b346cb172e5a758d22c758242b8) · 0 transparent inputs | BSC [`0xe8c25b9e…f30a`](https://bscscan.com/tx/0xe8c25b9e05660714fe4e2c657345d5b74453e18b0637fdc0b883a9701e76f30a) · **6.424162884741185706 USDT** |
| T08 gas · 2026-12-21 | Independent BNB gas leg | [`04eb062b…15119`](https://blockchair.com/zcash/transaction/04eb062bab0edadc90419682107d7c10ff0eec8903f3df90390ceb5b3dc15119) · 0 transparent inputs | BSC [`0xc6f89b0d…1e41`](https://bscscan.com/tx/0xc6f89b0d34e7e63d2ab6c8274c96ae1b6cfc2cf7e5d3ef065c489cbd88a01e41) · **0.002877737983579084 BNB** |
| T09 · 2026-12-21 | Exact-output pay link | [`73c64fe9…9747`](https://blockchair.com/zcash/transaction/73c64fe9b0609cd3025ee7bfe18495df70c8863da05faca04ccdc88a85a39747) · 0 transparent inputs | BSC [`0x88cdef68…0885`](https://bscscan.com/tx/0x88cdef68952aa9e0eee003bc73b2f7dd3c47fa2b6e88c2a171bc1047c2d50885) · **exactly 5 USDT** |

Public application receipts: [T04](https://vadrafinance.velkan.xyz/r?d=t1XB3Y1H2bxYj6uNCLCz3rXhDo6eC6pa2sV), [T05 refund](https://vadrafinance.velkan.xyz/r?d=t1ScVjEho5QcFpMJtDnZ48ZS7KbKxsEoYpL&z=7630fbf2e9e678d83d96d0ebe5d8057ae303621ab35b988d2eec88486071ea06&refund=adeff45e384d12c5b8e5c24d2bd933bcf2d1df8cf4fbf55e75b139d5192a9005), [T08 main + gas](https://vadrafinance.velkan.xyz/r?d=t1X4oRfTYqLCxhCoYtXdWVXF4S7HY3LqyTC&z=416f60bb003ab721de1531e41ebf0f717ed31b346cb172e5a758d22c758242b8&g=t1bQCJN1e9VJH8p9Pe4EM46bau3M8KLrKAy&gz=04eb062bab0edadc90419682107d7c10ff0eec8903f3df90390ceb5b3dc15119), and [T09 exact 5 USDT](https://vadrafinance.velkan.xyz/r?d=t1ZipyybPBEgDyEtXftsAcpzuKbJRwb7DQB&z=73c64fe9b0609cd3025ee7bfe18495df70c8863da05faca04ccdc88a85a39747).

All ten acceptance criteria passed for the production release.

## Architecture

- **React + TypeScript + Vite + Tailwind CSS**
- React Router routes: `/`, `/request`, `/pay`, `/r`
- Native React state: controlled inputs, small providers, and pure payment-leg reducers
- Controller hooks for quotes, signing requests, deposit submission, polling, and receipt reconstruction
- Small injected-`fetch` clients for 1Click, Zcash explorer data, BSC USDT, native BNB, and address freshness
- URL-only payment state; no Redux, Zustand, XState, TanStack Query, backend, or payment database
- Functional component and module names independent of visual design
