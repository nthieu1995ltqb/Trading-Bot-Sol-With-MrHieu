import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { usePhantomWallet } from "@/hooks/use-phantom-wallet";
import { DemoWallet } from "@shared/schema";

interface WalletConnectorProps {
  isDemo: boolean;
}

export function WalletConnector({ isDemo }: WalletConnectorProps) {
  const { isConnected, connect, disconnect, publicKey } = usePhantomWallet();
  const [isConnecting, setIsConnecting] = useState(false);

  const { data: demoWallet } = useQuery<DemoWallet>({
    queryKey: ["/api/wallet/demo"],
    enabled: isDemo,
  });

  const handleConnect = async () => {
    if (isDemo) return; // Demo mode doesn't need wallet connection
    
    setIsConnecting(true);
    try {
      await connect();
    } catch (error) {
      console.error("Failed to connect wallet:", error);
    } finally {
      setIsConnecting(false);
    }
  };

  const formatAddress = (address: string) => {
    if (address.length <= 8) return address;
    return `${address.slice(0, 4)}...${address.slice(-4)}`;
  };

  const formatBalance = (balance: string) => {
    const num = parseFloat(balance);
    return num.toLocaleString(undefined, { maximumFractionDigits: 2 });
  };

  if (isDemo) {
    return (
      <div className="flex items-center space-x-3 bg-secondary rounded-lg px-4 py-2">
        <div className="w-8 h-8 bg-gradient-to-r from-purple-500 to-pink-500 rounded-full flex items-center justify-center">
          <i className="fas fa-wallet text-white text-sm"></i>
        </div>
        <div>
          <p className="text-sm font-medium" data-testid="wallet-address">Demo Wallet</p>
          <p className="text-xs text-muted-foreground" data-testid="wallet-balance">
            Số dư: ${demoWallet && demoWallet.usdtBalance ? formatBalance(demoWallet.usdtBalance) : "10,000"}
          </p>
        </div>
      </div>
    );
  }

  if (isConnected && publicKey) {
    return (
      <div className="flex items-center space-x-3 bg-secondary rounded-lg px-4 py-2">
        <div className="w-8 h-8 bg-gradient-to-r from-purple-500 to-pink-500 rounded-full flex items-center justify-center">
          <i className="fas fa-wallet text-white text-sm"></i>
        </div>
        <div>
          <p className="text-sm font-medium" data-testid="wallet-address">
            {formatAddress(publicKey.toString())}
          </p>
          <p className="text-xs text-muted-foreground">Phantom Wallet</p>
        </div>
        <Button
          size="sm"
          variant="ghost"
          onClick={disconnect}
          className="text-xs text-muted-foreground hover:text-foreground"
          data-testid="button-disconnect-wallet"
        >
          Ngắt kết nối
        </Button>
      </div>
    );
  }

  return (
    <div className="flex items-center space-x-3 bg-secondary rounded-lg px-4 py-2">
      <div className="w-8 h-8 bg-muted rounded-full flex items-center justify-center">
        <i className="fas fa-wallet text-muted-foreground text-sm"></i>
      </div>
      <div>
        <p className="text-sm font-medium text-muted-foreground">Chưa kết nối</p>
        <Button
          size="sm"
          variant="ghost"
          onClick={handleConnect}
          disabled={isConnecting}
          className="text-xs text-primary hover:text-primary/80 p-0 h-auto"
          data-testid="button-connect-phantom"
        >
          {isConnecting ? (
            <>
              <i className="fas fa-spinner fa-spin mr-1"></i>
              Đang kết nối...
            </>
          ) : (
            <>
              <i className="fas fa-plug mr-1"></i>
              Kết nối Phantom
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
