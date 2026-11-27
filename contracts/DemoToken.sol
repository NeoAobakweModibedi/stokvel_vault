// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

/// @title DemoToken (tZAR)
/// @notice Test-only ERC-20 used for stokvel contributions and payouts.
///         Has a public, rate-limited faucet so anyone can fund a demo wallet.
///         HAS NO REAL VALUE. Never deploy to mainnet.
contract DemoToken is ERC20, Ownable {
    uint256 public constant FAUCET_AMOUNT = 5_000 ether;
    uint256 public constant FAUCET_COOLDOWN = 1 hours;

    mapping(address => uint256) public lastFaucetClaim;

    error FaucetCooldown(uint256 availableAt);

    constructor(address initialOwner) ERC20("Stokvel Demo Rand", "tZAR") Ownable(initialOwner) {}

    /// @notice Claim FAUCET_AMOUNT test tokens (once per cooldown per address).
    function faucet() external {
        uint256 last = lastFaucetClaim[msg.sender];
        if (last != 0 && block.timestamp < last + FAUCET_COOLDOWN) {
            revert FaucetCooldown(last + FAUCET_COOLDOWN);
        }
        lastFaucetClaim[msg.sender] = block.timestamp;
        _mint(msg.sender, FAUCET_AMOUNT);
    }

    /// @notice Owner mint, used by deploy scripts to seed demo wallets.
    function mint(address to, uint256 amount) external onlyOwner {
        _mint(to, amount);
    }
}
