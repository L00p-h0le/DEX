// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Test} from "forge-std/Test.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {FaucetToken} from "../src/Mocks/FaucetToken.sol";

contract FaucetTokenTest is Test {
    FaucetToken usdc;
    address user = address(0xB0B);

    function setUp() public {
        vm.warp(1_700_000_000);
        usdc = new FaucetToken("USD Coin", "USDC", 6, 1000);
    }

    function test_decimalsAndFaucetAmount() public view {
        assertEq(usdc.decimals(), 6);
        assertEq(usdc.faucetAmount(), 1000e6);
    }

    function test_faucet_DripsFixedAmount() public {
        vm.prank(user);
        usdc.faucet(user);
        assertEq(usdc.balanceOf(user), 1000e6);
    }

    function test_faucet_RevertsDuringCooldown() public {
        uint256 start = 1_700_000_000;
        usdc.faucet(user);
        vm.warp(start + 30 minutes);
        vm.expectRevert(abi.encodeWithSelector(FaucetToken.CooldownActive.selector, start + 1 hours));
        usdc.faucet(user);
    }

    function test_faucet_AllowedAfterCooldown() public {
        usdc.faucet(user);
        vm.warp(1_700_000_000 + 1 hours);
        usdc.faucet(user);
        assertEq(usdc.balanceOf(user), 2000e6);
    }

    /// @notice Cooldown is keyed on the recipient, so many callers can't flood one address (e.g. a pair)
    function test_faucet_CooldownIsPerRecipientNotCaller() public {
        address pairLike = address(0x9A1);
        vm.prank(address(1));
        usdc.faucet(pairLike);
        vm.prank(address(2));
        vm.expectRevert();
        usdc.faucet(pairLike);
    }

    function test_ownerMint_OnlyOwner() public {
        usdc.ownerMint(user, 5e6);
        assertEq(usdc.balanceOf(user), 5e6);

        vm.prank(user);
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, user));
        usdc.ownerMint(user, 1);
    }
}
