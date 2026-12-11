// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {IDexCallee} from "../Core/interfaces/IDexCallee.sol";
import {IDexPair} from "../Core/interfaces/IDexPair.sol";
import {DexLibrary} from "../Periphery/libraries/DexLibrary.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";

interface IDexRouterSwap {
    function factory() external view returns (address);
    function swapExactTokensForTokens(uint amountIn, uint amountOutMin, address[] calldata path, address to, uint deadline)
        external
        returns (uint[] memory amounts);
}

/// @title FlashArb
/// @notice Example flash-swap consumer: closes a price gap between a pair and a router path
///         with zero starting capital.
/// @dev Flow, all inside one transaction:
///      1. `pairBorrow.swap(...)` sends `amountBorrow` of `tokenBorrow` here *before* being paid
///         (optimistic transfer) and calls `dexV2Call`.
///      2. We sell it along `sellPath` (tokenBorrow → … → tokenRepay) through the router.
///      3. We repay the pair in the *other* token: the minimum that satisfies its K check,
///         `getAmountIn(amountBorrow, reserveRepay, reserveBorrow)` (fee included).
///      4. What's left is profit; if it's below `minProfit` everything reverts and the pair is untouched.
///      `sellPath` must not go through `pairBorrow`: the pair is locked (nonReentrant) during the callback.
contract FlashArb is IDexCallee {
    using SafeERC20 for IERC20;

    IDexRouterSwap public immutable router;
    address public immutable factory;
    address public immutable owner;

    /// @dev Pair we expect a callback from; set only for the duration of `arbitrage`.
    address private expectedPair;

    error NotOwner();
    error UnexpectedCallback();
    error InvalidPath();
    error InsufficientProfit(uint received, uint repay);

    event Arbitrage(address indexed pair, address tokenBorrow, uint amountBorrow, address tokenRepay, uint repaid, uint profit);

    constructor(address _router) {
        router = IDexRouterSwap(_router);
        factory = IDexRouterSwap(_router).factory();
        owner = msg.sender;
    }

    /// @param tokenBorrow Token to flash-borrow from the pair
    /// @param tokenRepay The pair's other token; the pair is repaid in it and profit is paid in it
    /// @param amountBorrow How much tokenBorrow to take out
    /// @param sellPath Router path from tokenBorrow to tokenRepay that avoids this pair
    /// @param minProfit Revert unless at least this much tokenRepay is left after repaying
    function arbitrage(address tokenBorrow, address tokenRepay, uint amountBorrow, address[] calldata sellPath, uint minProfit)
        external
    {
        if (msg.sender != owner) revert NotOwner();
        if (sellPath.length < 2 || sellPath[0] != tokenBorrow || sellPath[sellPath.length - 1] != tokenRepay) revert InvalidPath();

        address pair = DexLibrary.pairFor(factory, tokenBorrow, tokenRepay);
        (address token0,) = DexLibrary.sortTokens(tokenBorrow, tokenRepay);
        (uint amount0Out, uint amount1Out) = tokenBorrow == token0 ? (amountBorrow, uint(0)) : (uint(0), amountBorrow);

        expectedPair = pair;
        // non-empty data is what makes the pair call us back
        IDexPair(pair).swap(amount0Out, amount1Out, address(this), abi.encode(tokenBorrow, tokenRepay, sellPath, minProfit));
        expectedPair = address(0);
    }

    /// @inheritdoc IDexCallee
    function dexV2Call(address sender, uint amount0Out, uint amount1Out, bytes calldata data) external override {
        // Only the pair we're borrowing from, and only for a swap we started. Without these checks
        // anyone could call this directly (or make a pair call it) and spend our approvals/balances.
        if (msg.sender != expectedPair || sender != address(this)) revert UnexpectedCallback();

        (address tokenBorrow, address tokenRepay, address[] memory sellPath, uint minProfit) =
            abi.decode(data, (address, address, address[], uint));
        uint amountBorrow = amount0Out > 0 ? amount0Out : amount1Out;

        // Reserves are still the pre-swap values: the pair only updates them after this callback.
        (uint reserveBorrow, uint reserveRepay) = DexLibrary.getReserves(factory, tokenBorrow, tokenRepay);
        uint repay = DexLibrary.getAmountIn(amountBorrow, reserveRepay, reserveBorrow);

        IERC20(tokenBorrow).forceApprove(address(router), amountBorrow);
        uint[] memory amounts = router.swapExactTokensForTokens(amountBorrow, 0, sellPath, address(this), block.timestamp);
        uint received = amounts[amounts.length - 1];
        if (received < repay + minProfit) revert InsufficientProfit(received, repay);

        IERC20(tokenRepay).safeTransfer(msg.sender, repay);
        uint profit = received - repay;
        IERC20(tokenRepay).safeTransfer(owner, profit);
        emit Arbitrage(msg.sender, tokenBorrow, amountBorrow, tokenRepay, repay, profit);
    }
}
