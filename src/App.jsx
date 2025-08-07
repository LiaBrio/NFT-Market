import { useState, useEffect } from "react";
import { ethers } from "ethers";
import { connectWallet, initContracts } from "./utils/contracts";

// 基础样式
const styles = {
  container: {
    // minWidth: "1200px",
    margin: "0 auto",
    padding: "20px",
    position:"absolute",
    // top: "50%",
    left: "50%",
    fontFamily: "Arial, sans-serif",
    textAlign: "center",
    transform: "translate(-50%, -50%)"

  },
  heading: {
    textAlign: "center",
    margin: "20px 0"
  },
  button: {
    padding: "10px 20px",
    border: "none",
    borderRadius: "5px",
    cursor: "pointer",
    fontSize: "16px",
    transition: "background-color 0.3s"
  },
  connectButton: {
    backgroundColor: "#4285f4",
    color: "white"
  },
  listButton: {
    backgroundColor: "#34a853",
    color: "white"
  },
  buyButton: {
    backgroundColor: "#9c27b0",
    color: "white"
  },
  formContainer: {
    margin: "30px 0",
    padding: "20px",
    border: "1px solid #e0e0e0",
    borderRadius: "8px"
  },
  input: {
    // width: "100%",
    padding: "10px",
    margin: "10px 0",
    borderRadius: "5px",
    border: "1px solid #ccc",
    fontSize: "16px"
  },
  errorAlert: {
    color: "#d93025",
    backgroundColor: "#ffeeee",
    padding: "15px",
    border: "1px solid #ffcccc",
    borderRadius: "5px",
    margin: "10px 0"
  },
  table: {
    width: "100%",
    borderCollapse: "collapse",
    margin: "20px 0"
  },
  tableHeader: {
    backgroundColor: "#f5f5f5"
  },
  tableCell: {
    border: "1px solid #e0e0e0",
    padding: "12px",
    textAlign: "left"
  },
  loading: {
    opacity: 0.7,
    cursor: "wait"
  }
};

