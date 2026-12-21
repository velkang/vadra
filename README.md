# Vadra

**Pay anyone on BNB Chain from shielded ZEC.**

Vadra connects Noir Wallet's Shield account to NEAR Intents 1Click. A payer can fund a BNB Chain address with USDT or open an exact-USDT payment link created by someone else. An optional second payment supplies native BNB for gas. Every payment has a public, read-only receipt that reconstructs its Zcash, 1Click, and BNB Chain legs.

Live release candidate: **https://vadra.pages.dev/**  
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
Which Zcash address paid. Your payment comes from your shielded balance, and refunds go back there.

**STAYS PUBLIC**  
The amount and time on both chains, the BSC recipient, and that NEAR Intents paid it. Amount and timing can link the two sides; round amounts help.

Vadra has **no backend, accounts, database, analytics, or payment-state persistence**. Only the explicit light/dark theme preference is stored locally. Payment links and receipts reconstruct state from URLs and public services.

The browser directly contacts 1Click, Blockchair, and the public BSC RPC. **Those services see the visitor's IP address, as directly contacted web services normally do.** Cloudflare Pages serves the static application. Pay-link notes remain plain text in the link and are not sent on chain.

The transparent `t1` addresses visible in tracking and receipt URLs are service-created quote deposit addresses. They are already public on Zcash and are not transparent addresses belonging to the payer.

## Known limits

- This is not end-to-end privacy: public amounts, timing, the BSC recipient, and NEAR Intents' payout can link activity.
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

`public/_redirects` provides SPA route fallback. `public/_headers` sets the Content Security Policy and related response headers. The custom `vadrafinance` domain is planned; the current release candidate uses `vadra.pages.dev`.

## Architecture

- **React + TypeScript + Vite + Tailwind CSS**
- React Router routes: `/`, `/request`, `/pay`, `/r`
- Native React state: controlled inputs, small providers, and pure payment-leg reducers
- Controller hooks for quotes, signing requests, deposit submission, polling, and receipt reconstruction
- Small injected-`fetch` clients for 1Click, Zcash explorer data, BSC USDT, native BNB, and address freshness
- URL-only payment state; no Redux, Zustand, XState, TanStack Query, backend, or payment database
- Functional component and module names independent of visual design
