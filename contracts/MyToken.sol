// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";

contract MyToken is ERC20 {
    // 构造函数：代币名称、符号和初始供应量
    constructor(uint256 initialSupply) ERC20("MarketToken", "MKToken") {
        _mint(msg.sender, initialSupply);
    }
}
    