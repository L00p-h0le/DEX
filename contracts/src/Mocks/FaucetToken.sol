// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

/// @title FaucetToken
/// @notice Testnet ERC20 with a rate-limited public faucet.
/// @dev Replaces the open-mint ERC20Mock for public deployments. An uncapped public mint
///      lets anyone push a pair's balance above uint112.max and brick it, so the faucet
///      drips a fixed amount per recipient per cooldown window. The owner can mint freely
///      to seed liquidity.
contract FaucetToken is ERC20, Ownable {
    /// @notice Amount dripped per faucet call (in smallest units)
    uint256 public immutable faucetAmount;
    /// @notice Minimum time between drips to the same recipient
    uint256 public constant COOLDOWN = 1 hours;

    uint8 private immutable _decimals;

    /// @notice Last time each recipient received a drip
    mapping(address => uint256) public lastDrip;

    error CooldownActive(uint256 availableAt);

    /// @param name_ Token name
    /// @param symbol_ Token symbol
    /// @param decimals_ Token decimals (e.g. 6 for USDC, 8 for WBTC)
    /// @param faucetWholeTokens Whole tokens dripped per faucet call
    constructor(string memory name_, string memory symbol_, uint8 decimals_, uint256 faucetWholeTokens)
        ERC20(name_, symbol_)
        Ownable(msg.sender)
    {
        _decimals = decimals_;
        faucetAmount = faucetWholeTokens * 10 ** decimals_;
    }

    /// @inheritdoc ERC20
    function decimals() public view override returns (uint8) {
        return _decimals;
    }

    /// @notice Drips `faucetAmount` to `to`, at most once per COOLDOWN per recipient
    /// @param to Recipient of the drip
    function faucet(address to) external {
        uint256 availableAt = lastDrip[to] + COOLDOWN;
        if (lastDrip[to] != 0 && block.timestamp < availableAt) revert CooldownActive(availableAt);
        lastDrip[to] = block.timestamp;
        _mint(to, faucetAmount);
    }

    /// @notice Unrestricted mint for the owner (seeding pools in deploy scripts)
    /// @param to Recipient
    /// @param amount Amount in smallest units
    function ownerMint(address to, uint256 amount) external onlyOwner {
        _mint(to, amount);
    }
}
