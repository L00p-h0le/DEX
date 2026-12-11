import { existsSync, readFileSync } from "node:fs";
import { createConfig, factory } from "ponder";
import { getAbiItem, type Address } from "viem";

import { DexFactoryAbi } from "./abis/DexFactoryAbi";
import { DexPairAbi } from "./abis/DexPairAbi";

/**
 * One chain per indexer instance, chosen by env:
 *   PONDER_CHAIN_ID          31337 (default, local Anvil) or 11155111 (Sepolia)
 *   PONDER_RPC_URL_<chainId> RPC endpoint (Anvil defaults to http://127.0.0.1:8545)
 *   FACTORY_ADDRESS / START_BLOCK  override ../contracts/deployments/<chainId>.json
 */
const chainId = Number(process.env.PONDER_CHAIN_ID ?? 31337);
const isAnvil = chainId === 31337;

function loadDeployment(): { factory: Address; startBlock: number } {
  if (process.env.FACTORY_ADDRESS) {
    return { factory: process.env.FACTORY_ADDRESS as Address, startBlock: Number(process.env.START_BLOCK ?? 0) };
  }
  const file = new URL(`../contracts/deployments/${chainId}.json`, import.meta.url);
  if (!existsSync(file)) {
    throw new Error(`No deployment for chain ${chainId}: run DeployAll or set FACTORY_ADDRESS and START_BLOCK`);
  }
  const json = JSON.parse(readFileSync(file, "utf8")) as { factory: Address; startBlock?: number };
  return { factory: json.factory, startBlock: json.startBlock ?? 0 };
}

const deployment = loadDeployment();
const rpc = process.env[`PONDER_RPC_URL_${chainId}`] ?? (isAnvil ? "http://127.0.0.1:8545" : undefined);
if (!rpc) throw new Error(`Set PONDER_RPC_URL_${chainId}`);

export default createConfig({
  chains: {
    target: {
      id: chainId,
      rpc,
      // Anvil restarts wipe the chain, so never reuse cached RPC responses; poll fast for a snappy demo
      cacheRpcRequests: !isAnvil,
      pollingInterval: isAnvil ? 1_000 : 4_000,
    },
  },
  contracts: {
    DexFactory: {
      chain: "target",
      abi: DexFactoryAbi,
      address: deployment.factory,
      startBlock: deployment.startBlock,
    },
    // Every pair the factory ever creates, discovered from PairCreated, with no address list to maintain
    DexPair: {
      chain: "target",
      abi: DexPairAbi,
      address: factory({
        address: deployment.factory,
        event: getAbiItem({ abi: DexFactoryAbi, name: "PairCreated" }),
        parameter: "pair",
      }),
      startBlock: deployment.startBlock,
    },
  },
});
