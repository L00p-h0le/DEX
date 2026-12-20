# UNIDEX

[![Contracts](https://github.com/L00p-h0le/DEX/actions/workflows/contracts.yml/badge.svg)](https://github.com/L00p-h0le/DEX/actions/workflows/contracts.yml)
[![Frontend](https://github.com/L00p-h0le/DEX/actions/workflows/frontend.yml/badge.svg)](https://github.com/L00p-h0le/DEX/actions/workflows/frontend.yml)
[![Indexer](https://github.com/L00p-h0le/DEX/actions/workflows/indexer.yml/badge.svg)](https://github.com/L00p-h0le/DEX/actions/workflows/indexer.yml)

A constant-product DEX built from scratch: Uniswap V2's economics rebuilt in modern Solidity, a
multi-hop trading app, an event indexer with price/volume history, and a TWAP oracle. Everything
runs end to end on a local chain, and the full user journey is covered by browser tests in CI.

**Live on Sepolia** (testnet; tokens have no value): **[unidex-swap.vercel.app](https://unidex-swap.vercel.app)**.
Claim test tokens from the faucet on the landing page, then swap. Addresses are under [Deployments](#deployments).

## What's inside

| Layer | Highlights |
| --- | --- |
| **Protocol** (`contracts/`) | Factory + CREATE2 pairs, router with multi-hop swaps, `skim`/`sync`, EIP-2612 `removeLiquidityWithPermit`, flash swaps, a 24h TWAP oracle, a rate-limited faucet token, and a flash-swap arbitrage example |
| **App** (`frontend/`) | A landing page with the swap card, feature bento, live pools with a fee-yield modeler, and the testnet faucet. Swap with automatic routing (BFS over the pool graph, best of every path ≤ 3 hops), add/remove liquidity (gasless approval via permit signatures), pools and positions pages, an interactive x·y=k curve explainer, transaction modal with decoded revert reasons |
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
| Vitest | AMM math, routing, formatting, TWAP integral, permit typed data, revert decoding, fee-yield model, volume buckets, sample pools, landing settings | 65 |
| Smoke (Node → Anvil) | Every contract path the UI uses, including local routing == on-chain quote | 12 checks |
| Playwright (browser → Anvil) | Faucet → approve + swap → multi-hop quote → add liquidity → positions → permit removal, plus the landing page (pools, CTA/footer, settings panels, reduced motion) | 12 |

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
| Sepolia (11155111) | below, and [`contracts/deployments/11155111.json`](./contracts/deployments/11155111.json) | [unidex-swap.vercel.app](https://unidex-swap.vercel.app) (Vercel) | [Railway](https://dex-production-b9de43e7.up.railway.app/graphql) (GraphQL) |
| Anvil (31337) | deterministic, see `frontend/src/config/deployments.ts` | `npm run dev` | `npm run dev` |

### Sepolia contracts

All verified on Etherscan. Deployed at block `12378386`.

| Contract | Address |
| --- | --- |
| DexFactory | [`0x35bd91E9b38F6a2AC830A98E1c67CB2515f8aD47`](https://sepolia.etherscan.io/address/0x35bd91E9b38F6a2AC830A98E1c67CB2515f8aD47) |
| DexRouter | [`0xba49491664bC6DE2D352cE1F80588E0E1cF765d8`](https://sepolia.etherscan.io/address/0xba49491664bC6DE2D352cE1F80588E0E1cF765d8) |
| DexOracle (USDC/WETH TWAP) | [`0x1273EBE9eBf5b464473920b27580872228821C91`](https://sepolia.etherscan.io/address/0x1273EBE9eBf5b464473920b27580872228821C91) |
| USDC (test, 6 dp) | [`0x9837AeCAF8D3BAf93A223a370274Dc251294e3f4`](https://sepolia.etherscan.io/address/0x9837AeCAF8D3BAf93A223a370274Dc251294e3f4) |
| WBTC (test, 8 dp) | [`0xCf1739106bD252a378e687E5Ed21e5EA884d13d1`](https://sepolia.etherscan.io/address/0xCf1739106bD252a378e687E5Ed21e5EA884d13d1) |
| WETH (test, 18 dp) | [`0x0924576214A1B4CB33443432faD46eC96cfEC45a`](https://sepolia.etherscan.io/address/0x0924576214A1B4CB33443432faD46eC96cfEC45a) |
| Pair USDC/WBTC | [`0x69768478ED7b240736Cc268f5CFFF8d602dF6eBA`](https://sepolia.etherscan.io/address/0x69768478ED7b240736Cc268f5CFFF8d602dF6eBA) |
| Pair WETH/USDC | [`0x97E1b9F3ec90953f2ceE1CA15c5706196273bf3d`](https://sepolia.etherscan.io/address/0x97E1b9F3ec90953f2ceE1CA15c5706196273bf3d) |
| Pair WETH/WBTC | [`0xeDA5591aBa4B3A85683C4f97234fE6f6F452D5B6`](https://sepolia.etherscan.io/address/0xeDA5591aBa4B3A85683C4f97234fE6f6F452D5B6) |

### Deploying your own

1. **Contracts:** put `PRIVATE_KEY`, `SEPOLIA_RPC_URL` and `ETHERSCAN_API_KEY` in `contracts/.env`
   (git-ignored), then:

   ```bash
   cd contracts && source .env
   forge script script/DeployAll.s.sol --rpc-url "$SEPOLIA_RPC_URL" \
     --broadcast --verify --slow --gas-estimate-multiplier 112
   ```

   Use Foundry 1.11 or later: older versions simulate with Sepolia's previous gas rules, and the
   contract creations run out of gas. The 112% multiplier keeps the largest transactions (factory
   creation, the first `addLiquidity` per pair) under Sepolia's 16,777,216 per-transaction gas
   cap; the default 130% pushes them over it. The script writes `deployments/11155111.json`.
2. **App config:** copy the addresses into the Sepolia entry of `frontend/src/config/deployments.ts`.
3. **Indexer (Railway):** root directory `/indexer`, config file `/indexer/railway.json`, a
   Postgres database, and the variables `PONDER_CHAIN_ID=11155111`, `PONDER_RPC_URL_11155111`,
   `FACTORY_ADDRESS`, `START_BLOCK` and `DATABASE_URL=${{Postgres.DATABASE_URL}}`. Locally,
   Ponder reads `indexer/.env.local`, not `.env`.
4. **App (Vercel):** `VITE_INDEXER_URL` (the Railway URL), `VITE_SEPOLIA_RPC_URL`, and optionally
   `VITE_REOWN_PROJECT_ID`. Leave `VITE_DEFAULT_CHAIN_ID` unset so the app defaults to Sepolia.
   `VITE_*` values are compiled into the public bundle, so use a domain-restricted RPC key.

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
