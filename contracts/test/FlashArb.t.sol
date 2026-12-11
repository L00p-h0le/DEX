// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Test.sol";
import {DexFactory} from "../src/Core/DexFactory.sol";
import {DexPair} from "../src/Core/DexPair.sol";
import {DexRouter} from "../src/Periphery/DexRouter.sol";
import {ERC20Mock} from "../src/Mocks/MockERC20.sol";
import {FlashArb} from "../src/Examples/FlashArb.sol";

/// Three pools priced consistently (1 WBTC = 20 WETH = 60k USDC), then a whale buys WBTC on the
/// shallow direct pool and leaves it mispriced. FlashArb closes the gap with no capital.
contract FlashArbTest is Test {
    DexFactory factory;
    DexRouter router;
    ERC20Mock usdc;
    ERC20Mock weth;
    ERC20Mock wbtc;
    FlashArb arb;
    DexPair direct; // USDC/WBTC

    address lp = address(0x11);
    address whale = address(0x22);
    address searcher = address(0x33);

    function setUp() public {
        factory = new DexFactory(address(this));
        router = new DexRouter(address(factory));
        usdc = new ERC20Mock("USD Coin", "USDC");
        weth = new ERC20Mock("Wrapped Ether", "WETH");
        wbtc = new ERC20Mock("Wrapped BTC", "WBTC");

        usdc.mint(lp, 1_000_000e18);
        weth.mint(lp, 1_000e18);
        wbtc.mint(lp, 100e18);
        vm.startPrank(lp);
        usdc.approve(address(router), type(uint).max);
        weth.approve(address(router), type(uint).max);
        wbtc.approve(address(router), type(uint).max);
        router.addLiquidity(address(usdc), address(weth), 300_000e18, 100e18, 0, 0, lp, block.timestamp);
        router.addLiquidity(address(weth), address(wbtc), 200e18, 10e18, 0, 0, lp, block.timestamp);
        router.addLiquidity(address(usdc), address(wbtc), 60_000e18, 1e18, 0, 0, lp, block.timestamp);
        vm.stopPrank();
        direct = DexPair(factory.getPair(address(usdc), address(wbtc)));

        vm.prank(searcher);
        arb = new FlashArb(address(router));
    }

    function _whaleBuysWbtcOnDirectPool() internal {
        usdc.mint(whale, 20_000e18);
        vm.startPrank(whale);
        usdc.approve(address(router), type(uint).max);
        address[] memory path = new address[](2);
        (path[0], path[1]) = (address(usdc), address(wbtc));
        router.swapExactTokensForTokens(20_000e18, 0, path, whale, block.timestamp);
        vm.stopPrank();
    }

    function _sellPath() internal view returns (address[] memory path) {
        path = new address[](3);
        (path[0], path[1], path[2]) = (address(usdc), address(weth), address(wbtc));
    }

    /// USDC per WBTC in the direct pool, scaled by 1e18
    function _directPrice() internal view returns (uint) {
        (uint112 r0, uint112 r1,) = direct.getReserve();
        return direct.token0() == address(usdc) ? (uint(r0) * 1e18) / r1 : (uint(r1) * 1e18) / r0;
    }

    function test_arbitrage_profitsWithZeroCapital_andClosesGap() public {
        _whaleBuysWbtcOnDirectPool();
        uint priceBefore = _directPrice(); // ~106k USDC/WBTC vs ~60k elsewhere
        (,, uint kBefore) = _k();

        assertEq(wbtc.balanceOf(searcher), 0);
        vm.prank(searcher);
        arb.arbitrage(address(usdc), address(wbtc), 10_000e18, _sellPath(), 1);

        uint profit = wbtc.balanceOf(searcher);
        assertGt(profit, 0.01e18, "profit in WBTC");
        assertLt(_directPrice(), priceBefore, "direct pool price moved back toward the market");
        (,, uint kAfter) = _k();
        assertGe(kAfter, kBefore, "pair K never decreases");
        // the contract keeps nothing between transactions
        assertEq(usdc.balanceOf(address(arb)), 0);
        assertEq(wbtc.balanceOf(address(arb)), 0);
    }

    function test_arbitrage_revertsWhenPricesAreAligned() public {
        vm.prank(searcher);
        // fees on both legs make a round trip lose money
        vm.expectPartialRevert(FlashArb.InsufficientProfit.selector);
        arb.arbitrage(address(usdc), address(wbtc), 1_000e18, _sellPath(), 0);
        assertEq(wbtc.balanceOf(searcher), 0);
    }

    function test_arbitrage_respectsMinProfit() public {
        _whaleBuysWbtcOnDirectPool();
        vm.prank(searcher);
        vm.expectPartialRevert(FlashArb.InsufficientProfit.selector);
        arb.arbitrage(address(usdc), address(wbtc), 10_000e18, _sellPath(), 10e18); // asks for 10 WBTC profit
    }

    function test_dexV2Call_rejectsDirectCalls() public {
        vm.expectRevert(FlashArb.UnexpectedCallback.selector);
        arb.dexV2Call(address(arb), 1, 0, "");
    }

    /// A pair calling back for a swap someone else started (sender != arb) is rejected too.
    function test_dexV2Call_rejectsForeignSwap() public {
        usdc.mint(address(this), 1e18);
        vm.expectRevert(FlashArb.UnexpectedCallback.selector);
        direct.swap(1e9, 0, address(arb), hex"01");
    }

    function test_arbitrage_onlyOwner() public {
        vm.expectRevert(FlashArb.NotOwner.selector);
        arb.arbitrage(address(usdc), address(wbtc), 1e18, _sellPath(), 0);
    }

    function test_arbitrage_validatesPath() public {
        address[] memory bad = new address[](2);
        (bad[0], bad[1]) = (address(weth), address(wbtc));
        vm.prank(searcher);
        vm.expectRevert(FlashArb.InvalidPath.selector);
        arb.arbitrage(address(usdc), address(wbtc), 1e18, bad, 0);
    }

    function _k() internal view returns (uint r0, uint r1, uint k) {
        (uint112 a, uint112 b,) = direct.getReserve();
        (r0, r1, k) = (a, b, uint(a) * b);
    }
}
