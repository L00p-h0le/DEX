# UNIDEX frontend

React app for trading and providing liquidity on UNIDEX, on local Anvil and on Sepolia.

## Features

- **Swap** with automatic routing: a BFS over the pool graph finds every path of up to 3 hops,
  quotes each locally from live reserves, and picks the best output. `router.getAmountsOut` then
  confirms the winner on-chain before the user signs. The details panel shows the minimum
  received, compounded price impact, LP fee, and the route ("best of N routes").
- **Liquidity**: add with slippage-protected minimums; remove by signing an EIP-2612 permit
  (one transaction, no approval) or with a classic approve.
- **Pools / pool detail / positions**: reserves, TVL in USDC, your share, and with the indexer,
  24h volume, fee APR, price and volume charts, recent trades, and the TWAP oracle panel.
- **Learn**: an interactive x·y=k curve showing how a trade moves the price.
- **Faucet**: rate-limited test tokens.
- **Transaction modal**: wallet → pending → confirmed / failed, with custom-error reverts decoded
  into plain English (`utils/errors.ts`).

## Stack

React 19, Vite 8, TypeScript (strict), wagmi 3 + viem, TanStack Query, Tailwind CSS 4,
react-router, motion, Reown AppKit (optional: injected wallets work without it).
Tests: Vitest and Playwright.

## Structure

```text
src/
  config/       deployments.ts (addresses per chain), wallet.ts (wagmi config, AppKit, E2E mock)
  constants/    abi.ts (generated from contracts/out by scripts/sync-abis.mjs)
  hooks/        chain reads (usePools, usePair, useToken, useRouter, …), useTx, useIndexer
  utils/        pure, unit-tested logic: amm, routing, format, twap, permit, errors
  components/   ui primitives, token picker, charts, market panels, tx modal
  pages/        Swap, Pools, PoolDetail, Positions, Liquidity, LearnAmm, Faucet
scripts/        sync-abis, smoke-anvil (Node checks against Anvil), simulate-activity
e2e/            Playwright specs
```

## Design decisions

- **Chain for exact values, indexer for history.** Quotes, balances and allowances are read from
  the chain and refreshed on new blocks. Charts, volume and trade history come from the Ponder
  indexer (`VITE_INDEXER_URL`); without it those panels are hidden and everything else works.
- **Pure logic is separate from React.** AMM math mirrors `DexLibrary` in bigint, routing is
  pure functions, and both are unit-tested and also checked against on-chain results by the
  smoke test.
- **One transaction pipeline.** Every write goes through `useTx`. It adds a 20% gas margin (an
  estimate made in the same block as the pair's last update misses the TWAP accumulator writes),
  waits for the receipt, decodes reverts, and invalidates queries.
- **Chain time, not wall time.** Deadlines and cooldowns use the later of `Date.now()` and the
  latest block timestamp, so a chain clock ahead of the user's (Anvil time travel) doesn't
  reject every transaction as `Expired`.
- **Charts follow one palette** validated for contrast in light and dark mode. The light-mode
  orange is below 3:1, so the TWAP series also uses a dashed line and direct labels.

## Setup

```bash
npm install
cp .env.example .env.local   # then fill in what you need
npm run dev
```

| Variable | Purpose |
| --- | --- |
| `VITE_DEFAULT_CHAIN_ID` | `31337` to default to Anvil before a wallet connects; empty means Sepolia |
| `VITE_SEPOLIA_RPC_URL` | Dedicated Sepolia RPC (falls back to a public one) |
| `VITE_REOWN_PROJECT_ID` | Enables the AppKit modal (WalletConnect, many wallets); empty means injected wallets only |
| `VITE_INDEXER_URL` | Ponder indexer base URL for charts and history |

For a local chain, see the root README (`anvil` + `DeployAll.s.sol`). Anvil addresses are
deterministic and already in `src/config/deployments.ts`.

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` / `build` / `preview` | Vite |
| `npm run lint` / `typecheck` | ESLint, `tsc -b` |
| `npm test` | Vitest unit tests (`src/**/*.test.ts`) |
| `npm run e2e` | Playwright against Anvil. Starts its own Vite in E2E mode (a wagmi `mock` connector as Anvil account #4) |
| `npm run smoke` | Node script that runs every contract path the UI uses against Anvil |
| `npm run simulate -- 150` | Random trades and liquidity moves over simulated days, for chart data |
| `npm run sync-abis` | Regenerates `src/constants/abi.ts` from `../contracts/out` |

## Deploy

`vercel.json` configures a Vite build with SPA rewrites and long-lived caching for hashed assets.
Set the `VITE_*` variables in the Vercel project, with `VITE_DEFAULT_CHAIN_ID` empty for Sepolia.
