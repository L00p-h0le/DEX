# UNIDEX

[![Contracts](https://github.com/L00p-h0le/DEX/actions/workflows/contracts.yml/badge.svg)](https://github.com/L00p-h0le/DEX/actions/workflows/contracts.yml)
[![Frontend](https://github.com/L00p-h0le/DEX/actions/workflows/frontend.yml/badge.svg)](https://github.com/L00p-h0le/DEX/actions/workflows/frontend.yml)
[![Indexer](https://github.com/L00p-h0le/DEX/actions/workflows/indexer.yml/badge.svg)](https://github.com/L00p-h0le/DEX/actions/workflows/indexer.yml)

A constant-product DEX built from scratch: Uniswap V2's economics rebuilt in modern Solidity, a
multi-hop trading app, an event indexer with price/volume history, and a TWAP oracle. Everything
runs end to end on a local chain, and the full user journey is covered by browser tests in CI.

**Live on Sepolia** (testnet; tokens have no value): see [Deployments](#deployments).

## What's inside

| Layer | Highlights |
| --- | --- |
| **Protocol** (`contracts/`) | Factory + CREATE2 pairs, router with multi-hop swaps, `skim`/`sync`, EIP-2612 `removeLiquidityWithPermit`, flash swaps, a 24h TWAP oracle, a rate-limited faucet token, and a flash-swap arbitrage example |
| **App** (`frontend/`) | Swap with automatic routing (BFS over the pool graph, best of every path ≤ 3 hops), add/remove liquidity (gasless approval via permit signatures), pools and positions pages, an interactive x·y=k curve explainer, transaction modal with decoded revert reasons |
| **Data** (`indexer/`) | Ponder indexer for every pair the factory creates: swaps, liquidity events, reserve snapshots, hourly candles. Served over GraphQL and SQL |
| **Analytics** (in the app) | Spot vs. TWAP price chart, hourly volume, 24h volume and fee APR per pool, recent trades, per-wallet history, live oracle panel |

## Architecture

```mermaid
flowchart LR
  subgraph Chain
    F[DexFactory] -- CREATE2 --> P[DexPair × n]
    R[DexRouter] --> P
    O[DexOracle] -. reads cumulative prices .-> P
    A[FlashArb example] -- flash swap --> P
  end
  subgraph Off-chain
    I[Ponder indexer] -- events --> DB[(Postgres)]
    DB --> G[GraphQL / SQL API]
  end
  UI[React app] -- wagmi / viem --> R
  UI -- reads --> P
  UI -- reads --> O
  UI -- history --> G
  P -- Swap / Sync / Mint / Burn --> I
```

- **Reads that must be exact** (quotes, reserves, balances, allowances) come from the chain.
  **History** (charts, volume, trades) comes from the indexer, and the app degrades gracefully
  without it.
- Routing runs locally on live reserves (`utils/routing.ts`), then the winning path is confirmed
  with `router.getAmountsOut` before the user signs.

## Quality

| Suite | What it covers | Count |
| --- | --- | --- |
| Foundry unit + fuzz | Factory, pair math, skim/sync, library, oracle, router, permit, faucet, flash arbitrage | 89 |
| Foundry invariant | `reserve0 · reserve1` never decreases across random mint/burn/swap/donate/skim/sync sequences (~128k calls) | 1 |
| Vitest | AMM math, routing, formatting, TWAP integral, permit typed data, revert decoding | 43 |
| Smoke (Node → Anvil) | Every contract path the UI uses, including local routing == on-chain quote | 12 checks |
| Playwright (browser → Anvil) | Faucet → approve + swap → multi-hop quote → add liquidity → positions → permit removal | 6 |

CI also runs Slither (gated at medium severity, with the reviewed exclusions explained in
[SECURITY.md](./SECURITY.md)), a gas snapshot check, a gas report, and coverage.

## Run it locally

Requires [Foundry](https://getfoundry.sh) and Node 22.12+.

```bash
# 1. chain + contracts
anvil
cd contracts
PRIVATE_KEY=0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80 \
  forge script script/DeployAll.s.sol --rpc-url http://127.0.0.1:8545 --broadcast

# 2. indexer (optional: charts and history)
cd ../indexer && npm install && npm run dev

# 3. app
cd ../frontend && cp .env.example .env.local && npm install && npm run dev

# optional: 150 random trades over simulated days, so the charts have something to show
npm run simulate -- 150
```

That private key is Anvil's public dev account #0. Never use it on a real network.

Tests: `forge test` (contracts), `npm test` / `npm run smoke` / `npm run e2e` (frontend; the
last two need the Anvil deployment from step 1).

## Deployments

| Network | Contracts | App | Indexer |
| --- | --- | --- | --- |
| Sepolia (11155111) | `contracts/deployments/11155111.json` after `DeployAll` | Vercel (`frontend/vercel.json`) | Railway (`indexer/railway.json`) |
| Anvil (31337) | deterministic, see `frontend/src/config/deployments.ts` | `npm run dev` | `npm run dev` |

## Design decisions worth reading

- [Every intentional difference from Uniswap V2](./contracts/README.md#key-improvements-over-uniswap-v2):
  custom errors, Solady ERC20 with permit, OpenZeppelin guards, explicit `uint256` K-check.
- [SECURITY.md](./SECURITY.md): threat model, the skim/sync griefing finding and its fix,
  permit front-running, flash-callback authentication.
- [Frontend](./frontend/README.md): data-fetching strategy, routing, transaction lifecycle,
  chain-time vs. wall-clock deadlines.

## Repository

```text
contracts/   Solidity (Foundry): Core, Periphery, Examples, Mocks, tests, deploy scripts
frontend/    React 19 + Vite + wagmi/viem app, Vitest unit tests, Playwright E2E
indexer/     Ponder indexer: schema, event handlers, GraphQL/SQL API
```

## References

- [Uniswap V2 whitepaper](https://uniswap.org/whitepaper.pdf)
- [RareSkills Uniswap V2 build checklist](https://rareskills.io/post/build-your-own-uniswap)
- [Uniswap V2 core](https://github.com/Uniswap/v2-core) and [periphery](https://github.com/Uniswap/v2-periphery)
