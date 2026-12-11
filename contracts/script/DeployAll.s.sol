// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Script, console} from "forge-std/Script.sol";
import {DexFactory} from "../src/Core/DexFactory.sol";
import {DexRouter} from "../src/Periphery/DexRouter.sol";
import {FaucetToken} from "../src/Mocks/FaucetToken.sol";
import {DexOracle} from "../src/Periphery/DexOracle.sol";

/// @title DeployAll
/// @notice One-shot deployment: core + router + rate-limited faucet tokens + seeded pools
///         + a 24h TWAP oracle on USDC/WETH.
/// @dev Pools are priced around WETH = 3,000 USDC, WBTC = 60,000 USDC (= 20 WETH).
///      USDC/WETH and WETH/WBTC are deep; USDC/WBTC is deliberately shallow so that
///      routing USDC -> WETH -> WBTC beats the direct pair for larger trades.
///
///      Usage:
///        forge script script/DeployAll.s.sol --rpc-url <RPC> --broadcast [--verify]
///      Env: PRIVATE_KEY
///      Output: deployments/<chainId>.json
contract DeployAll is Script {
    struct Deployment {
        address factory;
        address router;
        address usdc;
        address wbtc;
        address weth;
        address oracle;
        uint256 startBlock;
    }

    function run() external returns (Deployment memory d) {
        uint256 pk = vm.envUint("PRIVATE_KEY");
        address deployer = vm.addr(pk);

        uint256 startBlock = block.number; // first block the indexer needs to scan

        vm.startBroadcast(pk);

        DexFactory factory = new DexFactory(deployer);
        DexRouter router = new DexRouter(address(factory));

        FaucetToken usdc = new FaucetToken("USD Coin (test)", "USDC", 6, 10_000);
        FaucetToken wbtc = new FaucetToken("Wrapped Bitcoin (test)", "WBTC", 8, 1);
        FaucetToken weth = new FaucetToken("Wrapped Ether (test)", "WETH", 18, 5);

        // Seed balances for liquidity
        usdc.ownerMint(deployer, 400_000e6);
        wbtc.ownerMint(deployer, 11e8);
        weth.ownerMint(deployer, 300e18);

        usdc.approve(address(router), type(uint256).max);
        wbtc.approve(address(router), type(uint256).max);
        weth.approve(address(router), type(uint256).max);

        uint256 deadline = block.timestamp + 1 hours;
        // Deep: 300k USDC / 100 WETH  -> 3,000 USDC per WETH
        router.addLiquidity(address(usdc), address(weth), 300_000e6, 100e18, 0, 0, deployer, deadline);
        // Deep: 200 WETH / 10 WBTC    -> 20 WETH per WBTC
        router.addLiquidity(address(weth), address(wbtc), 200e18, 10e8, 0, 0, deployer, deadline);
        // Shallow: 60k USDC / 1 WBTC  -> 60,000 USDC per WBTC
        router.addLiquidity(address(usdc), address(wbtc), 60_000e6, 1e8, 0, 0, deployer, deadline);

        // Fixed-window TWAP oracle on the main pair (needs reserves, so after seeding)
        DexOracle oracle = new DexOracle(address(factory), address(usdc), address(weth));

        vm.stopBroadcast();

        d = Deployment(address(factory), address(router), address(usdc), address(wbtc), address(weth), address(oracle), startBlock);
        _log(d);
        _writeJson(d);
    }

    function _log(Deployment memory d) internal view {
        console.log("Chain ID:", block.chainid);
        console.log("DexFactory:", d.factory);
        console.log("DexRouter: ", d.router);
        console.log("USDC:      ", d.usdc);
        console.log("WBTC:      ", d.wbtc);
        console.log("WETH:      ", d.weth);
        console.log("DexOracle: ", d.oracle);
        console.log("Start block:", d.startBlock);
    }

    function _writeJson(Deployment memory d) internal {
        string memory key = "deployment";
        vm.serializeUint(key, "chainId", block.chainid);
        vm.serializeAddress(key, "factory", d.factory);
        vm.serializeAddress(key, "router", d.router);
        vm.serializeAddress(key, "usdc", d.usdc);
        vm.serializeAddress(key, "wbtc", d.wbtc);
        vm.serializeAddress(key, "weth", d.weth);
        vm.serializeAddress(key, "oracle", d.oracle);
        string memory json = vm.serializeUint(key, "startBlock", d.startBlock);
        vm.writeJson(json, string.concat("deployments/", vm.toString(block.chainid), ".json"));
    }
}
