// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Test.sol";
import {DexFactory} from "../src/Core/DexFactory.sol";
import {DexPair} from "../src/Core/DexPair.sol";
import {DexRouter} from "../src/Periphery/DexRouter.sol";
import {ERC20Mock} from "../src/Mocks/MockERC20.sol";

/// @notice removeLiquidityWithPermit: one transaction instead of approve + remove.
contract DexRouterPermitTest is Test {
    bytes32 constant PERMIT_TYPEHASH =
        keccak256("Permit(address owner,address spender,uint256 value,uint256 nonce,uint256 deadline)");

    DexFactory factory;
    DexRouter router;
    ERC20Mock tokenA;
    ERC20Mock tokenB;
    DexPair pair;

    uint256 alicePk = 0xA11CE;
    address alice;
    uint256 lp;

    function setUp() public {
        alice = vm.addr(alicePk);
        factory = new DexFactory(address(this));
        router = new DexRouter(address(factory));
        tokenA = new ERC20Mock("TokenA", "A");
        tokenB = new ERC20Mock("TokenB", "B");
        tokenA.mint(alice, 1_000 ether);
        tokenB.mint(alice, 1_000 ether);

        vm.startPrank(alice);
        tokenA.approve(address(router), type(uint256).max);
        tokenB.approve(address(router), type(uint256).max);
        (,, lp) = router.addLiquidity(
            address(tokenA), address(tokenB), 100 ether, 100 ether, 0, 0, alice, block.timestamp + 100
        );
        vm.stopPrank();
        pair = DexPair(factory.getPair(address(tokenA), address(tokenB)));
    }

    function _sign(uint256 pk, address owner, uint256 value, uint256 deadline)
        internal
        view
        returns (uint8 v, bytes32 r, bytes32 s)
    {
        bytes32 structHash =
            keccak256(abi.encode(PERMIT_TYPEHASH, owner, address(router), value, pair.nonces(owner), deadline));
        bytes32 digest = keccak256(abi.encodePacked("\x19\x01", pair.DOMAIN_SEPARATOR(), structHash));
        (v, r, s) = vm.sign(pk, digest);
    }

    function test_removeWithPermit_noPriorApproval() public {
        uint256 deadline = block.timestamp + 100;
        (uint8 v, bytes32 r, bytes32 s) = _sign(alicePk, alice, lp, deadline);
        assertEq(pair.allowance(alice, address(router)), 0);

        vm.prank(alice);
        (uint256 a, uint256 b) = router.removeLiquidityWithPermit(
            address(tokenA), address(tokenB), lp, 0, 0, alice, deadline, false, v, r, s
        );

        assertGt(a, 0);
        assertGt(b, 0);
        assertEq(pair.balanceOf(alice), 0);
        assertEq(pair.nonces(alice), 1);
        assertEq(pair.allowance(alice, address(router)), 0); // exact permit fully consumed
    }

    function test_removeWithPermit_approveMax() public {
        uint256 deadline = block.timestamp + 100;
        (uint8 v, bytes32 r, bytes32 s) = _sign(alicePk, alice, type(uint256).max, deadline);
        vm.prank(alice);
        router.removeLiquidityWithPermit(
            address(tokenA), address(tokenB), lp / 2, 0, 0, alice, deadline, true, v, r, s
        );
        assertEq(pair.allowance(alice, address(router)), type(uint256).max);
    }

    /// Someone copies the signature out of the mempool and submits `permit` first.
    /// The nonce is spent, so our permit call fails, but the allowance exists and the removal goes through.
    function test_removeWithPermit_survivesFrontRun() public {
        uint256 deadline = block.timestamp + 100;
        (uint8 v, bytes32 r, bytes32 s) = _sign(alicePk, alice, lp, deadline);

        vm.prank(address(0xBAD));
        pair.permit(alice, address(router), lp, deadline, v, r, s);

        vm.prank(alice);
        router.removeLiquidityWithPermit(address(tokenA), address(tokenB), lp, 0, 0, alice, deadline, false, v, r, s);
        assertEq(pair.balanceOf(alice), 0);
    }

    function test_removeWithPermit_revertsOnWrongSigner() public {
        uint256 deadline = block.timestamp + 100;
        (uint8 v, bytes32 r, bytes32 s) = _sign(0xB0B, alice, lp, deadline);
        vm.prank(alice);
        vm.expectRevert(DexRouter.Permit_Failed.selector);
        router.removeLiquidityWithPermit(address(tokenA), address(tokenB), lp, 0, 0, alice, deadline, false, v, r, s);
    }

    /// A signature for alice can't be used by someone else to burn alice's LP: msg.sender is the owner.
    function test_removeWithPermit_signatureBoundToCaller() public {
        uint256 deadline = block.timestamp + 100;
        (uint8 v, bytes32 r, bytes32 s) = _sign(alicePk, alice, lp, deadline);
        vm.prank(address(0xBAD));
        vm.expectRevert(DexRouter.Permit_Failed.selector);
        router.removeLiquidityWithPermit(address(tokenA), address(tokenB), lp, 0, 0, address(0xBAD), deadline, false, v, r, s);
    }

    function test_removeWithPermit_revertsWhenExpired() public {
        uint256 deadline = block.timestamp + 100;
        (uint8 v, bytes32 r, bytes32 s) = _sign(alicePk, alice, lp, deadline);
        vm.warp(deadline + 1);
        vm.prank(alice);
        vm.expectRevert(DexRouter.Permit_Failed.selector);
        router.removeLiquidityWithPermit(address(tokenA), address(tokenB), lp, 0, 0, alice, deadline, false, v, r, s);
    }
}
