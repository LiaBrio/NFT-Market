// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/token/ERC721/IERC721.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";

contract NFTMarket is ReentrancyGuard {
    // 定义NFT上架信息结构体
    struct Listing {
        address seller;        // 卖家地址
        address nftContract;   // NFT合约地址
        uint256 tokenId;       // NFT的Token ID
        uint256 price;         // 价格(ERC20代币数量)
        bool active;           // 是否有效
    }

    // 上架ID到上架信息的映射
    mapping(uint256 => Listing) public listings;
    uint256 public listingIdCounter;  // 上架ID计数器

    // 用于支付的ERC20代币合约地址
    address public immutable paymentToken;

    // 事件定义
    event NFTListed(
        uint256 indexed listingId,
        address indexed seller,
        address indexed nftContract,
        uint256 tokenId,
        uint256 price
    );

    event NFTPurchased(
        uint256 indexed listingId,
        address indexed buyer,
        address indexed seller,
        address nftContract,
        uint256 tokenId,
        uint256 price
    );

    // 构造函数，设置支付代币地址
    constructor(address _paymentToken) {
        require(_paymentToken != address(0), "Invalid payment token address");
        paymentToken = _paymentToken;
    }

    // 上架NFT
    function listNFT(
        address nftContract,
        uint256 tokenId,
        uint256 price
    ) external nonReentrant {
        require(nftContract != address(0), "Invalid NFT contract address");
        require(price > 0, "Price must be greater than 0");
        
        // 检查调用者是否拥有该NFT
        IERC721 nft = IERC721(nftContract);
        require(nft.ownerOf(tokenId) == msg.sender, "You don't own this NFT");
        
        // 检查NFT是否已授权给市场合约
        require(
            nft.isApprovedForAll(msg.sender, address(this)) ||
            nft.getApproved(tokenId) == address(this),
            "NFT must be approved for market"
        );

        // 创建新的上架
        uint256 listingId = listingIdCounter;
        listings[listingId] = Listing({
            seller: msg.sender,
            nftContract: nftContract,
            tokenId: tokenId,
            price: price,
            active: true
        });

        listingIdCounter++;

        emit NFTListed(listingId, msg.sender, nftContract, tokenId, price);
    }

    // 购买NFT
    function buyNFT(uint256 listingId) external nonReentrant {
        Listing storage listing = listings[listingId];
        require(listing.active, "Listing is not active");
        require(listing.seller != msg.sender, "You can't buy your own NFT");

        // 转移ERC20代币
        IERC20 paymentTokenContract = IERC20(paymentToken);
        require(
            paymentTokenContract.balanceOf(msg.sender) >= listing.price,
            "Insufficient balance"
        );
        require(
            paymentTokenContract.allowance(msg.sender, address(this)) >= listing.price,
            "Token allowance is insufficient"
        );

        // 转移代币给卖家
        bool transferSuccess = paymentTokenContract.transferFrom(
            msg.sender,
            listing.seller,
            listing.price
        );
        require(transferSuccess, "Token transfer failed");

        // 转移NFT给买家
        IERC721 nft = IERC721(listing.nftContract);
        nft.transferFrom(listing.seller, msg.sender, listing.tokenId);

        // 标记为已售出
        listing.active = false;

        emit NFTPurchased(
            listingId,
            msg.sender,
            listing.seller,
            listing.nftContract,
            listing.tokenId,
            listing.price
        );
    }
}
    