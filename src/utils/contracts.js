import { ethers } from "ethers";
import ERC20_ABI from "./erc20ABI.json"; // 从Remix导出的ABI
import ERC721_ABI from "./erc721ABI.json";
import MARKET_ABI from "./marketABI.json";

// 连接MetaMask钱包
export const connectWallet = async () => {
  if (window.ethereum) {
    try {
      const accounts = await window.ethereum.request({
        method: "eth_requestAccounts",
      });
      return accounts[0]; // 返回连接的地址
    } catch (err) {
      console.error("钱包连接失败:", err);
      return null;
    }
  } else {
    alert("请安装MetaMask钱包");
    return null;
  }
};

// 初始化合约实例
export const initContracts = async () => {
  const provider = new ethers.BrowserProvider(window.ethereum);
  const signer = await provider.getSigner();

  // 实例化合约
  const erc20 = new ethers.Contract(
    import.meta.env.VITE_ERC20_ADDRESS,
    ERC20_ABI,
    signer
  );
  const erc721 = new ethers.Contract(
    import.meta.env.VITE_ERC721_ADDRESS,
    ERC721_ABI,
    signer
  );
  const market = new ethers.Contract(
    import.meta.env.VITE_MARKET_ADDRESS,
    MARKET_ABI,
    signer
  );

  return { erc20, erc721, market, signer };
};