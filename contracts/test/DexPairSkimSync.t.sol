// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Test} from "forge-std/Test.sol";
import {DexPair} from "../src/Core/DexPair.sol";
import {DexFactory} from "../src/Core/DexFactory.sol";
import {ERC20Mock} from "../src/Mocks/MockERC20.sol";

/// @notice Tests for skim()/sync() and the donation-overflow griefing they recover from
contract DexPairSkimSyncTest is Test {
    DexFactory factory;
    DexPair pair;
    ERC20Mock t0; // pair.token0()
    ERC20Mock t1; // pair.token1()

    address lp = address(0xA11CE);
    address griefer = address(0xBAD);
    address rescuer = address(0xCAFE);

    function setUp() public {
        factory = new DexFactory(address(this));
        ERC20Mock a = new ERC20Mock("A", "A");
        ERC20Mock b = new ERC20Mock("B", "B");
        pair = DexPair(factory.createPair(address(a), address(b)));
        (t0, t1) = pair.token0() == address(a) ? (a, b) : (b, a);

        t0.mint(lp, 100 ether);
        t1.mint(lp, 100 ether);
        vm.startPrank(lp);
        t0.transfer(address(pair), 100 ether);
        t1.transfer(address(pair), 100 ether);
        pair.mint(lp);
        vm.stopPrank();
    }

    function _reserves() internal view returns (uint112 r0, uint112 r1) {
        (r0, r1,) = pair.getReserve();
    }

    // ---------------------------------------------------------------- skim

    function test_skim_SendsExcessToRecipient() public {
        t0.mint(address(pair), 5 ether);
        t1.mint(address(pair), 7 ether);

        pair.skim(rescuer);

        assertEq(t0.balanceOf(rescuer), 5 ether);
        assertEq(t1.balanceOf(rescuer), 7 ether);
        (uint112 r0, uint112 r1) = _reserves();
        assertEq(t0.balanceOf(address(pair)), r0);
        assertEq(t1.balanceOf(address(pair)), r1);
    }

    function test_skim_NoExcessIsNoop() public {
        (uint112 r0Before, uint112 r1Before) = _reserves();
        pair.skim(rescuer);
        (uint112 r0, uint112 r1) = _reserves();
        assertEq(r0, r0Before);
        assertEq(r1, r1Before);
        assertEq(t0.balanceOf(rescuer), 0);
    }

    // ---------------------------------------------------------------- sync

    function test_sync_UpdatesReservesToBalances() public {
        t0.mint(address(pair), 10 ether);
        pair.sync();
        (uint112 r0, uint112 r1) = _reserves();
        assertEq(r0, 110 ether);
        assertEq(r1, 100 ether);
    }

    function test_sync_RevertsWhenBalanceAboveUint112() public {
        t0.mint(address(pair), uint256(type(uint112).max));
        vm.expectRevert(DexPair.Overflow.selector);
        pair.sync();
    }

    // ------------------------------------------------- griefing regression

    /// @notice Reproduces the review finding: donating > uint112.max bricks every
    ///         mint/burn/swap. skim() must restore the pool so LPs can exit.
    function test_donationOverflowGrief_RecoveredBySkim() public {
        vm.prank(griefer);
        t0.mint(address(pair), uint256(type(uint112).max));

        // Swaps are bricked: any swap ends in update() with balance0 > uint112.max
        t1.mint(address(this), 1 ether);
        t1.transfer(address(pair), 1 ether);
        vm.expectRevert(DexPair.Overflow.selector);
        pair.swap(0.5 ether, 0, address(this), "");

        // Deposits are bricked too
        t1.mint(address(pair), 1 ether);
        vm.expectRevert(DexPair.Overflow.selector);
        pair.mint(address(this));

        // Anyone can skim the excess away (the donation plus the stray t1 sent above);
        // the pool trades again without needing an LP to burn
        pair.skim(rescuer);
        assertEq(t0.balanceOf(rescuer), uint256(type(uint112).max));

        t1.mint(address(pair), 1 ether);
        uint256 out = 0.9 ether;
        pair.swap(out, 0, address(this), "");
        assertEq(t0.balanceOf(address(this)), out);
    }

    /// @notice Documents why the grief is a DoS rather than a permanent lock:
    ///         burn() pays out pro-rata of *balances*, so a sizeable burn carries the
    ///         donation out with it and brings the balance back under uint112.
    function test_donationOverflowGrief_SizeableBurnStillWorks() public {
        t0.mint(address(pair), uint256(type(uint112).max));
        uint256 half = pair.balanceOf(lp) / 2;
        vm.startPrank(lp);
        pair.transfer(address(pair), half);
        (uint256 out0,) = pair.burn(lp);
        vm.stopPrank();
        assertGt(out0, uint256(type(uint112).max) / 3); // LP captured a share of the donation
    }

    function testFuzz_skimThenSync_KeepsReservesEqualToBalances(uint96 d0, uint96 d1) public {
        t0.mint(address(pair), d0);
        t1.mint(address(pair), d1);
        pair.skim(rescuer);
        pair.sync();
        (uint112 r0, uint112 r1) = _reserves();
        assertEq(r0, 100 ether);
        assertEq(r1, 100 ether);
        assertEq(t0.balanceOf(rescuer), d0);
        assertEq(t1.balanceOf(rescuer), d1);
    }
}