function App() {
  const [walletAddress, setWalletAddress] = useState("");
  const [contracts, setContracts] = useState(null);
  const [listings, setListings] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // 监听钱包地址变化
  useEffect(() => {
    const handleAccountsChanged = async (accounts) => {
      if (accounts.length === 0) {
        setWalletAddress("");
        setContracts(null);
        setListings([]);
      } else if (accounts[0] !== walletAddress) {
        setWalletAddress(accounts[0]);
        const newContracts = await initContracts();
        setContracts(newContracts);
        fetchListings(newContracts);
      }
    };

    if (window.ethereum) {
      window.ethereum.on("accountsChanged", handleAccountsChanged);
      
      // 页面加载时检查已连接的钱包
      window.ethereum.request({ method: "eth_accounts" })
        .then(accounts => {
          if (accounts.length > 0) {
            handleAccountsChanged(accounts);
          }
        });
    }

    return () => {
      if (window.ethereum) {
        window.ethereum.removeListener("accountsChanged", handleAccountsChanged);
      }
    };
  }, [walletAddress]);

  // 连接钱包
  const handleConnect = async () => {
    if (loading) return;
    setLoading(true);
    try {
      const addr = await connectWallet();
      if (addr) {
        setWalletAddress(addr);
        const contracts = await initContracts();
        setContracts(contracts);
        await fetchListings(contracts);
      }
    } catch (err) {
      setError("连接失败: " + (err.message || err.reason));
    } finally {
      setLoading(false);
    }
  };

  // 获取所有上架的NFT
  const fetchListings = async (contracts) => {
    if (!contracts) return;
    setLoading(true);
    try {
      const count = await contracts.market.listingIdCounter();
      const items = [];
      for (let i = 0; i < count; i++) {
        const listing = await contracts.market.listings(i);
        if (listing.active) {
          items.push({
            ...listing,
            id: i,
            tokenId: listing.tokenId.toString(),
            price: listing.price.toString()
          });
        }
      }
      setListings(items);
    } catch (err) {
      setError("加载列表失败: " + (err.message || err.reason));
    } finally {
      setLoading(false);
    }
  };

  // 上架NFT
  const handleListNFT = async (tokenId, price) => {
    if (!contracts || loading) return;
    if (!tokenId || isNaN(tokenId) || parseInt(tokenId) < 0) {
      setError("请输入有效的Token ID");
      return;
    }
    if (!price || isNaN(price) || parseFloat(price) <= 0) {
      setError("请输入有效的价格");
      return;
    }

    setLoading(true);
    try {
      setError("");
      // 检查授权
      const isApproved = await contracts.erc721.isApprovedForAll(
        walletAddress,
        import.meta.env.VITE_MARKET_ADDRESS
      );
      if (!isApproved) {
        const approveTx = await contracts.erc721.setApprovalForAll(
          import.meta.env.VITE_MARKET_ADDRESS,
          true
        );
        await approveTx.wait();
      }

      // 调用上架函数
      const tx = await contracts.market.listNFT(
        import.meta.env.VITE_ERC721_ADDRESS,
        tokenId,
        ethers.parseEther(price)
      );
      await tx.wait();
      alert("NFT上架成功！");
      // 清空输入框
      document.getElementById("tokenId").value = "";
      document.getElementById("price").value = "";
      await fetchListings(contracts);
    } catch (err) {
      setError("上架失败: " + (err.message || err.reason));
    } finally {
      setLoading(false);
    }
  };

  // 购买NFT
  const handleBuyNFT = async (listingId) => {
    if (!contracts || loading) return;
    setLoading(true);
    try {
      setError("");
      const listing = listings.find(item => item.id === listingId);
      if (!listing) {
        setError("该NFT不存在");
        return;
      }

      // 授权ERC20代币给市场
      const approveTx = await contracts.erc20.approve(
        import.meta.env.VITE_MARKET_ADDRESS,
        listing.price
      );
      await approveTx.wait();

      // 调用购买函数
      const tx = await contracts.market.buyNFT(listingId);
      await tx.wait();
      alert("购买成功！");
      await fetchListings(contracts);
    } catch (err) {
      setError("购买失败: " + (err.message || err.reason));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={styles.container}>
      <h1 style={styles.heading}>NFT市场</h1>
      
      {/* 钱包连接 */}
      <div style={{ margin: "20px 0", textAlign: "center" }}>
        <button
          style={{
            ...styles.button,
            ...styles.connectButton,
            ...(loading ? styles.loading : {})
          }}
          onClick={handleConnect}
          disabled={loading}
        >
          {walletAddress 
            ? `已连接: ${walletAddress.slice(0, 6)}...${walletAddress.slice(-4)}` 
            : "连接钱包"}
        </button>
        {error && <div style={styles.errorAlert}>{error}</div>}
      </div>

      {/* 上架NFT表单 */}
      {walletAddress && (
        <div style={styles.formContainer}>
          <h2 style={{ margin: "0 0 20px 0" }}>上架NFT</h2>
          <input
            style={styles.input}
            placeholder="Token ID（数字）"
            id="tokenId"
            type="number"
            min="0"
          />
          <input
            style={styles.input}
            placeholder="价格（ERC20代币）"
            id="price"
            type="number"
            min="0.0001"
            step="any"
          />
          <button
            style={{
              ...styles.button,
              ...styles.listButton,
              ...(loading ? styles.loading : {})
            }}
            onClick={() => {
              const tokenId = document.getElementById("tokenId").value;
              const price = document.getElementById("price").value;
              handleListNFT(tokenId, price);
            }}
            disabled={loading}
          >
            确认上架
          </button>
        </div>
      )}

      {/* NFT列表 */}
      <div>
        <h2 style={{ margin: "30px 0 10px 0" }}>可购买NFT</h2>
        {listings.length === 0 ? (
          <div style={{ padding: "15px", border: "1px solid #e0e0e0", borderRadius: "5px" }}>
            暂无上架的NFT
          </div>
        ) : (
          <table style={styles.table}>
            <thead style={styles.tableHeader}>
              <tr>
                <th style={styles.tableCell}>上架ID</th>
                <th style={styles.tableCell}>Token ID</th>
                <th style={styles.tableCell}>价格（ERC20）</th>
                <th style={styles.tableCell}>操作</th>
              </tr>
            </thead>
            <tbody>
              {listings.map((item) => (
                <tr key={item.id}>
                  <td style={styles.tableCell}>{item.id}</td>
                  <td style={styles.tableCell}>{item.tokenId}</td>
                  <td style={styles.tableCell}>{ethers.formatEther(item.price)}</td>
                  <td style={styles.tableCell}>
                    <button
                      style={{
                        ...styles.button,
                        ...styles.buyButton,
                        ...(loading ? styles.loading : {})
                      }}
                      onClick={() => handleBuyNFT(item.id)}
                      disabled={loading}
                    >
                      购买
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

export default App;