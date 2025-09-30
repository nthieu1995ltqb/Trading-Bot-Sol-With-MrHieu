import { useState, useEffect, useCallback } from "react";
import { PublicKey } from "@solana/web3.js";

interface PhantomWallet {
  isPhantom: boolean;
  publicKey: PublicKey | null;
  isConnected: boolean;
  signTransaction: (transaction: any) => Promise<any>;
  signAllTransactions: (transactions: any[]) => Promise<any[]>;
  signMessage: (message: Uint8Array | string) => Promise<any>;
  connect: (opts?: any) => Promise<{ publicKey: PublicKey }>;
  disconnect: () => Promise<void>;
  on: (event: string, handler: Function) => void;
  request: (method: string, params?: any) => Promise<any>;
}

declare global {
  interface Window {
    solana?: PhantomWallet;
  }
}

export function usePhantomWallet() {
  const [wallet, setWallet] = useState<PhantomWallet | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [publicKey, setPublicKey] = useState<PublicKey | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Check if Phantom is installed
  const isPhantomInstalled = useCallback(() => {
    return !!(window.solana && window.solana.isPhantom);
  }, []);

  // Initialize wallet connection
  useEffect(() => {
    const getWallet = () => {
      if (isPhantomInstalled()) {
        const phantomWallet = window.solana as PhantomWallet;
        setWallet(phantomWallet);
        
        // Check if already connected
        if (phantomWallet.isConnected && phantomWallet.publicKey) {
          setIsConnected(true);
          setPublicKey(phantomWallet.publicKey);
        }
        
        // Listen for wallet events
        phantomWallet.on("connect", (publicKey: PublicKey) => {
          console.log("Phantom wallet connected:", publicKey.toString());
          setIsConnected(true);
          setPublicKey(publicKey);
          setError(null);
        });
        
        phantomWallet.on("disconnect", () => {
          console.log("Phantom wallet disconnected");
          setIsConnected(false);
          setPublicKey(null);
        });
        
        phantomWallet.on("accountChanged", (publicKey: PublicKey | null) => {
          console.log("Phantom wallet account changed:", publicKey?.toString());
          setPublicKey(publicKey);
          setIsConnected(!!publicKey);
        });
      }
    };

    // Try to get wallet immediately
    getWallet();
    
    // If not available, listen for wallet injection
    const handleLoad = () => getWallet();
    
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", handleLoad);
    } else {
      // Try again after a short delay in case Phantom is still loading
      setTimeout(getWallet, 100);
    }

    return () => {
      document.removeEventListener("DOMContentLoaded", handleLoad);
    };
  }, [isPhantomInstalled]);

  // Connect to Phantom wallet
  const connect = useCallback(async () => {
    if (!wallet) {
      const errorMsg = "Phantom wallet không được tìm thấy. Vui lòng cài đặt Phantom extension.";
      setError(errorMsg);
      throw new Error(errorMsg);
    }

    setIsConnecting(true);
    setError(null);

    try {
      const response = await wallet.connect({ onlyIfTrusted: false });
      setIsConnected(true);
      setPublicKey(response.publicKey);
      return response;
    } catch (err: any) {
      const errorMsg = err.message || "Không thể kết nối với Phantom wallet";
      setError(errorMsg);
      console.error("Error connecting to Phantom:", err);
      throw new Error(errorMsg);
    } finally {
      setIsConnecting(false);
    }
  }, [wallet]);

  // Disconnect from Phantom wallet
  const disconnect = useCallback(async () => {
    if (!wallet) return;

    try {
      await wallet.disconnect();
      setIsConnected(false);
      setPublicKey(null);
      setError(null);
    } catch (err: any) {
      console.error("Error disconnecting from Phantom:", err);
      setError(err.message || "Lỗi khi ngắt kết nối ví");
    }
  }, [wallet]);

  // Sign transaction
  const signTransaction = useCallback(async (transaction: any) => {
    if (!wallet || !isConnected) {
      throw new Error("Ví chưa được kết nối");
    }

    try {
      return await wallet.signTransaction(transaction);
    } catch (err: any) {
      console.error("Error signing transaction:", err);
      throw new Error(err.message || "Lỗi khi ký giao dịch");
    }
  }, [wallet, isConnected]);

  // Sign multiple transactions
  const signAllTransactions = useCallback(async (transactions: any[]) => {
    if (!wallet || !isConnected) {
      throw new Error("Ví chưa được kết nối");
    }

    try {
      return await wallet.signAllTransactions(transactions);
    } catch (err: any) {
      console.error("Error signing transactions:", err);
      throw new Error(err.message || "Lỗi khi ký các giao dịch");
    }
  }, [wallet, isConnected]);

  // Sign message
  const signMessage = useCallback(async (message: Uint8Array | string) => {
    if (!wallet || !isConnected) {
      throw new Error("Ví chưa được kết nối");
    }

    try {
      return await wallet.signMessage(message);
    } catch (err: any) {
      console.error("Error signing message:", err);
      throw new Error(err.message || "Lỗi khi ký tin nhắn");
    }
  }, [wallet, isConnected]);

  // Get balance (placeholder for Solana balance check)
  const getBalance = useCallback(async (): Promise<number> => {
    if (!publicKey) {
      throw new Error("Ví chưa được kết nối");
    }

    try {
      // This would require @solana/web3.js Connection
      // For now, return 0 as placeholder
      console.log("Getting balance for:", publicKey.toString());
      return 0;
    } catch (err: any) {
      console.error("Error getting balance:", err);
      throw new Error(err.message || "Lỗi khi lấy số dư");
    }
  }, [publicKey]);

  // Request method for additional Phantom features
  const request = useCallback(async (method: string, params?: any) => {
    if (!wallet) {
      throw new Error("Ví chưa được kết nối");
    }

    try {
      return await wallet.request(method, params);
    } catch (err: any) {
      console.error(`Error with ${method} request:`, err);
      throw new Error(err.message || `Lỗi với yêu cầu ${method}`);
    }
  }, [wallet]);

  // Execute swap transaction using Jupiter + Phantom
  const executeSwap = useCallback(async (params: {
    inputMint: string;
    outputMint: string;
    amount: number;
    slippageBps?: number;
  }) => {
    if (!wallet || !isConnected || !publicKey) {
      throw new Error("Ví chưa được kết nối");
    }

    try {
      // 1. Get quote from Jupiter
      const quoteUrl = `/api/jupiter/quote?inputMint=${params.inputMint}&outputMint=${params.outputMint}&amount=${params.amount}&slippageBps=${params.slippageBps || 50}`;
      const quoteResponse = await fetch(quoteUrl);
      
      if (!quoteResponse.ok) {
        throw new Error("Không thể lấy báo giá từ Jupiter");
      }
      
      const quote = await quoteResponse.json();
      
      // 2. Get swap transaction from Jupiter
      const swapResponse = await fetch('/api/jupiter/swap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          quoteResponse: quote,
          userPublicKey: publicKey.toString(),
          wrapAndUnwrapSol: true,
          dynamicComputeUnitLimit: true,
          prioritizationFeeLamports: 'auto',
        }),
      });
      
      if (!swapResponse.ok) {
        throw new Error("Không thể tạo giao dịch hoán đổi");
      }
      
      const { swapTransaction } = await swapResponse.json();
      
      // 3. Deserialize and sign transaction
      const { Transaction, VersionedTransaction } = await import('@solana/web3.js');
      
      // Browser-safe base64 decoding
      const bytes = Uint8Array.from(atob(swapTransaction), c => c.charCodeAt(0));
      
      // Try to deserialize as VersionedTransaction first
      let transaction;
      try {
        transaction = VersionedTransaction.deserialize(bytes);
      } catch (e) {
        // Fallback to legacy Transaction
        transaction = Transaction.from(bytes);
      }
      
      const signedTx = await wallet.signTransaction(transaction);
      
      // 4. Send transaction to Solana network
      const { Connection } = await import('@solana/web3.js');
      const rpcEndpoint = import.meta.env.VITE_SOLANA_RPC_URL || 'https://api.mainnet-beta.solana.com';
      const connection = new Connection(rpcEndpoint, 'confirmed');
      
      const rawTransaction = signedTx.serialize();
      const txid = await connection.sendRawTransaction(rawTransaction, {
        skipPreflight: false,
        preflightCommitment: 'confirmed',
      });
      
      // 5. Confirm transaction with proper strategy
      const latestBlockhash = await connection.getLatestBlockhash('confirmed');
      await connection.confirmTransaction({
        signature: txid,
        blockhash: latestBlockhash.blockhash,
        lastValidBlockHeight: latestBlockhash.lastValidBlockHeight,
      }, 'confirmed');
      
      return {
        signature: txid,
        quote,
      };
    } catch (err: any) {
      console.error("Error executing swap:", err);
      throw new Error(err.message || "Lỗi khi thực hiện giao dịch hoán đổi");
    }
  }, [wallet, isConnected, publicKey]);

  return {
    // State
    isPhantomInstalled: isPhantomInstalled(),
    isConnected,
    isConnecting,
    publicKey,
    error,
    
    // Actions
    connect,
    disconnect,
    signTransaction,
    signAllTransactions,
    signMessage,
    getBalance,
    request,
    executeSwap,
    
    // Utils
    formatAddress: (address?: string) => {
      if (!address) return "";
      return `${address.slice(0, 4)}...${address.slice(-4)}`;
    },
  };
}

// Hook for checking Phantom installation status
export function usePhantomInstallation() {
  const [isInstalled, setIsInstalled] = useState(false);
  const [isChecking, setIsChecking] = useState(true);

  useEffect(() => {
    const checkInstallation = () => {
      const installed = !!(window.solana && window.solana.isPhantom);
      setIsInstalled(installed);
      setIsChecking(false);
    };

    // Check immediately
    checkInstallation();
    
    // Check again after a delay in case Phantom is still loading
    const timeout = setTimeout(checkInstallation, 1000);
    
    return () => clearTimeout(timeout);
  }, []);

  const installUrl = "https://phantom.app/";
  
  return {
    isInstalled,
    isChecking,
    installUrl,
  };
}
