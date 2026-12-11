# Security

UNIDEX is a portfolio project deployed to **testnets only**. It has not been audited. Please don't
deploy it with real value. If you find an issue anyway, open a GitHub issue, or for anything
sensitive contact the maintainer through their GitHub profile.

This document records the threat model, the properties the tests enforce, a vulnerability found
and fixed during development, and the reasoning behind each static-analysis exclusion.

## Threat model

| Actor | Can | Protocol response |
| --- | --- | --- |
| Any trader | Call `swap`/`mint`/`burn`/`skim`/`sync` directly, with any calldata and any token donations | All accounting uses balance deltas against stored reserves; the K-check runs on fee-adjusted balances; every state-changing pair function is `nonReentrant` |
| MEV searcher | Reorder, sandwich, or front-run transactions | Users set `amountOutMin` / `amountInMax` / `amountAMin` / `amountBMin` and a deadline; the app derives all of them from one slippage setting and warns above 1% |
| Flash borrower | Take the pair's tokens optimistically and repay in the callback | The K-check after `dexV2Call` makes the swap revert unless the pair is repaid plus fee |
| Oracle manipulator | Move a spot price within one block | `DexOracle` uses a 24h TWAP of the cumulative price accumulators, so moving it means holding a skewed price for a large share of the day |
| Token issuer | Deploy a malicious or fee-on-transfer token and list it | Pairs are permissionless by design; the app only lists known tokens and flags imported ones as unverified |
| Factory admin (`feeToSetter`) | Turn the 1/6 protocol fee on or off and choose its recipient | Fixed at deploy time (`immutable`); cannot change reserves or LP balances |

## Invariants under test

- **K never decreases.** `reserve0 · reserve1` is non-decreasing across any sequence of mint,
  burn, swap, donation, `skim` and `sync`: stateful invariant test with a handler, about 128k
  random calls per run, zero reverts. See `contracts/test/invariants/`.
- **Reserves match balances after `sync`**, and **`skim` takes only the excess**: fuzzed.
- **LP share math**: first deposit mints `sqrt(x·y) − MINIMUM_LIQUIDITY`, and the burned
  minimum makes first-depositor share inflation uneconomical: fuzzed.
- **Router quotes equal pair execution**: the router's `getAmountsOut` and the app's local
  routing (`frontend/src/utils/routing.ts`) are compared against real swaps on Anvil by the
  smoke test.

## Finding: donation-to-overflow could freeze a pool (fixed)

**Severity:** High for availability (no funds at risk).

The original pair had no `skim`/`sync`, and the testnet mock tokens had an open `mint`. Reserves are
`uint112`, and `_update` reverts with `Overflow()` when a balance exceeds `type(uint112).max`.
Anyone could mint about 2¹¹² tokens, transfer them to a pair, and from then on every `mint`,
`burn` and `swap` on that pair would revert, freezing the LPs' funds.

**Fix (Week 1):**
1. `skim(to)` (send balances above reserves to `to`) and `sync()` (set reserves to balances),
   both `nonReentrant`, with V2 semantics. A donation can always be skimmed back out, so the
   pool can't be frozen.
2. The faucet token caps each drip at a fixed amount with a one-hour cooldown per recipient, so
   reaching 2¹¹² would take on the order of 10¹² addresses.
3. A regression test reproduces the freeze and shows `skim` recovers the pool. Donations, `skim`
   and `sync` are also actions in the invariant handler.

## Design notes on specific attack surfaces

### Permit front-running (`removeLiquidityWithPermit`)

A permit signature is public once it is in the mempool. An attacker can submit
`pair.permit(...)` first, which uses up the nonce, so the user's transaction would then revert
inside `permit`: a griefing denial of service. The router wraps the permit in `try/catch` and
continues if the allowance is already enough (`Permit_Failed` only when it isn't). The
front-runner gains nothing: the signature only authorizes the router, which only pays out to the
user's chosen `to`.

### Flash-swap callback authentication (`FlashArb` example)

`dexV2Call` is an external function that anyone can call. The example checks both
`msg.sender == expectedPair` (the pair it is borrowing from, set only for the duration of `arbitrage` and cleared after)
and `sender == address(this)` (the swap was started by the contract itself). Without both, an
attacker could call the callback directly, or start a flash swap that names the contract as
recipient, and drain or misuse its approvals. Tests cover direct calls, foreign swaps,
`onlyOwner`, path validation, and the profit check.

### Fee-on-transfer and rebasing tokens

The pair is safe with them because it reads balances. The router has no
`...SupportingFeeOnTransferTokens` variants, so exact-output and multi-hop swaps through such
tokens revert instead of mispricing. Users should not list them.

### Gas estimation and the TWAP accumulator

An estimate made in the same block, or at the same timestamp, as the pair's last update skips
the accumulator `SSTORE`s that the real transaction makes in a later block, so an exact gas limit
can run out of gas. The app adds a 20% margin to every write (`withGasMargin` in
`frontend/src/hooks/useTx.ts`), as Uniswap's interface does.

### Deadlines and chain time

Deadlines are checked against `block.timestamp`. The app takes "now" as the later of the wall
clock and the latest block, so a chain clock that runs ahead (Anvil after time travel, or a
drifting client) doesn't make every transaction revert as `Expired`.

## Static analysis (Slither)

CI runs `slither . --config-file slither.config.json --fail-medium`. These detectors are excluded
after review. Each one flags an intentional Uniswap V2 pattern:

| Detector | Where | Why it is intended |
| --- | --- | --- |
| `weak-prng` (High) | `DexPair._update`, `OracleLibrary` | `uint32(block.timestamp % 2**32)` truncates the timestamp for the accumulator; it is not randomness. Wraparound is handled by unchecked subtraction |
| `incorrect-equality` (Medium) | `DexPair.mint`/`burn`/`swap` | `totalSupply == 0` (first deposit), `liquidity == 0` guards and `kLast != 0` (fee switch) are exact state checks, not balance comparisons an attacker can steer |
| `reentrancy-no-eth` (Medium) | `DexPair.swap`, `DexFactory.createPair` | `swap` transfers out before the callback by design (flash swaps) and is `nonReentrant`; `createPair` only calls the pair it just deployed |
| `unused-return` (Medium) | `sortTokens`, `getReserve`, `createPair` | Only some tuple members are needed (e.g. `token0`), or the call is made for its side effect |

Low-severity results (timestamp comparisons, missing zero-address checks on constructor
arguments, calls inside the router's hop loop) are reported in CI logs and accepted.

## Known limitations

- Token-to-token pairs only; there are no ETH/WETH router helpers.
- A TWAP over a thin pool with few trades is cheaper to move; consumers should check liquidity.
- `DexOracle` must be `update()`d at least once per `PERIOD`; the app shows when it is due.
- Coverage numbers for `DexRouter` and `FlashArb` are under-reported: the coverage build is
  unoptimized, which changes `DexPair`'s CREATE2 address away from
  `DexLibrary.INIT_CODE_HASH`. Those paths are exercised by the normal test run, the smoke test
  and the E2E suite.
